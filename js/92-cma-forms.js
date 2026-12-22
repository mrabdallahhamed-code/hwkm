/* ══════════ نماذج الهيئة والوزارة لأعضاء المجلس واللجان ══════════
   أربعة نماذج تُعبَّأ من ملف العضو (شاشة أعضاء المجلس) ومن شاشة اللجان، ولا صفحة مستقلة لها:
   1) طلب الترشح (مع نموذج السيرة الذاتية رقم 3 الموجود أصلاً في «نموذج الإفصاح»)
   2) إقرار صفة العضوية وعوارض الاستقلال (لائحة حوكمة الشركات)
   3) الإفصاح عن المصلحة في الأعمال والعقود (م71 من نظام الشركات)
   4) الإفصاح عن الاشتراك في عمل منافس (م72 من نظام الشركات)
   التخزين في جدول cma_forms (data jsonb). الصياغة داخلية على نمط النماذج الرسمية ولا تغني عن
   النموذج الرسمي عند رفعه على نظام الهيئة. */

const CMA_STATUS_BADGE = {
  "مسودة": ["#EEF2F7", "#5B6572"], "مرسل": ["#E3F0FF", "#1F5FAE"], "معتمد": ["#E8F8EF", "#1E8E4E"],
  "مرفوض": ["#FDE8E8", "#C0392B"], "مطلوب استكمال": ["#FFF3DC", "#B7791F"]
};
const CMA_INDEP_OBSTACLES = [
  "أن أكون مالكًا لما نسبته 5% أو أكثر من أسهم الشركة أو من أسهم شركة أخرى من مجموعتها، أو أن تكون لي صلة قرابة بمن يملك هذه النسبة.",
  "أن أكون ممثلًا لشخص ذي صفة اعتبارية يملك 5% أو أكثر من أسهم الشركة أو من أسهم شركة أخرى من مجموعتها.",
  "أن تكون لي صلة قرابة بأي من أعضاء مجلس الإدارة في الشركة أو في شركة أخرى من مجموعتها.",
  "أن تكون لي صلة قرابة بأي من كبار التنفيذيين في الشركة أو في شركة أخرى من مجموعتها.",
  "أن أكون عضو مجلس إدارة في شركة أخرى من مجموعة الشركة المرشح لعضوية مجلس إدارتها.",
  "أن أعمل أو كنت أعمل موظفًا خلال العامين الماضيين لدى الشركة أو شركة من مجموعتها، أو لدى أطراف متعاملة معها (كمراجعي الحسابات وكبار الموردين)، أو أن أملك حصص سيطرة لدى أي منها.",
  "أن تكون لي مصلحة مباشرة أو غير مباشرة في الأعمال والعقود التي تتم لحساب الشركة.",
  "أن أتقاضى من الشركة مبالغ مالية علاوة على مكافأة عضوية المجلس أو لجانه تزيد على (200,000) ريال أو 50% من مكافأة العام السابق، أيهما أقل.",
  "أن أشترك في عمل من شأنه منافسة الشركة، أو أتجر في أحد فروع النشاط الذي تزاوله.",
  "أن أكون قد أمضيت أكثر من تسع سنوات متصلة أو منفصلة في عضوية مجلس إدارة الشركة."
];

