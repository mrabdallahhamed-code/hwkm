/* ── تسريع: عند فتح لوحة أي شركة تنطلق عشرات الطلبات المتطابقة معًا (قياس حي: 106 طلبات منها risk_requests 9 مرات وpolicies 8 وboard_members 7)،
   فتزدحم قاعدة البيانات ويستغرق التحميل ~7 ثوانٍ. هنا نجمع طلبات القراءة (GET) المتطابقة تمامًا والجارية في اللحظة نفسها في طلب واحد
   يُعطى جوابه لكل من طلبه. الأمان: لا يُدمج أي طلب كتابة أبدًا، وأي كتابة تُفرغ القائمة فلا تحصل قراءة بعدها على جواب سابق لها،
   ولا يُدمج طلب له إلغاء (signal). الجواب نفسه والبيانات نفسها، بلا تغيير في سلوك أي صفحة. ── */
const __hwkmInflight = new Map();
function hwkmDedupFetch(input, init){
  try{
    const method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if(method !== "GET"){
      __hwkmInflight.clear();
      const w = fetch(input, init);
      const done = function(){ __hwkmInflight.clear(); };
      w.then(done, done);
      return w;
    }
    if(init && init.signal) return fetch(input, init);
    const url = typeof input === "string" ? input : (input && input.url) || String(input);
    const hs = new Headers((init && init.headers) || (input && typeof input !== "string" && input.headers) || {});
    const key = url + "|" + Array.from(hs.entries()).sort(function(a, b){ return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }).map(function(e){ return e[0] + "=" + e[1]; }).join("&");
    let pending = __hwkmInflight.get(key);
    if(!pending){
      pending = fetch(input, init);
      __hwkmInflight.set(key, pending);
      const rm = function(){ if(__hwkmInflight.get(key) === pending) __hwkmInflight.delete(key); };
      pending.then(rm, rm);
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
    ? `<a class="btn-xs primary" href="${url}" target="_blank" rel="noopener"><span class="ico-i ico-inbox"></span>تحميل</a>`
    : `<button class="btn-xs primary" disabled style="opacity:0.5;cursor:not-allowed"><span class="ico-i ico-inbox"></span>لا يوجد ملف</button>`;
}
