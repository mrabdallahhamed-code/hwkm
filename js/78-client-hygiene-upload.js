/* ── تسريع: عند فتح لوحة أي شركة تنطلق عشرات الطلبات المتطابقة (قياس حي: 106 طلبات منها risk_requests 9 مرات وpolicies 8 وboard_members 7)،
   فتزدحم قاعدة البيانات ويطول التحميل. هنا: (1) طلبات القراءة (GET) المتطابقة تمامًا والجارية معًا تُدمج في طلب واحد يأخذ جوابه كل من طلبه،
   (2) وجواب القراءة يُعاد لنفس الطلب خلال ثلاث ثوانٍ فقط. الأمان: لا يُدمج ولا يُخزَّن أي طلب كتابة أبدًا، وأي كتابة (من الصفحة أو دالة سيرفر)
   تُفرغ الكل عند بدئها وعند انتهائها، ولا يُخزَّن جواب قراءة بدأت قبل كتابة انتهت بعدها، ولا يُدمج طلب له إلغاء (signal). ── */
const __hwkmInflight = new Map(), __hwkmRecent = new Map();
let __hwkmVer = 0;
const HWKM_READ_TTL = 3000;
function hwkmFetchReset(){ __hwkmVer++; __hwkmInflight.clear(); __hwkmRecent.clear(); }
(function(){
  try{
    const origFetch = window.fetch.bind(window);
    window.__hwkmPending = 0;
    window.__hwkmRawFetch = origFetch;
    window.fetch = function(input, init){
      window.__hwkmPending++;
      const dec = function(){ window.__hwkmPending = Math.max(0, window.__hwkmPending - 1); };
      try{ const pr = origFetch(input, init); pr.then(dec, dec); return pr; }catch(e){ dec(); throw e; }
    };
    const __f2 = window.fetch;
    window.fetch = function(input, init){
      try{
        const method = String((init && init.method) || (input && typeof input !== "string" && input.method) || "GET").toUpperCase();
        const url = typeof input === "string" ? input : (input && input.url) || "";
        if(method !== "GET" && method !== "HEAD" && url.indexOf(SUPABASE_URL) === 0){
          hwkmFetchReset();
          const w = __f2(input, init);
          w.then(hwkmFetchReset, hwkmFetchReset);
          return w;
        }
      }catch(e){}
      return __f2(input, init);
    };
  }catch(e){}
})();
/* حزمة قراءات لوحة الشركة: خلال ثانيتين ونصف من فتح اللوحة، تُجاب قراءات الجداول المعروفة (select=* لشركة المستخدم) من طلب واحد
   لدالة hwkm_company_bundle في القاعدة (تسري عليها صلاحيات المستخدم نفسها). أي فشل ← تُجلب الطلبات بالطريقة المعتادة. أي كتابة تُبطل الحزمة. */