/* تعريف الحقول: type = text|textarea|select|date|number|yn|check|info */
const CMA_FORMS = {
  "طلب ترشح": {
    title: "طلب الترشح لعضوية مجلس الإدارة",
    ref: "نظام الشركات ولائحة حوكمة الشركات — يُرفق معه نموذج السيرة الذاتية (نموذج الهيئة رقم 3) المتوفر في «نموذج الإفصاح»",
    fields: [
      { k: "capacity", label: "الصفة المقترحة للعضوية", type: "select", opts: ["عضو مستقل", "عضو غير تنفيذي", "عضو تنفيذي"], req: true },
      { k: "nominated_by", label: "جهة الترشيح", type: "select", opts: ["ترشيح ذاتي", "ترشيح من مساهم", "ترشيح من مجلس الإدارة"], req: true },
      { k: "nominator", label: "اسم المساهم أو الجهة المرشِّحة (إن وُجد)", type: "text" },
      { k: "listed_boards", label: "عدد عضويات مجالس الشركات المساهمة المدرجة التي أشغلها حاليًا", type: "number", req: true,
        hint: "لا يجوز أن يشغل العضو عضوية أكثر من خمس شركات مساهمة مدرجة في آن واحد (لائحة حوكمة الشركات)." },
      { k: "prior_boards", label: "هل سبق لك شغل عضوية مجلس إدارة شركة مساهمة؟", type: "yn" },
      { k: "prior_boards_details", label: "عدد وتواريخ مجالس الإدارة التي توليت عضويتها، وعدد اجتماعات المجلس خلال كل سنة من دورتك", type: "textarea", showIf: ["prior_boards", "نعم"] },
      { k: "experience", label: "الخبرات والمؤهلات ذات الصلة بنشاط الشركة (ملخص)", type: "textarea", req: true },
      { k: "ack_law", label: "أُقر بأن لديّ المعرفة الكافية بنظام الشركات والأنظمة واللوائح ذات الصلة وبحقوق وواجبات عضو مجلس الإدارة.", type: "check", req: true },
      { k: "ack_no_ban", label: "أُقر بأنه لم يصدر بحقي قرار من هيئة السوق المالية أو من جهة قضائية يمنعني من عضوية مجالس إدارات الشركات المساهمة، وبأنني أستوفي شروط العضوية في نظام الشركات.", type: "check", req: true },
      { k: "ack_cv", label: "أُقر بأنني عبّأت نموذج السيرة الذاتية للمرشح (نموذج الهيئة رقم 3) وسأرفقه بهذا الطلب.", type: "check", req: true },
      { k: "ack_notify", label: "ألتزم بإبلاغ مجلس الإدارة فورًا بأي تغيّر في البيانات أعلاه.", type: "check", req: true },
      { k: "notes", label: "ملاحظات", type: "textarea" }
    ],
    note: "ملاحظة زمنية: تُرفق الشركة نموذج السيرة الذاتية للمرشح في نظام الهيئة الإلكتروني قبل انعقاد الجمعية العامة بثلاثة أيام عمل على الأقل (تعليمات النموذج المنشور في تداول)."
  },
  "إقرار صفة العضوية": {
    title: "إقرار صفة العضوية وعوارض الاستقلال",
    ref: "لائحة حوكمة الشركات الصادرة عن هيئة السوق المالية — مادة «عوارض الاستقلال»",
    fields: [
      { k: "capacity", label: "الصفة التي أقرّ بها", type: "select", opts: ["عضو مستقل", "عضو غير تنفيذي", "عضو تنفيذي"], req: true },
      { k: "info", type: "info", label: "يُعدّ العضو مستقلًا إذا كان غير تنفيذي ويتمتع باستقلال تام في مركزه وقراراته، ولا ينطبق عليه أي من العوارض الآتية (أجب عن كل بند):" },
      ...CMA_INDEP_OBSTACLES.map((t, i) => ({ k: "ob" + (i + 1), label: (i + 1) + ". " + t, type: "yn", req: true, obstacle: true })),
      ...CMA_INDEP_OBSTACLES.map((t, i) => ({ k: "ob" + (i + 1) + "_d", label: "تفاصيل البند " + (i + 1), type: "textarea", showIf: ["ob" + (i + 1), "نعم"] })),
      { k: "ack_notify", label: "أُقر بصحة ما ورد أعلاه، وألتزم بإبلاغ مجلس الإدارة فورًا عند انتفاء أي من شروط الاستقلال.", type: "check", req: true }
    ],
    note: "لا تُعدّ من المصلحة المخلّة بالاستقلال العقود التي تتم لتلبية حاجات شخصية للعضو بالشروط المعتادة لتعامل الشركة مع عموم المتعاملين، ما لم تر لجنة الترشيحات خلاف ذلك."
  },
  "إفصاح مصلحة في أعمال وعقود": {
    title: "الإفصاح عن المصلحة في الأعمال والعقود",
    ref: "المادة (71) من نظام الشركات — تبليغ مجلس الإدارة بالمصلحة المباشرة أو غير المباشرة",
    fields: [
      { k: "interest_type", label: "طبيعة المصلحة", type: "select", opts: ["مباشرة", "غير مباشرة"], req: true },
      { k: "subject", label: "محل العقد أو العمل", type: "text", req: true },
      { k: "counterparty", label: "الطرف المقابل في العقد", type: "text", req: true },
      { k: "term", label: "مدة العقد", type: "text" },
      { k: "value", label: "قيمة العقد (ريال)", type: "number" },
      { k: "conditions", label: "شروط العقد الجوهرية", type: "textarea" },
      { k: "reason", label: "سبب وجود تعارض المصلحة", type: "textarea", req: true, hint: "مثال: أن أكون مالك العقار الذي ستستأجره الشركة." },
      { k: "ack_abstain", label: "أُقر بعدم مشاركتي في التصويت على القرار المتعلق بهذه الأعمال والعقود.", type: "check", req: true },
      { k: "ack_notify", label: "أُبلغ مجلس الإدارة فور علمي بهذه المصلحة، وأُقر بصحة البيانات أعلاه.", type: "check", req: true }
    ],
    note: "لا يجوز أن تكون للعضو مصلحة في أعمال الشركة وعقودها إلا بترخيص مسبق من الجمعية العامة العادية يجدد كل سنة؛ ويُبلّغ رئيس المجلس الجمعية العامة بما يجري من أعمال وعقود فيها مصلحة لأحد الأعضاء. ويُسجَّل التعامل نفسه في «سجل التعاملات مع الأطراف ذات العلاقة»."
  },
  "إفصاح عمل منافس": {
    title: "الإفصاح عن الاشتراك في عمل منافس",
    ref: "المادة (72) من نظام الشركات وضوابط الاشتراك في الأعمال المنافسة",
    fields: [
      { k: "entity", label: "اسم الجهة أو النشاط المنافس", type: "text", req: true },
      { k: "role", label: "صلتي بهذا العمل", type: "select", opts: ["مالك", "شريك", "عضو مجلس إدارة", "تنفيذي", "أخرى"], req: true },
      { k: "ownership", label: "نسبة ملكيتي (إن وُجدت) %", type: "number" },
      { k: "activity", label: "وصف النشاط المنافس ووجه المنافسة لنشاط الشركة أو أحد فروعها", type: "textarea", req: true },
      { k: "since", label: "تاريخ بدء الاشتراك في العمل", type: "date" },
      { k: "license", label: "حالة ترخيص الجمعية العامة", type: "select", opts: ["حاصل على ترخيص ساري", "طُلب ولم يصدر بعد", "لم يُطلب"], req: true },
      { k: "license_date", label: "تاريخ قرار الجمعية العامة (إن وُجد)", type: "date", showIf: ["license", "حاصل على ترخيص ساري"] },
      { k: "ack_notify", label: "أُقر بصحة ما ورد أعلاه، وألتزم بإبلاغ المجلس فورًا بأي تغيّر.", type: "check", req: true }
    ],
    note: "لا يجوز للعضو أن يشترك في عمل من شأنه منافسة الشركة أو أن يتجر في أحد فروع نشاطها إلا بترخيص من الجمعية العامة العادية يجدد كل سنة."
  },
  "إفصاح ملكية أسهم": {
    title: "إفصاح ملكية الأسهم",
    ref: "لائحة حوكمة الشركات — الإفصاح عن ملكية العضو وأقاربه في أسهم الشركة وتغيّرها",
    fields: [
      { k: "as_of", label: "تاريخ الإفصاح", type: "date", req: true },
      { k: "own_shares", label: "عدد الأسهم التي أملكها في الشركة", type: "number", req: true },
      { k: "own_pct", label: "نسبة ملكيتي %", type: "number" },
      { k: "rel_shares", label: "عدد أسهم أقاربي (الزوج/الزوجة والأولاد القصّر) في الشركة", type: "number" },
      { k: "rel_details", label: "أسماء الأقارب وصلة القرابة وأسهم كل منهم", type: "textarea" },
      { k: "group_shares", label: "أسهمي في شركات أخرى من مجموعة الشركة (إن وُجدت)", type: "textarea" },
      { k: "change", label: "هل طرأ تغيّر على الملكية منذ آخر إفصاح؟", type: "yn", req: true },
      { k: "change_details", label: "تفاصيل التغيّر (التاريخ والعدد وبيع/شراء)", type: "textarea", showIf: ["change", "نعم"] },
      { k: "ack_notify", label: "أُقر بصحة ما ورد أعلاه، وألتزم بإبلاغ الشركة بأي تغيّر في الملكية.", type: "check", req: true }
    ],
    note: "تتغير نسبة الـ5% وغيرها بحسب نظام الشركة؛ يتحقق أمين السر منها عند المراجعة. للشركات المدرجة تُراعى متطلبات الإفصاح عن الصفقات في تداول."
  },
  "إقرار سرية": {
    title: "إقرار السرية وعدم استغلال المعلومات",
    ref: "نظام الشركات ولائحة حوكمة الشركات وسياسة الشركة — واجبات الأمانة والعناية",
    fields: [
      { k: "ack_secret", label: "ألتزم بالمحافظة على سرية المعلومات والوثائق التي أطّلع عليها بحكم عضويتي، وعدم إفشائها لغير المخوّلين.", type: "check", req: true },
      { k: "ack_insider", label: "ألتزم بعدم استغلال أي معلومات غير معلنة لمصلحتي أو مصلحة غيري، وعدم التداول بناءً عليها.", type: "check", req: true },
      { k: "ack_return", label: "ألتزم بإعادة أو إتلاف المستندات السرية عند انتهاء عضويتي، وأن الالتزام يستمر بعد انتهائها.", type: "check", req: true },
      { k: "ack_policy", label: "اطّلعت على سياسات الشركة ذات الصلة (تعارض المصالح، السرية) وألتزم بها.", type: "check", req: true },
      { k: "notes", label: "ملاحظات", type: "textarea" }
    ],
    note: "يوقّعه العضو عند التعيين ويُجدَّد عند الحاجة."
  },
  "إفصاح تعارض في بند": {
    title: "إفصاح عن تعارض مصالح في بند اجتماع",
    ref: "لائحة حوكمة الشركات — الإفصاح عن تعارض المصالح وعدم التصويت",
    fields: [
      { k: "meeting", label: "الاجتماع أو الجلسة", type: "text", req: true },
      { k: "meeting_date", label: "تاريخ الاجتماع", type: "date", req: true },
      { k: "item", label: "البند الذي فيه تعارض", type: "text", req: true },
      { k: "conflict", label: "طبيعة التعارض وسببه", type: "textarea", req: true },
      { k: "action", label: "الإجراء", type: "select", opts: ["الامتناع عن التصويت", "الانسحاب من النقاش والتصويت"], req: true },
      { k: "ack_notify", label: "أُقر بأنني أبلغت المجلس/اللجنة بهذا التعارض قبل مناقشة البند.", type: "check", req: true }
    ],
    note: "يُثبت أمين السر الإفصاح وامتناع العضو في محضر الاجتماع."
  },
  "طلب استقالة": {
    title: "طلب استقالة / إنهاء العضوية",
    ref: "نظام الشركات والنظام الأساسي — استقالة عضو مجلس الإدارة أو اللجنة",
    fields: [
      { k: "resign_from", label: "الاستقالة من", type: "select", opts: ["عضوية المجلس", "عضوية لجنة", "المجلس واللجان"], req: true },
      { k: "committee", label: "اللجنة", type: "select", opts: [], showIf: ["resign_from", "عضوية لجنة"] },
      { k: "effective", label: "تاريخ سريان الاستقالة", type: "date", req: true },
      { k: "reason", label: "سبب الاستقالة", type: "textarea", req: true },
      { k: "handover", label: "ما يلزم تسليمه أو استكماله قبل المغادرة", type: "textarea" },
      { k: "ack_timing", label: "أُقر بأنني لن أقدّم الاستقالة في وقت غير مناسب يلحق الضرر بالشركة، وأتحمل ما ينشأ عن مخالفة ذلك.", type: "check", req: true },
      { k: "ack_notify", label: "أُقر بصحة البيانات أعلاه.", type: "check", req: true }
    ],
    note: "الاستقالة في وقت غير مناسب قد تُلزم العضو بالتعويض وفق نظام الشركات. يُبلَّغ الجهات المختصة (وفي المدرجة تُعلن في تداول) بعد قبولها. لا يغيّر اعتماد النموذج حالة العضو تلقائيًا؛ يُحدَّث السجل يدويًا."
  }
};
const CMA_FORM_ORDER = ["طلب ترشح", "إقرار صفة العضوية", "إفصاح مصلحة في أعمال وعقود", "إفصاح عمل منافس", "إفصاح ملكية أسهم", "إقرار سرية", "إفصاح تعارض في بند", "طلب استقالة"];

