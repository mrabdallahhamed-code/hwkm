/* ═══════════════════════════════════════════════════════════════
   «مرآة العميل» في وحدة التطوير وإعادة الهيكلة
   • كل مرحلة وخطوة مشروحة: الغرض، ما نفعله، ما نطلبه منك، المخرج
   • الطلبات (مستندات/قرارات/معلومات): الخبير يطلب، والعميل يردّ، والخبير يراجع
   • شاشة العميل: «مطلوب منك الآن» و«نحن نعمل الآن»
   ═══════════════════════════════════════════════════════════════ */

const DEV_PHASE_GUIDE = {
  "تشخيص": { purpose: "نعرف أين تقف شركتك الآن قبل أي تغيير.", we: "نقرأ مستنداتك ونقابل المعنيين ونفحص بيانات المنصة ونرتّب النواقص.", you: "ترسل المستندات المطلوبة، وتحضر المقابلات، وتؤكد لنا صحة الوقائع.", out: "تقرير تشخيص ولقطة «قبل»." },
  "استراتيجية": { purpose: "نحدد إلى أين تريد الشركة أن تصل، وبأي ترتيب.", we: "نصمّم الوضع المستهدف ونحوّل كل نقص إلى مبادرة لها مسؤول وموعد ومؤشر نجاح.", you: "تعتمد الهدف والأولويات، وتسمّي مسؤولًا لكل مبادرة.", out: "خارطة طريق من مبادرات واضحة." },
  "أدوات الحوكمة": { purpose: "نجهّز شركتك على المنصة لتعمل بالحوكمة يوميًا.", we: "نفعّل الأقسام اللازمة ونعبّئها معكم ونتأكد أنها تعمل.", you: "تزوّدنا بالبيانات (المساهمون، المجلس واللجان، السياسات) أو تعبّئها بعد التدريب.", out: "أقسام معبّأة ومستخدمون جاهزون." },
  "إعادة الهيكلة": { purpose: "ننفّذ التغييرات الفعلية في هيكل الشركة وحوكمتها.", we: "نمشي معك على خطوات القالب، ونجهّز المسودات والقرارات والمستندات.", you: "تقرر وتوافق وتوقّع ما يلزم من الشركاء أو المجلس أو الجمعية.", out: "هيكل معتمد وقرارات موثّقة." },
  "تحويل الكيان": { purpose: "ننقل الشركة إلى الشكل النظامي الجديد المتفق عليه.", we: "ندير الخطوات مع المحامي ونجهّز مستندات الطلب.", you: "تقدّم المركز المالي وقرار الشركاء وتتابع مراسلات الجهات.", out: "كيان جديد وسجلات محدّثة. المسائل النظامية يؤكدها المحامي." },
  "تسليم": { purpose: "نتأكد أن ما بُني يستمر بعد انتهاء عملنا.", we: "نثبّت لقطة «بعد»، ونقارنها بلقطة «قبل»، وندرّب فريقك، ونسلّم خطة متابعة.", you: "يحضر المستخدمون التدريب وتستلم التسليم رسميًا.", out: "تقرير قبل وبعد وخطة متابعة." },
  "مغلق": { purpose: "اكتملت المهمة.", we: "لا شيء مفتوح من جانبنا.", you: "—", out: "ملف مغلق بكل مخرجاته." }
};