const HWKM_BUNDLE_TABLES = ["meetings","compliance_items","board_members","committees","signing_documents","policies","audit_items","governance_links","board_decisions","permission_items","permission_holders","permission_cells","governance_actions","governance_assessments","board_disclosure_forms","risk_requests","audit_requests","share_transfers","company_join_requests","performance_evaluations","procedures","compliance_assessments"];
let __hwkmBundle = { cid: null, ver: -1, at: 0, p: null };
function hwkmBundleGet(){
  const cid = (typeof currentCompanyId !== "undefined") ? currentCompanyId : null;
  if(!cid) return Promise.resolve(null);
  const b = __hwkmBundle;
  if(b.p && b.cid === cid && b.ver === __hwkmVer && Date.now() - b.at < 3000) return b.p;
  const p = (async function(){
    window.__hwkmPending = (window.__hwkmPending || 0) + 1;
    try{
      const sess = await sb.auth.getSession();
      const tok = sess && sess.data && sess.data.session && sess.data.session.access_token;
      if(!tok) return null;
      const r = await (window.__hwkmRawFetch || fetch)(SUPABASE_URL + "/rest/v1/rpc/hwkm_company_bundle", { method: "POST", headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ p_company: cid, p_tables: HWKM_BUNDLE_TABLES }) });
      if(!r.ok) return null;
      const j = await r.json();
      return (j && typeof j === "object") ? j : null;
    }catch(e){ return null; }
    finally{ window.__hwkmPending = Math.max(0, (window.__hwkmPending || 1) - 1); }
  })();
  __hwkmBundle = { cid: cid, ver: __hwkmVer, at: Date.now(), p: p };
  return p;
}
function hwkmDedupFetch(input, init){
  try{
    const method = String((init && init.method) || (input && typeof input !== "string" && input.method) || "GET").toUpperCase();
    if(method !== "GET" && method !== "HEAD"){
      hwkmFetchReset();
      const w = fetch(input, init);
      w.then(hwkmFetchReset, hwkmFetchReset);
      return w;
    }
    if(method !== "GET" || (init && init.signal)) return fetch(input, init);
    const url = typeof input === "string" ? input : (input && input.url) || String(input);
    const hs = new Headers((init && init.headers) || (input && typeof input !== "string" && input.headers) || {});
    const key = url + "|" + Array.from(hs.entries()).sort(function(a, b){ return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }).map(function(e){ return e[0] + "=" + e[1]; }).join("&");
    const now = Date.now();
    if(now < (window.__hwkmBundleUntil || 0) && !hs.get("prefer") && !hs.get("range") && !/vnd\.pgrst\.object/.test(hs.get("accept") || "")){
      let du = url; try{ du = decodeURIComponent(url); }catch(e){}
      let tname = null, pick = null, filt = null;
      let bm = du.match(/\/rest\/v1\/([a-z_]+)\?select=([^&]+)&company_id=eq\.(\d+)$/);
      if(bm && HWKM_BUNDLE_TABLES.indexOf(bm[1]) >= 0 && Number(bm[3]) === Number(currentCompanyId) && !/[():]/.test(bm[2])){ tname = bm[1]; pick = bm[2]; }
      else {
        bm = du.match(/\/rest\/v1\/permission_cells\?select=([^&]+)&item_id=in\.\(([\d,]+)\)$/);
        if(bm && !/[():]/.test(bm[1])){ tname = "permission_cells"; pick = bm[1]; filt = new Set(bm[2].split(",")); }
      }
      if(tname){
        return hwkmBundleGet().then(function(bundle){
          if(bundle && Array.isArray(bundle[tname])){
            let rows = bundle[tname];
            if(filt) rows = rows.filter(function(r){ return filt.has(String(r.item_id)); });
            if(pick !== "*"){ const cols = pick.split(","); rows = rows.map(function(r){ const o = {}; cols.forEach(function(c){ o[c] = r[c]; }); return o; }); }
            return new Response(JSON.stringify(rows), { status: 200, headers: { "Content-Type": "application/json" } });
          }
          return hwkmDedupFetchPlain(input, init, key);
        });
      }
    }
    return hwkmDedupFetchPlain(input, init, key);
  }catch(e){ return fetch(input, init); }
}
function hwkmDedupFetchPlain(input, init, key){
  try{
    const now = Date.now();
    const rec = __hwkmRecent.get(key);
    if(rec){
      if(now - rec.at < HWKM_READ_TTL) return Promise.resolve(rec.res.clone());
      __hwkmRecent.delete(key);
    }
    let pending = __hwkmInflight.get(key);
    if(!pending){
      const ver = __hwkmVer;
      pending = fetch(input, init);
      __hwkmInflight.set(key, pending);
      pending.then(function(res){
        if(__hwkmInflight.get(key) === pending) __hwkmInflight.delete(key);
        if(ver === __hwkmVer && res && res.ok){
          if(__hwkmRecent.size > 150) __hwkmRecent.clear();
          __hwkmRecent.set(key, { res: res.clone(), at: Date.now() });
        }
      }, function(){ if(__hwkmInflight.get(key) === pending) __hwkmInflight.delete(key); });
    }
    return pending.then(function(res){ return res.clone(); });
  }catch(e){ return fetch(input, init); }
}
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: hwkmDedupFetch } });

/* ── تسريع: سؤال "من هو المستخدم؟" (auth.getUser) رحلة كاملة لخادم المصادقة في كل مرة، والمنصة تسأله عشرات المرات
   (أكثر من مرة أثناء الدخول وحده). ندمج الطلبات المتزامنة في طلب واحد ونحفظ الجواب 4 ثوانٍ فقط،
   ويُمسح فورًا مع أي تغيير للحساب (دخول/خروج/تعديل بيانات/تجديد الجلسة). النتيجة نفسها، بلا انتظار مكرر. ── */
(function(){
  try{
    const au = sb.auth, orig = au.getUser.bind(au);
    let cached = null, cachedAt = 0, inflight = null;
    const clear = function(){ cached = null; cachedAt = 0; inflight = null; };
    au.getUser = function(jwt){
      if(jwt) return orig(jwt);
      if(cached && Date.now() - cachedAt < 4000) return Promise.resolve(cached);
      if(inflight) return inflight;
      const mine = Promise.resolve(orig()).then(function(r){
        if(inflight === mine && r && r.data && r.data.user && !r.error){ cached = r; cachedAt = Date.now(); }
        return r;
      }).finally(function(){ if(inflight === mine) inflight = null; });
      inflight = mine;
      return mine;
    };
    ["updateUser","signOut","signInWithPassword","signInWithOtp","signInWithOAuth","verifyOtp","setSession","refreshSession","signUp","resetPasswordForEmail"].forEach(function(n){
      const f = au[n];
      if(typeof f !== "function") return;
      au[n] = function(){
        clear();
        const p = f.apply(au, arguments);
        try{ Promise.resolve(p).then(clear, clear); }catch(e){}
        return p;
      };
    });
    au.onAuthStateChange(function(){ clear(); });
  }catch(e){ console.warn("getUser cache not installed", e); }
})();

