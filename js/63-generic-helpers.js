/* ══════════ GENERIC HELPERS ══════════ */

/* ── Private-file links ──
   Uploaded files live in a private bucket and the DB stores a signed URL for each. Old rows hold
   links valid for 10 years; new uploads get a shorter one. Either way, whenever a person OPENS a
   file we mint a fresh one-hour link from the file's path, so a stored link never needs to stay
   valid and a link copied out of the browser stops working within the hour. */
const DOC_FILE_OPEN_TTL = 3600;          // seconds a freshly opened link works
const DOC_FILE_STORED_TTL = 31536000;    // seconds a link saved in the DB works (1 year; was 10 years)
const DOC_SIGN_RE = /\/storage\/v1\/object\/(?:sign|public)\/documents\/([^?#]+)/;
async function freshDocUrl(url){
  try{
    const m = DOC_SIGN_RE.exec(String(url || ""));
    if(!m) return url;
    const { data, error } = await sb.storage.from("documents").createSignedUrl(decodeURIComponent(m[1]), DOC_FILE_OPEN_TTL);
    return (!error && data && data.signedUrl) ? data.signedUrl : url;
  }catch(e){ return url; }
}
/* SHA-256 fingerprint of the exact file a person signed (stored with the signature as evidence). Best effort: returns null rather than blocking a signature. */
async function docFileSha256(url){
  try{
    if(!url || !window.crypto || !crypto.subtle) return null;
    const res = await fetch(await freshDocUrl(url));
    if(!res.ok) return null;
    if(Number(res.headers.get("content-length") || 0) > 60 * 1024 * 1024) return null;
    const digest = await crypto.subtle.digest("SHA-256", await res.arrayBuffer());
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
  }catch(e){ return null; }
}
document.addEventListener("click", function(ev){
  const a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
  if(!a || ev.button > 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  if(!DOC_SIGN_RE.test(a.getAttribute("href") || "")) return;
  ev.preventDefault();
  const href = a.href, dl = a.getAttribute("download");
  const w = dl === null ? window.open("", "_blank") : null;   // opened right now so popup blockers allow it
  if(w){ try{ w.opener = null; }catch(e){} }
  freshDocUrl(href).then(function(u){
    if(dl !== null){
      const t = document.createElement("a"); t.href = u; t.download = dl; t.rel = "noopener";
      document.body.appendChild(t); t.click(); t.remove();
    } else if(w){ w.location.href = u; }
    else { window.location.href = u; }
  });
}, true);
/* زر الإجراء في الحالة الفارغة يظهر فقط إن كان زر الإضافة الأصلي ظاهرًا للمستخدم (أي أن لديه الصلاحية). */
function emptyActionBtn(label, fn, force){
  if(!label || !fn) return "";
  if(force === true) return `<div style="margin-top:10px"><button class="btn btn-gold" style="font-size:12px;padding:7px 18px" onclick="${fn}">${label}</button></div>`;
  try{
    const srcs = [...document.querySelectorAll('[onclick^="' + fn.split("(")[0] + '("]')];
    if(!srcs.some(e => e.offsetParent !== null)) return "";
  }catch(e){ return ""; }
  return `<div style="margin-top:10px"><button class="btn btn-gold" style="font-size:12px;padding:7px 18px" onclick="${fn}">${label}</button></div>`;
}
/* حالة فارغة بطاقية: أيقونة وعنوان وتلميح وزر إجراء اختياري (يضغط زرّ الصفحة الأصلي إن كان ظاهرًا للمستخدم) */
function hwkmClickSource(sub){
  try{ const el = [...document.querySelectorAll('[onclick]')].find(e => (e.getAttribute('onclick')||'').includes(sub) && e.offsetParent !== null && !/hwkmClickSource/.test(e.getAttribute('onclick')||'')); if(el) el.click(); }catch(e){}
}
function emptyBlockHTML(icon, title, hint, actionLabel, sourceSub){
  let act = "";
  if(actionLabel && sourceSub){
    try{ if([...document.querySelectorAll('[onclick]')].some(e => (e.getAttribute('onclick')||'').includes(sourceSub) && e.offsetParent !== null)) act = `<button type="button" class="btn btn-gold es-act" onclick="hwkmClickSource(${JSON.stringify(sourceSub).replace(/"/g,'&quot;')})">${actionLabel}</button>`; }catch(e){}
  }
  return `<div class="es-block"><div class="es-ic">${icon}</div><div class="es-t">${title}</div>${hint ? `<div class="es-h">${hint}</div>` : ""}${act}</div>`;
}
function emptyRowHTML(cols, text, actionLabel, actionFn){
  return `<tr><td colspan="${cols}" class="empty-cell">${text}${emptyActionBtn(actionLabel, actionFn)}</td></tr>`;
}
function errorRowHTML(cols, msg){
  return `<tr><td colspan="${cols}" style="text-align:center;color:var(--red);font-size:12px;padding:14px">تعذّر التحميل: ${msg}</td></tr>`;
}

/* ══════════ RISKS ══════════ */
let risksCache = [];
const RISK_IMPACT_ROW = { "عالٍ": 0, "متوسط": 1, "منخفض": 2 }; // top to bottom in the grid
function riskProbCol(p){ return p==null ? 1 : (p>=67 ? 2 : (p>=34 ? 1 : 0)); } // left→right: low/med/high (LTR grid)
function riskSeverityColor(impact, probability){
  const highImpact = impact === "عالٍ";
  const highProb = (probability||0) >= 67;
  if(highImpact && highProb) return "var(--primary)";
  if(highImpact || highProb) return "var(--gold)";
  if(impact === "منخفض" && (probability||0) < 34) return "var(--teal)";
  return "#8B6F1F";
}


/* ══════════ قائمة «المزيد» في الشريط العلوي + تفضيل الأرقام ══════════ */
function toggleTbMore(ev){
  if(ev){ ev.stopPropagation(); }
  const m = document.getElementById("tbMore"), b = document.getElementById("tbMoreBtn"); if(!m) return;
  const open = m.style.display === "none";
  m.style.display = open ? "block" : "none";
  if(b) b.setAttribute("aria-expanded", open ? "true" : "false");
  if(open){ const first = m.querySelector("button:not([style*='display:none'])"); if(first) try{ first.focus(); }catch(e){} }
}
document.addEventListener("click", function(e){
  const m = document.getElementById("tbMore"); if(!m || m.style.display === "none") return;
  if(!e.target.closest || !e.target.closest("#tbMoreWrap") || e.target.closest("#tbMore button")){ m.style.display = "none"; const b = document.getElementById("tbMoreBtn"); if(b) b.setAttribute("aria-expanded","false"); }
});
document.addEventListener("keydown", function(e){
  if(e.key !== "Escape") return;
  const m = document.getElementById("tbMore"); if(m && m.style.display !== "none"){ m.style.display = "none"; const b = document.getElementById("tbMoreBtn"); if(b){ b.setAttribute("aria-expanded","false"); try{ b.focus(); }catch(x){} } }
});

/* الأرقام: هندية (٠١٢) افتراضيًا كما هي، أو لاتينية (012) بتفضيل يحفظه المستخدم على جهازه.
   نطبّقه مركزيًا على كل toLocale*String ذات اللغة العربية بدل تعديل مئات المواضع. */
function hwkmDigitsLatin(){ try{ return localStorage.getItem("hwkm_digits") === "latn"; }catch(e){ return false; } }
(function(){
  function fix(loc){ return (typeof loc === "string" && /^ar/i.test(loc) && !/-nu-/.test(loc) && hwkmDigitsLatin()) ? loc + (/-u-/.test(loc) ? "-nu-latn" : "-u-nu-latn") : loc; }
  ["toLocaleString","toLocaleDateString","toLocaleTimeString"].forEach(function(k){
    [Date.prototype, Number.prototype].forEach(function(proto){
      const orig = proto[k]; if(typeof orig !== "function") return;
      proto[k] = function(loc){ const a = Array.prototype.slice.call(arguments); a[0] = fix(loc); return orig.apply(this, a); };
    });
  });
})();
function toggleDigitsPref(){
  try{ localStorage.setItem("hwkm_digits", hwkmDigitsLatin() ? "arab" : "latn"); }catch(e){}
  location.reload();
}
function hwkmSyncDigitsLabel(){ const l = document.getElementById("digitsPrefLbl"); if(l) l.textContent = hwkmDigitsLatin() ? "لاتينية (123)" : "هندية (١٢٣)"; }
if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", hwkmSyncDigitsLabel); else hwkmSyncDigitsLabel();