/* شرح الخطوات القياسية (يُطابَق بعنوان الخطوة). الخطوات التي يضيفها الخبير يدويًا لا شرح لها */
const DEV_STEP_GUIDE = {
  "تحديد نطاق إعادة الهيكلة وأهدافها": ["حتى نعرف ما الذي نغيّره وما الذي نتركه، ولا نتشعّب.", "ورقة من صفحة: ما الذي سيتغير، وما النتيجة المرجوة."],
  "مراجعة رأس المال وهيكل الملكية": ["لأن كل تغيير في الحوكمة يبدأ بمن يملك ماذا.", "جدول بالملاك وحصصهم يطابق السجلات الرسمية."],
  "معالجة الديون أو تحويلها إلى أسهم إن لزم": ["الديون القائمة قد تعطّل أي هيكلة، فنحدد كيف تُعالج.", "كشف بالديون وموافقات الدائنين إن لزمت. الجانب النظامي يؤكده المحامي."],
  "إعادة تشكيل المجلس واللجان": ["حتى يكون من يقود الشركة مناسبًا لمرحلتها الجديدة.", "قرارات تعيين وقبول أعضاء المجلس واللجان."],
  "اعتماد الهيكل التنظيمي ومصفوفة الصلاحيات": ["ليعرف كل شخص تبعيته وحدود قراره.", "هيكل معتمد وأوصاف وظيفية ومصفوفة صلاحيات."],
  "اعتماد السياسات الأساسية": ["لتكون القواعد مكتوبة ومعتمدة لا شفهية.", "سياسات معتمدة محفوظة على المنصة."],
  "تفعيل أدوات الحوكمة والمخاطر والتدقيق": ["لتستمر الحوكمة بعد انتهاء المشروع.", "خطة تشغيل وأقسام تعمل على المنصة."],
  "تحديد الكيان الحالي والمستهدف ودراسة الجدوى": ["حتى نتأكد أن التحول مفيد قبل أن نبدأ إجراءاته.", "دراسة مختصرة بالأسباب والأثر."],
  "قرار الشركاء أو الجمعية بالتحول": ["التحول لا يبدأ إلا بقرار من صاحب الصلاحية.", "محضر أو قرار معتمد وموقّع."],
  "إعداد المركز المالي وتقييم الأصول والالتزامات": ["لأن الكيان الجديد يبدأ بما للشركة وما عليها.", "مركز مالي أو قوائم مالية معتمدة."],
  "إعداد عقد التأسيس أو النظام الأساس للكيان الجديد": ["هو الوثيقة التي تحكم الكيان الجديد.", "مسودة العقد أو النظام لمراجعة المحامي."],
  "إخطار الدائنين والجهات ذات العلاقة بحسب المتطلبات": ["حتى لا يفاجأ أحد بالتحول.", "إخطارات ومراسلات موثّقة بحسب ما يؤكده المحامي."],
  "تقديم طلب التحول عبر خدمات وزارة التجارة": ["هو الإجراء الرسمي لإتمام التحول.", "مستندات الطلب بحسب نوع التحول."],
  "تحديث السجل التجاري والتراخيص والجهات (الزكاة والتأمينات والبنوك)": ["لتتطابق كل الجهات مع الكيان الجديد.", "سجل محدّث ومخاطبات الجهات."],
  "تحديث سجل المساهمين وإصدار الشهادات": ["ليعكس السجل الملكية بعد التحول.", "سجل مساهمين محدّث."],
  "تحديث الحوكمة (مجلس، لجان، سياسات) للكيان الجديد": ["لتنتقل الحوكمة مع الشركة إلى كيانها الجديد.", "قرارات وسياسات محدّثة."]
};