/* ── Input hygiene (defence in depth) ──────────────────────────────────────────────────────────
   Text typed by users is later shown inside HTML. Before anything is written to the database we turn tag-like
   "<x" and the quote characters that could break out of an HTML attribute into harmless look-alike characters.
   Fields that must stay byte-exact (emails, links, keys, signatures, JSON text) are left untouched.
   This is a safety net on top of escaping at display time, not a replacement for it. */
const HYGIENE_SKIP_KEY = /(^|_)(email|url|urls|link|password|token|signature|key|hash|path|file|html|json|data)$|^draft_content$|^national_id$|^phone(_number)?$|^id$|_id$/i;
function hygieneClean(v, key){
  if(typeof v === "string"){
    if(key && HYGIENE_SKIP_KEY.test(key)) return v;
    return v.replace(/<(?=[a-zA-Z\/!?])/g, "\uFF1C").replace(/"/g, "\u201D").replace(/'/g, "\u2019");
  }
  if(Array.isArray(v)) return v.map(x => hygieneClean(x, key));
  if(v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype){
    const o = {}; Object.keys(v).forEach(k => { o[k] = hygieneClean(v[k], k); }); return o;
  }
  return v;
}
(function(){
  const origFrom = sb.from.bind(sb);
  sb.from = function(table){
    const q = origFrom(table);
    ["insert","update","upsert"].forEach(m => {
      if(typeof q[m] === "function"){ const orig = q[m].bind(q); q[m] = function(values, opts){ return orig(hygieneClean(values), opts); }; }
    });
    return q;
  };
})();

/* ══════════ FILE UPLOAD HELPER ══════════ */
async function uploadFile(inputEl, folder){
  const file = inputEl.files && inputEl.files[0];
  if(!file) return null;
  const MAX_SIZE = 50 * 1024 * 1024; // 50MB — current plan's hard limit
  if(file.size > MAX_SIZE){
    alert(`تعذّر الرفع: حجم الملف (${(file.size/1024/1024).toFixed(1)} ميجا) أكبر من الحد المسموح حاليًا (٥٠ ميجا). الرجاء ضغط الملف أو تصغير حجمه والمحاولة مجددًا.`);
    inputEl.value = "";
    return null;
  }
  const safeName = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = (currentCompanyId ? currentCompanyId : "unassigned") + "/" + folder + "/" + safeName;
  const { error } = await sb.storage.from("documents").upload(path, file);
  if(error){ alert("تعذّر رفع الملف: " + error.message); return null; }
  // The bucket is private — store a signed URL (1 year) rather than a public one. Opening a file
  // always mints a fresh one-hour link from its path (see freshDocUrl), so this stored value is
  // only a handle to the file.
  const { data, error: signErr } = await sb.storage.from("documents").createSignedUrl(path, DOC_FILE_STORED_TTL);
  if(signErr || !data){ alert("تعذّر إنشاء رابط آمن للملف: " + (signErr?.message||"")); return null; }
  return data.signedUrl;
}
function downloadBtn(url){
  return url
    ? `<a class="btn-xs primary" href="${hwkmSafeUrl(url)}" target="_blank" rel="noopener"><span class="ico-i ico-inbox"></span>تحميل</a>`
    : `<button class="btn-xs primary" disabled style="opacity:0.5;cursor:not-allowed"><span class="ico-i ico-inbox"></span>لا يوجد ملف</button>`;
}

/* شريط تحميل رفيع عند التنقل بين الصفحات: يظهر فور الضغط ويختفي حين تنتهي الطلبات الجارية (سقف 8 ثوانٍ) */
function hwkmNavBar(){
  try{
    let b = document.getElementById("hwkmNavBar");
    if(!b){ b = document.createElement("div"); b.id = "hwkmNavBar"; b.style.cssText = "position:fixed;top:0;left:0;height:3px;width:0;background:#C9A24B;z-index:99999;transition:width .4s ease,opacity .25s;pointer-events:none;opacity:0"; document.body.appendChild(b); }
    const token = (window.__hwkmNavTok = (window.__hwkmNavTok || 0) + 1);
    b.style.transition = "none"; b.style.width = "0"; b.style.opacity = "1"; void b.offsetWidth;
    b.style.transition = "width .4s ease,opacity .25s"; b.style.width = "70%";
    const t0 = Date.now(); let quiet = 0;
    const iv = setInterval(function(){
      if(token !== window.__hwkmNavTok){ clearInterval(iv); return; }
      quiet = (window.__hwkmPending || 0) === 0 ? quiet + 1 : 0;
      if(quiet >= 3 || Date.now() - t0 > 8000){ clearInterval(iv); b.style.width = "100%"; setTimeout(function(){ if(token === window.__hwkmNavTok) b.style.opacity = "0"; }, 200); }
    }, 80);
  }catch(e){}
}