let cmaCtx = null;            // سياق النموذج المفتوح: { subject, type, row }
let cmaProfileSubject = null; // صاحب ملف العضو المفتوح
let cmaRowsCache = [];

function cmaIsReviewer(){
  if(currentUserProfile && currentUserProfile.is_platform_admin === true) return true;
  return ["مدير النظام", "مالك", "ممثل المالك", "سكرتير المجلس", "رئيس مجلس", "رئيس لجنة الترشيحات", "عضو لجنة الترشيحات"].includes(getCurrentRole());
}
function cmaMyEmail(){ return String((currentUserProfile && currentUserProfile.email) || "").toLowerCase(); }
function cmaSubjectKey(m){
  const e = String(m.email || "").toLowerCase();
  return e || (m.memberId ? "member:" + m.memberId : "ext:" + String(m.name || "").trim().toLowerCase());
}
function cmaIsSelf(subject){ const me = cmaMyEmail(); return !!me && String(subject.email || "").toLowerCase() === me; }
function cmaCanFill(subject){ return cmaIsSelf(subject) || cmaIsReviewer(); }
function cmaBadge(st){
  const c = CMA_STATUS_BADGE[st] || CMA_STATUS_BADGE["مسودة"];
  return `<span style="font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:99px;background:${c[0]};color:${c[1]}">${orgEsc(st)}</span>`;
}
function cmaLatest(rows, key, type){
  return (rows || []).filter(r => String(r.subject_email).toLowerCase() === key && r.form_type === type)
    .sort((a, b) => (b.id || 0) - (a.id || 0))[0] || null;
}
async function cmaLoadRows(){
  const { data, error } = await sb.from("cma_forms").select("*").eq("company_id", currentCompanyId).order("id", { ascending: false });
  if(error){ cmaRowsCache = []; return { rows: [], error }; }
  cmaRowsCache = data || [];
  return { rows: cmaRowsCache, error: null };
}

