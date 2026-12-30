/* ═══════════════════════════════════════════════════════════════
   وحدة «التطوير وإعادة الهيكلة»
   • الباب الأول (devhub — لمدير المنصة): ملفات تطوير لشركات متعاقد معها: تشخيص ← فجوات ← مبادرات ← هيكلة/تحويل كيان ← تقرير
   • الباب الثاني (devself — لأي شركة): تشخيص آلي من بيانات المنصة نفسها؛ تفاصيل التطوير تُفتح بعد التفعيل
   ═══════════════════════════════════════════════════════════════ */
let devEngs = [], devCur = null, devData = { gaps: [], inits: [], steps: [] }, devTab = "overview", devSave = null;
/* اسم باقة الإضافة (قابل للتغيير من هنا) */
const DEV_ADDON_NAME = "ارتقاء — التطوير وإعادة الهيكلة";
const DEV_PHASES = ["تشخيص", "استراتيجية", "أدوات الحوكمة", "إعادة الهيكلة", "تحويل الكيان", "تسليم", "مغلق"];

/* ما تقيسه المنصة فعلًا: وجود بيانات في كل مكوّن (لا تقدير ولا مقارنة) */
const DEV_CHECKS = [
  { key: "shareholders", comp: "سجل المساهمين", table: "shareholders", page: "shareholders", sev: "عالية", gap: "لا يوجد مساهمون مسجّلون في سجل المساهمين" },
  { key: "members", comp: "مجلس الإدارة", table: "board_members", page: "members", sev: "عالية", gap: "لا يوجد أعضاء مجلس إدارة مسجّلون" },
  { key: "committees", comp: "اللجان", table: "committees", page: "committees", sev: "متوسطة", gap: "لا توجد لجان مشكّلة" },
  { key: "meetings", comp: "الاجتماعات", table: "meetings", page: "meetings", sev: "متوسطة", gap: "لا توجد اجتماعات مسجّلة" },
  { key: "decisions", comp: "قرارات المجلس", table: "board_decisions", page: "decisiontracking", sev: "متوسطة", gap: "لا توجد قرارات مسجّلة لمتابعتها" },
  { key: "policies", comp: "السياسات", table: "policies", page: "governance", sev: "عالية", gap: "لا توجد سياسات معتمدة أو مسجّلة" },
  { key: "structure", comp: "الهيكل التنظيمي", table: "org_structure", page: "structure", sev: "متوسطة", gap: "لا يوجد هيكل تنظيمي مسجّل" },
  { key: "jobs", comp: "الأوصاف الوظيفية", table: "job_descriptions", page: "structure", sev: "منخفضة", gap: "لا توجد أوصاف وظيفية" },
  { key: "permissions", comp: "مصفوفة الصلاحيات", table: "permissions_matrix", page: "permissions", sev: "متوسطة", gap: "لا توجد مصفوفة صلاحيات" },
  { key: "procedures", comp: "الإجراءات", table: "procedures", page: "procedures", sev: "منخفضة", gap: "لا توجد إجراءات موثّقة" },
  { key: "risks", comp: "سجل المخاطر", table: "company_risks", page: "risks", sev: "عالية", gap: "لا يوجد سجل مخاطر", addon: "وحدة إدارة المخاطر" },
  { key: "compliance", comp: "الالتزام التنظيمي", table: "compliance_items", page: "compliance", sev: "عالية", gap: "لا توجد بنود التزام تنظيمي" },
  { key: "audit", comp: "التدقيق الداخلي", table: "audit_requests", page: "audit", sev: "متوسطة", gap: "لا توجد أعمال تدقيق داخلي مسجّلة", addon: "وحدة التدقيق الداخلي" },
  { key: "assess", comp: "تقييم فعالية الحوكمة", table: "governance_assessments", page: "govassess", sev: "متوسطة", gap: "لم يُجرَ تقييم لفعالية الحوكمة" }
];

/* قوالب الخطوات: الخطوات إرشادية وقابلة للتعديل، والمراجع النظامية لا تُملأ إلا بسند رسمي */
const DEV_TEMPLATES = {
  "إعادة الهيكلة": [
    ["تحديد نطاق إعادة الهيكلة وأهدافها", "تقرير التشخيص", "", ""],
    ["مراجعة رأس المال وهيكل الملكية", "سجل المساهمين الحالي", "", "shareholders"],
    ["معالجة الديون أو تحويلها إلى أسهم إن لزم", "كشف الديون وموافقات الدائنين", "", "shareholders"],
    ["إعادة تشكيل المجلس واللجان", "قرارات التعيين وقبول الأعضاء", "", "members"],
    ["اعتماد الهيكل التنظيمي ومصفوفة الصلاحيات", "الهيكل المعتمد والأوصاف الوظيفية", "", "structure"],
    ["اعتماد السياسات الأساسية", "السياسات المعتمدة", "", "governance"],
    ["تفعيل أدوات الحوكمة والمخاطر والتدقيق", "خطة التشغيل", "", "dashboard"]
  ],
  "تحويل الكيان": [
    ["تحديد الكيان الحالي والمستهدف ودراسة الجدوى", "دراسة مختصرة بالأسباب والأثر", "", ""],
    ["قرار الشركاء أو الجمعية بالتحول", "محضر/قرار معتمد", "", "meetings"],
    ["إعداد المركز المالي وتقييم الأصول والالتزامات", "قوائم مالية أو مركز مالي معتمد", "", ""],
    ["إعداد عقد التأسيس أو النظام الأساس للكيان الجديد", "مسودة العقد/النظام", "", ""],
    ["إخطار الدائنين والجهات ذات العلاقة بحسب المتطلبات", "إخطارات ومراسلات", "", ""],
    ["تقديم طلب التحول عبر خدمات وزارة التجارة", "مستندات الطلب بحسب نوع التحول", "خدمات وزارة التجارة الإلكترونية (mc.gov.sa) — يُرجع إلى الخدمة المناسبة لنوع التحول", ""],
    ["تحديث السجل التجاري والتراخيص والجهات (الزكاة والتأمينات والبنوك)", "السجل المحدّث ومخاطبات الجهات", "", ""],
    ["تحديث سجل المساهمين وإصدار الشهادات", "سجل المساهمين المحدّث", "", "shareholders"],
    ["تحديث الحوكمة (مجلس، لجان، سياسات) للكيان الجديد", "قرارات وسياسات محدّثة", "", "governance"]
  ]
};