/* طلبات مقترحة لكل مرحلة: [النوع، العنوان، لماذا نطلبه] */
const DEV_SEED_REQUESTS = {
  "تشخيص": [
    ["مستند", "عقد التأسيس أو النظام الأساس وتعديلاته", "هو المرجع الأول لشكل الشركة وصلاحياتها."],
    ["مستند", "السجل التجاري", "لنتأكد من بيانات الكيان الحالية."],
    ["مستند", "سجل الشركاء أو المساهمين", "لنعرف من يملك ماذا."],
    ["مستند", "آخر قوائم مالية", "لنفهم الوضع المالي الذي نبني عليه."],
    ["مستند", "قرارات الشركاء أو المجلس لآخر سنتين", "لنرى كيف تُتخذ القرارات فعليًا."],
    ["مستند", "الهيكل التنظيمي الحالي والسياسات واللوائح", "لنعرف ما هو موجود قبل أن نضيف."],
    ["مستند", "كشف الديون والالتزامات", "لأن الديون تؤثر على خطة الهيكلة."],
    ["معلومة", "التراخيص وحالة الزكاة والتأمينات", "لنعرف أي التزامات عاجلة."],
    ["معلومة", "أسماء من نقابلهم من الإدارة والشركاء", "لنحدد مواعيد المقابلات."]
  ],
  "استراتيجية": [
    ["قرار", "اعتماد الهدف النهائي للهيكلة", "لأن كل المبادرات تُبنى عليه."],
    ["قرار", "تسمية مسؤول من جهتكم لكل مبادرة", "حتى لا تبقى مبادرة بلا صاحب."],
    ["معلومة", "القيود: الميزانية والوقت المتاح", "لنرتّب المبادرات بما يناسبكم."]
  ],
  "أدوات الحوكمة": [
    ["معلومة", "بيانات المساهمين لإدخالها في السجل", "لتعمل الجمعية والتصويت."],
    ["معلومة", "أسماء أعضاء المجلس واللجان وصفاتهم", "لتشكيل المجلس واللجان على المنصة."],
    ["مستند", "السياسات القائمة لتحميلها", "حتى لا نبدأ من الصفر."]
  ],
  "إعادة الهيكلة": [
    ["قرار", "قرار الشركاء أو الجمعية بخصوص رأس المال وهيكل الملكية", "نبني عليه بقية الخطوات."],
    ["مستند", "موافقات الدائنين إن لزمت", "لمعالجة الديون كما يؤكد المحامي."],
    ["قرار", "اعتماد الهيكل التنظيمي ومصفوفة الصلاحيات", "لتدخل حيّز العمل."]
  ],
  "تحويل الكيان": [
    ["قرار", "قرار الشركاء أو الجمعية بالتحول", "لا يبدأ التحول بدونه."],
    ["مستند", "المركز المالي المعتمد", "مطلوب لطلب التحول."],
    ["مستند", "مراسلات الجهات ذات العلاقة", "لتوثيق الإخطارات."]
  ],
  "تسليم": [
    ["معلومة", "قائمة المستخدمين الذين سيُدرَّبون", "لننظّم جلسة التدريب."],
    ["قرار", "استلام التسليم رسميًا", "لإغلاق الملف."]
  ]
};

const devReqColor = s => ({ "مطلوب": "var(--orange)", "يحتاج استكمال": "var(--red)", "مُرسل": "var(--navy)", "مقبول": "var(--green)", "لا ينطبق": "var(--gray3)" }[s] || "var(--gray3)");
const devReqBadge = s => `<span style="display:inline-block;padding:2px 9px;border-radius:99px;font-size:11px;font-weight:700;color:#fff;background:${devReqColor(s)}">${orgEsc(s)}</span>`;

function devStepGuideHTML(s){
  const g = DEV_STEP_GUIDE[s.title]; if(!g) return "";
  return `<div style="font-size:11px;color:var(--gray3);line-height:1.8;margin-top:3px"><b>لماذا؟</b> ${orgEsc(g[0])}<br><b>المخرج:</b> ${orgEsc(g[1])}</div>`;
}
function devPhaseGuideHTML(phase){
  const g = DEV_PHASE_GUIDE[phase]; if(!g) return "";
  const row = (k, v) => `<div style="font-size:12px;line-height:2"><b>${k}:</b> ${orgEsc(v)}</div>`;
  return `<div style="margin-top:12px;padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--bg,#fafafa)">
    <div style="font-size:12px;font-weight:800;margin-bottom:4px">مرحلة «${orgEsc(phase)}»: ${orgEsc(g.purpose)}</div>
    ${row("ما نفعله نحن", g.we)}${row("ما نطلبه منك", g.you)}${row("المخرج", g.out)}</div>`;
}