/* ── القسم داخل ملف العضو ── */
async function cmaRenderProfileSection(m){
  const box = document.getElementById("mp-cma");
  if(!box) return;
  const subject = { email: String(m.claimed_by_email || "").toLowerCase(), name: m.name || "", memberId: m.id, scope: "مجلس" };
  cmaProfileSubject = subject; cmaCtx = null;
  if(!cmaCanFill(subject)){ box.innerHTML = ""; return; }
  const key = cmaSubjectKey(subject);
  const { rows, error } = await cmaLoadRows();
  if(error){ box.innerHTML = `<div class="mp-sec"><h4>نماذج الهيئة والوزارة</h4><div class="mp-empty">تعذّر التحميل: ${orgEsc(error.message)}</div></div>`; return; }
  box.innerHTML = `<div class="mp-sec"><h4>نماذج الهيئة والوزارة</h4>` + CMA_FORM_ORDER.map(t => {
    const r = cmaLatest(rows, key, t);
    const editable = cmaCanFill(subject) && (!r || cmaIsReviewer() || ["مسودة", "مطلوب استكمال"].includes(r.status));
    return `<div class="mp-row" style="align-items:center;gap:8px"><span style="flex:1">${orgEsc(CMA_FORMS[t].title)}</span>
      ${r ? cmaBadge(r.status) : '<span style="font-size:11px;color:#8a8478">لم يُعبَّأ</span>'}
      <button class="btn-xs" onclick="openCmaForm('${t}', ${r ? r.id : "null"})">${r ? (editable ? "فتح / تعديل" : "عرض") : "تعبئة"}</button></div>`;
  }).join("") + `<div style="font-size:11px;color:#8a8478;margin-top:6px">نماذج داخلية على نمط النماذج الرسمية؛ يظل نموذج الهيئة رقم 3 في «نموذج الإفصاح».</div></div>`;
}

/* ── بناء النموذج ── */
function cmaFieldHTML(f, data, locked){
  const id = "cmaf-" + f.k, v = data[f.k];
  const dis = locked ? " disabled" : "";
  if(f.type === "info") return `<div style="font-size:12px;color:#5B6572;background:#F6F4EE;border-radius:8px;padding:9px 11px;margin:6px 0">${orgEsc(f.label)}</div>`;
  const wrap = (inner) => `<div class="cmaf-f" data-k="${f.k}" ${f.showIf ? `data-if-k="${f.showIf[0]}" data-if-v="${orgEsc(f.showIf[1])}"` : ""} style="margin-bottom:10px">${inner}${f.hint ? `<div style="font-size:11px;color:#8a8478;margin-top:3px">${orgEsc(f.hint)}</div>` : ""}</div>`;
  const lab = `<label for="${id}" style="font-size:12px;font-weight:700;display:block;margin-bottom:4px">${orgEsc(f.label)}${f.req ? ' <span style="color:var(--red)">*</span>' : ""}</label>`;
  if(f.type === "check") return wrap(`<label style="display:flex;gap:8px;align-items:flex-start;font-size:12px;line-height:1.7"><input type="checkbox" id="${id}" ${v ? "checked" : ""}${dis} style="margin-top:5px"><span>${orgEsc(f.label)}${f.req ? ' <span style="color:var(--red)">*</span>' : ""}</span></label>`);
  if(f.type === "yn") return wrap(`${lab}<select id="${id}"${dis} onchange="cmaToggleIf()"><option value="">— اختر —</option><option${v === "لا" ? " selected" : ""}>لا</option><option${v === "نعم" ? " selected" : ""}>نعم</option></select>`);
  if(f.type === "select") return wrap(`${lab}<select id="${id}"${dis} onchange="cmaToggleIf()"><option value="">— اختر —</option>${f.opts.map(o => `<option${v === o ? " selected" : ""}>${orgEsc(o)}</option>`).join("")}</select>`);
  if(f.type === "textarea") return wrap(`${lab}<textarea id="${id}" rows="3"${dis} style="width:100%">${orgEsc(v || "")}</textarea>`);
  return wrap(`${lab}<input id="${id}" type="${f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}" value="${orgEsc(v ?? "")}"${dis} style="width:100%">`);
}
function cmaToggleIf(){
  document.querySelectorAll("#cmaf-body .cmaf-f[data-if-k]").forEach(el => {
    const src = document.getElementById("cmaf-" + el.dataset.ifK);
    el.style.display = src && src.value === el.dataset.ifV ? "" : "none";
  });
  const sum = document.getElementById("cmaf-indep-summary");
  if(sum && cmaCtx && cmaCtx.type === "إقرار صفة العضوية"){
    const hits = CMA_INDEP_OBSTACLES.map((_, i) => document.getElementById("cmaf-ob" + (i + 1))).filter(s => s && s.value === "نعم").length;
    sum.innerHTML = hits ? `<span style="color:var(--red);font-weight:800">ينطبق ${hits} من العوارض: لا تتحقق الاستقلالية.</span>` : "لا عوارض معلنة حتى الآن.";
  }
}
function cmaCollect(type){
  const d = {};
  CMA_FORMS[type].fields.forEach(f => {
    if(f.type === "info") return;
    const el = document.getElementById("cmaf-" + f.k); if(!el) return;
    const wrap = el.closest(".cmaf-f");
    if(wrap && wrap.style.display === "none"){ return; }
    d[f.k] = f.type === "check" ? el.checked : (f.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value.trim());
  });
  return d;
}
function cmaValidate(type, d){
  const errs = [];
  CMA_FORMS[type].fields.forEach(f => {
    if(!f.req) return;
    const v = d[f.k];
    if(f.type === "check" ? !v : (v === undefined || v === "" || v === null)) errs.push(f.label.replace(/^\d+\.\s*/, "").slice(0, 60));
  });
  if(type === "إقرار صفة العضوية" && d.capacity === "عضو مستقل"){
    const hits = CMA_INDEP_OBSTACLES.map((_, i) => d["ob" + (i + 1)] === "نعم").filter(Boolean).length;
    if(hits) errs.push("لا يصح الإقرار بالاستقلال مع وجود عارض واحد على الأقل — اختر «عضو غير تنفيذي» أو عدّل الإجابة");
  }
  if(type === "إقرار صفة العضوية"){
    CMA_INDEP_OBSTACLES.forEach((_, i) => { if(d["ob" + (i + 1)] === "نعم" && !d["ob" + (i + 1) + "_d"]) errs.push("اكتب تفاصيل البند " + (i + 1)); });
  }
  if(type === "طلب استقالة"){
    if(d.resign_from === "عضوية لجنة" && !d.committee) errs.push("اختر اللجنة");
    if(d.effective && d.effective < new Date().toISOString().slice(0, 10)) errs.push("تاريخ سريان الاستقالة يجب ألا يسبق تاريخ اليوم");
  }
  if(type === "إفصاح عمل منافس" && d.license === "حاصل على ترخيص ساري" && !d.license_date) errs.push("تاريخ قرار الجمعية العامة");
  return errs;
}