/* شروط الخروج من كل مرحلة (تحذير لا منع: القرار النهائي لمدير الملف) */
function devRules(phase, e, d){
  const hi = d.gaps.filter(g => g.severity === "عالية" && g.status !== "مغلقة");
  const stepsOf = t => d.steps.filter(x => x.track === t);
  const R = {
    "تشخيص": [
      [e.company_id ? "تثبيت لقطة «قبل»" : "تسجيل الوضع الحالي بفجوة واحدة على الأقل", e.company_id ? !!e.baseline : d.gaps.length > 0],
      ["تسجيل الفجوات (فجوة واحدة على الأقل)", d.gaps.length > 0]
    ],
    "استراتيجية": [
      ["ربط كل فجوة عالية مفتوحة بمبادرة", hi.every(g => g.initiative_id)],
      ["وجود مبادرة واحدة على الأقل لها مسؤول وموعد", d.inits.some(i => i.owner && i.due_date)]
    ],
    "أدوات الحوكمة": [
      ["لا فجوة عالية مفتوحة بلا معالجة (يكفي أن تكون «قيد المعالجة»)", hi.every(g => g.status === "قيد المعالجة")],
      ["بدء مبادرة واحدة على الأقل", d.inits.some(i => i.status === "جارٍ" || i.status === "مكتمل")]
    ],
    "إعادة الهيكلة": [
      ["إنجاز كل خطوات مسار إعادة الهيكلة", stepsOf("إعادة الهيكلة").length > 0 && stepsOf("إعادة الهيكلة").every(x => x.status === "منجزة")]
    ],
    "تحويل الكيان": [
      ["إنجاز كل خطوات مسار تحويل الكيان", stepsOf("تحويل الكيان").length > 0 && stepsOf("تحويل الكيان").every(x => x.status === "منجزة")]
    ],
    "تسليم": [
      [e.company_id ? "تثبيت لقطة «بعد»" : "إغلاق الفجوات المعالَجة", e.company_id ? !!e.final_snapshot : d.gaps.every(g => g.status === "مغلقة")],
      ["كل المبادرات مكتملة أو موقوفة", d.inits.every(i => i.status === "مكتمل" || i.status === "موقوف")]
    ],
    "مغلق": []
  };
  return (R[phase] || []).map(([label, ok]) => ({ label, ok: !!ok }));
}
function devPhaseList(e){ return DEV_PHASES.filter(p => e.entity_conversion || p !== "تحويل الكيان"); }
function devProgress(e, d){
  const list = devPhaseList(e), cur = list.indexOf(e.phase);
  let done = 0, total = 0;
  list.forEach((p, i) => { const r = devRules(p, e, d); total += r.length; done += i < cur ? r.length : r.filter(x => x.ok).length; });
  return total ? Math.round(done / total * 100) : 0;
}
const devFmt = n => (Number(n) || 0).toLocaleString("ar-SA-u-ca-gregory", { maximumFractionDigits: 1 });
const devv = id => { const e = document.getElementById(id); return e ? e.value.trim() : ""; };
const devColor = s => ({ "عالية": "var(--red)", "متوسطة": "var(--orange)", "منخفضة": "var(--gray3)", "مغلقة": "var(--green)", "مكتمل": "var(--green)", "منجزة": "var(--green)", "جارٍ": "var(--navy)", "جارية": "var(--navy)", "قيد المعالجة": "var(--navy)" }[s] || "var(--gray3)");
const devBadge = s => `<span style="display:inline-block;padding:2px 9px;border-radius:99px;font-size:11px;font-weight:700;color:#fff;background:${devColor(s)}">${orgEsc(s)}</span>`;
const devStat = (v, l, c) => `<div style="flex:1;min-width:130px;text-align:center;padding:10px 6px"><div style="font-size:22px;font-weight:900;color:${c || "var(--navy)"}">${v}</div><div style="font-size:11px;color:var(--gray3);margin-top:2px">${l}</div></div>`;
const devOptions = (arr, sel) => arr.map(x => `<option value="${orgEsc(x)}"${x === sel ? " selected" : ""}>${orgEsc(x)}</option>`).join("");
const devWho = async () => { try { const { data } = await sb.auth.getUser(); return (data && data.user && data.user.email) || ""; } catch (e) { return ""; } };

/* نافذة نموذج موحّدة */
function devForm(title, html, onSave, saveLabel){
  document.getElementById("m-dev-title").textContent = title;
  document.getElementById("m-dev-body").innerHTML = html;
  document.getElementById("m-dev-save").textContent = saveLabel || "حفظ";
  devSave = onSave; openM("m-dev");
}
async function devSubmit(){
  const f = devSave; if(!f) return;
  const ok = await f(); if(ok !== false) closeM("m-dev");
}

/* ───────── التشخيص الآلي (يقرأ من أقسام المنصة) ───────── */
async function devCompute(companyId){
  const res = await Promise.all(DEV_CHECKS.map(async c => {
    const r = await sb.from(c.table).select("id", { count: "exact", head: true }).eq("company_id", companyId);
    const n = r.error ? 0 : (r.count != null ? r.count : (r.data || []).length);
    return { ...c, count: n, present: n > 0, err: r.error ? r.error.message : null };
  }));
  const done = res.filter(x => x.present).length;
  return { items: res, done, total: res.length, score: res.length ? Math.round(done / res.length * 100) : 0, at: new Date().toISOString() };
}
const devSnap = d => ({ score: d.score, done: d.done, total: d.total, at: d.at, items: d.items.map(x => ({ key: x.key, comp: x.comp, count: x.count, present: x.present })) });