/* ───────── جانب الخبير ───────── */
let devReqs = [];
async function devLoadRequests(){
  const r = await sb.from("dev_requests").select("*").eq("engagement_id", devCur).order("id");
  devReqs = r.error ? [] : (r.data || []);
  return r.error ? r.error.message : null;
}
async function devRequestsHTML(e){
  const err = await devLoadRequests();
  if(err) return `<div class="card"><div class="card-body" style="font-size:12px;color:var(--red)">تعذّر تحميل الطلبات: ${orgEsc(err)}</div></div>`;
  const pend = devReqs.filter(r => r.status === "مُرسل").length;
  const rows = devReqs.length ? devReqs.map(r => `<tr>
    <td><b>${orgEsc(r.title)}</b>${r.why ? `<div style="font-size:10.5px;color:var(--gray3)">${orgEsc(r.why)}</div>` : ""}</td>
    <td>${orgEsc(r.kind)}</td><td>${orgEsc(r.phase || "—")}</td><td>${orgEsc(r.due_date || "—")}</td><td>${devReqBadge(r.status)}</td>
    <td style="font-size:11.5px">${r.client_note ? orgEsc(r.client_note) : ""}${r.file_url ? `<div><a class="btn-xs primary" href="${orgEsc(r.file_url)}" target="_blank" rel="noopener">${orgEsc(r.file_name || "المرفق")}</a></div>` : ""}${r.review_note ? `<div style="color:var(--red)">ملاحظتنا: ${orgEsc(r.review_note)}</div>` : ""}</td>
    <td style="white-space:nowrap">${r.status === "مُرسل" ? `<button class="btn-xs primary" onclick="devReqReview(${r.id},'مقبول')">قبول</button> <button class="btn-xs" onclick="devReqReview(${r.id},'يحتاج استكمال')">يحتاج استكمال</button> ` : ""}<button class="btn-xs" onclick="devReqDel(${r.id})">حذف</button></td></tr>`).join("") : emptyRowHTML(7, "لا توجد طلبات بعد. اضغط «إضافة المقترح لمرحلة …».");
  return `<div class="sec-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><span>طلباتنا من العميل${pend ? ` — ${pend} بانتظار مراجعتك` : ""}</span>
    <span><button class="btn btn-ghost" style="font-size:11px" onclick="devReqNew()">+ طلب</button> <button class="btn btn-gold" style="font-size:11px" onclick="devReqSeed()">إضافة المقترح لمرحلة «${orgEsc(e.phase)}»</button></span></div>
    <div style="font-size:11.5px;color:var(--gray3);line-height:1.9;margin-bottom:8px">كل طلب يظهر للعميل في «مطلوب منك الآن» إن كانت باقة التطوير مفعّلة له، ويردّ عليه بملاحظة أو مرفق، ثم تقبله أنت أو تطلب استكماله.</div>
    <div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>الطلب</th><th>النوع</th><th>المرحلة</th><th>الموعد</th><th>الحالة</th><th>ردّ العميل</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
function devReqNew(){
  const e = devEngs.find(x => x.id === devCur); if(!e) return;
  devForm("طلب جديد من العميل", `<div class="row2"><div class="fg"><label>النوع</label><select class="fs" id="dr-kind">${devOptions(["مستند", "قرار", "معلومة"], "مستند")}</select></div><div class="fg"><label>المرحلة</label><select class="fs" id="dr-phase">${devOptions(devPhaseList(e), e.phase)}</select></div></div>
    <div class="fg"><label>المطلوب</label><input class="fi" id="dr-title"/></div><div class="fg"><label>لماذا نطلبه؟ (يراه العميل)</label><input class="fi" id="dr-why"/></div><div class="fg"><label>الموعد (اختياري)</label><input type="date" class="fi" id="dr-due"/></div>`,
  async () => { if(!devv("dr-title")){ alert("اكتب المطلوب"); return false; }
    const { error } = await sb.from("dev_requests").insert([{ engagement_id: devCur, kind: devv("dr-kind"), phase: devv("dr-phase"), title: devv("dr-title"), why: devv("dr-why") || null, due_date: devv("dr-due") || null }]);
    if(error){ alert(error.message); return false; } renderDevDetail(); return true; });
}
async function devReqSeed(){
  const e = devEngs.find(x => x.id === devCur); if(!e) return;
  const seed = DEV_SEED_REQUESTS[e.phase]; if(!seed){ alert("لا طلبات مقترحة لهذه المرحلة."); return; }
  await devLoadRequests();
  const have = new Set(devReqs.map(r => r.title));
  const add = seed.filter(x => !have.has(x[1])).map(x => ({ engagement_id: devCur, kind: x[0], title: x[1], why: x[2], phase: e.phase }));
  if(!add.length){ alert("الطلبات المقترحة لهذه المرحلة مضافة سابقًا."); return; }
  if(!await uiConfirm(`إضافة ${add.length} طلبًا مقترحًا لمرحلة «${e.phase}»؟ يمكنك حذف ما لا يناسب.`)) return;
  const { error } = await sb.from("dev_requests").insert(add);
  if(error){ alert(error.message); return; } renderDevDetail();
}
async function devReqReview(id, status){
  let note = null;
  if(status === "يحتاج استكمال"){ note = prompt("ما الذي ينقص؟ (يراه العميل)"); if(!note) return; }
  const { error } = await sb.from("dev_requests").update({ status, review_note: note }).eq("id", id);
  if(error){ alert(error.message); return; } renderDevDetail();
}
async function devReqDel(id){
  if(!await uiConfirm("حذف هذا الطلب نهائيًا؟")) return;
  const { error } = await sb.from("dev_requests").delete().eq("id", id);
  if(error){ alert(error.message); return; } renderDevDetail();
}

/* ───────── جانب العميل (صفحة التطوير والتحسين بعد التفعيل) ───────── */
async function devMirrorHTML(e, inits, steps){
  const r = await sb.from("dev_requests").select("*").eq("engagement_id", e.id).order("id");
  const reqs = r.error ? [] : (r.data || []);
  const list = devPhaseList(e), cur = list.indexOf(e.phase);
  const stepper = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${list.map((p, i) => `<span style="padding:4px 12px;border-radius:99px;font-size:11.5px;font-weight:700;border:1px solid var(--border);${i === cur ? "background:var(--gold);color:#fff" : i < cur ? "background:var(--green);color:#fff;border-color:var(--green)" : "color:var(--gray3)"}">${i < cur ? "✓ " : ""}${orgEsc(p)}</span>`).join("")}</div>`;
  const todo = reqs.filter(x => x.status === "مطلوب" || x.status === "يحتاج استكمال");
  const waiting = reqs.filter(x => x.status === "مُرسل").length, accepted = reqs.filter(x => x.status === "مقبول").length;
  const todoHTML = todo.length ? todo.map(x => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--border)">
      <div style="flex:1;min-width:220px"><div style="font-size:13px;font-weight:800">${orgEsc(x.title)} <span style="font-size:10.5px;color:var(--gray3);font-weight:600">(${orgEsc(x.kind)})</span> ${x.status === "يحتاج استكمال" ? devReqBadge(x.status) : ""}</div>
      ${x.why ? `<div style="font-size:11.5px;color:var(--gray3);line-height:1.8">لماذا نطلبه: ${orgEsc(x.why)}</div>` : ""}${x.due_date ? `<div style="font-size:11.5px">الموعد: ${orgEsc(x.due_date)}</div>` : ""}${x.review_note ? `<div style="font-size:11.5px;color:var(--red)">ملاحظتنا: ${orgEsc(x.review_note)}</div>` : ""}</div>
      <button class="btn btn-gold" style="font-size:12px" onclick="devClientRespond(${x.id})">ردّ</button></div>`).join("") : `<div style="font-size:12px;color:var(--gray3);padding:8px 0">لا شيء مطلوب منك الآن.</div>`;
  const doing = [...(inits || []).filter(i => i.status === "جارٍ").map(i => `مبادرة: ${i.title}${i.owner ? " — المسؤول: " + i.owner : ""}`), ...(steps || []).filter(s => s.status === "جارية").map(s => `خطوة: ${s.title}`)];
  return `<div class="card" style="margin-bottom:12px"><div class="card-body">
    <div style="font-size:14px;font-weight:900;margin-bottom:8px">رحلتك: أنت الآن في مرحلة «${orgEsc(e.phase)}»</div>${stepper}${devPhaseGuideHTML(e.phase)}</div></div>
    <div class="card" style="margin-bottom:12px"><div class="card-body"><div style="font-size:13px;font-weight:900;margin-bottom:4px">مطلوب منك الآن</div>${todoHTML}
      <div style="font-size:11px;color:var(--gray3);margin-top:8px">${waiting ? waiting + " طلبًا أرسلته وينتظر مراجعتنا. " : ""}${accepted ? accepted + " طلبًا مقبولًا." : ""}</div></div></div>
    <div class="card" style="margin-bottom:12px"><div class="card-body"><div style="font-size:13px;font-weight:900;margin-bottom:4px">نحن نعمل الآن على</div>${doing.length ? doing.map(t => `<div style="font-size:12px;line-height:2">• ${orgEsc(t)}</div>`).join("") : `<div style="font-size:12px;color:var(--gray3)">لا أعمال جارية حاليًا.</div>`}</div></div>`;
}
function devClientRespond(id){
  devForm("ردّك على الطلب", `<div class="fg"><label>ملاحظتك (اختياري)</label><textarea class="fi" id="dc-note" rows="3"></textarea></div>
    <div class="fg"><label>إرفاق ملف (اختياري)</label><input type="file" class="fi" id="dc-file"/></div>
    <label style="font-size:12px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="dc-na"/> هذا الطلب لا ينطبق على شركتنا</label>`,
  async () => {
    const na = document.getElementById("dc-na").checked, note = devv("dc-note"), f = document.getElementById("dc-file").files[0];
    if(!na && !note && !f){ alert("اكتب ملاحظة أو أرفق ملفًا، أو اختر «لا ينطبق»."); return false; }
    let fname = null, furl = null;
    if(f){
      if(f.size > 50 * 1024 * 1024){ alert("الملف أكبر من الحد المسموح (50 ميجا)."); return false; }
      const path = currentCompanyId + "/dev/" + Date.now() + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const up = await sb.storage.from("documents").upload(path, f);
      if(up.error){ alert("تعذّر رفع الملف: " + up.error.message); return false; }
      const sg = await sb.storage.from("documents").createSignedUrl(path, DOC_FILE_STORED_TTL);
      if(sg.error || !sg.data){ alert("تعذّر إنشاء رابط آمن للملف."); return false; }
      fname = f.name; furl = sg.data.signedUrl;
    }
    const { error } = await sb.rpc("dev_request_respond", { p_id: id, p_status: na ? "لا ينطبق" : "مُرسل", p_note: note || null, p_file_name: fname, p_file_url: furl });
    if(error){ alert("تعذّر إرسال الردّ: " + error.message); return false; }
    loadDevSelf(); return true;
  }, "إرسال");
}