async function openCmaForm(type, rowId){
  const subject = cmaCtx && cmaCtx.fromCommittee ? cmaCtx.subject : cmaProfileSubject;
  if(!subject || !CMA_FORMS[type]) return;
  let row = rowId ? (cmaRowsCache.find(r => r.id === rowId) || null) : null;
  if(rowId && !row){ const { data } = await sb.from("cma_forms").select("*").eq("id", rowId).limit(1); row = (data || [])[0] || null; }
  const def = CMA_FORMS[type];
  let data = row ? (row.data || {}) : {};
  if(type === "طلب استقالة"){
    const f = def.fields.find(x => x.k === "committee");
    f.opts = (typeof committeesCache !== "undefined" ? committeesCache : []).map(c => c.committee_name).filter(Boolean);
    if(!row && cmaCtx && cmaCtx.committee) data = { resign_from: "عضوية لجنة", committee: cmaCtx.committee.name };
  }
  const isRev = cmaIsReviewer();
  const locked = !!row && !isRev && !["مسودة", "مطلوب استكمال"].includes(row.status);
  cmaCtx = { subject, type, row, fromCommittee: cmaCtx ? cmaCtx.fromCommittee : false, committee: cmaCtx ? cmaCtx.committee : null, locked };
  document.getElementById("cmaf-title").textContent = def.title + " — " + (subject.name || "");
  const head = `<div style="font-size:11.5px;color:#8a8478;margin-bottom:8px">${orgEsc(def.ref)}</div>
    ${row ? `<div style="margin-bottom:8px">الحالة: ${cmaBadge(row.status)}${row.review_note ? `<div style="font-size:12px;color:#B7791F;margin-top:4px">ملاحظة المراجع: ${orgEsc(row.review_note)}</div>` : ""}</div>` : ""}`;
  const indepSum = type === "إقرار صفة العضوية" ? '<div id="cmaf-indep-summary" style="font-size:12px;margin:2px 0 10px">لا عوارض معلنة حتى الآن.</div>' : "";
  document.getElementById("cmaf-body").innerHTML = head + def.fields.map((f, i) => (type === "إقرار صفة العضوية" && f.k === "ob1" ? indepSum : "") + cmaFieldHTML(f, data, locked)).join("") +
    (def.note ? `<div style="font-size:11.5px;color:#5B6572;background:#F6F4EE;border-radius:8px;padding:9px 11px;margin-top:6px">${orgEsc(def.note)}</div>` : "");
  cmaToggleIf();
  const st = row ? row.status : "مسودة";
  const canEditNow = !locked;
  const rev = isRev && row && row.status === "مرسل" ? `
    <button class="btn btn-ghost" onclick="cmaReview('مطلوب استكمال')">طلب استكمال</button>
    <button class="btn btn-ghost" style="color:var(--red)" onclick="cmaReview('مرفوض')">رفض</button>
    <button class="btn btn-gold" onclick="cmaReview('معتمد')">اعتماد</button>` : "";
  document.getElementById("cmaf-foot").innerHTML = `<button class="btn btn-ghost" onclick="closeM('m-cma-form')">إغلاق</button>
    ${row ? '<button class="btn btn-ghost" onclick="cmaPrint()">طباعة / PDF</button>' : ""}
    ${row && row.status === "مرسل" && !row.signing_document_id ? '<button class="btn btn-ghost" onclick="cmaMakeSigningDoc()">إنشاء مستند التوقيع</button>' : ""}
    ${canEditNow ? '<button class="btn btn-ghost" onclick="saveCmaForm(false)">حفظ كمسودة</button><button class="btn btn-gold" onclick="saveCmaForm(true)">' + (cmaIsSelf(subject) ? "إرسال" : "حفظ وإرسال") + '</button>' : ""}
    ${rev}`;
  openM("m-cma-form");
}