/* ═════════ الباب الأول: ملفات التطوير (مدير المنصة) ═════════ */
async function loadDevHub(){
  const box = document.getElementById("devhubBody"); if(!box) return;
  const { data, error } = await sb.from("dev_engagements").select("*").order("created_at", { ascending: false });
  if(error){ box.innerHTML = `<div class="card"><div class="card-body">${orgEsc(error.message)}</div></div>`; return; }
  devEngs = data || [];
  if(devCur){ const f = devEngs.find(x => x.id === devCur); if(f){ return renderDevDetail(); } devCur = null; }
  box.innerHTML = `<div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>العميل</th><th>المرحلة</th><th>نوع العمل</th><th>تاريخ البدء</th><th>مرجع التعاقد</th><th>إجراء</th></tr></thead><tbody>${
    devEngs.length ? devEngs.map(e => `<tr><td><b>${orgEsc(e.client_name)}</b></td><td>${devBadge(e.phase)}</td><td>${e.entity_conversion ? "تطوير وهيكلة وتحويل كيان" : "تطوير وإعادة هيكلة"}</td><td>${orgEsc(e.start_date || "—")}</td><td>${orgEsc(e.contract_ref || "—")}</td><td><button class="btn-xs primary" onclick="devOpen(${e.id})">فتح الملف</button></td></tr>`).join("")
    : emptyRowHTML(6, "لا توجد ملفات تطوير بعد.", "+ ملف تطوير جديد", "devNew()")}</tbody></table></div></div>`;
}
async function devNew(){
  const { data: cos } = await sb.from("companies").select("id,name").order("name");
  devForm("ملف تطوير جديد", `
    <div class="row2"><div class="fg"><label>اسم العميل</label><input class="fi" id="dn-name"/></div>
    <div class="fg"><label>الشركة على المنصة (اختياري)</label><select class="fs" id="dn-co"><option value="">— غير مسجّلة على المنصة بعد —</option>${(cos || []).map(c => `<option value="${c.id}">${orgEsc(c.name)}</option>`).join("")}</select></div></div>
    <div class="row2"><div class="fg"><label>مرجع التعاقد</label><input class="fi" id="dn-ref"/></div><div class="fg"><label>تاريخ البدء</label><input type="date" class="fi" id="dn-start"/></div></div>
    <div class="fg"><label>نطاق العمل</label><input class="fi" id="dn-scope"/></div>
    <div class="fg"><label><input type="checkbox" id="dn-conv" onchange="document.getElementById('dn-convbox').style.display=this.checked?'flex':'none'"/> يشمل تحويل الكيان</label></div>
    <div class="row2" id="dn-convbox" style="display:none"><div class="fg"><label>الكيان الحالي</label><input class="fi" id="dn-from"/></div><div class="fg"><label>الكيان المستهدف</label><input class="fi" id="dn-to"/></div></div>`,
  async () => {
    if(!devv("dn-name")){ alert("اكتب اسم العميل"); return false; }
    const conv = document.getElementById("dn-conv").checked;
    const { data, error } = await sb.from("dev_engagements").insert([{ client_name: devv("dn-name"), company_id: devv("dn-co") ? Number(devv("dn-co")) : null, contract_ref: devv("dn-ref") || null, scope: devv("dn-scope") || null, start_date: devv("dn-start") || null, entity_conversion: conv, from_entity: conv ? devv("dn-from") || null : null, to_entity: conv ? devv("dn-to") || null : null, created_by: await devWho() }]).select().single();
    if(error){ alert(error.message); return false; }
    if(conv) await devSeedSteps(data.id, "تحويل الكيان");
    await devSeedSteps(data.id, "إعادة الهيكلة");
    devCur = data.id; devTab = "intake"; await loadDevHub(); return true;
  }, "إنشاء الملف");
}
async function devSeedSteps(engId, track){
  const rows = DEV_TEMPLATES[track].map((s, i) => ({ engagement_id: engId, track, seq: i + 1, title: s[0], docs_required: s[1], legal_ref: s[2] || null, needs_lawyer: track === "تحويل الكيان", link_page: s[3] || null }));
  await sb.from("dev_steps").insert(rows);
}
async function devOpen(id){ devCur = id; devTab = "overview"; await devLoadChildren(); renderDevDetail(); }
function devBack(){ devCur = null; loadDevHub(); }
async function devLoadChildren(){
  const [g, i, s] = await Promise.all([
    sb.from("dev_gaps").select("*").eq("engagement_id", devCur).order("id"),
    sb.from("dev_initiatives").select("*").eq("engagement_id", devCur).order("id"),
    sb.from("dev_steps").select("*").eq("engagement_id", devCur).order("track").order("seq")
  ]);
  devData = { gaps: g.data || [], inits: i.data || [], steps: s.data || [] };
}
function devTabs(){
  return [["overview", "نظرة عامة"], ["intake", "التقرير المبدئي"], ["gaps", "الفجوات"], ["inits", "المبادرات"], ["requests", "الطلبات"], ["usage", "الاستخدام"], ["steps", "الهيكلة والتحويل"], ["report", "التقرير"]]
    .map(([k, l]) => `<button class="btn ${devTab === k ? "btn-gold" : "btn-ghost"}" style="font-size:12px;padding:6px 14px" onclick="devSetTab('${k}')">${l}</button>`).join(" ");
}
async function devSetTab(t){ devTab = t; await devLoadChildren(); renderDevDetail(); }
async function renderDevDetail(){
  const e = devEngs.find(x => x.id === devCur); if(!e){ devBack(); return; }
  if(!devData.gaps.length && !devData.inits.length && !devData.steps.length) await devLoadChildren();
  const box = document.getElementById("devhubBody");
  const openG = devData.gaps.filter(g => g.status !== "مغلقة").length, doneI = devData.inits.filter(i => i.status === "مكتمل").length, doneS = devData.steps.filter(s => s.status === "منجزة").length;
  let unlocked = false;
  if(e.company_id){ const u = await sb.from("dev_unlocks").select("company_id").eq("company_id", e.company_id); unlocked = !!(u.data && u.data.length); }
  const head = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px"><div><button class="btn-xs" onclick="devBack()">← كل الملفات</button> <b style="font-size:15px;margin-right:8px">${orgEsc(e.client_name)}</b> ${devBadge(e.phase)}</div><div style="display:flex;gap:6px;flex-wrap:wrap">${devTabs()}</div></div>`;
  let body = "";
  if(devTab === "overview"){
    body = `<div class="card" style="margin-bottom:12px"><div class="card-body" style="display:flex;flex-wrap:wrap;gap:4px">${devStat(openG, "فجوات مفتوحة", openG ? "var(--orange)" : "var(--green)")}${devStat(devData.inits.length ? doneI + " / " + devData.inits.length : "—", "مبادرات مكتملة")}${devStat(devData.steps.length ? doneS + " / " + devData.steps.length : "—", "خطوات هيكلة منجزة")}</div></div>
    <div class="card" style="margin-bottom:12px"><div class="card-body"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span style="font-size:12px;font-weight:800">مراحل العمل</span><span style="font-size:12px;font-weight:800;color:var(--navy)">التقدّم العام ${devProgress(e, devData)}%</span></div><div style="height:8px;background:var(--border);border-radius:99px;overflow:hidden;margin-bottom:10px"><div style="height:100%;width:${devProgress(e, devData)}%;background:var(--gold)"></div></div><div style="display:flex;gap:6px;flex-wrap:wrap">${devPhaseList(e).map(p => `<button class="btn ${e.phase === p ? "btn-gold" : "btn-ghost"}" style="font-size:11.5px;padding:5px 12px" onclick="devSetPhase('${p}')">${p}</button>`).join("")}</div>
      ${(() => { const r = devRules(e.phase, e, devData); return r.length ? `<div style="margin-top:12px;padding:10px 12px;border:1px solid var(--border);border-radius:8px"><div style="font-size:12px;font-weight:800;margin-bottom:6px">شروط الخروج من مرحلة «${orgEsc(e.phase)}»</div>${r.map(x => `<div style="font-size:12px;line-height:2;color:${x.ok ? "var(--green)" : "var(--red)"}">${x.ok ? "✓" : "✗"} ${orgEsc(x.label)}</div>`).join("")}<div style="font-size:10.5px;color:var(--gray3);margin-top:4px">الشروط تحذيرية: يمكنك الانتقال بقرارك عند عدم استيفائها.</div></div>` : ""; })()}
      ${devPhaseGuideHTML(e.phase)}
      ${e.phase === "أدوات الحوكمة" ? (() => { const need = devData.gaps.filter(g => g.status !== "مغلقة"); return `<div style="margin-top:12px;padding:10px 12px;border:1px dashed var(--border);border-radius:8px"><div style="font-size:12px;font-weight:800;margin-bottom:6px">الأدوات المطلوبة للشركة (من الفجوات المفتوحة)</div>${need.length ? need.map(g => `<div style="font-size:12px;line-height:2">• ${orgEsc(g.component)} ${devBadge(g.severity)}</div>`).join("") : '<div style="font-size:12px;color:var(--gray3)">لا توجد فجوات مفتوحة.</div>'}<div style="font-size:10.5px;color:var(--gray3);margin-top:4px">تفعيل الأقسام للشركة يتم من اشتراكها وباقتها، وهذه القائمة مرجع لك.</div></div>`; })() : ""}
      <div style="font-size:12px;color:var(--gray3);line-height:2;margin-top:12px">النطاق: ${orgEsc(e.scope || "—")} • مرجع التعاقد: ${orgEsc(e.contract_ref || "—")} • البدء: ${orgEsc(e.start_date || "—")}${e.entity_conversion ? ` • التحويل من «${orgEsc(e.from_entity || "—")}» إلى «${orgEsc(e.to_entity || "—")}»` : ""}</div></div></div>
    ${e.company_id ? `<div class="card"><div class="card-body" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span style="font-size:12px">الشركة مرتبطة بالمنصة:</span>
      <button class="btn btn-gold" style="font-size:11.5px" onclick="devSync()">تشغيل/تحديث التشخيص الآلي</button>
      <button class="btn btn-ghost" style="font-size:11.5px" onclick="devSnapshot('baseline')">تثبيت لقطة «قبل»</button>
      <button class="btn btn-ghost" style="font-size:11.5px" onclick="devSnapshot('final_snapshot')">تثبيت لقطة «بعد»</button>
      <button class="btn ${unlocked ? "btn-ghost" : "btn-gold"}" style="font-size:11.5px" onclick="devToggleUnlock(${e.company_id}, ${unlocked})">${unlocked ? "إيقاف باقة التطوير" : "تفعيل باقة التطوير"}</button></div></div>`
      : `<div class="card"><div class="card-body" style="font-size:12px;color:var(--gray3)">الشركة غير مرتبطة بالمنصة بعد، فالتشخيص هنا يدوي. بعد تسجيلها على المنصة يمكن ربط الملف بها لتفعيل التشخيص الآلي.</div></div>`}`;
  } else if(devTab === "intake"){
    const { data: it } = await sb.from("dev_intake").select("*").eq("engagement_id", devCur);
    const map = {}; (it || []).forEach(x => map[x.component] = x);
    const STATES = ["موجود ومكتمل", "موجود جزئيًا", "غير موجود", "لا ينطبق"];
    const sc = devIntakeScore(it || []);
    body = `<div class="sec-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><span>التقرير المبدئي (تعبئة يدوية)</span><span><button class="btn btn-gold" style="font-size:11px" onclick="devIntakeGaps()">إنشاء الفجوات من التقرير</button> <button class="btn btn-ghost" style="font-size:11px" onclick="devIntakeReport()">إصدار التقرير وطباعته</button></span></div>
    <div style="font-size:11.5px;color:var(--gray3);line-height:1.9;margin-bottom:8px">عبّئ حالة كل مكوّن كما تراها في الشركة. ${e.company_id ? "الشركة مرتبطة بالمنصة، فيمكنك أيضًا الاعتماد على التشخيص الآلي." : "الشركة غير مسجّلة على المنصة، فهذا التقرير هو أساس التشخيص."} نسبة الجاهزية الحالية: <b>${sc}%</b> (الموجود المكتمل = 1، الجزئي = نصف، ولا ينطبق يُستثنى).</div>
    <div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>المكوّن</th><th>الحالة</th><th>ملاحظات</th></tr></thead><tbody>${DEV_CHECKS.map(c => { const x = map[c.comp] || {}; return `<tr><td><b>${c.comp}</b>${c.addon ? `<div style="font-size:10.5px;color:var(--gray3)">${c.addon}</div>` : ""}</td><td><select class="fs" style="font-size:11.5px" onchange="devIntakeSet('${c.comp}','state',this.value)">${devOptions(STATES, x.state || "غير موجود")}</select></td><td><input class="fi" style="font-size:11.5px" value="${orgEsc(x.note || "")}" onchange="devIntakeSet('${c.comp}','note',this.value)"/></td></tr>`; }).join("")}</tbody></table></div></div>`;
  } else if(devTab === "usage"){
    body = await devUsageHTML(e);
  } else if(devTab === "requests"){
    body = await devRequestsHTML(e);
  } else if(devTab === "gaps"){
    body = `<div class="sec-title" style="display:flex;justify-content:space-between;align-items:center"><span>سجل الفجوات</span><span><button class="btn btn-ghost" style="font-size:11px" onclick="devGapNew()">+ فجوة</button> ${e.company_id ? `<button class="btn btn-gold" style="font-size:11px" onclick="devSync()">استيراد من التشخيص الآلي</button>` : ""}</span></div>
    <div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>المكوّن</th><th>الفجوة</th><th>الأولوية</th><th>المصدر</th><th>الحالة</th><th>المبادرة</th><th></th></tr></thead><tbody>${
      devData.gaps.length ? devData.gaps.map(g => `<tr><td>${orgEsc(g.component)}</td><td>${orgEsc(g.title)}${g.evidence ? `<div style="font-size:10.5px;color:var(--gray3)">${orgEsc(g.evidence)}</div>` : ""}</td><td>${devBadge(g.severity)}</td><td>${orgEsc(g.source)}</td>
      <td><select class="fs" style="font-size:11px" onchange="devGapStatus(${g.id}, this.value)">${devOptions(["مفتوحة", "قيد المعالجة", "مغلقة"], g.status)}</select></td>
      <td><select class="fs" style="font-size:11px" onchange="devGapInit(${g.id}, this.value)"><option value="">—</option>${devData.inits.map(i => `<option value="${i.id}"${g.initiative_id === i.id ? " selected" : ""}>${orgEsc(i.title.slice(0, 28))}</option>`).join("")}</select></td>
      <td><button class="btn-xs" onclick="devDel('dev_gaps',${g.id})">حذف</button></td></tr>`).join("") : emptyRowHTML(7, "لا توجد فجوات بعد.")}</tbody></table></div></div>`;
  } else if(devTab === "inits"){
    body = `<div class="sec-title" style="display:flex;justify-content:space-between;align-items:center"><span>المبادرات وخارطة الطريق</span><button class="btn btn-gold" style="font-size:11px" onclick="devInitNew()">+ مبادرة</button></div>
    <div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>المبادرة</th><th>المسؤول</th><th>الموعد</th><th>مؤشر النجاح</th><th>الأولوية</th><th>الحالة</th><th>القرار</th><th></th></tr></thead><tbody>${
      devData.inits.length ? [...devData.inits].sort((a, b) => ({ "عالية": 0, "متوسطة": 1, "منخفضة": 2 }[a.priority] - { "عالية": 0, "متوسطة": 1, "منخفضة": 2 }[b.priority])).map(i => {
        const late = i.due_date && i.status !== "مكتمل" && i.due_date < new Date().toISOString().slice(0, 10);
        return `<tr><td><b>${orgEsc(i.title)}</b></td><td>${orgEsc(i.owner || "—")}</td><td style="${late ? "color:var(--red);font-weight:700" : ""}">${orgEsc(i.due_date || "—")}${late ? " (متأخرة)" : ""}</td><td>${orgEsc(i.kpi || "—")}</td><td>${devBadge(i.priority)}</td>
        <td><select class="fs" style="font-size:11px" onchange="devInitStatus(${i.id}, this.value)">${devOptions(["مخطط", "جارٍ", "مكتمل", "موقوف"], i.status)}</select></td>
        <td>${i.decision_needed ? (i.decision_ref ? orgEsc(i.decision_ref) : `<button class="btn-xs primary" onclick="devToBoard(${i.id})">رفع لأقرب اجتماع مجلس</button>`) : "—"}</td>
        <td><button class="btn-xs" onclick="devDel('dev_initiatives',${i.id})">حذف</button></td></tr>`; }).join("") : emptyRowHTML(8, "لا توجد مبادرات بعد.", "+ مبادرة", "devInitNew()")}</tbody></table></div></div>`;
  } else if(devTab === "steps"){
    const tracks = ["إعادة الهيكلة", ...(e.entity_conversion ? ["تحويل الكيان"] : [])];
    body = tracks.map(t => `<div class="sec-title" style="display:flex;justify-content:space-between;align-items:center"><span>${t}</span><button class="btn btn-ghost" style="font-size:11px" onclick="devStepNew('${t}')">+ خطوة</button></div>
    ${t === "تحويل الكيان" ? `<div style="font-size:11.5px;color:var(--gray3);line-height:1.9;margin-bottom:8px;padding:8px 12px;border:1px dashed var(--border);border-radius:8px">هذه الخطوات إرشادية عامة. المرجع النظامي لا يُكتب إلا بسند رسمي، وكل خطوة عليها علامة «تأكيد المحامي» حتى يراجعها المستشار القانوني.</div>` : ""}
    <div class="card" style="margin-bottom:14px"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>#</th><th>الخطوة</th><th>المستندات المطلوبة</th><th>المرجع النظامي</th><th>الموعد</th><th>الحالة</th><th></th></tr></thead><tbody>${
      devData.steps.filter(s => s.track === t).map(s => `<tr><td>${s.seq}</td><td>${orgEsc(s.title)}${devStepGuideHTML(s)}</td><td style="font-size:11.5px">${orgEsc(s.docs_required || "—")}</td>
      <td style="font-size:11px">${s.legal_ref ? orgEsc(s.legal_ref) : "—"}${s.needs_lawyer ? `<div><span style="color:var(--orange);font-weight:700">بحاجة تأكيد المحامي</span></div>` : ""}</td>
      <td><input type="date" class="fi" style="font-size:11px" value="${orgEsc(s.due_date || "")}" onchange="devStepField(${s.id},'due_date',this.value)"/></td>
      <td><select class="fs" style="font-size:11px" onchange="devStepField(${s.id},'status',this.value)">${devOptions(["لم تبدأ", "جارية", "منجزة"], s.status)}</select></td>
      <td><button class="btn-xs" onclick="devDel('dev_steps',${s.id})">حذف</button></td></tr>`).join("") || emptyRowHTML(7, "لا توجد خطوات.")}</tbody></table></div></div>`).join("");
  } else {
    const b = e.baseline, f = e.final_snapshot;
    body = `<div class="sec-title">تقرير قبل وبعد</div>` + ((b || f) ? `<div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>المكوّن</th><th>قبل</th><th>بعد</th></tr></thead><tbody>${
      DEV_CHECKS.map(c => { const x = b && b.items.find(i => i.key === c.key), y = f && f.items.find(i => i.key === c.key); const cell = v => v ? (v.present ? `<span style="color:var(--green);font-weight:700">موجود (${v.count})</span>` : `<span style="color:var(--red);font-weight:700">غير موجود</span>`) : "—"; return `<tr><td>${c.comp}</td><td>${cell(x)}</td><td>${cell(y)}</td></tr>`; }).join("")}
      <tr style="font-weight:800"><td>نسبة المكوّنات المكتملة</td><td>${b ? b.score + "%" : "—"}</td><td>${f ? f.score + "%" : "—"}</td></tr></tbody></table></div></div>
      <div style="font-size:11px;color:var(--gray3);margin-top:8px">الأرقام تقيس وجود بيانات في أقسام المنصة فقط، ولا تقيّم جودتها. ${b ? "لقطة «قبل»: " + orgEsc(String(b.at).slice(0, 10)) + ". " : ""}${f ? "لقطة «بعد»: " + orgEsc(String(f.at).slice(0, 10)) + "." : ""}</div>`
      : `<div class="card"><div class="card-body" style="font-size:12px;color:var(--gray3)">ثبّت لقطة «قبل» من تبويب «نظرة عامة» عند البدء، ثم لقطة «بعد» عند التسليم، ليظهر التقرير هنا.</div></div>`);
  }
  box.innerHTML = head + body;
}
async function devSetPhase(p){
  const e = devEngs.find(x => x.id === devCur); if(!e) return;
  const list = devPhaseList(e), from = list.indexOf(e.phase), to = list.indexOf(p);
  if(to > from){
    const unmet = [];
    for(let i = from; i < to; i++) devRules(list[i], e, devData).filter(r => !r.ok).forEach(r => unmet.push(`• ${list[i]}: ${r.label}`));
    if(unmet.length && !await uiConfirm("لم تُستوفَ شروط الخروج التالية:\n" + unmet.join("\n") + "\n\nهل تنتقل إلى «" + p + "» رغم ذلك؟")) return;
  }
  const { error } = await sb.from("dev_engagements").update({ phase: p }).eq("id", devCur);
  if(error){ alert(error.message); return; } await loadDevHub();
}
async function devSnapshot(field){
  const e = devEngs.find(x => x.id === devCur); if(!e || !e.company_id) return;
  const d = await devCompute(e.company_id);
  if(!await uiConfirm(`تثبيت اللقطة (${field === "baseline" ? "قبل" : "بعد"}): ${d.done} من ${d.total} مكوّنات موجودة (${d.score}%). متابعة؟`)) return;
  const { error } = await sb.from("dev_engagements").update({ [field]: devSnap(d) }).eq("id", devCur);
  if(error){ alert(error.message); return; } await loadDevHub();
}
/* استيراد الفجوات من التشخيص الآلي + إغلاق ما عولج تلقائيًا */
async function devSync(){
  const e = devEngs.find(x => x.id === devCur); if(!e || !e.company_id) return;
  const d = await devCompute(e.company_id);
  const { data: cur } = await sb.from("dev_gaps").select("*").eq("engagement_id", devCur).eq("source", "آلي");
  let added = 0, closed = 0, reopened = 0;
  for(const c of d.items){
    const g = (cur || []).find(x => x.component === c.comp);
    if(!c.present){
      if(!g){ const r = await sb.from("dev_gaps").insert([{ engagement_id: devCur, source: "آلي", status: "مفتوحة", component: c.comp, title: c.gap, severity: c.sev, evidence: "فحص آلي لبيانات المنصة: لا توجد سجلات", target_page: c.page }]); if(!r.error) added++; }
      else if(g.status === "مغلقة"){ await sb.from("dev_gaps").update({ status: "مفتوحة", closed_at: null }).eq("id", g.id); reopened++; }
    } else if(g && g.status !== "مغلقة"){ await sb.from("dev_gaps").update({ status: "مغلقة", closed_at: new Date().toISOString() }).eq("id", g.id); closed++; }
  }
  alert(`اكتمل التشخيص: ${d.done} من ${d.total} مكوّنات موجودة (${d.score}%). أُضيفت ${added} فجوة، وأُغلقت ${closed} تلقائيًا${reopened ? "، وأُعيد فتح " + reopened : ""}.`);
  await devLoadChildren(); renderDevDetail();
}
async function devToggleUnlock(companyId, isOn){
  if(isOn){ if(!await uiConfirm("إيقاف الباقة؟ ستعود الشركة لرؤية الأرقام العامة فقط.")) return; const { error } = await sb.from("dev_unlocks").delete().eq("company_id", companyId); if(error){ alert(error.message); return; } renderDevDetail(); return; }
  devForm("تفعيل باقة «" + DEV_ADDON_NAME + "»", `<div style="font-size:11.5px;color:var(--gray3);line-height:1.9;margin-bottom:8px">باقة مستقلة تُضاف إلى باقة الشركة الأساسية (ذاتي أو مدار أو شريك). تفاصيل السعر من تحديدك، وتُحفظ هنا للمرجع.</div>
    <div class="row2"><div class="fg"><label>السعر (ريال)</label><input type="number" min="0" step="0.01" class="fi" id="du-price"/></div><div class="fg"><label>نوع الفوترة</label><select class="fs" id="du-cycle">${devOptions(["مشروع (دفعة واحدة)", "شهري", "سنوي"], "مشروع (دفعة واحدة)")}</select></div></div>
    <div class="row2"><div class="fg"><label>تاريخ البدء</label><input type="date" class="fi" id="du-start" value="${new Date().toISOString().slice(0, 10)}"/></div><div class="fg"><label>تاريخ الانتهاء (اختياري)</label><input type="date" class="fi" id="du-end"/></div></div>`,
  async () => {
    const { error } = await sb.from("dev_unlocks").upsert([{ company_id: companyId, unlocked_by: await devWho(), price: devv("du-price") ? Number(devv("du-price")) : null, billing_cycle: devv("du-cycle"), starts_at: devv("du-start") || null, ends_at: devv("du-end") || null }]);
    if(error){ alert(error.message); return false; } renderDevDetail(); return true;
  }, "تفعيل الباقة");
}
const devIntakeScore = rows => { const r = rows.filter(x => x.state !== "لا ينطبق"); const known = DEV_CHECKS.filter(c => { const x = rows.find(y => y.component === c.comp); return !x || x.state !== "لا ينطبق"; }); if(!known.length) return 0; const pts = known.reduce((a, c) => { const x = rows.find(y => y.component === c.comp); return a + (x ? (x.state === "موجود ومكتمل" ? 1 : x.state === "موجود جزئيًا" ? 0.5 : 0) : 0); }, 0); return Math.round(pts / known.length * 100); };
async function devIntakeSet(comp, field, val){
  const { data: ex } = await sb.from("dev_intake").select("*").eq("engagement_id", devCur).eq("component", comp);
  const row = (ex && ex[0]) ? { ...ex[0] } : { engagement_id: devCur, component: comp, state: "غير موجود", note: null };
  row[field] = val || null; if(field === "state") row.state = val; row.updated_at = new Date().toISOString();
  const r = (ex && ex[0]) ? await sb.from("dev_intake").update({ state: row.state, note: row.note, updated_at: row.updated_at }).eq("id", ex[0].id) : await sb.from("dev_intake").insert([{ engagement_id: devCur, component: comp, state: row.state, note: row.note }]);
  if(r.error){ alert(r.error.message); return; }
  if(field === "state") renderDevDetail();
}
/* الفجوات من التقرير: «غير موجود» عالية الأولوية بحسب المكوّن، و«جزئي» تُخفَّض درجة */
async function devIntakeGaps(){
  const { data: it } = await sb.from("dev_intake").select("*").eq("engagement_id", devCur);
  const { data: cur } = await sb.from("dev_gaps").select("*").eq("engagement_id", devCur);
  let added = 0;
  for(const c of DEV_CHECKS){
    const x = (it || []).find(y => y.component === c.comp); if(!x || (x.state !== "غير موجود" && x.state !== "موجود جزئيًا")) continue;
    if((cur || []).some(g => g.component === c.comp && g.evidence && g.evidence.startsWith("التقرير المبدئي"))) continue;
    const partial = x.state === "موجود جزئيًا", sev = partial ? (c.sev === "عالية" ? "متوسطة" : "منخفضة") : c.sev;
    const r = await sb.from("dev_gaps").insert([{ engagement_id: devCur, source: "يدوي", status: "مفتوحة", component: c.comp, title: partial ? c.comp + ": موجود جزئيًا ويحتاج استكمالًا" : c.gap, severity: sev, evidence: "التقرير المبدئي" + (x.note ? ": " + x.note : ""), target_page: c.page }]);
    if(!r.error) added++;
  }
  alert(added ? `أُضيفت ${added} فجوة من التقرير.` : "لا فجوات جديدة: إما مضافة سابقًا أو أن كل المكوّنات مكتملة.");
  await devLoadChildren(); renderDevDetail();
}
async function devIntakeReport(){
  const e = devEngs.find(x => x.id === devCur); if(!e) return;
  const { data: it } = await sb.from("dev_intake").select("*").eq("engagement_id", devCur);
  const rows = DEV_CHECKS.map(c => { const x = (it || []).find(y => y.component === c.comp); return { c, state: x ? x.state : "غير موجود", note: x ? x.note : "" }; });
  const need = rows.filter(r => r.state === "غير موجود" || r.state === "موجود جزئيًا");
  const sc = devIntakeScore(it || []), today = new Date().toISOString().slice(0, 10);
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير التشخيص المبدئي — ${orgEsc(e.client_name)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:28px;color:#14213d;line-height:1.9}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px;border-bottom:2px solid #c9a24b;padding-bottom:4px}table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{border:1px solid #d8d2c4;padding:6px 8px;text-align:right}th{background:#f4efe2}.s{font-size:30px;font-weight:900}small{color:#666}</style></head><body>
    <h1>تقرير التشخيص المبدئي</h1><small>${orgEsc(e.client_name)} • ${today}</small>
    <h2>الجاهزية العامة</h2><div class="s">${sc}%</div><small>الموجود المكتمل = 1، والجزئي = نصف، ولا ينطبق مستثنى. التقرير مبني على تعبئة يدوية من الفريق.</small>
    <h2>حالة المكوّنات</h2><table><thead><tr><th>المكوّن</th><th>الحالة</th><th>ملاحظات</th></tr></thead><tbody>${rows.map(r => `<tr><td>${orgEsc(r.c.comp)}</td><td>${orgEsc(r.state)}</td><td>${orgEsc(r.note || "")}</td></tr>`).join("")}</tbody></table>
    <h2>الأدوات والأعمال المطلوبة</h2>${need.length ? `<table><thead><tr><th>المطلوب</th><th>الأولوية</th><th>الأداة في المنصة</th></tr></thead><tbody>${need.map(r => `<tr><td>${orgEsc(r.state === "موجود جزئيًا" ? "استكمال " + r.c.comp : "إنشاء " + r.c.comp)}</td><td>${orgEsc(r.state === "موجود جزئيًا" ? (r.c.sev === "عالية" ? "متوسطة" : "منخفضة") : r.c.sev)}</td><td>قسم «${orgEsc(r.c.comp)}»${r.c.addon ? " — يتطلب " + orgEsc(r.c.addon) : ""}</td></tr>`).join("")}</tbody></table>` : "<p>لا توجد أعمال مطلوبة بحسب التقرير.</p>"}
    <h2>خطوة تالية مقترحة</h2><p>اعتماد الفجوات وتحويلها إلى مبادرات بمسؤول وموعد ومؤشر نجاح، ثم البدء بالفجوات عالية الأولوية.</p></body></html>`;
  const w = window.open("", "_blank"); if(!w){ alert("اسمح بالنوافذ المنبثقة لعرض التقرير."); return; }
  w.document.write(html); w.document.close(); setTimeout(() => { try { w.print(); } catch (x) {} }, 400);
}
function devGapNew(){
  devForm("فجوة جديدة", `<div class="row2"><div class="fg"><label>المكوّن</label><input class="fi" id="dg-comp"/></div><div class="fg"><label>الأولوية</label><select class="fs" id="dg-sev">${devOptions(["عالية", "متوسطة", "منخفضة"], "متوسطة")}</select></div></div><div class="fg"><label>وصف الفجوة</label><input class="fi" id="dg-title"/></div><div class="fg"><label>الدليل أو المصدر</label><input class="fi" id="dg-ev"/></div>`,
  async () => { if(!devv("dg-comp") || !devv("dg-title")){ alert("اكتب المكوّن ووصف الفجوة"); return false; }
    const { error } = await sb.from("dev_gaps").insert([{ engagement_id: devCur, source: "يدوي", component: devv("dg-comp"), title: devv("dg-title"), severity: devv("dg-sev"), evidence: devv("dg-ev") || null }]);
    if(error){ alert(error.message); return false; } await devLoadChildren(); renderDevDetail(); return true; });
}
async function devGapStatus(id, v){ const { error } = await sb.from("dev_gaps").update({ status: v, closed_at: v === "مغلقة" ? new Date().toISOString() : null }).eq("id", id); if(error) alert(error.message); await devLoadChildren(); renderDevDetail(); }
async function devGapInit(id, v){ const { error } = await sb.from("dev_gaps").update({ initiative_id: v ? Number(v) : null }).eq("id", id); if(error) alert(error.message); await devLoadChildren(); }
function devInitNew(){
  devForm("مبادرة جديدة", `<div class="fg"><label>عنوان المبادرة</label><input class="fi" id="di-title"/></div><div class="row2"><div class="fg"><label>المسؤول</label><input class="fi" id="di-owner"/></div><div class="fg"><label>الموعد</label><input type="date" class="fi" id="di-due"/></div></div><div class="row2"><div class="fg"><label>مؤشر النجاح</label><input class="fi" id="di-kpi"/></div><div class="fg"><label>الأولوية</label><select class="fs" id="di-pri">${devOptions(["عالية", "متوسطة", "منخفضة"], "متوسطة")}</select></div></div><div class="fg"><label><input type="checkbox" id="di-dec"/> تحتاج قرارًا من المجلس أو الجمعية</label></div>`,
  async () => { if(!devv("di-title")){ alert("اكتب عنوان المبادرة"); return false; }
    const { error } = await sb.from("dev_initiatives").insert([{ engagement_id: devCur, title: devv("di-title"), owner: devv("di-owner") || null, due_date: devv("di-due") || null, kpi: devv("di-kpi") || null, priority: devv("di-pri"), decision_needed: document.getElementById("di-dec").checked }]);
    if(error){ alert(error.message); return false; } await devLoadChildren(); renderDevDetail(); return true; });
}
async function devInitStatus(id, v){ const { error } = await sb.from("dev_initiatives").update({ status: v }).eq("id", id); if(error) alert(error.message); await devLoadChildren(); renderDevDetail(); }
/* رفع مبادرة تحتاج قرارًا إلى أقرب اجتماع مجلس (بنفس آلية التوزيعات ورأس المال) */
async function devToBoard(id){
  const e = devEngs.find(x => x.id === devCur), i = devData.inits.find(x => x.id === id); if(!e || !i) return;
  if(!e.company_id || e.company_id !== currentCompanyId){ alert("لرفع القرار للمجلس: اختر هذه الشركة من قائمة الشركات أولًا ثم افتح الملف من داخلها."); return; }
  const m = await pfNearest(PF_BOARD_TYPES, 0);
  if(!m){ alert("لا يوجد اجتماع مجلس قادم. أنشئ اجتماعًا من صفحة الاجتماعات ثم أعد المحاولة."); return; }
  if(typeof minutesIsLocked === "function" && await minutesIsLocked(m.id)){ alert("بدأ التوقيع على محضر أقرب اجتماع فلا يمكن إضافة بند إليه."); return; }
  const text = "اعتماد مبادرة تطوير: " + i.title;
  if(!await uiConfirm(`سيُضاف البند إلى «${m.title || m.meeting_type}» بتاريخ ${m.meeting_date}. متابعة؟`)) return;
  const { data: ex } = await sb.from("vote_topics").select("id").eq("meeting_id", m.id);
  const t = await sb.from("vote_topics").insert([{ meeting_id: m.id, topic_text: text, sort_order: (ex || []).length, company_id: currentCompanyId }]);
  if(t.error){ alert("تعذّر إضافة البند: " + t.error.message); return; }
  const dec = await sb.from("board_decisions").insert([{ meeting_id: m.id, decision_text: text, company_id: currentCompanyId }]);
  if(dec.error){ alert("أُضيف البند لكن تعذّر إنشاء القرار القابل للتصويت: " + dec.error.message); }
  await sb.from("dev_initiatives").update({ decision_ref: `رُفعت لاجتماع ${m.meeting_date}` }).eq("id", id);
  await devLoadChildren(); renderDevDetail();
}
function devStepNew(track){
  devForm("خطوة جديدة — " + track, `<div class="fg"><label>الخطوة</label><input class="fi" id="ds-title"/></div><div class="fg"><label>المستندات المطلوبة</label><input class="fi" id="ds-docs"/></div><div class="fg"><label>المرجع النظامي (لا يُكتب إلا بسند رسمي)</label><input class="fi" id="ds-ref"/></div>`,
  async () => { if(!devv("ds-title")){ alert("اكتب الخطوة"); return false; }
    const seq = devData.steps.filter(s => s.track === track).length + 1;
    const { error } = await sb.from("dev_steps").insert([{ engagement_id: devCur, track, seq, title: devv("ds-title"), docs_required: devv("ds-docs") || null, legal_ref: devv("ds-ref") || null, needs_lawyer: !devv("ds-ref") }]);
    if(error){ alert(error.message); return false; } await devLoadChildren(); renderDevDetail(); return true; });
}
async function devStepField(id, f, v){ const { error } = await sb.from("dev_steps").update({ [f]: v || null }).eq("id", id); if(error) alert(error.message); await devLoadChildren(); if(f === "status") renderDevDetail(); }
async function devDel(table, id){
  if(!["dev_gaps", "dev_initiatives", "dev_steps"].includes(table)) return;
  if(!await uiConfirm("حذف هذا السجل نهائيًا؟")) return;
  const { error } = await sb.from(table).delete().eq("id", id); if(error){ alert(error.message); return; }
  await devLoadChildren(); renderDevDetail();
}

/* ═════════ الباب الثاني: التشخيص الآلي لأي شركة ═════════ */
async function loadDevSelf(){
  const box = document.getElementById("devselfBody"); if(!box) return;
  box.innerHTML = '<div class="card"><div class="card-body" style="font-size:12px;color:var(--gray3)">جارِ التشخيص...</div></div>';
  const d = await devCompute(currentCompanyId);
  const u = await sb.from("dev_unlocks").select("*").eq("company_id", currentCompanyId);
  const ul = (u.data && u.data[0]) || null, unlocked = !!ul, missing = d.total - d.done;
  const ring = `<div style="text-align:center"><div style="font-size:38px;font-weight:900;color:${d.score >= 80 ? "var(--green)" : d.score >= 50 ? "var(--orange)" : "var(--red)"}">${d.score}%</div><div style="font-size:11px;color:var(--gray3)">المكوّنات المكتملة في المنصة</div></div>`;
  let html = `<div class="card" style="margin-bottom:14px"><div class="card-body" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">${ring}${devStat(d.done + " / " + d.total, "مكوّنات فيها بيانات")}${devStat(missing, "فجوات ظاهرة", missing ? "var(--orange)" : "var(--green)")}</div>
    <div style="font-size:10.5px;color:var(--gray3);padding:0 16px 12px">يقيس هذا التشخيص وجود بيانات في أقسام المنصة فقط، ولا يقيّم جودتها.</div></div>`;
  let compHtml = "";
  if(!unlocked){
    html += `<div class="card"><div class="card-body" style="text-align:center;padding:26px 16px"><div style="font-size:14px;font-weight:800;margin-bottom:8px">${missing ? `هناك ${missing} ${missing > 2 && missing < 11 ? "فجوات" : "فجوة"} يمكن معالجتها` : "بياناتك مكتملة في كل المكوّنات المقاسة"}</div>
      <div style="font-size:12px;color:var(--gray3);line-height:1.9;margin-bottom:14px">تفاصيل الفجوات وخارطة الطريق وأدوات التطوير وإعادة الهيكلة تُفتح لشركتك بتفعيل باقة «${DEV_ADDON_NAME}» كإضافة إلى باقتك الحالية.</div>
      <a class="btn btn-gold" style="text-decoration:none;display:inline-block" href="mailto:info@hwkm.net?subject=${encodeURIComponent("طلب خدمة التطوير وإعادة الهيكلة")}&body=${encodeURIComponent("أرغب في فتح خدمة التطوير وإعادة الهيكلة لشركتي. نسبة المكوّنات المكتملة الحالية: " + d.score + "%")}">اطلب التطوير</a></div></div>`;
  } else {
    html += `<div style="font-size:12px;margin-bottom:10px;padding:8px 12px;border:1px solid var(--border);border-radius:8px">باقتك الإضافية: <b>${DEV_ADDON_NAME}</b>${ul.starts_at ? " • بدأت " + orgEsc(ul.starts_at) : ""}${ul.ends_at ? " • تنتهي " + orgEsc(ul.ends_at) : ""}</div>`;
    compHtml += `<div class="sec-title">المكوّنات والفجوات</div><div class="card" style="margin-bottom:14px"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>المكوّن</th><th>الحالة</th><th>السجلات</th><th>الأولوية</th><th></th></tr></thead><tbody>${
      d.items.map(c => `<tr><td>${c.comp}</td><td>${c.present ? devBadge("مكتمل").replace("مكتمل", "موجود") : '<span style="color:var(--red);font-weight:700">غير موجود</span>'}</td><td>${c.count}</td><td>${c.present ? "—" : devBadge(c.sev)}</td><td><button class="btn-xs primary" onclick="go('${c.page}')">${c.present ? "فتح" : "معالجة"}</button></td></tr>`).join("")}</tbody></table></div></div>`;
    const { data: engs } = await sb.from("dev_engagements").select("*").eq("company_id", currentCompanyId).order("created_at", { ascending: false });
    for(const e of (engs || [])){
      const [g, i, s] = await Promise.all([sb.from("dev_gaps").select("*").eq("engagement_id", e.id), sb.from("dev_initiatives").select("*").eq("engagement_id", e.id), sb.from("dev_steps").select("*").eq("engagement_id", e.id).order("track").order("seq")]);
      html += `<div class="sec-title">ملف التطوير: ${orgEsc(e.client_name)} ${devBadge(e.phase)}</div>` + await devMirrorHTML(e, i.data, s.data) + await devTrainingHTML(e);
      html += `
      <div class="card" style="margin-bottom:12px"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>المبادرة</th><th>المسؤول</th><th>الموعد</th><th>مؤشر النجاح</th><th>الحالة</th></tr></thead><tbody>${(i.data || []).map(x => `<tr><td>${orgEsc(x.title)}</td><td>${orgEsc(x.owner || "—")}</td><td>${orgEsc(x.due_date || "—")}</td><td>${orgEsc(x.kpi || "—")}</td><td>${devBadge(x.status)}</td></tr>`).join("") || emptyRowHTML(5, "لا توجد مبادرات بعد.")}</tbody></table></div></div>
      ${(s.data || []).length ? `<div class="card"><div class="card-body" style="padding:0;overflow-x:auto"><table class="tbl"><thead><tr><th>المسار</th><th>الخطوة</th><th>الموعد</th><th>الحالة</th></tr></thead><tbody>${(s.data || []).map(x => `<tr><td>${orgEsc(x.track)}</td><td>${orgEsc(x.title)}</td><td>${orgEsc(x.due_date || "—")}</td><td>${devBadge(x.status)}</td></tr>`).join("")}</tbody></table></div></div>` : ""}`;
    }
  }
  html += compHtml; /* ملف التطوير أولًا ثم جدول المكوّنات */
  box.innerHTML = html;
}