/* ───────── التدريب: دليل استخدام كل قسم + قياس الاستخدام ───────── */
/* [أين تجده، الخطوات، علامة الاستخدام الجيد] */
const DEV_USAGE_GUIDE = {
  shareholders: ["سجل المساهمين", "اضغط «إضافة مساهم»، أدخل الاسم وعدد الأسهم، أو استورد الجدول دفعة واحدة.", "مجموع الأسهم المسجّلة يطابق رأس المال."],
  members: ["مجلس الإدارة", "أضف كل عضو بصفته ومدة عضويته وتاريخ التعيين.", "كل أعضاء المجلس الحاليين مسجّلون بصفاتهم."],
  committees: ["اللجان", "أنشئ اللجنة، ثم اختر رئيسها وأعضاءها.", "لكل لجنة رئيس وأعضاء."],
  meetings: ["الاجتماعات", "أنشئ اجتماعًا بموعده وجدول أعماله، وأرسل الدعوات، ثم سجّل الحضور والمحضر.", "كل اجتماع له محضر معتمد."],
  decisions: ["قرارات المجلس", "سجّل كل قرار بمسؤول التنفيذ وموعده، وحدّث حالته.", "لا قرار بلا مسؤول وموعد."],
  policies: ["السياسات", "أنشئ السياسة أو حمّل ملفها، وحدّد نسختها وتاريخ اعتمادها.", "كل سياسة معتمدة لها تاريخ ونسخة."],
  structure: ["الهيكل التنظيمي", "أضف الإدارات والوظائف وحدّد تبعية كل منها.", "كل وظيفة تتبع جهة واضحة."],
  jobs: ["الأوصاف الوظيفية", "اختر الوظيفة واكتب مهامها ومؤهلاتها.", "لكل وظيفة وصف مكتوب."],
  permissions: ["مصفوفة الصلاحيات", "حدّد لكل قرار من يقترح ومن يعتمد وحدود المبلغ.", "لا قرار مالي بلا جهة اعتماد."],
  procedures: ["الإجراءات", "وثّق الإجراء بخطواته ومسؤول كل خطوة.", "الإجراءات الأساسية موثّقة."],
  risks: ["سجل المخاطر", "سجّل الخطر بوصفه واحتماله وأثره وخطة المعالجة.", "لكل خطر مالك وخطة."],
  compliance: ["الالتزام التنظيمي", "راجع البنود، وحدّد حالة كل بند وأرفق دليله.", "كل بند له حالة محدّثة."],
  audit: ["التدقيق الداخلي", "أنشئ طلب تدقيق بنطاقه وموعده، وسجّل الملاحظات والإغلاق.", "كل ملاحظة لها إجراء تصحيحي."],
  assess: ["تقييم فعالية الحوكمة", "افتح التقييم وأجب عن البنود ثم احفظ النتيجة.", "يُجرى التقييم دوريًا."]
};