async function saveCmaForm(submit){
  if(!cmaCtx) return;
  const { subject, type, row } = cmaCtx;
  const d = cmaCollect(type);
  if(cmaCtx.committee){ d.committee_id = cmaCtx.committee.id; d.committee_name = cmaCtx.committee.name; }
  d.scope = cmaCtx.committee ? "لجنة" : "مجلس";
  if(submit){
    const errs = cmaValidate(type, d);
    if(errs.length){ uiToast("أكمل الحقول المطلوبة:\n• " + errs.slice(0, 5).join("\n• ")); return; }
  } else if(type === "إقرار صفة العضوية" && d.capacity === "عضو مستقل"){
    /* المسودة تُحفظ كما هي؛ التحقق الكامل عند الإرسال */
  }
  const status = submit ? "مرسل" : "مسودة";
  const payload = { company_id: currentCompanyId, form_type: type, subject_email: cmaSubjectKey(subject), subject_name: subject.name || "", data: d, status, updated_at: new Date().toISOString() };
  if(cmaCtx.committee) payload.data.committee_id = cmaCtx.committee.id;
  let res;
  if(row){ res = await sb.from("cma_forms").update({ data: d, status, updated_at: payload.updated_at, review_note: submit ? null : row.review_note }).eq("id", row.id).select().single(); }
  else { res = await sb.from("cma_forms").insert(payload).select().single(); }
  if(res.error){ uiToast("تعذّر الحفظ: " + res.error.message); return; }
  closeM("m-cma-form");
  let signMsg = "";
  if(submit && res.data){
    try{ signMsg = await cmaCreateSigningDoc(res.data, subject, d); }catch(e){ signMsg = " (تعذّر إنشاء مستند التوقيع: " + e.message + ")"; }
  }
  uiToast((submit ? "تم إرسال النموذج." : "تم حفظ المسودة.") + signMsg);
  if(type === "إقرار صفة العضوية" && submit) cmaOfferIndependenceSync(subject, d);
  cmaAfterChange();
}
/* ── التوجيه (للاستقالة) والتوقيع الإلكتروني ── */
async function cmaRoute(subject, d){
  const { data: bms } = await sb.from("board_members").select("id,name,position_level,status,term_end,claimed_by_email").eq("company_id", currentCompanyId);
  const today = new Date().toISOString().slice(0, 10);
  const chair = (bms || []).find(x => x.position_level === "رئيس" && x.status === "نشط" && !(x.term_end && x.term_end < today));
  const subjIsChair = !!(chair && subject.memberId && chair.id === subject.memberId);
  const cm = d.resign_from === "عضوية لجنة" ? (typeof committeesCache !== "undefined" ? committeesCache : []).find(c => c.committee_name === d.committee) : null;
  const sameName = (a, b) => { const x = normArName(a), y = normArName(b); return !!x && x === y; };
  if(cm){
    const chName = cm.chairman_name || "";
    if(chName && !sameName(chName, subject.name)) return { to: "رئيس لجنة " + cm.committee_name + " (" + chName + ")", recipient: { role: "المستلم — رئيس اللجنة", name: chName } };
    return { to: chName && sameName(chName, subject.name) ? "أعضاء لجنة " + cm.committee_name + " وأمين السر" : "رئيس لجنة " + cm.committee_name, recipient: null };
  }
  if(subjIsChair) return { to: "أعضاء مجلس الإدارة وأمين السر", recipient: null };
  if(!chair) return { to: "رئيس مجلس الإدارة", recipient: null };
  return { to: "رئيس مجلس الإدارة (" + chair.name + ")", recipient: { role: "المستلم — رئيس المجلس", name: chair.name, email: String(chair.claimed_by_email || "").toLowerCase() || undefined } };
}
async function cmaCreateSigningDoc(row, subject, d){
  if(!subject.email) return " — العضو بلا حساب مرتبط، لذا لم يُنشأ مستند توقيع إلكتروني؛ اطبع النموذج ووقّعه ورقيًا.";
  const type = row.form_type;
  const route = type === "طلب استقالة" ? await cmaRoute(subject, d) : null;
  const roles = [{ role: "مقدّم الطلب", name: subject.name, email: subject.email }];
  if(route && route.recipient) roles.push(route.recipient);
  const snap = { cma: { v: 2, id: row.id, form_type: type, subject_name: subject.name, data: d, submitted_on: new Date().toISOString().slice(0, 10), to: route ? route.to : null } };
  const bytes = await (await cmaBuildPdf(snap.cma, {}, roles.map(r => r.role), roles)).toPDFBytes();
  const file_url = await uploadBlobToStorage(new Blob([bytes], { type: "application/pdf" }), "official-documents", "cma-form-" + row.id + "-" + Date.now() + ".pdf");
  if(!file_url) throw new Error("فشل رفع الملف");
  const { data: sd, error } = await sb.from("signing_documents").insert([{
    company_id: currentCompanyId, document_name: CMA_FORMS[type].title + " — " + subject.name, doc_type: "نموذج هيئة ووزارة",
    file_url, signers_total: roles.length, signer_roles: roles, signature_slots: snap
  }]).select().single();
  if(error) throw error;
  await sb.from("cma_forms").update({ signing_document_id: sd.id }).eq("id", row.id);
  return " أُنشئ مستند التوقيع" + (route ? " ووُجّه إلى: " + route.to : "") + "؛ يوقّعه العضو من «التوقيع الإلكتروني».";
}
async function cmaBuildPdf(c, signaturesMap, orderedRoles, roles){
  const def = CMA_FORMS[c.form_type], d = c.data || {};
  const b = await CanvasPDFBuilder.create(currentCompanyId);
  const { data: co } = await sb.from("companies").select("name").eq("id", currentCompanyId).single();
  const F = (n, bold) => (bold ? "bold " : "") + (n * b.scale) + "px Tajawal, Arial";
  const P = (t, o) => b.wrapAndDraw(t, Object.assign({ font: F(11.5), lineHeight: 23 * b.scale }, o || {}));
  const H = "#1A3A6B";
  P(def.title, { align: "center", font: F(17, 1), color: H, lineHeight: 28 * b.scale });
  b.spacer(8);
  P("التاريخ: " + (c.submitted_on || ""), { font: F(11) });
  if(c.form_type === "طلب استقالة"){
    const who = c.subject_name || "";
    const from = d.resign_from === "عضوية لجنة" ? "عضوية لجنة " + (d.committee || "") : (d.resign_from === "المجلس واللجان" ? "عضوية مجلس الإدارة وجميع اللجان" : "عضوية مجلس الإدارة");
    P("إلى: " + (c.to || "رئيس مجلس الإدارة") + " — المحترم/المحترمين", { font: F(13, 1), color: "#0D2447" });
    P("السلام عليكم ورحمة الله وبركاته،،،");
    P("الموضوع: طلب استقالة من " + from, { font: F(12, 1), color: H });
    b.spacer(6);
    P("أتقدم أنا / " + who + " إلى سعادتكم بطلب الاستقالة من " + from + " في شركة " + (co && co.name || "") + "، اعتبارًا من تاريخ " + (d.effective || "") + "، وذلك للسبب الآتي: " + (d.reason || "—") + ".");
    if(d.handover) P("وأوضح أن ما يلزم تسليمه أو استكماله قبل المغادرة: " + d.handover + ".");
    P("وأُقرّ بأنني لا أقدّم هذه الاستقالة في وقت غير مناسب يلحق الضرر بالشركة، وبصحة البيانات الواردة أعلاه، وأرجو التكرّم بقبولها واتخاذ ما يلزم نظامًا.");
    b.spacer(6);
    P("وتفضلوا بقبول فائق الاحترام والتقدير،،،");
  } else {
    const who = c.subject_name || "", cname = co && co.name || "";
    P("إلى: " + (c.to || "رئيس مجلس الإدارة وأمين السر") + " — المحترم/المحترمين", { font: F(13, 1), color: "#0D2447" });
    P("السلام عليكم ورحمة الله وبركاته،،،");
    P("الموضوع: " + def.title, { font: F(12, 1), color: H });
    b.spacer(6);
    const val = f => (d[f.k] === undefined || d[f.k] === "" || d[f.k] === false) ? null : d[f.k];
    const checks = def.fields.filter(f => f.type === "check" && d[f.k]).map(f => f.label.replace(/\.$/, ""));
    if(c.form_type === "إقرار صفة العضوية"){
      const yes = def.fields.filter(f => f.obstacle && d[f.k] === "نعم");
      P("أنا / " + who + "، أُقرّ في شركة " + cname + " بأن صفتي في مجلس الإدارة: " + (d.capacity || "—") + ".");
      if(!yes.length) P("وأُقرّ بعدم انطباق أيٍّ من عوارض الاستقلال الواردة في لائحة حوكمة الشركات عليّ.");
      else {
        P("وأُفصح عن انطباق العوارض الآتية عليّ:");
        yes.forEach(f => P("• " + f.label.replace(/^\d+\.\s*/, "") + (d[f.k + "_d"] ? " — التفاصيل: " + d[f.k + "_d"] : ""), { font: F(10.5), lineHeight: 20 * b.scale }));
      }
    } else {
      P("أنا / " + who + "، أتقدّم إليكم في شركة " + cname + " بهذا الخطاب بخصوص " + def.title + "، وأفيد بما يأتي:");
      const items = def.fields.filter(f => f.type !== "info" && f.type !== "check" && val(f) !== null).map(f => f.label.replace(/^\d+\.\s*/, "").replace(/[:؟?]$/, "") + ": " + d[f.k]);
      items.forEach(t => P("• " + t, { font: F(11), lineHeight: 21 * b.scale }));
    }
    if(checks.length){ P("وأُقرّ وألتزم بما يأتي:"); checks.forEach(t => P("• " + t, { font: F(10.5), lineHeight: 20 * b.scale })); }
    b.spacer(4);
    P("وتفضلوا بقبول فائق الاحترام والتقدير،،،");
    P("المرجع النظامي: " + def.ref, { font: F(9.5), lineHeight: 17 * b.scale, color: "#5B6572" });
  }
  b.spacer(8);
  P("نموذج داخلي من منصة حوكم على نمط النماذج الرسمية، ولا يغني عن النموذج الرسمي عند رفعه على نظام الهيئة أو الجهة المختصة.", { font: F(9), lineHeight: 16 * b.scale, color: "#6b655a" });
  if(orderedRoles && orderedRoles.length){
    b.spacer(26);
    await b.preloadSignatures(signaturesMap);
    orderedRoles.forEach(role => {
      b.ensureSpace(135 * b.scale);
      const r = (roles || []).find(x => x.role === role);
      const sig = (signaturesMap || {})[role], img = b.sigImageCache[role], x = b.W / 2, y = b.y;
      b.ctx.textAlign = "center";
      b.ctx.font = F(11); b.ctx.fillStyle = "#5B6572"; b.ctx.fillText(role, x, y + 12 * b.scale);
      b.ctx.font = F(13, 1); b.ctx.fillStyle = "#0D2447"; b.ctx.fillText((sig && sig.name) || (r && r.name) || "", x, y + 36 * b.scale);
      if(sig && img){ const w = 130 * b.scale; b.ctx.drawImage(img, x - w / 2, y + 46 * b.scale, w, w * (img.height / img.width)); }
      else { b.ctx.font = F(10); b.ctx.fillStyle = "#8B95A5"; b.ctx.fillText("التوقيع: ..............................", x, y + 80 * b.scale); }
      b.spacer(135);
    });
  }
  return b;
}
/* بعد إرسال إقرار الصفة: نعرض على المراجع مواءمة صفة العضو في سجل الأعضاء (لا نغيّرها تلقائيًا) */
function cmaOfferIndependenceSync(subject, d){
  try{
    const m = (typeof membersCache !== "undefined" ? membersCache : []).find(x => x.id === subject.memberId);
    if(!m || !cmaIsReviewer()) return;
    const want = d.capacity === "عضو مستقل" ? "مستقل" : "غير مستقل";
    const cur = memberIndependence(m) === "مستقل" ? "مستقل" : "غير مستقل";
    if(cur !== want) uiToast("تنبيه: صفة الاستقلال في سجل الأعضاء (" + cur + ") تختلف عن الإقرار (" + want + ")؛ راجعها من تعديل العضو.");
  }catch(e){}
}
async function cmaReview(status){
  if(!cmaCtx || !cmaCtx.row || !cmaIsReviewer()) return;
  let note = "";
  if(status !== "معتمد"){ note = await uiPrompt(status === "مرفوض" ? "اكتب سبب الرفض:" : "اكتب ما يلزم استكماله:"); if(note === null || !String(note).trim()) return; note = String(note).trim(); }
  const { error } = await sb.from("cma_forms").update({ status, review_note: note || null, reviewed_by: cmaMyEmail(), reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", cmaCtx.row.id);
  if(error){ uiToast("تعذّر الحفظ: " + error.message); return; }
  closeM("m-cma-form"); uiToast("تم تحديث الحالة: " + status); cmaAfterChange();
}
function cmaAfterChange(){
  if(document.getElementById("m-committee-forms") && document.getElementById("m-committee-forms").classList.contains("open") && cmaCtx && cmaCtx.committee) openCommitteeForms(cmaCtx.committee.id, true);
  else if(document.getElementById("m-member-profile") && document.getElementById("m-member-profile").classList.contains("open") && cmaProfileSubject){
    const m = (typeof membersCache !== "undefined" ? membersCache : []).find(x => x.id === cmaProfileSubject.memberId);
    if(m) cmaRenderProfileSection(m);
  }
}

async function cmaMakeSigningDoc(){
  if(!cmaCtx || !cmaCtx.row) return;
  try{
    const msg = await cmaCreateSigningDoc(cmaCtx.row, cmaCtx.subject, cmaCtx.row.data || {});
    closeM("m-cma-form"); uiToast("تم." + msg); cmaAfterChange();
  }catch(e){ uiToast("تعذّر الإنشاء: " + e.message); }
}
function cmaPrint(){
  if(!cmaCtx) return;
  const { subject, type } = cmaCtx;
  const def = CMA_FORMS[type];
  const d = cmaCtx.locked || !document.getElementById("cmaf-body") ? (cmaCtx.row ? cmaCtx.row.data : {}) : cmaCollect(type);
  const company = document.getElementById("reportCompanyName1")?.textContent || "";
  const rows = def.fields.filter(f => f.type !== "info" && d[f.k] !== undefined && d[f.k] !== "" && !(f.type === "yn" && f.k.endsWith("_d")))
    .map(f => `<tr><td style="width:55%;padding:7px 9px;border:1px solid #d9d4c7;background:#faf8f3">${orgEsc(f.label)}</td><td style="padding:7px 9px;border:1px solid #d9d4c7">${f.type === "check" ? (d[f.k] ? "أُقر ✔" : "—") : orgEsc(d[f.k])}</td></tr>`).join("");
  const w = typeof openPrintWindow === "function" ? openPrintWindow() : window.open("", "_blank");
  if(!w){ uiToast("تعذّر فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة."); return; }
  w.document.open();
  w.document.write(`<html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${orgEsc(def.title)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:34px;color:#1b2430;line-height:1.8}h1{font-size:20px;text-align:center;margin:0 0 4px}.s{text-align:center;color:#5B6572;font-size:12px;margin-bottom:18px}table{border-collapse:collapse;width:100%;font-size:13px}.sig{display:flex;gap:40px;margin-top:40px;font-size:13px}.sig div{flex:1;border-top:1px solid #444;padding-top:6px;text-align:center}.n{font-size:11px;color:#6b655a;margin-top:18px}</style></head><body>
    <h1>${orgEsc(def.title)}</h1><div class="s">${orgEsc(company)} — ${orgEsc(def.ref)}</div>
    ${type === "طلب استقالة" ? `<div class="s">تاريخ الطباعة: ${new Date().toISOString().slice(0,10)}</div>` : ""}<table><tr><td style="width:55%;padding:7px 9px;border:1px solid #d9d4c7;background:#faf8f3">اسم العضو</td><td style="padding:7px 9px;border:1px solid #d9d4c7">${orgEsc(subject.name || "")}</td></tr>${rows}</table>
    <div class="sig"><div>التوقيع</div><div>التاريخ</div></div>
    <div class="n">نموذج داخلي من منصة حوكم على نمط النماذج الرسمية، ولا يغني عن النموذج الرسمي عند رفعه على نظام الهيئة أو الجهة المختصة.</div>
    <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
  w.document.close();
}

/* ── شاشة اللجان: نظرة جامعة على نماذج أعضاء اللجنة ── */
async function openCommitteeForms(committeeId, keepOpen){
  const c = (typeof committeesCache !== "undefined" ? committeesCache : []).find(x => x.id === committeeId);
  if(!c) return;
  const box = document.getElementById("cmcf-body");
  document.getElementById("cmcf-title").textContent = "نماذج أعضاء " + (c.committee_name || "اللجنة");
  box.innerHTML = '<div class="mp-empty">جارِ التحميل...</div>';
  if(!keepOpen) openM("m-committee-forms");
  const [{ data: links }, { data: bms }, loaded] = await Promise.all([
    sb.from("committee_members").select("member_id").eq("committee_id", committeeId),
    sb.from("board_members").select("id,name,claimed_by_email").eq("company_id", currentCompanyId),
    cmaLoadRows()
  ]);
  const byId = {}; (bms || []).forEach(b => { byId[b.id] = b; });
  const members = (links || []).map(l => byId[l.member_id]).filter(Boolean).map(b => ({ email: String(b.claimed_by_email || "").toLowerCase(), name: b.name, memberId: b.id }));
  (Array.isArray(c.external_members) ? c.external_members : []).filter(e => e && e.kind === "ext" && e.name).forEach(e => members.push({ email: "", name: e.name, memberId: null, external: true }));
  window.__cmcfMembers = members; window.__cmcfCommittee = { id: c.id, name: c.committee_name };
  if(loaded.error){ box.innerHTML = `<div class="mp-empty">تعذّر التحميل: ${orgEsc(loaded.error.message)}</div>`; return; }
  if(!members.length){ box.innerHTML = '<div class="mp-empty">لا أعضاء محدّدون في هذه اللجنة بعد.</div>'; return; }
  const th = CMA_FORM_ORDER.map(t => `<th style="padding:6px;font-size:11px">${orgEsc(CMA_FORMS[t].title.replace("الإفصاح عن ", "").replace("طلب الترشح لعضوية مجلس الإدارة", "طلب الترشح"))}</th>`).join("");
  box.innerHTML = `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="text-align:right;padding:6px">العضو</th>${th}</tr></thead><tbody>` +
    members.map((m, i) => {
      const key = cmaSubjectKey(m);
      const can = cmaCanFill(m);
      return `<tr style="border-top:1px solid #eee"><td style="padding:7px"><b>${orgEsc(m.name)}</b>${m.external ? '<div style="font-size:10.5px;color:#8a8478">عضو خارجي</div>' : ""}</td>` +
        CMA_FORM_ORDER.map(t => {
          const r = cmaLatest(cmaRowsCache, key, t);
          return `<td style="text-align:center;padding:6px">${r ? cmaBadge(r.status) : '<span style="color:#aaa">—</span>'}${can ? `<div><button class="btn-xs" style="margin-top:3px" onclick="cmaOpenFromCommittee(${i}, '${t}', ${r ? r.id : "null"})">${r ? "فتح" : "تعبئة"}</button></div>` : ""}</td>`;
        }).join("") + "</tr>";
    }).join("") + `</tbody></table></div><div style="font-size:11px;color:#8a8478;margin-top:8px">يرى كل عضو نماذجه فقط؛ ويرى أمين السر والمدير ولجنة الترشيحات جميع النماذج.</div>`;
}
function cmaOpenFromCommittee(i, type, rowId){
  const m = (window.__cmcfMembers || [])[i]; if(!m) return;
  cmaCtx = { subject: m, fromCommittee: true, committee: window.__cmcfCommittee };
  openCmaForm(type, rowId);
}