/* العميل: كيف أغلق كل فجوة مفتوحة (من واقع فجوات شركته) */
async function devTrainingHTML(e){
  const r = await sb.from("dev_gaps").select("component,status").eq("engagement_id", e.id);
  const open = (r.data || []).filter(g => g.status !== "مغلقة");
  if(!open.length) return "";
  const rows = open.map(g => {
    const k = (DEV_CHECKS.find(c => c.comp === g.component) || {}).key, u = k && DEV_USAGE_GUIDE[k];
    return u ? `<div style="padding:8px 0;border-bottom:1px solid var(--border)"><div style="font-size:12.5px;font-weight:800">${orgEsc(g.component)}</div>
      <div style="font-size:12px;line-height:1.9">أين: قسم «${orgEsc(u[0])}» في القائمة الجانبية.<br>الخطوات: ${orgEsc(u[1])}<br>متى تُعدّ مكتملة: ${orgEsc(u[2])}</div></div>` : "";
  }).join("");
  return rows ? `<div class="card" style="margin-bottom:12px"><div class="card-body"><div style="font-size:13px;font-weight:900;margin-bottom:4px">كيف تغلق الفجوات المفتوحة بنفسك</div>${rows}</div></div>` : "";
}

/* الخبير: قياس الاستخدام الفعلي لكل قسم (عدد السجلات وآخر إدخال) */
async function devUsageHTML(e){
  const out = await Promise.all(DEV_CHECKS.map(async c => {
    let n = 0, last = null;
    try {
      const q = await sb.from(c.table).select("created_at", { count: "exact" }).eq("company_id", e.company_id).order("created_at", { ascending: false }).limit(1);
      if(q.error){ const q2 = await sb.from(c.table).select("id", { count: "exact", head: true }).eq("company_id", e.company_id); n = q2.count || 0; }
      else { n = q.count != null ? q.count : (q.data || []).length; last = q.data && q.data[0] && q.data[0].created_at; }
    } catch(x){}
    return { c, n, last };
  }));
  const now = Date.now();
  const rows = out.map(({ c, n, last }) => {
    const days = last ? Math.floor((now - new Date(last).getTime()) / 86400000) : null;
    const st = n === 0 ? ["لم يُستخدم", "var(--red)"] : days != null && days > 30 ? ["متوقف منذ " + days + " يومًا", "var(--orange)"] : ["نشط", "var(--green)"];
    return `<tr><td><b>${orgEsc(c.comp)}</b></td><td style="text-align:center">${n}</td><td>${last ? orgEsc(String(last).slice(0, 10)) : "—"}</td><td><span style="color:${st[1]};font-weight:800">${st[0]}</span></td></tr>`;
  }).join("");
  return `<div class="sec-title">استخدام العميل للمنصة</div><div style="font-size:11.5px;color:var(--gray3);line-height:1.9;margin-bottom:8px">يقيس عدد السجلات التي أدخلها العميل وتاريخ آخر إدخال لكل قسم، ليعرف المستشار أين يحتاج العميل تدريبًا. القياس لعدد الإدخالات فقط وليس لجودتها.</div>
    <div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>القسم</th><th>عدد السجلات</th><th>آخر إدخال</th><th>الحالة</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
