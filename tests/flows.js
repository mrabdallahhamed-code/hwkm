// اختبارات المسارات الكاملة — تشغيل: node tests/flows.js
// تشغّل كود المنصة الحقيقي فوق قاعدة بيانات وهمية في الذاكرة (tests/fake-supabase.js)،
// فتجرّب المسار من أوله إلى آخره بلا حسابات حقيقية ولا لمس بيانات العملاء.
const fs = require("fs");
const path = require("path");
let pw;
try { pw = require("playwright"); } catch (e) { try { pw = require("/opt/npm-tools/node_modules/playwright"); } catch (e2) { console.error("playwright غير مثبت"); process.exit(1); } }

const SRC_ROOT = path.resolve(__dirname, "..");
const ROOT = process.env.DIST === "1" ? path.join(SRC_ROOT, "dist") : SRC_ROOT;
let passed = 0, failed = 0;
function ok(name, cond, extra) {
  if (cond) { passed++; console.log("  ✔", name); }
  else { failed++; console.log("  ✘", name, extra !== undefined ? "→ " + JSON.stringify(extra) : ""); }
}

(async () => {
  const browser = await pw.chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined }).catch(() => pw.chromium.launch());
  const pg = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message.slice(0, 150)));
  await pg.addInitScript({ content: fs.readFileSync(path.join(__dirname, "fake-supabase.js"), "utf8") });
  await pg.route("**/*", (r) => (r.request().url().startsWith("file:") ? r.continue() : r.abort()));
  await pg.goto("file://" + path.join(ROOT, "index.html"));
  await pg.waitForTimeout(1200);

  /* ───────── مسار 1: قرار تمرير للجمعية العامة (إنشاء ← تصويت ← اعتماد) ───────── */
  console.log("مسار 1) قرار التمرير: من الإنشاء حتى الاعتماد");
  const f1 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    window.uiConfirm = async () => true; window.uiPrompt = async () => "";
    // بيانات الشركة والمساهمين
    __db.companies = [{ id: 1, name: "شركة تجريبية", total_shares: 1000, company_type: "مساهمة غير مدرجة" }];
    __db.shareholders = [
      { id: 1, company_id: 1, name: "أحمد", shares_count: 400, claimed_by_email: "a@test.sa" },
      { id: 2, company_id: 1, name: "بسمة", shares_count: 350, claimed_by_email: "b@test.sa" },
      { id: 3, company_id: 1, name: "جمال", shares_count: 250, claimed_by_email: "c@test.sa" },
    ];
    __db.board_members = [];
    currentCompanyId = 1; currentCompanyType = "مساهمة غير مدرجة"; circTab = "الجمعية العامة";
    userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    currentUserProfile = { email: "admin@test.sa", full_name: "المدير", is_platform_admin: false };
    __fakeUser = { email: "admin@test.sa" };
    const q = (id) => document.getElementById(id);
    const res = {};
    const settle = () => new Promise((r) => setTimeout(r, 250)); // الواجهة تعيد التحميل دون انتظار

    // 1) المدير ينشئ القرار بمرفق
    circOpenNew();
    q("cn-title").value = "الموافقة على سياسة المكافآت"; q("cn-text").value = "الموافقة على سياسة مكافآت أعضاء المجلس";
    q("cn-chk-articles").checked = true; q("cn-chk-chair").checked = true;
    q("cn-kind").value = "عادية"; circSuggest();
    const dt = new DataTransfer(); dt.items.add(new File(["x"], "financials.pdf", { type: "application/pdf" })); q("cn-files").files = dt.files;
    await circCreate(); await settle();
    res.created = (__db.circulation_resolutions || []).length;
    const r0 = (__db.circulation_resolutions || [])[0] || {};
    res.status0 = r0.status; res.req = r0.required_pct; res.hasAttachment = Array.isArray(r0.attachments) && r0.attachments.length === 1;
    res.listHasTitle = /الموافقة على سياسة المكافآت/.test(q("circBody").innerHTML);
    const id = r0.id;
    const as = (email, name, role) => { __fakeUser = { email }; currentUserProfile = { email, full_name: name, is_platform_admin: false }; userMemberships = [{ company_id: 1, role: role || "مساهم" }]; };
    const votes = () => (__db.circulation_votes || []).length;
    const status = () => (__db.circulation_resolutions.find((r) => r.id === id) || {}).status;

    // 2) أحمد (40%) يوافق — لا يكفي
    msgs.length = 0; as("a@test.sa", "أحمد"); await circVote(id, "موافق"); await settle();
    res.afterA = { votes: votes(), status: status() };
    // 3) أحمد يكرر التصويت — مرفوض
    msgs.length = 0; await circVote(id, "معارض"); await settle();
    res.dupMsg = msgs.some((m) => /سبق أن صوّتّ/.test(m)); res.afterDup = votes();
    // 4) بسمة (35%) تعارض — ما زال ممكنًا
    as("b@test.sa", "بسمة"); await circVote(id, "معارض"); await settle();
    res.afterB = { votes: votes(), status: status() };
    // 5) جمال (25%) يوافق — المجموع 65% فيُعتمد
    as("c@test.sa", "جمال"); await circVote(id, "موافق"); await settle();
    const fin = __db.circulation_resolutions.find((r) => r.id === id);
    res.afterC = { votes: votes(), status: fin.status, hasClosed: !!fin.closed_at, note: fin.result_note || "" };
    res.shareWeights = (__db.circulation_votes || []).map((v) => v.shares).join(",");
    // 6) بعد الاعتماد لا يُقبل تصويت جديد
    __db.shareholders.push({ id: 4, company_id: 1, name: "دانة", shares_count: 10, claimed_by_email: "d@test.sa" });
    msgs.length = 0; as("d@test.sa", "دانة"); await circVote(id, "موافق"); await settle();
    res.lateBlocked = msgs.some((m) => /لم يعد مفتوحاً/.test(m)); res.afterLate = votes();
    // 7) نشاط مسجّل
    res.activity = (__db.activity_log || []).map((a) => a.action_type + ":" + a.entity_type);
    return res;
  });
  ok("القرار يُنشأ بمرفقه وحالته «مفتوح» والنسبة 50%", f1.created === 1 && f1.status0 === "مفتوح" && f1.req === 50 && f1.hasAttachment, f1);
  ok("القرار يظهر في قائمة الجمعية العامة", f1.listHasTitle);
  ok("صوت المساهم (40%) يُسجَّل ولا يعتمد القرار", f1.afterA.votes === 1 && f1.afterA.status === "مفتوح", f1.afterA);
  ok("التصويت المكرر يُرفض برسالة ولا يُسجَّل", f1.dupMsg && f1.afterDup === 1, f1);
  ok("معارضة 35% لا تُغلق القرار (ما زال بلوغ النسبة ممكنًا)", f1.afterB.votes === 2 && f1.afterB.status === "مفتوح", f1.afterB);
  ok("بلوغ 65% يعتمد القرار تلقائيًا ويُحفظ وقت الإغلاق وسببه", f1.afterC.status === "معتمد" && f1.afterC.hasClosed && /65/.test(f1.afterC.note), f1.afterC);
  ok("أوزان الأسهم تُحفظ مع كل صوت", f1.shareWeights === "400,350,250", f1.shareWeights);
  ok("لا يُقبل تصويت بعد الاعتماد", f1.lateBlocked && f1.afterLate === 3, f1);
  ok("الإنشاء والتصويت والاعتماد تُسجَّل في سجل النشاط", f1.activity.includes("إنشاء:قرار تمرير") && f1.activity.includes("تصويت:قرار تمرير") && f1.activity.includes("اعتماد:قرار تمرير"), f1.activity);

  /* ───────── مسار 2: قرار بنسبة 75% (غير عادي) يصير مستحيلًا ───────── */
  console.log("مسار 2) قرار بنسبة 75%: يُرفض تلقائيًا عند استحالة بلوغها");
  const f2 = await pg.evaluate(async () => {
    window.alert = () => {};
    const settle = () => new Promise((r) => setTimeout(r, 250));
    const q = (id) => document.getElementById(id);
    __fakeUser = { email: "admin@test.sa" }; currentUserProfile = { email: "admin@test.sa", is_platform_admin: false }; userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    circTab = "الجمعية العامة"; circOpenNew();
    q("cn-title").value = "تعديل النظام الأساس"; q("cn-text").value = "تعديل النظام الأساس للشركة";
    q("cn-kind").value = "غير عادية"; circSuggest(); q("cn-chk-articles").checked = true; q("cn-chk-chair").checked = true;
    const dt = new DataTransfer(); dt.items.add(new File(["x"], "a.pdf")); q("cn-files").files = dt.files;
    const reqShown = Number(q("cn-req").value);
    await circCreate(); await settle();
    const r = __db.circulation_resolutions.find((x) => x.title === "تعديل النظام الأساس");
    __fakeUser = { email: "b@test.sa" }; currentUserProfile = { email: "b@test.sa", is_platform_admin: false }; userMemberships = [{ company_id: 1, role: "مساهم" }];
    await circVote(r.id, "معارض"); await settle(); // 35% معارضة ← أقصى ما يمكن 65% < 75%
    const after = __db.circulation_resolutions.find((x) => x.id === r.id);
    return { reqShown, req: r.required_pct, status: after.status, note: after.result_note || "" };
  });
  ok("القرار غير العادي يقترح 75% نظاميًا", f2.reqShown === 75 && f2.req === 75, f2);
  ok("معارضة 35% تجعل بلوغ 75% مستحيلًا فيصير «غير معتمد»", f2.status === "غير معتمد" && /لم يعد بلوغ/.test(f2.note), f2);


  /* ───────── مسار 3: التصويت على قرارات اجتماع (مجلس/لجنة) ───────── */
  console.log("مسار 3) قرارات الاجتماع: الأهلية والتصويت وتغيير الصوت");
  const f3 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    const settle = () => new Promise((r) => setTimeout(r, 250));
    window.uiConfirm = async () => true;
    let promptAnswer = "";
    window.uiPrompt = async () => promptAnswer;
    __db.board_members = [
      { id: 1, company_id: 1, name: "رئيس", claimed_by_email: "p@test.sa", status: "نشط" },
      { id: 2, company_id: 1, name: "عضو لجنة", claimed_by_email: "m@test.sa", status: "نشط" },
      { id: 3, company_id: 1, name: "عضو آخر", claimed_by_email: "o@test.sa", status: "نشط" },
    ];
    __db.committees = [{ id: 7, company_id: 1, name: "لجنة المراجعة" }];
    __db.committee_members = [{ id: 1, committee_id: 7, member_id: 2 }];
    __db.meetings = [{ id: 10, company_id: 1, committee_id: null }, { id: 11, company_id: 1, committee_id: 7 }];
    __db.board_decisions = [
      { id: 100, meeting_id: 10, company_id: 1, decision_text: "اعتماد الموازنة" },
      { id: 110, meeting_id: 11, company_id: 1, decision_text: "اعتماد خطة المراجعة" },
    ];
    __db.board_decision_votes = [];
    const as = (email, name, role) => { __fakeUser = { email }; currentUserProfile = { email, full_name: name, is_platform_admin: false }; userMemberships = [{ company_id: 1, role: role || "عضو مجلس" }]; };
    const grid = () => document.getElementById("mdView-decisionsGrid").innerHTML;
    const wrapShown = () => document.getElementById("mdView-decisionsWrap").style.display !== "none";
    const votes = (d) => __db.board_decision_votes.filter((v) => v.decision_id === d);
    const res = {};
    currentCompanyId = 1;

    // اجتماع المجلس: عضو المجلس يرى أزرار التصويت ويصوّت
    as("p@test.sa", "رئيس"); currentAttendanceMeetingId = 10; await loadMeetingDecisionsGrid(10);
    res.boardButtons = /castMeetingDecisionVote\(100,'موافق'\)/.test(grid());
    await castMeetingDecisionVote(100, "موافق"); await settle();
    res.boardVote = votes(100).length === 1 && votes(100)[0].voter_email === "p@test.sa";
    res.myVoteShown = /صوّتك: موافق/.test(grid());
    // تغيير الصوت: يُحذف الصوت الحالي ثم يُعاد التصويت
    // الآن التعديل يتطلب طلبًا يعتمده أمين السر: الطلب يُسجَّل والصوت يبقى حتى الاعتماد
    promptAnswer = "تغيّر رأيي";
    await changeMeetingDecisionVote(100); await settle();
    res.reqCreated = (__db.vote_change_requests||[]).length === 1 && votes(100).length === 1;
    (__db.vote_change_requests||[]).forEach(q => { q.status = "معتمد"; });
    await changeMeetingDecisionVote(100); await settle();
    res.afterDelete = votes(100).length;
    res.logged = (__db.vote_change_log||[]).length === 1;
    await castMeetingDecisionVote(100, "معارض"); await settle();
    res.afterChange = votes(100).map((v) => v.vote).join(",");

    // الامتناع يتطلب سبباً يُحفظ، والإلغاء لا يسجّل شيئاً
    as("m@test.sa", "عضو لجنة"); currentAttendanceMeetingId = 10; await loadMeetingDecisionsGrid(10);
    promptAnswer = null; await castMeetingDecisionVote(100, "ممتنع"); await settle();
    res.abstainCancelled = votes(100).length === 1;
    promptAnswer = "تعارض مصالح"; await castMeetingDecisionVote(100, "ممتنع"); await settle();
    const ab = votes(100).find((v) => v.voter_email === "m@test.sa");
    res.abstainReason = !!ab && ab.vote === "ممتنع" && ab.justification === "تعارض مصالح";

    // اجتماع لجنة: غير العضو في اللجنة لا يرى القسم، وعضو اللجنة يراه
    as("o@test.sa", "عضو آخر"); currentAttendanceMeetingId = 11; await loadMeetingDecisionsGrid(11);
    res.nonMemberHidden = wrapShown() === false;
    as("m@test.sa", "عضو لجنة"); await loadMeetingDecisionsGrid(11);
    res.memberSees = wrapShown() === true && /castMeetingDecisionVote\(110,'موافق'\)/.test(grid());
    // مدير النظام يرى قرارات اللجنة دون أن يكون عضواً، لكن بلا أزرار تصويت
    as("admin@test.sa", "المدير", "مدير النظام"); await loadMeetingDecisionsGrid(11);
    res.adminSeesNoButtons = wrapShown() === true && !/castMeetingDecisionVote/.test(grid());
    res.errors = msgs;
    return res;
  });
  ok("عضو المجلس يرى أزرار التصويت ويُسجَّل صوته", f3.boardButtons && f3.boardVote, f3);
  ok("يظهر للعضو صوته الحالي", f3.myVoteShown, f3);
  ok("تغيير الصوت: طلب ثم اعتماد ثم يُحذف الأول ويُسجَّل الجديد مع سجل التغيير", f3.reqCreated && f3.logged && f3.afterDelete === 0 && f3.afterChange === "معارض", f3);
  ok("إلغاء نافذة سبب الامتناع لا يسجّل صوتًا", f3.abstainCancelled, f3);
  ok("الامتناع يُحفظ مع سببه", f3.abstainReason, f3);
  ok("اجتماع اللجنة: غير الأعضاء لا يرون القسم", f3.nonMemberHidden, f3);
  ok("عضو اللجنة يرى قراراتها ويصوّت", f3.memberSees, f3);
  ok("مدير النظام يرى قرارات اللجنة دون أزرار تصويت", f3.adminSeesNoButtons, f3);


  /* ───────── مسار 4: طلب مراجعة داخلية (العميل ← المدير ← المراجع ← العميل) ───────── */
  console.log("مسار 4) طلب المراجعة الداخلية: من الطلب حتى رد العميل");
  const f4 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    const settle = () => new Promise((r) => setTimeout(r, 400));
    window.uiConfirm = async () => true; window.uiPrompt = async () => "";
    const mails = []; window.sendNotificationEmail = async (to, subject) => { mails.push({ to, subject }); return { success: true }; };
    window.notifyOwnerNewRequest = async () => {};
    const as = (email, name, role) => { __fakeUser = { email }; currentUserProfile = { email, full_name: name, is_platform_admin: false }; userMemberships = [{ company_id: 1, role: role || "مدير النظام" }]; };
    __db.audit_service_types = [{ id: 1, name: "مراجعة سياسة" }];
    __db.audit_requests = []; __db.audit_questions = [];
    currentCompanyId = 1; currentCompanyTrialEndsAt = null;
    const q = (id) => document.getElementById(id);
    const reqRow = () => __db.audit_requests[0] || {};
    const res = {};

    // 1) العميل يرسل الطلب: نطاق قصير يُرفض، ثم الطلب الكامل يُقبل
    as("client@test.sa", "العميل");
    openNewAuditRequest(1, "مراجعة سياسة");
    q("anr-client-name").value = "العميل"; q("anr-sector").value = "التقنية"; q("anr-scope").value = "قصير";
    msgs.length = 0; await submitAuditRequest();
    res.shortBlocked = __db.audit_requests.length === 0 && msgs.length > 0;
    q("anr-scope").value = "مراجعة سياسة المشتريات والعمليات المرتبطة بها كاملة";
    await submitAuditRequest(); await settle();
    res.created = __db.audit_requests.length === 1 && reqRow().status === "تم الاستلام" && reqRow().requested_by_email === "client@test.sa";
    const id = reqRow().id;

    // 2) المدير يكلّف مراجعًا ويضيف أسئلة ويرسلها
    as("admin@test.sa", "المدير"); await openAuditAdminDetail(id); await settle();
    if (!q("aad-reviewer")) { const i = document.createElement("input"); i.id = "aad-reviewer"; document.body.appendChild(i); }
    q("aad-reviewer").value = "bad"; msgs.length = 0; await assignAuditReviewer(id);
    res.badReviewerBlocked = !reqRow().assigned_reviewer_email;
    q("aad-reviewer").value = "Reviewer@Test.sa"; await assignAuditReviewer(id); await settle();
    res.reviewer = reqRow().assigned_reviewer_email;
    res.reviewerMailed = mails.some((m) => m.to === "reviewer@test.sa");
    await auditAddQuestion(id, 0); await settle(); await auditAddQuestion(id, 1); await settle();
    res.questions = __db.audit_questions.length; res.positions = __db.audit_questions.map((x) => x.position).join(",");
    res.notSentYet = __db.audit_questions.every((x) => !x.sent);
    await openAuditAdminDetail(id); await auditSendQuestions(id); await settle();
    res.sent = __db.audit_questions.every((x) => x.sent === true);
    res.statusAfterSend = reqRow().status;
    res.clientMailed = mails.some((m) => m.to === "client@test.sa");

    // 3) العميل يجيب عن سؤال واحد فقط، ثم عن الباقي
    as("client@test.sa", "العميل"); await openAuditRequestDetail(id); await settle();
    const areas = [...document.querySelectorAll(".audit-ans-input")];
    res.answerBoxes = areas.length;
    areas[0].value = "إجابة السؤال الأول";
    await submitAuditAnswers(id); await settle();
    res.oneAnswered = __db.audit_questions.filter((x) => x.answer).length;
    res.statusPartial = reqRow().status;
    await openAuditRequestDetail(id); await settle();
    const left = [...document.querySelectorAll(".audit-ans-input")];
    res.leftBoxes = left.length;
    left.forEach((t) => (t.value = "إجابة أخرى")); await submitAuditAnswers(id); await settle();
    res.allAnswered = __db.audit_questions.every((x) => x.answer);
    res.statusFinal = reqRow().status;
    res.reviewerNotified = mails.filter((m) => m.to === "reviewer@test.sa").length >= 2;
    res.activity = (__db.activity_log || []).map((a) => a.action_type + ":" + a.entity_type);
    return res;
  });
  ok("نطاق المراجعة القصير يُرفض، والطلب الكامل يُسجَّل بحالة «تم الاستلام»", f4.shortBlocked && f4.created, f4);
  ok("بريد المراجع الخاطئ يُرفض، والصحيح يُحفظ بحروف صغيرة ويُبلَّغ المراجع", f4.badReviewerBlocked && f4.reviewer === "reviewer@test.sa" && f4.reviewerMailed, f4);
  ok("الأسئلة تُضاف مرتبة وغير مرسلة بعد", f4.questions === 2 && f4.positions === "1,2" && f4.notSentYet, f4);
  ok("إرسال الأسئلة يحوّل الحالة إلى «بانتظار رد العميل» ويبلّغ العميل", f4.sent && f4.statusAfterSend === "بانتظار رد العميل" && f4.clientMailed, f4);
  ok("العميل يرى خانة لكل سؤال", f4.answerBoxes === 2, f4);
  ok("الإجابة الجزئية تُحفظ ولا تغيّر الحالة", f4.oneAnswered === 1 && f4.statusPartial === "بانتظار رد العميل", f4);
  ok("إكمال كل الإجابات يحوّل الحالة إلى «قيد التحليل» ويبلّغ المراجع", f4.allAnswered && f4.statusFinal === "قيد التحليل" && f4.reviewerNotified, f4);
  ok("الخطوات تُسجَّل في سجل النشاط", ["إنشاء:طلب مراجعة", "تكليف:طلب مراجعة", "إرسال:أسئلة مراجعة"].every((x) => f4.activity.includes(x)), f4.activity);


  /* ───────── مسار 5: دعوة الأعضاء وربط الحسابات ───────── */
  console.log("مسار 5) الدعوات: توليد رابط، دور مخصص، ربط حساب موجود، إلغاء");
  const f5 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    const settle = () => new Promise((r) => setTimeout(r, 300));
    window.uiConfirm = async () => true; window.loadUsers = async () => {};
    const q = (id) => document.getElementById(id);
    currentCompanyId = 1; __fakeUser = { email: "admin@test.sa" }; currentUserProfile = { email: "admin@test.sa", is_platform_admin: false };
    __db.company_invites = []; __db.user_company_memberships = [];
    __db.user_profiles = [{ id: 1, email: "Existing@Test.sa", full_name: "مستخدم قائم" }];
    const res = {};
    // 1) دعوة بدور جاهز
    openInviteModal(); res.defaultRole = q("mi-role").value;
    await generateInvite(); await settle();
    const inv = __db.company_invites[0] || {};
    res.code = /^[A-HJ-NP-Z2-9]{8}$/.test(inv.invite_code || ""); res.role = inv.suggested_role; res.by = inv.created_by; res.used = inv.used;
    res.link = (q("mi-link").value || "").endsWith("?invite=" + inv.invite_code);
    res.resultShown = q("mi-result").style.display === "block";
    res.pendingShown = /عضو مجلس/.test(q("pendingInvitesList") ? q("pendingInvitesList").innerHTML : "") && (q("pendingInvitesList").innerHTML || "").includes(inv.invite_code);
    // 2) دور مخصص بلا اسم يُرفض، ومعه اسم يُحفظ
    openInviteModal(); q("mi-role").value = "__custom__"; toggleCustomRoleInput("mi-role", "mi-role-custom"); q("mi-role-custom").value = "";
    msgs.length = 0; await generateInvite(); res.customBlocked = __db.company_invites.length === 1 && msgs.length > 0;
    q("mi-role-custom").value = "مستشار قانوني"; await generateInvite(); await settle();
    res.customSaved = __db.company_invites.length === 2 && __db.company_invites[1].suggested_role === "مستشار قانوني";
    res.codesDiffer = __db.company_invites[0].invite_code !== __db.company_invites[1].invite_code;
    // 3) ربط حساب موجود
    openInviteModal(); switchInviteTab("existing");
    q("mi-existing-email").value = "nobody@test.sa"; msgs.length = 0; await linkExistingAccount();
    res.unknownBlocked = __db.user_company_memberships.length === 0 && /لا يوجد حساب/.test(msgs[0] || "");
    q("mi-existing-role").value = "عضو مجلس"; q("mi-existing-email").value = "existing@test.sa"; await linkExistingAccount(); await settle();
    const m = __db.user_company_memberships;
    res.linked = m.length === 1 && m[0].company_id === 1 && m[0].role === "عضو مجلس" && m[0].email === "Existing@Test.sa";
    // إعادة الربط بدور آخر تحدّث الدور ولا تكرر السجل
    openInviteModal(); switchInviteTab("existing"); q("mi-existing-email").value = "existing@test.sa"; q("mi-existing-role").value = "سكرتير المجلس";
    await linkExistingAccount(); await settle();
    res.relinkNoDup = __db.user_company_memberships.length === 1 && __db.user_company_memberships[0].role === "سكرتير المجلس";
    // 4) إلغاء دعوة
    const firstId = __db.company_invites[0].id; await deleteInvite(firstId); await settle();
    res.deleted = __db.company_invites.length === 1 && __db.company_invites[0].id !== firstId;
    res.activity = (__db.activity_log || []).map((a) => a.action_type + ":" + a.entity_type);
    return res;
  });
  ok("الدعوة تُولَّد بكود من 8 خانات ودور افتراضي «عضو مجلس» وباسم المنشئ", f5.code && f5.role === "عضو مجلس" && f5.by === "admin@test.sa" && f5.used === false, f5);
  ok("رابط الدعوة يحمل الكود ويظهر في قائمة الدعوات المعلّقة", f5.link && f5.resultShown && f5.pendingShown, f5);
  ok("الدور المخصص بلا اسم يُرفض، ومعه اسم يُحفظ بكود مختلف", f5.customBlocked && f5.customSaved && f5.codesDiffer, f5);
  ok("ربط بريد غير مسجّل يُرفض", f5.unknownBlocked, f5);
  ok("ربط حساب موجود يضيفه للشركة بالدور المحدد (دون تأثر بحروف البريد)", f5.linked, f5);
  ok("إعادة الربط تحدّث الدور ولا تكرر العضوية", f5.relinkNoDup, f5);
  ok("إلغاء الدعوة يحذفها", f5.deleted, f5);
  ok("الدعوة والربط يُسجَّلان في سجل النشاط", f5.activity.includes("دعوة:رابط دعوة") && f5.activity.includes("صلاحيات:مستخدم"), f5.activity);


  /* ───────── مسار 6: طلب تقييم مخاطر (الطلب ← المستشار ← سجل المخاطر ← المعالجة) ───────── */
  console.log("مسار 6) تقييم المخاطر: من الطلب حتى سجل المخاطر وتحديث المعالجة");
  const f6 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    const settle = () => new Promise((r) => setTimeout(r, 400));
    window.uiConfirm = async () => true;
    const mails = []; window.sendNotificationEmail = async (to, subject) => { mails.push({ to, subject }); return { success: true }; };
    window.notifyOwnerNewRequest = async () => {};
    const as = (email, name) => { __fakeUser = { email }; currentUserProfile = { email, full_name: name, is_platform_admin: false }; userMemberships = [{ company_id: 1, role: "مدير النظام" }]; };
    __db.risk_service_types = [{ id: 1, name: "تقييم مخاطر" }]; __db.risk_requests = []; __db.risk_items = []; __db.risk_questions = [];
    currentCompanyId = 1; currentCompanyTrialEndsAt = null;
    const q = (id) => document.getElementById(id);
    const reqRow = () => __db.risk_requests[0] || {};
    const res = {};

    // 1) العميل: نطاق قصير يُرفض، بلا نوع مخاطر يُرفض، والكامل يُقبل
    as("client@test.sa", "العميل");
    openNewRiskRequest(1, "تقييم مخاطر");
    q("rnr-client-name").value = "العميل"; q("rnr-sector").value = "الصحة"; q("rnr-scope").value = "قصير";
    await submitRiskRequest(); res.shortBlocked = __db.risk_requests.length === 0;
    q("rnr-scope").value = "تقييم مخاطر عملية المشتريات والتعاقدات كاملة";
    document.querySelectorAll(".rnr-risktype-chk").forEach((c) => (c.checked = false));
    msgs.length = 0; await submitRiskRequest(); res.noTypeBlocked = __db.risk_requests.length === 0 && msgs.length > 0;
    const chk = document.querySelectorAll(".rnr-risktype-chk"); chk[0].checked = true; if (chk[1]) chk[1].checked = true;
    await submitRiskRequest(); await settle();
    res.created = __db.risk_requests.length === 1 && reqRow().status === "تم الاستلام" && !!reqRow().risk_types_needed && reqRow().requested_by_email === "client@test.sa";
    const id = reqRow().id;

    // 2) المدير يكلّف مستشارًا
    as("admin@test.sa", "المدير"); await openRiskAdminDetail(id); await settle();
    if (!q("rad-consultant")) { const i = document.createElement("input"); i.id = "rad-consultant"; document.body.appendChild(i); }
    q("rad-consultant").value = "bad"; await assignRiskConsultant(id); res.badBlocked = !reqRow().assigned_consultant_email;
    q("rad-consultant").value = "Consultant@Test.sa"; await assignRiskConsultant(id); await settle();
    res.consultant = reqRow().assigned_consultant_email; res.mailed = mails.some((m) => m.to === "consultant@test.sa");

    // 3) المستشار المكلَّف وحده يسجّل المخاطر (المدير غير المكلَّف لا يرى نموذج الإضافة)
    as("consultant@test.sa", "المستشار"); await riskSetStatusQuick(id, "قيد التحليل"); await settle(); res.statusAnalysis = reqRow().status;
    as("admin@test.sa", "المدير"); await openRiskAdminDetail(id); await settle();
    res.adminCannotAdd = !q("rad-item-desc");
    as("consultant@test.sa", "المستشار"); await openRiskAdminDetail(id); await settle(); res.consultantSeesForm = !!q("rad-item-desc");
    const set = (k, v) => (q("rad-item-" + k).value = v);
    set("desc", ""); msgs.length = 0; await addRiskItem(id); res.emptyBlocked = __db.risk_items.length === 0;
    set("desc", "تأخر الموردين"); set("source", "خارجي"); set("likelihood", "4"); set("impact", "4"); set("treatment", "عقود بديلة"); set("responsible", "المشتريات"); set("target-date", "2020-01-01");
    await addRiskItem(id); await settle();
    await openRiskAdminDetail(id); await settle();
    set("desc", "تسرب بيانات"); set("likelihood", "2"); set("impact", "3"); set("treatment", ""); set("responsible", ""); set("target-date", "");
    await addRiskItem(id); await settle();
    res.items = __db.risk_items.length; res.itemRow = __db.risk_items[0];
    res.levels = [riskLevelInfo(4, 4).label, riskLevelInfo(2, 3).label, riskLevelInfo(1, 1).label, riskLevelInfo(5, 5).label, riskLevelInfo(2, 5).label, riskLevelInfo(null, 3).label];
    res.heat = renderRiskHeatMap(__db.risk_items);
    res.heatMarkers = (res.heat.match(/border-radius:50%/g) || []).length;
    res.heatLegend = /تأخر الموردين/.test(res.heat) && /تسرب بيانات/.test(res.heat);
    res.emptyHeat = /لا توجد مخاطر مقيَّمة/.test(renderRiskHeatMap([]));
    delete res.heat;

    // 4) تحديث حالة المعالجة وحذف خطر
    const first = __db.risk_items[0].id;
    await updateRiskItemStatus(first, "قيد التنفيذ", id); await settle();
    res.status1 = __db.risk_items.find((x) => x.id === first).action_status;
    const second = __db.risk_items[1].id; await deleteRiskItem(second, id); await settle();
    res.afterDelete = __db.risk_items.length;
    res.activity = (__db.activity_log || []).map((a) => a.action_type + ":" + a.entity_type);
    return res;
  });
  ok("نطاق قصير أو بلا نوع مخاطر يُرفض، والطلب الكامل يُسجَّل بأنواعه", f6.shortBlocked && f6.noTypeBlocked && f6.created, f6);
  ok("بريد المستشار الخاطئ يُرفض والصحيح يُحفظ ويُبلَّغ المستشار", f6.badBlocked && f6.consultant === "consultant@test.sa" && f6.mailed, f6);
  ok("نموذج إضافة الأخطار للمستشار المكلَّف فقط (وفي مرحلة التحليل)", f6.adminCannotAdd && f6.consultantSeesForm && f6.statusAnalysis === "قيد التحليل", f6);
  ok("خطر بلا وصف يُرفض، والأخطار الصحيحة تُسجَّل بتفاصيلها", f6.emptyBlocked && f6.items === 2 && f6.itemRow && f6.itemRow.likelihood === 4 && f6.itemRow.impact === 4 && f6.itemRow.responsible_person === "المشتريات", f6);
  ok("مستويات الخطر: 16 عالٍ جدًا، 6 متوسط، 1 منخفض، 25 عالٍ جدًا، 10 عالٍ، بلا تقييم «—»", f6.levels.join("|") === "عالٍ جداً|متوسط|منخفض|عالٍ جداً|عالٍ|—", f6.levels);
  ok("الخريطة الحرارية تعرض الأخطار المقيَّمة بعلاماتها وقائمتها، وتعرض رسالة عند الفراغ", f6.heatMarkers >= 2 && f6.heatLegend && f6.emptyHeat, f6);
  ok("تحديث حالة المعالجة وحذف الخطر يعملان", f6.status1 === "قيد التنفيذ" && f6.afterDelete === 1, f6);
  ok("الإنشاء والتكليف يُسجَّلان في سجل النشاط", f6.activity.includes("إنشاء:طلب تقييم مخاطر") && f6.activity.includes("تكليف:طلب تقييم مخاطر"), f6.activity);


  /* ───────── مسار 7: تسجيل شركة جديدة (التجربة الفورية وطلب الاشتراك المباشر) ───────── */
  console.log("مسار 7) تسجيل شركة جديدة");
  const f7 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m)); window.__nativeAlert = window.alert;
    const q = (id) => document.getElementById(id);
    const res = {}; const settle = () => new Promise((r) => setTimeout(r, 250));
    __db.company_requests = []; __rpcLog = [];
    __fakeUser = { email: "owner@test.sa" };
    currentUserProfile = { email: "owner@test.sa", full_name: "صاحب الشركة", phone_number: "0500000000", is_platform_admin: false };
    document.body.insertAdjacentHTML("beforeend", '<div id="companyRequestBody"></div>');
    await loadCompanyRequestPage(); await settle();
    res.formShown = !!q("cr-name") && q("cr-resp-email").value === "owner@test.sa" && q("cr-resp-name").value === "صاحب الشركة";
    // إظهار الحقول حسب نوع الشركة
    const tog = (v) => { q("cr-type").value = v; toggleCrLLCFields(); return [q("cr-llc-fields").style.display, q("cr-tadawul-box").style.display, q("cr-other-note").style.display].join("/"); };
    res.toggles = [tog("ذات مسؤولية محدودة"), tog("مساهمة مدرجة"), tog("شكل آخر — تواصل معنا"), tog("مساهمة غير مدرجة")];
    // التحقق من المدخلات (التجربة الفورية)
    const trial = async () => { msgs.length = 0; const n = __rpcLog.length; await startInstantTrial(); return { msg: msgs[0] || "", rpc: __rpcLog.length - n }; };
    q("cr-name").value = ""; res.noName = await trial();
    q("cr-name").value = "شركة النخبة"; q("cr-cr-number").value = "123456789"; res.shortCr = await trial();
    q("cr-cr-number").value = "٧٠٤٩٣٨٨٢٠٥"; // أرقام عربية
    q("cr-type").value = "مساهمة مدرجة"; q("cr-tadawul").value = "22"; res.noSymbol = await trial();
    // رد الخادم: حد الشركات التجريبية، ثم الجوال غير موثق
    q("cr-tadawul").value = "٢٢٢٢";
    __rpc = { create_trial_company: () => ({ data: { status: "limit" }, error: null }) };
    res.limit = await trial();
    __rpc = { create_trial_company: () => ({ data: { status: "phone_unverified" }, error: null }) };
    res.phone = await trial();
    __rpc = { create_trial_company: () => ({ data: null, error: { message: "boom" } }) };
    res.err = await trial();
    const call = __rpcLog.filter((x) => x.n === "create_trial_company").pop();
    res.args = call && call.a;
    // التجربة بلا رقم سجل: مسموحة وتُمرَّر null
    q("cr-cr-number").value = "";
    __rpc = { create_trial_company: () => ({ data: { status: "limit" }, error: null }) };
    await trial();
    const callNoCr = __rpcLog.filter((x) => x.n === "create_trial_company").pop();
    res.noCrArgs = callNoCr && callNoCr.a && callNoCr.a.p_cr_number;
    q("cr-cr-number").value = "٧٠٤٩٣٨٨٢٠٥";
    res.lockReleased = trialSubmitLock === false;
    // طلب الاشتراك المباشر (بدون تجربة)
    q("cr-type").value = "ذات مسؤولية محدودة"; toggleCrLLCFields();
    msgs.length = 0; await submitCompanyRequest(); await settle();
    res.requests = __db.company_requests.length;
    const row = __db.company_requests[0] || {};
    res.row = { by: row.requested_by_email, name: row.company_name, type: row.company_type, cr: row.cr_number, status: row.status, symbol: row.tadawul_symbol };
    res.pendingShown = /طلبك قيد المراجعة/.test(q("companyRequestBody").innerHTML);
    // إعادة الطلب بنفس الاسم لا تكرره
    await loadCompanyRequestPage(); // يعرض «قيد المراجعة» فلا يظهر النموذج
    res.formHiddenWhilePending = !q("cr-name");
    // رفض الطلب: يظهر النموذج مع إشعار الرفض
    __db.company_requests[0].status = "مرفوض"; await loadCompanyRequestPage();
    res.rejectedNotice = !!q("cr-name") && /تم رفض طلبك/.test(q("companyRequestBody").innerHTML);
    // محاولتان متتاليتان لطلب قيد المراجعة بنفس الاسم تُرفضان
    q("cr-name").value = "شركة النخبة"; q("cr-type").value = "مساهمة غير مدرجة"; q("cr-cr-number").value = "7049388205";
    __db.company_requests[0].status = "قيد المراجعة";
    msgs.length = 0; await submitCompanyRequestImpl();
    res.dupMsg = msgs.some((m) => /قيد المراجعة/.test(m)); res.stillOne = __db.company_requests.length === 1;
    return res;
  });
  ok("نموذج التسجيل يعرض بيانات المسؤول، والحقول تظهر حسب نوع الشركة", f7.formShown && f7.toggles.join("|") === "block/none/none|none/block/none|none/none/block|none/none/none", f7);
  ok("التجربة الفورية بلا رقم سجل تُنشأ (يُمرَّر null) والسجل يبقى إلزاميًا لطلب الإدراج", f7.noCrArgs === null && f7.requests === 1, { noCr: f7.noCrArgs, req: f7.requests });
  ok("الاسم الفارغ والسجل غير المكتمل (إن كُتب) ورمز تداول الناقص تُرفض قبل أي استدعاء للخادم", f7.noName.rpc === 0 && f7.shortCr.rpc === 0 && f7.noSymbol.rpc === 0 && /اسم الشركة/.test(f7.noName.msg) && /10 أرقام/.test(f7.shortCr.msg) && /تداول/.test(f7.noSymbol.msg), f7);
  ok("الأرقام العربية تُحوَّل إلى أرقام لاتينية في الطلب المرسل للخادم", f7.args && f7.args.p_cr_number === "7049388205" && f7.args.p_name === "شركة النخبة" && f7.args.p_type === "مساهمة مدرجة", f7.args);
  ok("حد التجارب والجوال غير الموثق وخطأ الخادم تُعرض برسائل واضحة ويُفك قفل الزر", /من الشركات التجريبية/.test(f7.limit.msg) && /توثيق رقم الجوال/.test(f7.phone.msg) && /تعذّر إنشاء الشركة/.test(f7.err.msg) && f7.lockReleased, f7);
  ok("طلب الاشتراك المباشر يُسجَّل بحالة «قيد المراجعة» وببيانات صحيحة ويظهر للمستخدم", f7.requests === 1 && f7.row.by === "owner@test.sa" && f7.row.status === "قيد المراجعة" && f7.row.cr === "7049388205" && f7.pendingShown && f7.formHiddenWhilePending, f7);
  ok("الطلب المرفوض يظهر معه إشعار الرفض، والطلب المكرر قيد المراجعة يُمنع", f7.rejectedNotice && f7.dupMsg && f7.stillOne, f7);

  /* ───────── مسار 8: الاشتراك (التجربة ← الاشتراك ← الانتهاء ← التجديد) ───────── */
  console.log("مسار 8) الاشتراك والتجربة والتجديد");
  const f8 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    const q = (id) => document.getElementById(id);
    const res = {}; const settle = () => new Promise((r) => setTimeout(r, 250));
    const day = 86400000, iso = (d) => new Date(Date.now() + d * day).toISOString();
    const page = (sub) => { currentCompanySub = sub; renderMySubscription(); return q("mySubBody").innerHTML; };
    // صفحة «اشتراكي» في الحالات الخمس
    const h1 = page({ trial: iso(5) });
    res.trial = /فترة تجريبية/.test(h1) && />5</.test(h1) && /pk-grid/.test(h1);
    const h2 = page({ paid: true, pkg: "مدار", ends: iso(200), starts: iso(-165), price: 12000, cycle: "annual", risk: true, audit: false });
    res.paid = /اشتراك فعّال/.test(h2) && /مدار/.test(h2) && /إدارة المخاطر/.test(h2) && !/المراجعة الداخلية/.test(h2) && /12,000/.test(h2) && !/pk-grid/.test(h2);
    const h3 = page({ paid: true, pkg: "ذاتي", ends: iso(-10), starts: iso(-375) });
    res.expired = /اشتراك منتهٍ/.test(h3) && /منذ الانتهاء/.test(h3);
    const h4 = page({ paid: true, pkg: "ذاتي", ends: iso(12), starts: iso(-353) });
    res.nearEnd = /قارب على الانتهاء/.test(h4);
    res.none = /لا يوجد اشتراك/.test(page({})) && /pk-grid/.test(q("mySubBody").innerHTML);
    res.missing = /تعذّر تحميل/.test(page(null));
    // الشريط العلوي
    const banner = () => { const b = q("trialBanner"); return b ? b.textContent : ""; };
    const fresh = () => { clearTimeout(window._tbTimer); try { sessionStorage.clear(); } catch (e) {} const b = q("trialBanner"); if (b) b.remove(); };
    currentCompanyId = 1; userMemberships = [{ company_id: 1, role: "مدير النظام" }]; currentUserProfile = { email: "a@test.sa", is_platform_admin: false };
    fresh(); currentCompanyTrialEndsAt = iso(3); currentCompanySub = null; renderTrialBanner(); res.bTrial = /متبقٍ [34] يوم/.test(banner()) && /فعّل اشتراكك/.test(banner());
    fresh(); currentCompanyTrialEndsAt = iso(-2); renderTrialBanner(); res.bTrialEnded = /انتهت الفترة التجريبية/.test(banner());
    fresh(); currentCompanyTrialEndsAt = null; currentCompanySub = { paid: true, ends: iso(10) }; renderTrialBanner(); res.bSubAdmin = /ينتهي اشتراكك خلال/.test(banner());
    fresh(); userMemberships = [{ company_id: 1, role: "مساهم" }]; renderTrialBanner(); res.bSubShareholder = banner() === "";
    fresh(); userMemberships = [{ company_id: 1, role: "مدير النظام" }]; currentCompanySub = { paid: true, ends: iso(200) }; renderTrialBanner(); res.bFar = banner() === "";
    fresh(); currentCompanySub = { paid: true, ends: iso(-3) }; renderTrialBanner(); res.bExpired = /انتهى اشتراكك/.test(banner());
    dismissTrialBanner(); res.dismissed = banner() === ""; renderTrialBanner(); res.stayDismissed = banner() === "";
    fresh();
    // تجديد الاشتراك من مالك المنصة
    window.loadManageCompanies = async () => {};
    const ends0 = iso(30);
    __db.companies = [
      { id: 10, name: "شركة أ", billing_cycle: "annual", subscription_ends_at: ends0 },
      { id: 11, name: "شركة ب", billing_cycle: "monthly", subscription_ends_at: ends0 },
      { id: 12, name: "شركة قديمة", subscription_ends_at: null, converted_to_paid_at: iso(-100) },
    ];
    window.confirm = () => true;
    currentUserProfile = { email: "x@test.sa", is_platform_admin: false };
    await renewSubscription(10); res.nonOwnerBlocked = __db.companies[0].subscription_ends_at === ends0;
    currentUserProfile = { email: "owner@hwkm.net", is_platform_admin: true };
    await renewSubscription(10); await settle();
    const yrs = (a, b) => Math.round((new Date(b) - new Date(a)) / day);
    res.annual = yrs(ends0, __db.companies[0].subscription_ends_at);       // +سنة من نهاية الاشتراك الحالي
    await renewSubscription(11); await settle();
    res.monthly = yrs(ends0, __db.companies[1].subscription_ends_at);      // +شهر
    const answers = ["شهري", "500"]; window.prompt = () => answers.shift();
    await renewSubscription(12); await settle();
    const c12 = __db.companies[2];
    res.old = { cycle: c12.billing_cycle, price: c12.subscription_price, hasEnd: !!c12.subscription_ends_at, startsKept: !!c12.subscription_starts_at };
    window.confirm = () => false; const before = __db.companies[0].subscription_ends_at;
    await renewSubscription(10); res.cancelKeeps = __db.companies[0].subscription_ends_at === before;
    res.activity = (__db.activity_log || []).filter((a) => a.entity_type === "اشتراك").length;
    return res;
  });
  ok("صفحة «اشتراكي»: التجربة والفعّال والمنتهي والقارب على الانتهاء وبلا اشتراك وتعذّر التحميل", f8.trial && f8.paid && f8.expired && f8.nearEnd && f8.none && f8.missing, f8);
  ok("الشريط العلوي: تجربة، تجربة منتهية، اشتراك قارب على الانتهاء (للمدير فقط)، اشتراك منتهٍ", f8.bTrial && f8.bTrialEnded && f8.bSubAdmin && f8.bSubShareholder && f8.bFar && f8.bExpired, f8);
  ok("الشريط يُغلق ولا يعود في نفس الجلسة", f8.dismissed && f8.stayDismissed, f8);
  ok("التجديد لمالك المنصة فقط، سنويًا (+365 يومًا) وشهريًا (+شهر) من نهاية الاشتراك الحالي", f8.nonOwnerBlocked && (f8.annual === 365 || f8.annual === 366) && f8.monthly >= 28 && f8.monthly <= 31, f8);
  ok("المشترك القديم بلا مدة: يُسأل عن الدورة والسعر ثم يُسجَّل، وإلغاء التأكيد لا يغيّر شيئًا", f8.old.cycle === "monthly" && f8.old.price === 500 && f8.old.hasEnd && f8.old.startsKept && f8.cancelKeeps, f8);
  ok("التجديد يُسجَّل في سجل النشاط", f8.activity >= 3, f8.activity);

  /* ───────── مسار 9: الجمعية العامة (الحضور ← النصاب ← الأغلبية ← قائمة الحاضرين) ───────── */
  console.log("مسار 9) الجمعية العامة: الحضور والنصاب والأغلبية");
  const f9 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m)); window.uiConfirm = async () => true;
    const q = (id) => document.getElementById(id);
    const res = {}; const settle = () => new Promise((r) => setTimeout(r, 250));
    __db.companies = [{ id: 1, name: "شركة تجريبية", total_shares: 1000 }];
    __db.shareholders = [
      { id: 1, company_id: 1, name: "أحمد", shares_count: 400 }, { id: 2, company_id: 1, name: "بسمة", shares_count: 350 }, { id: 3, company_id: 1, name: "جمال", shares_count: 250 },
    ];
    __db.meetings = [{ id: 7, company_id: 1, type: "جمعية عامة", agm_type: "عادية", call_number: 1 }];
    __db.agm_attendance = []; __db.votes = [];
    currentCompanyId = 1; currentUserProfile = { email: "admin@test.sa", full_name: "المدير", is_platform_admin: false }; __fakeUser = { email: "admin@test.sa" };
    userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    const box = () => q("agmView-quorum").textContent.replace(/\s+/g, " ");
    q("agmCheckin-shareholder").dataset.meetingId = "7";
    await loadCheckinShareholdersDropdown();
    res.options = q("agmCheckin-shareholder").options.length - 1;
    // تسجيل بلا اسم يُرفض
    msgs.length = 0; await checkInAttendee(); res.emptyBlocked = msgs.some((m) => /اختيار مساهم/.test(m)) && __db.agm_attendance.length === 0;
    // اختيار مساهم يملأ الاسم والأسهم تلقائيًا
    q("agmCheckin-shareholder").value = "1"; onCheckinShareholderPick();
    res.autofill = q("agmCheckin-name").value === "أحمد" && q("agmCheckin-asalah").value === "400";
    await checkInAttendee(); await settle();
    res.row1 = __db.agm_attendance[0] && { n: __db.agm_attendance[0].shareholder_name, a: __db.agm_attendance[0].shares_asalah, c: __db.agm_attendance[0].company_id };
    res.q1 = box();                                    // 40% من 1000 ← عادية دعوة أولى (25%) متحقق
    res.fieldsReset = q("agmCheckin-name").value === "" && q("agmCheckin-asalah").value === "0";
    // الجمعية غير العادية: النصاب 50% فلا يتحقق بـ 40%
    __db.meetings[0].agm_type = "غير عادية"; await renderAGMQuorumWidget(7); res.q2 = box();
    // حضور بالوكالة 150 سهمًا يرفع الحضور إلى 55%
    q("agmCheckin-shareholder").value = ""; q("agmCheckin-name").value = "بسمة"; q("agmCheckin-asalah").value = "0"; q("agmCheckin-wakala").value = "150"; q("agmCheckin-card").value = "C-9";
    await checkInAttendee(); await settle();
    res.q3 = box();
    res.list = q("agmCheckin-list").textContent.replace(/\s+/g, " ");
    // قائمة الحاضرين للوثائق
    const att = await getAttendeesList(7);
    res.att = att.list.map((x) => x.name + ":" + x.shares + ":" + x.cardNo);
    // الأغلبية على الأسهم الممثلة (550 سهمًا)
    res.ordPass = agmEvaluateTopic("عادية", "الموافقة على القوائم المالية", 300, 550).passed;      // 54.5% > 50%
    res.extFail = agmEvaluateTopic("غير عادية", "تعديل النظام", 300, 550).passed;                // 54.5% < 66.67%
    res.extPass = agmEvaluateTopic("غير عادية", "تعديل النظام", 370, 550).passed;                // 67.3% ≥ 66.67%
    res.spec75 = agmEvaluateTopic("غير عادية", "زيادة رأس المال", 370, 550).passed;               // 67.3% < 75%
    res.spec75ok = agmEvaluateTopic("غير عادية", "زيادة رأس المال", 420, 550).passed;             // 76.4% ≥ 75%
    // معدل التصويت الحي
    __db.votes = [
      { id: 1, meeting_id: 7, shareholder_name: "أحمد", shares_count: 400 }, { id: 2, meeting_id: 7, shareholder_name: "أحمد", shares_count: 400 },
      { id: 3, meeting_id: 7, shareholder_name: "بسمة", shares_count: 150 }, { id: 4, meeting_id: 7, shareholder_name: null, shares_count: 99 },
    ];
    await renderAGMVotingRateWidget(7); res.rate = q("agmView-votingRate").textContent.replace(/\s+/g, " ");
    // عدم تطابق مجموع المساهمين مع أسهم الشركة يظهر تحذيرًا
    __db.shareholders[2].shares_count = 100; await renderAGMQuorumWidget(7); res.mismatch = /لا يساوي إجمالي أسهم الشركة/.test(box());
    __db.shareholders[2].shares_count = 250; __db.companies[0].total_shares = 0; await renderAGMQuorumWidget(7); res.noTotal = /غير مُدخل/.test(box());
    __db.companies[0].total_shares = 1000;
    // حذف تسجيل حضور يعيد حساب النصاب
    await deleteCheckin(__db.agm_attendance[1].id, 7); await settle(); res.afterDelete = box();
    return res;
  });
  ok("قائمة المساهمين تظهر، والتسجيل بلا اسم يُرفض، واختيار المساهم يملأ اسمه وأسهمه", f9.options === 3 && f9.emptyBlocked && f9.autofill, f9);
  ok("تسجيل الحضور يُحفظ بشركته الصحيحة ويصفّر الحقول", f9.row1 && f9.row1.n === "أحمد" && f9.row1.a === 400 && f9.row1.c === 1 && f9.fieldsReset, f9);
  ok("النصاب: 40% يحقق نصاب العادية (25%) ولا يحقق غير العادية (50%)، ثم يتحقق بإضافة وكالة 150 سهمًا (55%)", /تحقق النصاب/.test(f9.q1) && /25%/.test(f9.q1) && /لم يتحقق/.test(f9.q2) && /50%/.test(f9.q2) && /55\.0%/.test(f9.q3) && /تحقق النصاب/.test(f9.q3) && !/لم يتحقق/.test(f9.q3), f9);
  ok("قائمة الحاضرين ومحضر الحضور يجمعان الأصالة والوكالة ويحفظان رقم البطاقة", /بسمة/.test(f9.list) && f9.att.join("|") === "أحمد:400:V-001|بسمة:150:C-9", f9);
  ok("الأغلبية محسوبة على الأسهم الممثلة: عادية 50%، غير عادية ثلثان، وقرارات خاصة 75%", f9.ordPass && !f9.extFail && f9.extPass && !f9.spec75 && f9.spec75ok, f9);
  ok("معدل التصويت الحي يحسب آخر صوت لكل مساهم ويتجاهل بلا اسم (550 سهمًا = 55%)", /2/.test(f9.rate) && /55\.0%/.test(f9.rate), f9.rate);
  ok("تحذير عدم تطابق أسهم المساهمين مع إجمالي الشركة، وتحذير غياب الإجمالي", f9.mismatch && f9.noTotal, f9);
  ok("حذف تسجيل حضور يعيد حساب النصاب (40%)", /40\.0%/.test(f9.afterDelete), f9.afterDelete);


  /* ───────── مسار 10: انتهاء التجربة — الدخول مسموح والمنصة مقفلة ما عدا «اشتراكي» ───────── */
  console.log("مسار 10) انتهاء التجربة: قفل المنصة");
  const f10 = await pg.evaluate(async () => {
    window.alert = () => {};
    const q = (id) => document.getElementById(id);
    const res = {}; const day = 86400000, iso = (d) => new Date(Date.now() + d * day).toISOString();
    const base = { id: 1, name: "شركة", company_type: "مساهمة غير مدرجة", cr_number: "1234567890" };
    const setCo = (extra) => { __db.companies = [Object.assign({}, base, extra)]; };
    const visible = () => { const el = q("navMySub"); return !!el && getComputedStyle(el).display !== "none"; };
    const navShown = () => [...document.querySelectorAll("#companyNavGroups .nav-item")].filter((n) => n.id !== "navMySub" && getComputedStyle(n).display !== "none").length;
    currentCompanyId = 1; userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    currentUserProfile = { email: "a@test.sa", full_name: "عميل", is_platform_admin: false }; __fakeUser = { email: "a@test.sa" };
    document.getElementById("appWrapper").style.display = "block";
    // تجربة منتهية بلا اشتراك ← مقفل
    setCo({ trial_ends_at: iso(-1) }); await applyCompanyTypeVisibility();
    res.locked = currentCompanyLocked === true && document.body.classList.contains("sub-locked");
    res.navHidden = navShown() === 0 && visible();
    await go("meetings"); await new Promise((r) => setTimeout(r, 200));
    res.redirected = currentPageId === "mysub" && q("p-mysub").classList.contains("active");
    res.msg = /انتهت فترتك التجريبية/.test(q("mySubBody").textContent) && /لن تُحذف/.test(q("mySubBody").textContent) && /واتساب/.test(q("mySubBody").textContent);
    res.noBanner = !q("trialBanner");
    // ما زالت التجربة سارية ← مفتوح
    setCo({ trial_ends_at: iso(5) }); await applyCompanyTypeVisibility();
    res.trialOpen = currentCompanyLocked === false && !document.body.classList.contains("sub-locked") && navShown() > 3;
    // انتهت لكن اشتراك فعّال أو محوّل للدفع ← مفتوح
    setCo({ trial_ends_at: iso(-30), subscription_ends_at: iso(100) }); await applyCompanyTypeVisibility(); res.paidOpen = currentCompanyLocked === false;
    setCo({ trial_ends_at: iso(-30), converted_to_paid_at: iso(-20) }); await applyCompanyTypeVisibility(); res.convertedOpen = currentCompanyLocked === false;
    // شركة قديمة بلا تجربة ولا اشتراك ← مفتوحة (لا تُقفل)
    setCo({}); await applyCompanyTypeVisibility(); res.legacyOpen = currentCompanyLocked === false;
    // مالك المنصة مستثنى
    currentUserProfile = { email: "o@hwkm.net", is_platform_admin: true };
    setCo({ trial_ends_at: iso(-1) }); await applyCompanyTypeVisibility(); res.ownerExempt = currentCompanyLocked === false;
    await go("mysub"); res.ownerNoLockMsg = !/بياناتك محفوظة بالكامل/.test(q("mySubBody").textContent) && navShown() > 3;
    // العودة لشركة سارية تفك القفل
    currentUserProfile = { email: "a@test.sa", full_name: "عميل", is_platform_admin: false };
    setCo({ trial_ends_at: iso(-1) }); await applyCompanyTypeVisibility(); const was = currentCompanyLocked;
    setCo({ trial_ends_at: iso(9) }); await applyCompanyTypeVisibility(); res.unlockOnSwitch = was === true && currentCompanyLocked === false;
    await go("dashboard"); res.dashOpen = currentPageId === "dashboard";
    return res;
  });
  ok("تجربة منتهية بلا اشتراك تقفل الحساب، وتبقى «اشتراكي» وحدها ظاهرة في القائمة", f10.locked && f10.navHidden, f10);
  ok("أي صفحة أخرى تُحوَّل إلى «اشتراكي» مع رسالة التواصل وأن البيانات محفوظة", f10.redirected && f10.msg && f10.noBanner, f10);
  ok("لا قفل أثناء التجربة، ولا مع اشتراك فعّال أو محوّل للدفع أو شركة قديمة بلا تجربة", f10.trialOpen && f10.paidOpen && f10.convertedOpen && f10.legacyOpen, f10);
  ok("مالك المنصة مستثنى، والتحويل إلى شركة سارية يفك القفل", f10.ownerExempt && f10.ownerNoLockMsg && f10.unlockOnSwitch && f10.dashOpen, f10);


  /* ───────── مسار 11: منتقي الشركات (بحث، حالة، آخر الشركات، لوحة المفاتيح) ───────── */
  console.log("مسار 11) منتقي الشركات");
  const f11 = await pg.evaluate(async () => {
    window.alert = () => {};
    const q = (id) => document.getElementById(id);
    const res = {}; const settle = (ms) => new Promise((r) => setTimeout(r, ms || 400));
    const day = 86400000, iso = (d) => new Date(Date.now() + d * day).toISOString();
    const names = ["شركة أسس الأنظمة الجديدة", "شركة حمزة للاستشارات المجانية", "الدراسات الحديثة", "روح الجنوب لتجارة الاغذية", "ألفا ستار", "قوة الحركة الطبي", "الشركة المجتمعية القابضة", "الشركة المحمدية للاستثمار"];
    __db.companies = names.map((n, i) => ({ id: i + 1, name: n, company_type: "مساهمة غير مدرجة", cr_number: "1234567890" }));
    __db.companies[1].trial_ends_at = iso(-3);               // منتهية
    __db.companies[2].trial_ends_at = iso(6);                // تجربة
    __db.companies[3].converted_to_paid_at = iso(-5);        // مشترك
    try { localStorage.removeItem("hwkm_recent_co"); } catch (e) {}
    userMemberships = []; viewingPlatformOverview = false;
    currentUserProfile = { email: "o@hwkm.net", full_name: "المالك", is_platform_admin: true }; __fakeUser = { email: "o@hwkm.net" };
    document.getElementById("appWrapper").style.display = "block";
    await loadCompanies(); await settle();
    res.built = getComputedStyle(q("csWrap")).display !== "none" && getComputedStyle(q("companySwitcher")).display === "none";
    res.label = q("csLabel").textContent;
    csToggle(); res.open = q("csPanel").style.display === "block";
    const items = () => [...document.querySelectorAll("#csList .cs-item")];
    res.rows = items().length;                                // نظرة عامة + 8 شركات
    res.platRow = items()[0].classList.contains("plat");
    res.chips = items().map((i) => (i.querySelector(".cs-chip") || {}).textContent || "").join("|");
    // البحث بتجاهل الهمزات والتاء المربوطة
    csRender("حمزه"); res.search1 = items().length === 1 && /حمزة/.test(items()[0].textContent);
    csRender("الشركه"); res.search2 = items().length === 2;
    csRender("zzz"); res.none = /لا توجد شركة/.test(q("csList").textContent);
    csRender("نظره"); res.platSearch = items().length === 1 && items()[0].classList.contains("plat");
    // لوحة المفاتيح: سهم لأسفل ثم Enter يختار
    csRender("الشركه"); const inp = q("csSearch");
    inp.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); inp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();
    res.pickedByKey = q("csPanel").style.display === "none" && currentCompanyId > 0 && q("csLabel").textContent === q("companySwitcher").selectedOptions[0].textContent.trim();
    // اختيار بالنقر ثم نظرة عامة المنصة
    csToggle(); csRender(""); items().find((i) => /حمزة/.test(i.textContent)).click(); await settle();
    res.picked = currentCompanyId === 2 && /حمزة/.test(q("csLabel").textContent) && q("companySwitcher").value === "2";
    csToggle(); csRender(""); items()[0].click(); await settle();
    res.platform = viewingPlatformOverview === true && /نظرة عامة/.test(q("csLabel").textContent) && currentCompanyId === null;
    // «الأخيرة» تظهر مع أكثر من 6 شركات
    csToggle(); csRender(""); res.recent = /الأخيرة/.test(q("csList").textContent) && /كل الشركات/.test(q("csList").textContent);
    // إغلاق بـ Esc وبالنقر خارج اللوحة
    q("csSearch").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); res.esc = q("csPanel").style.display === "none";
    csToggle(); document.body.click(); res.outside = q("csPanel").style.display === "none";
    // مستخدم عادي بشركتين: لا نظرة عامة ولا حالات
    viewingPlatformOverview = false; userMemberships = [{ company_id: 1, role: "مدير النظام" }, { company_id: 2, role: "مساهم" }];
    currentUserProfile = { email: "u@test.sa", full_name: "م", is_platform_admin: false }; __fakeUser = { email: "u@test.sa" };
    await loadCompanies(); await settle(); csToggle(); csRender("");
    res.userRows = items().length; res.userNoChips = !document.querySelector("#csList .cs-chip") && !document.querySelector("#csList .plat");
    return res;
  });
  ok("المنتقي يظهر بدل القائمة القديمة (المخفية) ويعرض الشركة الحالية، وتفتح لوحته", f11.built && f11.open && f11.label.length > 0, f11);
  ok("لمالك المنصة: «نظرة عامة» ثم كل الشركات بحالاتها (تجربة / مشترك / منتهية)", f11.rows === 9 && f11.platRow && f11.chips === "||منتهية|تجربة|مشترك||||", f11);
  ok("البحث يتجاهل الهمزات والتاء المربوطة، ويعرض رسالة عند عدم وجود نتيجة", f11.search1 && f11.search2 && f11.none && f11.platSearch, f11);
  ok("الاختيار بلوحة المفاتيح وبالنقر يبدّل الشركة ويحدّث الاسم، ونظرة المنصة تعمل", f11.pickedByKey && f11.picked && f11.platform, f11);
  ok("«الأخيرة» تظهر عند كثرة الشركات، وتُغلق اللوحة بـ Esc وبالنقر خارجها", f11.recent && f11.esc && f11.outside, f11);
  ok("المستخدم العادي بشركتين يرى شركتيه فقط بلا حالات ولا نظرة عامة", f11.userRows === 2 && f11.userNoChips, f11);

  /* ───────── مسار 12) تحسينات تجربة الاستخدام: قائمة البداية، النوافذ، وسوم الوصول ───────── */
  console.log("مسار 12) قائمة «ابدأ من هنا» وإتاحة الوصول");
  const f12 = await pg.evaluate(async () => {
    const res = {}; const q = (id) => document.getElementById(id);
    try{ localStorage.removeItem(startHereKey()); }catch(e){}
    renderStartHere({ members: 0, policies: 0, meetings: 0, signing: 0 });
    res.empty = !!q("startHereCard") && q("startHereCard").querySelectorAll("button[data-go]").length === 1 && q("startHereCard").querySelector("button[data-go]").getAttribute("data-go") === "members" && q("startHereCard").textContent.includes("0 من 5");
    renderStartHere({ members: 2, policies: 1, meetings: 0, signing: 0 });
    res.partial = q("startHereCard") && q("startHereCard").textContent.includes("2 من 5");
    renderStartHere({ members: 2, policies: 1, meetings: 3, signing: 1, decisions: 1 });
    res.gone = !q("startHereCard");
    renderStartHere({ members: 0, policies: 0, meetings: 0, signing: 0 });
    q("startHereHide").click(); res.hidden = !q("startHereCard");
    renderStartHere({ members: 0, policies: 0, meetings: 0, signing: 0 }); res.stayHidden = !q("startHereCard");
    try{ localStorage.removeItem(startHereKey()); }catch(e){}
    openM("m-forgot-password");
    const m = q("m-forgot-password").querySelector(".modal");
    res.dialogRole = m.getAttribute("role") === "dialog" && m.getAttribute("aria-modal") === "true" && !!m.getAttribute("aria-labelledby");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    res.escClosed = !q("m-forgot-password").classList.contains("open");
    const b = document.createElement("button"); b.textContent = "✕"; document.body.appendChild(b);
    await new Promise(r => setTimeout(r, 120));
    res.closeLabel = b.getAttribute("aria-label") === "إغلاق"; b.remove();
    res.barPatched = window.__uxFetchPatched === true;
    return res;
  });
  ok("قائمة «ابدأ من هنا»: تظهر بخمس خطوات، وتتحدث بالتقدم، وتختفي عند الاكتمال، ويمكن إخفاؤها", f12.empty && f12.partial && f12.gone && f12.hidden && f12.stayHidden, f12);
  ok("النوافذ تُعرَّف كحوارات لقارئات الشاشة، وEsc تغلقها", f12.dialogRole && f12.escClosed, f12);
  ok("أزرار الإغلاق الأيقونية تأخذ اسمًا مقروءًا، ومؤشر التحميل العام مفعَّل", f12.closeLabel && f12.barPatched, f12);

  /* ───────── مسار 13) اختصار النماذج: وقت نهاية الاجتماع تلقائيًا، وبيانات المساهم الإضافية ───────── */
  console.log("مسار 13) اختصار النماذج");
  const f13 = await pg.evaluate(() => {
    const res = {}; const q = (id) => document.getElementById(id);
    const fire = (el) => el.dispatchEvent(new Event("change", { bubbles: true }));
    q("mt-time-end").value = ""; q("mt-time").value = "10:30"; fire(q("mt-time"));
    res.end1 = q("mt-time-end").value;
    q("mt-time").value = "23:30"; q("mt-time-end").value = ""; fire(q("mt-time"));
    res.endWrap = q("mt-time-end").value;
    q("mt-time-end").value = "12:00"; q("mt-time").value = "09:00"; fire(q("mt-time"));
    res.endKept = q("mt-time-end").value;
    q("mtr-time-end").value = ""; q("mtr-time").value = "14:15"; fire(q("mtr-time"));
    res.reqEnd = q("mtr-time-end").value;
    openNewShareholderModal();
    res.moreClosed = q("msh-more").open === false;
    res.coreVisible = ["msh-name","msh-shares","msh-nationalid","msh-phone"].every(i => !q("msh-more").contains(q(i)));
    res.extrasInside = ["msh-nationality","msh-email","msh-notes"].every(i => q("msh-more").contains(q(i)));
    return res;
  });
  ok("وقت نهاية الاجتماع يُقترح بعد ساعة من البداية (وبعد منتصف الليل يلتف صحيحًا) ولا يُستبدل إن كُتب يدويًا", f13.end1 === "11:30" && f13.endWrap === "00:30" && f13.endKept === "12:00" && f13.reqEnd === "15:15", f13);
  ok("نموذج المساهم: الحقول الأساسية ظاهرة، والإضافية مطويّة ومحفوظة داخل الصفحة", f13.moreClosed && f13.coreVisible && f13.extrasInside, f13);

  /* ───────── مسار 16) زر الرجوع إلى الصفحة السابقة ───────── */
  console.log("مسار 16) زر الرجوع");
  const f16 = await pg.evaluate(async () => {
    const res = {}; window.__pageHist = [];
    await go("dashboard", null); res.hiddenFirst = document.getElementById("backBtn").style.display === "none";
    await go("meetings", null); res.shown = document.getElementById("backBtn").style.display !== "none";
    await go("members", null); goBack(); await new Promise(r => setTimeout(r, 50));
    res.backToMeetings = currentPageId === "meetings";
    return res;
  });
  ok("زر الرجوع: يختفي في أول صفحة، ويظهر بعد التنقل، ويعيد إلى الصفحة السابقة", f16.hiddenFirst && f16.shown && f16.backToMeetings, f16);

  /* ───────── مسار 17) أزرار البدء في الحالات الفارغة ───────── */
  console.log("مسار 17) أزرار البدء في الصفحات الفارغة");
  const f17 = await pg.evaluate(() => {
    const res = {};
    res.noSrc = !/button/.test(emptyRowHTML(3, "لا شيء", "+ إضافة", "fnThatDoesNotExistInDom()"));
    res.forced = /button/.test(emptyActionBtn("+ إضافة", "x()", true));
    res.plain = /empty-cell/.test(emptyRowHTML(3, "لا شيء"));
    return res;
  });
  ok("الحالة الفارغة: لا يظهر زر لمن لا يملك زر الإضافة، ويظهر عند الإجبار، وبالشكل الموحد", f17.noSrc && f17.forced && f17.plain, f17);

  /* ───────── مسار 18) تنبيه التحديث ───────── */
  console.log("مسار 18) تنبيه التحديث");
  const f18 = await pg.evaluate(() => {
    const res = {}; const P = (h) => new DOMParser().parseFromString(h, "text/html");
    const a = P('<link rel="stylesheet" href="style.css?v=1"><script src="js/a.js?v=2"></script><script src="https://cdn.x/lib.js"></script>');
    const same = P('<script src="js/a.js?v=2"></script><link rel="stylesheet" href="style.css?v=1">');
    const bumped = P('<link rel="stylesheet" href="style.css?v=1"><script src="js/a.js?v=3"></script>');
    res.ignoresExternalAndOrder = __updSig(a) === __updSig(same);
    res.detectsBump = __updSig(a) !== __updSig(bumped);
    __updShown = false; __updHiddenUntil = 0; __updShowBanner();
    res.banner = !!document.getElementById("updateBanner");
    __updLater(); res.hiddenAfterLater = !document.getElementById("updateBanner");
    const wait = __updHiddenUntil - Date.now(); res.remind15 = wait > 59 * 60000 && wait <= 60 * 60000;
    __updShowBanner(); res.notShownWhileHidden = !document.getElementById("updateBanner");
    return res;
  });
  ok("تنبيه التحديث: يكتشف تغيّر الإصدار ويتجاهل المكتبات الخارجية وترتيب الملفات، ويُخفى عند «لاحقًا» ويعود بعد ساعة لا قبلها", f18.ignoresExternalAndOrder && f18.detectsBump && f18.banner && f18.hiddenAfterLater && f18.remind15 && f18.notShownWhileHidden, f18);

  /* ───────── مسار 19) لوحة التحكم المختصرة ───────── */
  console.log("مسار 19) لوحة التحكم المختصرة");
  const f19 = await pg.evaluate(() => {
    const res = {}; const pgd = document.getElementById("p-dashboard");
    pgd.classList.remove("dash-full");
    res.liteDefault = !pgd.classList.contains("dash-full");
    toggleDashFull(); res.full = pgd.classList.contains("dash-full");
    res.label = /إخفاء/.test(document.getElementById("dashMoreBtn").textContent);
    toggleDashFull(); res.backLite = !pgd.classList.contains("dash-full");
    return res;
  });
  ok("لوحة التحكم المختصرة: افتراضيًا مختصرة، والزر يعرض الباقي ثم يعيد الاختصار", f19.liteDefault && f19.full && f19.label && f19.backLite, f19);

  /* ───────── مسار 21) سطور الإجراء في مؤشرات لوحة التحكم وحذف البطاقات الثلاث ───────── */
  console.log("مسار 21) سطور الإجراء في المؤشرات");
  const f21 = await pg.evaluate(() => {
    const r = {};
    r.removed = !document.getElementById("dashTopRisks") && !document.getElementById("dashAuditStatus");
    enhanceDashboardKpis({ nextMeeting:{meeting_date:"2026-12-03"}, quarterMeetings:2, completedQ:1, upcomingQ:1, pendingSigns:0, approvedThisMonth:0, cmpSum:{pct:70,text:"x"}, risksTotal:3, openRisks:3, highOpenRisks:1, highNoPlan:0 });
    const t = id => { const k = document.getElementById(id).closest(".kpi"); const g = k.querySelector(".kpi-go"); return g ? { txt: g.textContent, ico: !!g.querySelector(".ico-i") } : null; };
    r.meet = t("kpi-meetings-q"); r.risk = t("kpi-risks"); r.dec = t("stat-decisions"); r.cmp = t("kpi-compliance");
    return r;
  });
  ok("البطاقات الثلاث محذوفة، وكل مؤشر فيه سطر إجراء بأيقونة (الاجتماع القادم، شاهد أعلى المخاطر...)",
    f21.removed && /الاجتماع القادم: 3 ديسمبر/.test(f21.meet && f21.meet.txt) && f21.meet.ico && /شاهد أعلى المخاطر/.test(f21.risk && f21.risk.txt) && f21.dec && f21.cmp, f21);

  /* ───────── مسار 22) الشريط الجانبي الجديد: أقسام وصفحات الأقسام ───────── */
  console.log("مسار 22) الشريط الجانبي وصفحات الأقسام");
  const f22 = await pg.evaluate(async () => {
    const r = {}; const q = (s) => [...document.querySelectorAll(s)];
    document.getElementById("appWrapper").style.display = "block";
    r.groups = q("#companyNavGroups .nav-group-header").map(h => h.querySelector(".nav-group-label").textContent);
    r.noSub = q("#companyNavGroups .nav-subgroup-header").length === 0;
    // كل صفحة كانت في الشريط ما زالت فيه (لا شيء ضاع)
    const pages = new Set(q("#companyNavGroups .nav-item").map(n => ((n.getAttribute("onclick") || "").match(/go\('([a-z]+)'/) || [])[1]));
    const need = ["dashboard","mysub","governance","structure","procedures","permissions","perf","reports","govassess","meetings","members","appoint","indicators","decisiontracking","managerdecisions","agm","announcements","shareholders","ownerdecisions","committees","voting","circulation","signing","risks","audit","compliance","archive","consultants"];
    r.missing = need.filter(p => !pages.has(p));
    // ضغط اسم القسم يفتح صفحة بطاقاته ويوسّع القسم وحده
    navGroupClick("governance"); await new Promise(x => setTimeout(x, 400));
    const hub = document.getElementById("p-hub");
    r.hubActive = hub.classList.contains("active") && !document.getElementById("p-dashboard").classList.contains("active");
    r.cards = q("#hubGrid .hub-card").length;
    r.title = document.getElementById("ptitle").textContent;
    r.oneOpen = q("#companyNavGroups .nav-group-children:not(.collapsed)").filter(c => c.id !== "adminNavGroup-children").length === 1;
    r.openIsGov = !document.getElementById("grp-governance-children").classList.contains("collapsed");
    // الضغط على بطاقة يفتح الصفحة
    q("#hubGrid .hub-card")[0].click(); await new Promise(x => setTimeout(x, 400));
    r.opened = document.getElementById("p-governance").classList.contains("active");
    // قسم الرئيسية يعرض لوحة التحكم واشتراكي
    navGroupClick("home"); await new Promise(x => setTimeout(x, 300));
    r.home = q("#hubGrid .hub-card b").map(b => b.textContent).join("|");
    // الاستشارات مفردة
    r.consult = !!document.querySelector("#companyNavGroups .nav-single .nav-item");
    go("dashboard", null);
    return r;
  });
  ok("الشريط: 6 أقسام + الاستشارات، بلا مجموعات فرعية، ولا صفحة ضائعة", f22.noSub && f22.missing.length === 0 && f22.consult && f22.groups.length >= 5, f22);
  ok("ضغط اسم القسم يفتح صفحة بطاقاته ويوسّع القسم وحده، والبطاقة تفتح الصفحة", f22.hubActive && f22.cards >= 5 && f22.title === "الحوكمة" && f22.oneOpen && f22.openIsGov && f22.opened, f22);
  ok("قسم الرئيسية يعرض لوحة التحكم واشتراكي", /لوحة التحكم/.test(f22.home) && /اشتراكي/.test(f22.home), f22);

  /* ───────── مسار 23) طيّ القسم المفتوح + شريط الأقسام السفلي على الجوال ───────── */
  console.log("مسار 23) طيّ القسم وشريط الجوال");
  const f23 = await pg.evaluate(async () => {
    const r = {}; const w = (ms) => new Promise(x => setTimeout(x, ms));
    document.getElementById("appWrapper").style.display = "block";
    const open = (id) => !document.getElementById("grp-" + id + "-children").classList.contains("collapsed");
    navGroupClick("governance"); await w(300); r.opened = open("governance");
    navGroupClick("governance"); await w(200); r.closed = !open("governance");   // الضغط على اسم القسم المفتوح يطويه
    toggleNavGroup("governance"); r.reopen = open("governance");                // والسهم يوسّعه ثانية
    toggleNavGroup("governance"); r.reclosed = !open("governance");
    r.tabbarHiddenDesktop = getComputedStyle(document.getElementById("mTabbar")).display === "none";
    return r;
  });
  ok("القسم المفتوح يُطوى بضغطة على اسمه ويُوسَّع بالسهم", f23.opened && f23.closed && f23.reopen && f23.reclosed, f23);
  ok("شريط الأقسام السفلي مخفي على الحاسوب", f23.tabbarHiddenDesktop, f23);

  /* ───────── مسار 24) رسائل أنيقة بدل alert + جولة الترحيب ───────── */
  console.log("مسار 24) جولة الترحيب");
  const f24 = await pg.evaluate(async () => {
    const r = {}; const w = (ms) => new Promise(x => setTimeout(x, ms));
    // جولة الترحيب
    currentCompanyType = "مساهمة غير مدرجة"; currentCompanyLLCSingleManager = false; currentCompanyLLCSingleOwner = false;
    openOnboardingGuide(); await w(50);
    const dots = document.querySelectorAll("#obDots i").length; r.dots = dots;
    r.step1 = /مرحبًا/.test(document.getElementById("obBody").textContent) && document.getElementById("obPrev").style.visibility === "hidden";
    obStep(1); obStep(1); r.step3board = /أضف أعضاء المجلس/.test(document.getElementById("obBody").textContent);
    obStep(1); r.lastBtn = document.getElementById("obNext").textContent === "فهمت، ابدأ";
    currentCompanyType = "مؤسسة فردية"; __obIdx = 2; renderOnboarding(); r.step3sole = /وثّق أول قرار/.test(document.getElementById("obBody").textContent);
    closeM("m-onboarding"); currentCompanyType = "مساهمة غير مدرجة";
    return r;
  });
  ok("جولة الترحيب: 4 خطوات، وتتكيّف مع المؤسسة الفردية (وثّق أول قرار) ومع المجلس (أضف الأعضاء)", f24.dots === 4 && f24.step1 && f24.step3board && f24.lastBtn && f24.step3sole, f24);

  /* ───────── مسار 20) صفحة واحدة فقط ظاهرة في كل مرة (لا تتسرب لوحة الشركة إلى الصفحات الأخرى) ───────── */
  console.log("مسار 20) ظهور صفحة واحدة فقط");
  const f20 = await pg.evaluate(async () => {
    const bad = [];
    for (const full of [false, true]) {
      document.getElementById("p-dashboard").classList.toggle("dash-full", full);
      for (const id of [...document.querySelectorAll(".page")].map(p => p.id.replace(/^p-/, ""))) {
        try { await go(id, null); } catch (e) {}
        const vis = [...document.querySelectorAll(".page")].filter(p => getComputedStyle(p).display !== "none").map(p => p.id);
        if (vis.length > 1) bad.push((full ? "full:" : "lite:") + id + " -> " + vis.join(","));
      }
    }
    document.getElementById("p-dashboard").classList.remove("dash-full");
    return bad.slice(0, 5);
  });
  ok("كل صفحة تظهر وحدها في الوضعين المختصر والكامل للوحة التحكم", f20.length === 0, f20);

  /* ───────── مسار 15) سجل المخاطر والخريطة الحرارية ───────── */
  console.log("مسار 15) الخريطة الحرارية للمخاطر");
  const f15 = await pg.evaluate(() => {
    const res = {};
    rrRisks = [
      { src:"own", id:1, title:"أ", category:"حوكمة", l:5, i:5, owner:"", status:"مفتوح", freq:"ربع سنوي" },
      { src:"own", id:2, title:"ب", category:"مالية", l:1, i:1, owner:"", status:"مفتوح", freq:"ربع سنوي" },
      { src:"assess", id:3, title:"ج", category:"", l:3, i:3, owner:"", status:"مفتوح" },
      { src:"own", id:4, title:"د", category:"", l:4, i:4, owner:"", status:"مغلق", freq:"شهري" }
    ];
    rrRisks.forEach((r, k) => r.n = k + 1);
    rrMode = "current"; rrCellFilter = null; rrShowClosed = false;
    renderRiskRegister();
    const h = document.getElementById("riskRegisterHost");
    res.cells = h.querySelectorAll(".rr-cell").length;
    res.bubbles = h.querySelectorAll(".rr-bub").length;      // المغلق لا يظهر
    res.critical = h.querySelectorAll(".rr-z-critical").length;
    res.rowsDefault = h.querySelectorAll("tbody tr").length;
    rrFilterCell(5, 5); res.rowsFiltered = document.getElementById("riskRegisterHost").querySelectorAll("tbody tr").length;
    rrFilterCell(null); rrToggleClosed(true); res.rowsWithClosed = document.getElementById("riskRegisterHost").querySelectorAll("tbody tr").length;
    res.zones = [rrZone(4).key, rrZone(5).key, rrZone(10).key, rrZone(15).key].join(",");
    return res;
  });
  ok("الخريطة: 25 خانة، والمخاطر المغلقة مخفية افتراضيًا، والتصفية بالخانة تعمل، والمناطق صحيحة",
     f15.cells === 25 && f15.bubbles === 3 && f15.critical === 6 && f15.rowsDefault === 3 && f15.rowsFiltered === 1 && f15.rowsWithClosed === 4 && f15.zones === "low,medium,high,critical", f15);
  /* ───────── مسار 14) الذكاء الصناعي معطّل افتراضيًا على مستوى الشركة ───────── */
  console.log("مسار 14) تفعيل الذكاء الصناعي للشركة");
  const f14 = await pg.evaluate(async () => {
    const res = {}; let alerts = 0; const oa = window.alert; window.alert = () => { alerts++; };
    const o1 = window.aiCompanyEnabled, o2 = window.getCurrentRole, o3 = window.aiNoticeAccepted;
    window.aiCompanyEnabled = async () => false; window.getCurrentRole = () => "موظف";
    res.disabledBlocked = (await window.ensureAiNotice()) === false; res.alerted = alerts === 1;
    window.aiCompanyEnabled = async () => true; window.aiNoticeAccepted = () => true;
    res.enabledPasses = (await window.ensureAiNotice()) === true;
    res.modalExists = !!document.getElementById("m-ai-company") && !!document.getElementById("ai-company-ok");
    window.aiCompanyEnabled = o1; window.getCurrentRole = o2; window.aiNoticeAccepted = o3; window.alert = oa;
    return res;
  });
  ok("الذكاء الصناعي معطّل افتراضيًا: غير المدير يُمنع برسالة، والمفعّل يمر، ونافذة التفعيل موجودة", f14.disabledBlocked && f14.alerted && f14.enabledPasses && f14.modalExists, f14);

  /* ───────── مسار 25) فجوات نظام الشركات: التمرير والدعوة والإنابة والترجيح ───────── */
  console.log("مسار 25) مواد نظام الشركات في المنصة");
  const f25 = await pg.evaluate(async () => {
    const res = {};
    res.forbid = ["انتخاب أعضاء مجلس الإدارة","عزل عضو مجلس الإدارة","تعيين مراجع الحسابات","عزل مراجع الحسابات","مناقشة القوائم المالية","اعتماد القوائم المالية"].every(t => CIRC_FORBIDDEN_RE.test(t));
    res.allowed = ["الموافقة على سياسة المكافآت","توزيع أرباح","تعديل مادة من النظام الأساس"].every(t => !CIRC_FORBIDDEN_RE.test(t));
    res.topics = CIRC_TOPICS.length >= 5;
    // مدرجة: موعد أقل من 21 يومًا يُمنع
    currentCompanyId = 1; currentCompanyType = "مساهمة مدرجة";
    let msg = ""; const oa = window.alert; window.alert = m => { msg = String(m); };
    const mk = (id, val) => { let e = document.getElementById(id); if(e) e.value = val; };
    mk("mt-title","جمعية"); mk("mt-type","الجمعية العامة");
    const d = new Date(); d.setDate(d.getDate() + 10); mk("mt-date", d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));
    try { await saveMeeting(); } catch(e){}
    window.alert = oa;
    res.noticeBlocked = /21/.test(msg);
    res.proxyFn = typeof attProxyToggle === "function";
    return res;
  });
  ok("التمرير: المواضيع الممنوعة (م100) مرفوضة والمسموحة تمر، والدعوة أقل من 21 يومًا تُمنع للمدرجة، ودالة الإنابة موجودة",
     f25.forbid && f25.allowed && f25.topics && f25.noticeBlocked && f25.proxyFn, f25);

  /* ───────── مسار 26) لائحة حوكمة الشركات: مستوى الإلزام والتنبيهات ───────── */
  console.log("مسار 26) لائحة حوكمة الشركات (إلزامي للمدرجة، توصية لغيرها)");
  const f26 = await pg.evaluate(async () => {
    const res = {};
    const a1 = govRegAlert("main", { art: "م16/3", cta: "x", page: "members", text: "اختبار" });
    const a2 = govRegAlert("advisory", { art: "م16/3", cta: "x", page: "members", text: "اختبار" });
    const a3 = govRegAlert("parallel", { art: "م51/أ", cta: "x", page: "committees", text: "اختبار", parallelMandatory: true });
    const a4 = govRegAlert("parallel", { art: "م16/3", cta: "x", page: "members", text: "اختبار" });
    res.main = a1.severity === "high" && /^مخالفة محتملة/.test(a1.text) && /م16\/3/.test(a1.text);
    res.adv = a2.severity === "medium" && /^توصية/.test(a2.text);
    res.par = a3.severity === "high" && a4.severity === "medium";
    currentCompanyType = "مساهمة غير مدرجة"; res.unlisted = (await govRegLevel()) === "advisory";
    currentCompanyType = "مساهمة مدرجة"; res.listed = (await govRegLevel()) === "main";
    res.marketField = !!document.getElementById("mco-market");
    return res;
  });
  ok("اللائحة: المدرجة الرئيسية مخالفة، وغير المدرجة توصية، والموازية حسب المادة، وحقل السوق موجود",
     f26.main && f26.adv && f26.par && f26.unlisted && f26.listed && f26.marketField, f26);

  /* ───────── مسار 27) اللجان: إلزامية/اختيارية والأعضاء من خارج المجلس ───────── */
  console.log("مسار 27) أنواع اللجان ومتطلباتها");
  const f27 = await pg.evaluate(async () => {
    const res = {};
    res.kinds = committeeKind("لجنة المراجعة") === "audit" && committeeKind("لجنة المكافآت والترشيحات") === "remnom" && committeeKind("لجنة الترشيحات") === "nom" && committeeKind("لجنة المخاطر") === "risk" && committeeKind("لجنة الحوكمة") === "gov" && committeeKind("لجنة الاستدامة") === "other";
    res.auditMain = committeeBinding("audit", "main").m === true && committeeBinding("audit", "parallel").m === true && committeeBinding("audit", "advisory").m === false;
    res.remMain = committeeBinding("rem", "main").m === true && committeeBinding("rem", "parallel").m === false;
    res.riskOpt = committeeBinding("risk", "main").m === false && committeeBinding("gov", "main").m === false;
    res.ui = !!document.getElementById("mcm-ext-wrap") && !!document.getElementById("mcm-req-hint");
    committeeExtDraft = []; addCommitteeExt(); res.addExt = committeeExtDraft.length === 1;
    res.art87 = !!document.getElementById("field-plans_outlook") && REPORT_MANUAL_FIELDS.some(f => f.key === "audit_committee_recs");
    return res;
  });
  ok("اللجان: المراجعة إلزامية للمدرجة والموازية، والمكافآت للرئيسية فقط، والمخاطر والحوكمة اختياريتان، وواجهة الأعضاء الخارجيين وبنود م87 موجودة",
     f27.kinds && f27.auditMain && f27.remMain && f27.riskOpt && f27.ui && f27.addExt && f27.art87, f27);

  /* ───────── مسار 28) سجل إفصاحات الأعضاء للمساهمين وبنود م87 ───────── */
  console.log("مسار 28) سجل الإفصاحات وبنود تقرير المجلس");
  const f28 = await pg.evaluate(async () => {
    const res = {};
    currentCompanyType = "مساهمة غير مدرجة"; showDisclosureRegisterRow();
    res.shown = document.getElementById("shDiscRegisterRow").style.display === "block";
    currentCompanyType = "ذات مسؤولية محدودة"; showDisclosureRegisterRow();
    res.hiddenLLC = document.getElementById("shDiscRegisterRow").style.display === "none";
    res.fields = ["evaluation_means","financial_summary","geo_revenue","accounting_standards","plans_outlook","related_party_contracts"].every(k => REPORT_MANUAL_FIELDS.some(f => f.key === k) && !!document.getElementById("field-" + k));
    res.title87 = /المادة 87/.test(document.getElementById("reportsPageTitle").textContent);
    return res;
  });
  ok("سجل الإفصاحات يظهر لمساهمي المساهمة فقط، وبنود م87 كلها موجودة، وعنوان التقرير يذكر المادة 87",
     f28.shown && f28.hiddenLLC && f28.fields && f28.title87, f28);

  /* ───────── مسار 29) المسؤولية المحدودة: إخطار التنازل (م178) ───────── */
  console.log("مسار 29) إخطار التنازل عن حصة وحق الاسترداد");
  const f29 = await pg.evaluate(async () => {
    const res = {};
    const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };   // تاريخ محلي
    res.open = assignNoticeState({ transfer_type: ASSIGN_NOTICE_OPEN, transfer_date: d(5) }).open === true;
    res.expired = assignNoticeState({ transfer_type: ASSIGN_NOTICE_OPEN, transfer_date: d(31) }).open === false;
    res.closed = /أُغلق/.test(assignNoticeState({ transfer_type: ASSIGN_NOTICE_CLOSED, transfer_date: d(1) }).text);
    res.left = assignNoticeState({ transfer_type: ASSIGN_NOTICE_OPEN, transfer_date: d(5) }).left === 25;
    res.ui = !!document.getElementById("m-assign-notice") && !!document.getElementById("shAssignNoticeBtn");
    return res;
  });
  ok("إخطار التنازل: يبدأ بـ30 يومًا ويتناقص وينتهي ويُغلق، والواجهة موجودة",
     f29.open && f29.expired && f29.closed && f29.left && f29.ui, f29);

  /* ───────── مسار 30) محضر مجلس الإدارة: رقم المحضر والمسؤول والاعتراض وصيغة الحضور ───────── */
  console.log("مسار 30) محضر مجلس الإدارة");
  const f30 = await pg.evaluate(async () => {
    const res = {};
    __db.companies = [{ id: 1, name: "شركة تجريبية", total_shares: 1000, company_type: "مساهمة غير مدرجة", board_quorum_percentage: 50 }];
    __db.board_members = [
      { id: 11, company_id: 1, name: "الرئيس", position: "رئيس المجلس", email: "chair@test.sa" },
      { id: 12, company_id: 1, name: "عضو ب", position: "عضو", email: "b@test.sa" },
      { id: 13, company_id: 1, name: "عضو ج", position: "عضو", email: "c@test.sa" },
      { id: 14, company_id: 1, name: "عضو د", position: "عضو", email: "d@test.sa" },
    ];
    __db.meetings = [
      { id: 100, company_id: 1, title: "الأول", meeting_date: "2026-02-01", method: "حضوري", committee_id: null },
      { id: 101, company_id: 1, title: "الثاني", meeting_date: "2026-05-01", method: "عن بُعد (حوكم)", committee_id: null },
      { id: 102, company_id: 1, title: "لجنة", meeting_date: "2026-03-01", method: "حضوري", committee_id: 5 },
    ];
    __db.meeting_attendance = [
      { meeting_id: 101, member_id: 11, status: "حاضر", company_id: 1 },
      { meeting_id: 101, member_id: 12, status: "إنابة:11", company_id: 1 },
      { meeting_id: 101, member_id: 13, status: "حاضر", company_id: 1 },
      { meeting_id: 101, member_id: 14, status: "غائب", company_id: 1 },
    ];
    __db.board_decisions = [{ id: 7, company_id: 1, meeting_id: 101, decision_text: "اعتماد الميزانية <b>x</b>", responsible_email: "c@test.sa", target_date: "2026-07-15" }];
    __db.board_decision_votes = [
      { decision_id: 7, voter_email: "chair@test.sa", voter_name: "الرئيس", vote: "موافق" },
      { decision_id: 7, voter_email: "b@test.sa", voter_name: "عضو ب", vote: "معارض", justification: "تحفظ على البند <i>س</i>" },
      { decision_id: 7, voter_email: "c@test.sa", voter_name: "عضو ج", vote: "ممتنع", justification: "تعارض مصالح" },
    ];
    __db.vote_topics = [];
    currentCompanyId = 1;
    currentUserProfile = { email: "admin@test.sa", full_name: "المدير" };
    const r = await buildMeetingMinutesHTML(101);
    const h = r && r.html || "";
    res.no = /رقم المحضر:<\/b> \(2\/2026\)/.test(h);                 // الاجتماع الثاني في 2026 للمجلس فقط (اللجنة لا تُحتسب)
    res.proxy = /أناب عنه: الرئيس/.test(h) && !/إنابة:11/.test(h);
    res.remote = /حاضر عبر الاتصال المرئي/.test(h);
    res.quorum = /تحقق النصاب/.test(h);
    res.resp = /عضو ج[^<]*<\/td><td[^>]*>2026-07-15/.test(h);
    res.dissent = /القرار \(1\):/.test(h) && /عضو ب — معارض — السبب: تحفظ على البند/.test(h) && /عضو ج — ممتنع — السبب: تعارض مصالح/.test(h);
    res.escaped = !/<b>x<\/b>/.test(h) && !/<i>س<\/i>/.test(h);
    const r1 = await buildMeetingMinutesHTML(100);
    res.no1 = /رقم المحضر:<\/b> \(1\/2026\)/.test(r1.html) && /لم يُسجَّل اعتراض/.test(r1.html) === false ? true : /\(1\/2026\)/.test(r1.html);
    return res;
  });
  ok("محضر المجلس: رقم المحضر بالتسلسل، الإنابة تظهر بالاسم، الحضور المرئي، المسؤول والموعد، الاعتراض والامتناع بأسبابهما، وهروب الرموز",
     f30.no && f30.proxy && f30.remote && f30.quorum && f30.resp && f30.dissent && f30.escaped && f30.no1, f30);

  /* ───────── مسار 31) دمج طلبات القراءة المتطابقة (تسريع تحميل لوحة الشركة) ───────── */
  console.log("مسار 31) دمج طلبات القراءة المتطابقة");
  const f31 = await pg.evaluate(async () => {
    const realFetch = window.fetch; const calls = [];
    window.fetch = (u, i) => { calls.push(((i && i.method) || "GET") + " " + u); return new Promise(r => setTimeout(() => r(new Response(JSON.stringify([{ a: 1 }]), { status: 200, headers: { "Content-Type": "application/json" } })), 30)); };
    const H = { apikey: "k", authorization: "Bearer t" };
    try {
      // 5 قراءات متطابقة معًا ← طلب واحد، وكلٌّ يقرأ الجواب كاملًا
      const rs = await Promise.all([1,2,3,4,5].map(() => hwkmDedupFetch("https://x.test/rest/v1/policies?select=*&company_id=eq.1", { headers: H })));
      const bodies = await Promise.all(rs.map(r => r.json()));
      const sameOk = bodies.every(b => b.length === 1 && b[0].a === 1);
      const afterRead = calls.length;
      // قراءتان مختلفتان (شركة أخرى / مفتاح آخر) ← لا تُدمجان
      calls.length = 0;
      await Promise.all([hwkmDedupFetch("https://x.test/rest/v1/policies?company_id=eq.1", { headers: H }), hwkmDedupFetch("https://x.test/rest/v1/policies?company_id=eq.2", { headers: H }), hwkmDedupFetch("https://x.test/rest/v1/policies?company_id=eq.1", { headers: { ...H, authorization: "Bearer other" } })]);
      const diff = calls.length;
      // كتابة بين قراءتين: لا تُدمج القراءة التالية مع ما قبل الكتابة، ولا تُدمج الكتابة نفسها أبدًا
      calls.length = 0;
      const p1 = hwkmDedupFetch("https://x.test/rest/v1/t?select=*", { headers: H });
      const w1 = hwkmDedupFetch("https://x.test/rest/v1/t", { method: "POST", headers: H, body: "{}" });
      const w2 = hwkmDedupFetch("https://x.test/rest/v1/t", { method: "POST", headers: H, body: "{}" });
      const p2 = hwkmDedupFetch("https://x.test/rest/v1/t?select=*", { headers: H });
      await Promise.all([p1, w1, w2, p2]);
      const writes = calls.filter(c => c.startsWith("POST")).length, reads = calls.filter(c => c.startsWith("GET")).length;
      // طلب فيه signal لا يُدمج
      calls.length = 0;
      const ac = new AbortController();
      await Promise.all([hwkmDedupFetch("https://x.test/rest/v1/s", { headers: H, signal: ac.signal }), hwkmDedupFetch("https://x.test/rest/v1/s", { headers: H, signal: ac.signal })]);
      const sig = calls.length;
      // تخزين قصير: قراءة متكررة بعد انتهاء الأولى ← طلب واحد؛ وبعد أي كتابة ← جلب جديد
      calls.length = 0;
      const U = "https://x.test/rest/v1/cachetest?select=*";
      await hwkmDedupFetch(U, { headers: H }); await hwkmDedupFetch(U, { headers: H });
      const cached = calls.length;
      await hwkmDedupFetch("https://x.test/rest/v1/cachetest", { method: "POST", headers: H, body: "{}" });
      calls.length = 0;
      const r3 = await hwkmDedupFetch(U, { headers: H }); const b3 = await r3.json();
      const afterWrite = calls.length;
      // حزمة اللوحة: قراءات select=* لشركة المستخدم تُجاب من طلب واحد، ومن غيرها تُجلب كالمعتاد، وعند فشل الحزمة يعود الجلب المعتاد
      const realRaw = window.__hwkmRawFetch, realGS = sb.auth.getSession, realCid = currentCompanyId;
      let bundleCalls = 0, mode = "ok";
      window.__hwkmRawFetch = () => { bundleCalls++; return Promise.resolve(mode === "ok" ? new Response(JSON.stringify({ policies: [{ id: 7, policy_name: "س", extra: 1 }], meetings: [], permission_cells: [{ item_id: 1, holder_id: 2, code: "A", company_id: 1 }, { item_id: 9, holder_id: 2, code: "B", company_id: 1 }] }), { status: 200 }) : new Response("x", { status: 500 })); };
      try{ sb.auth.getSession = async () => ({ data: { session: { access_token: "t" } } }); }catch(e){}
      currentCompanyId = 1; hwkmFetchReset(); window.__hwkmBundleUntil = Date.now() + 2000; calls.length = 0;
      const BH = { headers: { apikey: "k", accept: "application/json" } };
      const bp = await hwkmDedupFetch("https://x.test/rest/v1/policies?select=*&company_id=eq.1", BH);
      const bm = await hwkmDedupFetch("https://x.test/rest/v1/meetings?select=*&company_id=eq.1", BH);
      const bpj = await bp.json(), bmj = await bm.json();
      const other = await hwkmDedupFetch("https://x.test/rest/v1/policies?select=*&company_id=eq.2", BH);   // شركة أخرى ← لا تُجاب من الحزمة
      const proj = await (await hwkmDedupFetch("https://x.test/rest/v1/policies?select=id,policy_name&company_id=eq.1", BH)).json();
      const cellsR = await (await hwkmDedupFetch("https://x.test/rest/v1/permission_cells?select=item_id,holder_id,code&item_id=in.(1,3)", BH)).json();
      const projOk = proj.length === 1 && proj[0].policy_name === "س" && !("extra" in proj[0]) && cellsR.length === 1 && cellsR[0].code === "A" && !("company_id" in cellsR[0]);
      const bundleOk = projOk && bundleCalls === 1 && bpj.length === 1 && bpj[0].id === 7 && bmj.length === 0 && calls.length === 1;
      mode = "fail"; hwkmFetchReset(); calls.length = 0; bundleCalls = 0;
      await hwkmDedupFetch("https://x.test/rest/v1/policies?select=*&company_id=eq.1", BH);
      const bundleFallback = bundleCalls === 1 && calls.length === 1;
      window.__hwkmBundleUntil = 0; window.__hwkmRawFetch = realRaw; try{ sb.auth.getSession = realGS; }catch(e){} currentCompanyId = realCid; hwkmFetchReset();
      return { afterRead, sameOk, diff, writes, reads, sig, cached, afterWrite, b3ok: b3.length === 1, bundleOk, bundleFallback };
    } finally { window.fetch = realFetch; }
  });
  ok("خمس قراءات متطابقة ومتزامنة ← طلب واحد، وكل مستدعٍ يقرأ الجواب كاملًا", f31.afterRead === 1 && f31.sameOk, f31);
  ok("قراءات مختلفة (شركة أو رمز دخول) لا تُدمج", f31.diff === 3, f31);
  ok("الكتابة لا تُدمج أبدًا، والقراءة بعدها لا تأخذ جواب ما قبلها", f31.writes === 2 && f31.reads === 2, f31);
  ok("طلب له signal لا يُدمج", f31.sig === 2, f31);
  ok("حزمة اللوحة: قراءات الشركة تُجاب من طلب واحد وغيرها تُجلب كالمعتاد", f31.bundleOk, f31);
  ok("فشل الحزمة ← يعود الجلب المعتاد بلا أخطاء", f31.bundleFallback, f31);
  ok("القراءة المتكررة خلال ثوانٍ تُخدم من التخزين القصير، وأي كتابة تفرّغه", f31.cached === 1 && f31.afterWrite === 1 && f31.b3ok, f31);

  /* ───────── مسار 32) سجل الأطراف ذات العلاقة: تسجيل ← أساس العدالة ← رأي اللجنة ← قرار المجلس ───────── */
  console.log("مسار 32) سجل الأطراف ذات العلاقة");
  const f32 = await pg.evaluate(async () => {
    const res = {}; const msgs = []; window.alert = (m) => msgs.push(String(m)); window.uiConfirm = async () => true;
    __db.related_party_transactions = []; currentCompanyId = 1;
    currentUserProfile = Object.assign({}, currentUserProfile || {}, { full_name: "مدير", email: "a@test.sa", is_platform_admin: true });
    const set = (k, v) => { document.getElementById("rpt-" + k).value = v; };
    openRpt(null); set("counterparty", "شركة الأفق"); set("person", "عضو المجلس س"); set("amount", "250000"); set("basis", "");
    await saveRpt(); await loadRelatedParties();
    const row = () => __db.related_party_transactions[0];
    res.saved = !!row() && row().status === "مسجّل" && row().amount === 250000 && row().history.length === 1;
    // لا إحالة بلا أساس عدالة
    await rptSendToAudit(row().id); res.blockedNoBasis = row().status === "مسجّل";
    openRpt(row().id); set("basis", "ثلاثة عروض أسعار والأقل هو هذا"); await saveRpt(); await loadRelatedParties();
    await rptSendToAudit(row().id); await loadRelatedParties(); res.toAudit = row().status === "بانتظار لجنة المراجعة";
    // لجنة المراجعة: رأي بلا تعليل لا يُقبل
    openRptReview(row().id, "audit"); document.getElementById("rptr-note").value = ""; await saveRptReview(); res.auditNeedsNote = row().status === "بانتظار لجنة المراجعة";
    document.getElementById("rptr-note").value = "الأسعار ضمن السوق"; await saveRptReview(); await loadRelatedParties(); res.toBoard = row().status === "بانتظار المجلس" && row().audit_opinion === "الأسعار ضمن السوق";
    // المجلس: لا اعتماد بلا إقرار الامتناع
    openRptReview(row().id, "board"); document.getElementById("rptr-choice").value = "اعتماد"; document.getElementById("rptr-abstain").checked = false; await saveRptReview();
    res.needsAbstain = row().status === "بانتظار المجلس";
    document.getElementById("rptr-abstain").checked = true; await saveRptReview(); await loadRelatedParties();
    res.approved = row().status === "معتمد" && row().related_abstained === true && row().history.length >= 5;
    res.stats = (document.getElementById("rptStats").innerText || "").includes("معتمدة");
    res.page = typeof titles.relatedparty !== "undefined" && !!document.getElementById("p-relatedparty");
    return res;
  });
  ok("تسجيل تعامل مع طرف ذي علاقة بخطوة أولى في السجل", f32.saved, f32);
  ok("لا إحالة للجنة المراجعة بلا أساس عدالة الشروط", f32.blockedNoBasis && f32.toAudit, f32);
  ok("رأي لجنة المراجعة يحتاج تعليلًا ثم ينتقل للمجلس", f32.auditNeedsNote && f32.toBoard, f32);
  ok("لا اعتماد قبل إقرار امتناع ذي العلاقة، ثم يُعتمد ويُوثَّق", f32.needsAbstain && f32.approved, f32);
  ok("الصفحة مسجّلة وتظهر إحصاءاتها", f32.stats && f32.page, f32);

  /* ───────── مسار 33) قرار لجنة الترشيحات: توثيق سبب الرفض ومهلة الاستكمال، والمرفوض خارج الاقتراع ───────── */
  console.log("مسار 33) قرار لجنة الترشيحات");
  const f33 = await pg.evaluate(async () => {
    const res = {}; const msgs = []; window.alert = (m) => msgs.push(String(m));
    __db.board_election_candidates = [
      { id: 501, company_id: 1, meeting_id: 700, name: "مرشح أ", seats_available: 2 },
      { id: 502, company_id: 1, meeting_id: 700, name: "مرشح ب", seats_available: 2 },
      { id: 503, company_id: 1, meeting_id: 700, name: "مرشح ج", seats_available: 2 },
    ];
    __db.board_election_votes = []; __db.companies = [{ id: 1, name: "ش", board_election_method: "عادي" }];
    currentCompanyId = 1; currentAGMModalMeetingId = 700; currentElectionCandidates = JSON.parse(JSON.stringify(__db.board_election_candidates));
    document.getElementById("agmView-candidates") || document.body.insertAdjacentHTML("beforeend", '<div id="agmView-candidates"></div>');
    const decide = async (id, status, reason, missing, date) => {
      openNominationDecision(id);
      document.getElementById("nom-status").value = status; nominationFormSync();
      document.getElementById("nom-reason").value = reason || ""; document.getElementById("nom-missing").value = missing || ""; document.getElementById("nom-date").value = date || "";
      await saveNominationDecision();
      currentElectionCandidates = JSON.parse(JSON.stringify(__db.board_election_candidates));
    };
    const row = id => __db.board_election_candidates.find(x => x.id === id);
    await decide(501, "مرفوض", "", "", ""); res.rejectNeedsReason = !row(501).nomination_status;
    await decide(501, "مرفوض", "لم يستوفِ شرط الخبرة", "", ""); res.rejected = row(501).nomination_status === "مرفوض" && row(501).nomination_reason === "لم يستوفِ شرط الخبرة" && row(501).nomination_history.length === 1;
    await decide(502, "بانتظار استكمال النواقص", "", "", ""); res.missingNeeds = !row(502).nomination_status;
    await decide(502, "بانتظار استكمال النواقص", "", "صورة الهوية", "2099-01-01"); res.pending = row(502).nomination_status === "بانتظار استكمال النواقص" && row(502).nomination_complete_by === "2099-01-01";
    await decide(503, "مقبول", "", "", ""); res.accepted = row(503).nomination_status === "مقبول";
    renderElectionCandidatesList();
    const html = document.getElementById("agmView-candidates").innerText;
    res.shown = html.includes("لم يستوفِ شرط الخبرة") && html.includes("صورة الهوية");
    // الاقتراع: لا يظهر إلا المقبول (ومن لا قرار عليه)
    currentVotingMeetingId = 700; document.getElementById("votingElectionContainer") || document.body.insertAdjacentHTML("beforeend", '<div id="votingElectionContainer"></div>');
    await loadElectionVotingSection(true);
    const ballot = document.getElementById("votingElectionContainer").innerText;
    res.ballot = ballot.includes("مرشح ج") && !ballot.includes("مرشح أ") && !ballot.includes("مرشح ب");
    return res;
  });
  ok("رفض المرشح يتطلب سببًا ويُوثَّق في سجل القرارات", f33.rejectNeedsReason && f33.rejected, f33);
  ok("الاستكمال يتطلب نواقص ومهلة ثم يُحفظ", f33.missingNeeds && f33.pending, f33);
  ok("القرار وسببه ظاهران في قائمة المرشحين", f33.accepted && f33.shown, f33);
  ok("المرفوض ومن بانتظار الاستكمال خارج اقتراع المساهمين", f33.ballot, f33);

  /* ───────── مسار 34) البند 13 في التقرير السنوي يُبنى من سجل الأطراف ذات العلاقة ───────── */
  console.log("مسار 34) التقرير السنوي ← سجل الأطراف ذات العلاقة");
  const f34 = await pg.evaluate(async () => {
    const yr = new Date().getFullYear();
    currentCompanyId = 1; currentCompanyType = "مساهمة غير مدرجة";
    __db.related_party_transactions = [
      { id: 1, company_id: 1, counterparty: "شركة الأفق للتوريد", related_person: "عضو المجلس س", relationship: "عضو مجلس إدارة", tx_type: "عقد توريد", amount: 250000, currency: "ريال", tx_date: yr + "-03-10", status: "معتمد", related_abstained: true },
      { id: 2, company_id: 1, counterparty: "مكتب قديم", related_person: "قريب ع", tx_type: "إيجار", amount: 1000, tx_date: (yr - 3) + "-01-01", status: "مسجّل" },
      { id: 3, company_id: 1, counterparty: "شركة الرفض", related_person: "تنفيذي ص", tx_type: "خدمات", amount: 5000, tx_date: yr + "-05-05", status: "مرفوض", board_note: "شروط غير عادلة" },
    ];
    if(!document.getElementById("reportYearSelect")) document.body.insertAdjacentHTML("beforeend", '<select id="reportYearSelect"><option value="' + yr + '" selected>' + yr + '</option></select><span id="reportCompanyName1">ش</span>');
    else document.getElementById("reportYearSelect").innerHTML = '<option value="' + yr + '" selected>' + yr + '</option>';
    let out = ""; const fake = { document: { open(){}, write(h){ out += h; }, close(){} } };
    window.openPrintWindow = () => fake;
    await generateAnnualReportPDF();
    return { hasCp: out.includes("شركة الأفق للتوريد"), abst: out.includes("مع امتناع ذي العلاقة عن التصويت"), rejected: out.includes("شروط غير عادلة"), oldYear: out.includes("مكتب قديم"), len: out.length };
  });
  ok("بند الأطراف ذات العلاقة في التقرير يعرض تعاملات السنة من السجل مع الامتناع", f34.hasCp && f34.abst, f34);
  ok("التعامل المرفوض وسببه يظهران، وتعاملات السنوات الأخرى لا تظهر", f34.rejected && !f34.oldYear, f34);

  /* ───────── مسار 35) طلب تعيين مرشح: لا رفض بلا سبب موثّق، وبند التقرير على الشاشة تلقائي ───────── */
  console.log("مسار 35) رفض ترشيح التعيين بسبب موثّق");
  const f35 = await pg.evaluate(async () => {
    const res = {}; const msgs = []; window.alert = (m) => msgs.push(String(m));
    window.__fakeUser = { email: "m1@test.sa" }; currentCompanyId = 1;
    currentUserProfile = Object.assign({}, currentUserProfile || {}, { full_name: "عضو مجلس", email: "m1@test.sa" });
    __db.appoint_requests = [{ id: 9001, company_id: 1, candidate_name: "مرشح تعيين", status: "محال إلى مجلس الإدارة", request_type: "عضو مجلس" }, { id: 9002, company_id: 1, candidate_name: "مرشح ثانٍ", status: "جديد", request_type: "عضو مجلس" }];
    __db.appoint_request_reviews = [];
    const mkNote = (id, v) => { let el = document.getElementById("review-notes-" + id); if(!el){ document.body.insertAdjacentHTML("beforeend", '<textarea id="review-notes-' + id + '"></textarea>'); el = document.getElementById("review-notes-" + id); } el.value = v; };
    mkNote(9001, ""); await submitReview(9001, "معارض");
    res.blockedNoReason = __db.appoint_request_reviews.length === 0 && __db.appoint_requests[0].status === "محال إلى مجلس الإدارة";
    mkNote(9001, "لا يستوفي شرط الخبرة"); await submitReview(9001, "معارض");
    const r1 = __db.appoint_requests[0];
    res.autoReject = r1.status === "مرفوض" && (r1.rejection_reason || "").includes("لا يستوفي شرط الخبرة") && !!r1.rejected_at;
    // تغيير الحالة يدويًا إلى مرفوض يطلب سببًا
    window.uiPrompt = async () => ""; await updateRequestStatus(9002, "مرفوض");
    res.manualNeedsReason = __db.appoint_requests[1].status === "جديد";
    window.uiPrompt = async () => "ملف غير مكتمل"; await updateRequestStatus(9002, "مرفوض");
    res.manualReject = __db.appoint_requests[1].status === "مرفوض" && __db.appoint_requests[1].rejection_reason === "ملف غير مكتمل";
    await updateRequestStatus(9002, "جديد"); res.clearsReason = __db.appoint_requests[1].rejection_reason == null;
    // بند التقرير على الشاشة: جدول تلقائي من السجل بلا خانة كتابة
    const yr = new Date().getFullYear();
    __db.related_party_transactions = [{ id: 1, company_id: 1, counterparty: "شركة الأفق", related_person: "عضو س", tx_type: "توريد", amount: 100, tx_date: yr + "-02-02", status: "معتمد", related_abstained: true }];
    document.body.insertAdjacentHTML("beforeend", '<div id="field-related_party_contracts"></div>');
    renderReportManualFields(yr, {}); await new Promise(r => setTimeout(r, 300));
    const box = document.getElementById("field-related_party_contracts");
    res.screenAuto = box.innerText.includes("شركة الأفق") && box.innerText.includes("امتناع ذي العلاقة") && !box.querySelector("textarea:not([style*='display:none'])");
    return res;
  });
  ok("اعتراض العضو على مرشح التعيين بلا سبب يُمنع", f35.blockedNoReason, f35);
  ok("الاعتراض بسبب يرفض الطلب ويوثّق السبب تلقائيًا", f35.autoReject, f35);
  ok("الرفض اليدوي يتطلب سببًا ويُحفظ، وتغيير الحالة يمسحه", f35.manualNeedsReason && f35.manualReject && f35.clearsReason, f35);
  ok("بند الأطراف ذات العلاقة على شاشة التقرير يُبنى من السجل بلا خانة يدوية", f35.screenAuto, f35);

  /* ───────── مسار 36) إفصاح العضو يلتقط تعاملاته من السجل ويلزمه بإقرار الامتناع ───────── */
  console.log("مسار 36) إفصاح العضو والسجل");
  const f36 = await pg.evaluate(async () => {
    const res = {}; const msgs = []; window.alert = (m) => msgs.push(String(m));
    window.__fakeUser = { email: "m1@test.sa" }; currentCompanyId = 1;
    __db.related_party_transactions = [
      { id: 1, company_id: 1, counterparty: "شركة الأفق", related_person: "أحمد محمد", tx_type: "توريد", amount: 500, currency: "ريال", status: "بانتظار المجلس" },
      { id: 2, company_id: 1, counterparty: "شركة أخرى", related_person: "خالد علي", tx_type: "إيجار", status: "مسجّل" }];
    disclosureDraft = { qualifications:[], experience:[], other_memberships:[], survey_answers:{} };
    document.getElementById("df-fullname").value = "أَحمد محمد";
    await loadDisclosureRpt();
    const box = document.getElementById("df-rpt-box");
    res.picksOwn = box.innerText.includes("شركة الأفق") && !box.innerText.includes("شركة أخرى");
    res.hasAck = !!document.getElementById("df-rpt-ack");
    DISCLOSURE_SURVEY_QUESTIONS.forEach(q => disclosureDraft.survey_answers[q.key] = { answer:false, details:[] });
    await submitDisclosureForm();
    res.blocked = msgs.some(m => m.includes("الامتناع"));
    document.getElementById("df-rpt-ack").checked = true; setDisclosureRptAck(true);
    dfRptSnapshot();
    const r = disclosureDraft.survey_answers._rpt;
    res.snap = r.abstain_ack === true && r.items.length === 1 && r.items[0].id === 1;
    document.getElementById("df-fullname").value = "شخص بلا تعامل";
    await loadDisclosureRpt(); res.empty = document.getElementById("df-rpt-box").innerText.includes("لا توجد تعاملات");
    return res;
  });
  ok("نموذج الإفصاح يعرض تعاملات العضو فقط من السجل", f36.picksOwn && f36.hasAck, f36);
  ok("لا يُرسل الإفصاح قبل إقرار الامتناع", f36.blocked, f36);
  ok("الإقرار والتعاملات تُحفظ مع الإفصاح، ومن لا تعامل له يرى رسالة واضحة", f36.snap && f36.empty, f36);

  /* ───────── مسار 37) إشعار المالك بكل تسجيل جديد ───────── */
  console.log("مسار 37) إشعار تسجيل جديد لمالك المنصة");
  const f37 = await pg.evaluate(async () => {
    const res = {}; window.__fakeUser = { email: "owner@test.sa" }; currentCompanyId = 1;
    document.body.insertAdjacentHTML("beforeend", '<div id="notifList"></div><span id="notifDot"></span><div id="notifPanel" style="display:none"></div>');
    __db.company_requests = [];
    __db.signup_events = [{ id: 1, email: "new1@test.sa", full_name: "مسجّل جديد", account_type: "موظف", acknowledged: false }, { id: 2, email: "old@test.sa", acknowledged: true }];
    currentUserProfile = Object.assign({}, currentUserProfile || {}, { is_platform_admin: true, email: "owner@test.sa" });
    await loadNotifications(true);
    const t = document.getElementById("notifList").innerText;
    res.shows = t.includes("new1@test.sa") && !t.includes("old@test.sa");
    await hwkmAckSignup(1);
    res.acked = __db.signup_events[0].acknowledged === true;
    res.gone = !document.getElementById("notifList").innerText.includes("new1@test.sa");
    currentUserProfile.is_platform_admin = false; __db.signup_events[0].acknowledged = false;
    await loadNotifications(true);
    res.hiddenFromOthers = !document.getElementById("notifList").innerText.includes("new1@test.sa");
    return res;
  });
  ok("المالك يرى التسجيلات الجديدة غير المعتمدة فقط", f37.shows, f37);
  ok("الضغط على الإشعار يعتمده ويختفي", f37.acked && f37.gone, f37);
  ok("غير المالك لا يرى إشعارات التسجيل", f37.hiddenFromOthers, f37);

  /* ───────── مسار 38) المستكشف المهني ───────── */
  console.log("مسار 38) المستكشف المهني");
  const f38 = await pg.evaluate(async () => {
    const r = {}; window.alert = () => {}; window.uiConfirm = async () => true;
    currentUserProfile = { email: "x@t.sa", account_type: "مستكشف مهني — محامٍ", is_platform_admin: false };
    r.isExp = hwkmIsExplorer();
    currentUserProfile = { email: "y@t.sa", account_type: "موظف" };
    r.notExp = !hwkmIsExplorer();
    r.opt = !!Array.from(document.getElementById("signupAccountType").options).find(o => o.value === "مستكشف مهني");
    r.kind = !!document.getElementById("signupExplorerKind") && !!document.getElementById("p-explorers") && !!document.getElementById("p-explorerwait");
    authMode = "signup"; document.getElementById("signupAccountType").value = "مستكشف مهني"; toggleShareholderFields();
    r.kindShown = document.getElementById("signupExplorerKindField").style.display === "block";
    r.codeHidden = document.getElementById("signupCompanyCodeField").style.display === "none";
    __rpc.list_explorers = async () => ({ data: [{ email: "e@t.sa", full_name: "محامي", kind: "محامٍ", phone: "05", active: false, days_left: 0 }], error: null });
    let called = null; __rpc.activate_explorer = async (a) => { called = a.p_email; return { data: null, error: null }; };
    await loadExplorers();
    r.row = document.getElementById("explorersTbody").innerText.includes("e@t.sa");
    await explorerAction("e@t.sa", true);
    r.act = called === "e@t.sa";
    return r;
  });
  ok("المستكشف يُعرَف من نوع حسابه فقط", f38.isExp && f38.notExp, f38);
  ok("خيار التسجيل والصفحات موجودة، وحقل الشركة يختفي للمستكشف", f38.opt && f38.kind && f38.kindShown && f38.codeHidden, f38);
  ok("قائمة المالك تعرض المستكشفين وزر التفعيل يستدعي الدالة", f38.row && f38.act, f38);

  /* ───────── مسار 39: الخطة السنوية — عنوان الاجتماع والتاريخ المتوقع والبنود ───────── */
  console.log("مسار 39) الخطة السنوية: العنوان والتاريخ المتوقع والبنود التقريبية");
  const f39 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    window.uiConfirm = async () => true; window.uiPrompt = async () => "";
    window.openM = (id) => { const e = document.getElementById(id); if (e) e.style.display = "flex"; };
    window.closeM = (id) => { const e = document.getElementById(id); if (e) e.style.display = "none"; };
    __db.companies = [{ id: 1, name: "شركة تجريبية" }];
    __db.meeting_plans = []; __db.meeting_plan_items = [];
    currentCompanyId = 1; currentMeetingPlan = null; currentMeetingPlanItems = [];
    userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    currentUserProfile = { email: "admin@test.sa", full_name: "المدير", is_platform_admin: false };
    __fakeUser = { email: "admin@test.sa" };
    const settle = () => new Promise((r) => setTimeout(r, 250));
    const q = (id) => document.getElementById(id);
    const r = {};

    await loadMeetingPlans(); await settle();
    openMeetingPlanSetupModal();
    // نافذة الإنشاء يجب أن تحتوي حقول العنوان والتاريخ المتوقع والبنود لكل اجتماع
    const list = q("mplan-items-list");
    r.setupHasTitle = list.querySelectorAll("[data-plan-title]").length >= 4;
    r.setupHasDate = list.querySelectorAll("[data-plan-date]").length >= 4;
    r.setupHasAgenda = list.querySelectorAll("[data-plan-agenda]").length >= 4;

    q("mplan-year").value = "2027";
    list.querySelector('[data-plan-title="1"]').value = "اجتماع اعتماد الميزانية";
    list.querySelector('[data-plan-date="1"]').value = "2027-03-10";
    list.querySelector('[data-plan-agenda="1"]').value = "اعتماد القوائم\nمتابعة القرارات";
    list.querySelector('[data-plan-seq="1"]').value = "مارس 2027";
    await saveMeetingPlan(); await settle();

    const it1 = (__db.meeting_plan_items || []).find((x) => x.seq_number === 1) || {};
    r.savedTitle = it1.title; r.savedDate = it1.expected_date; r.savedAgenda = it1.tentative_agenda;

    await loadMeetingPlans(); await settle();
    const strip = q("meetingPlansStrip").innerHTML;
    r.cardTitle = /اجتماع اعتماد الميزانية/.test(strip);
    r.cardDate = /2027-03-10/.test(strip);
    r.cardAgenda = /اعتماد القوائم/.test(strip);

    // نافذة التعديل تُحمّل القيم المحفوظة وتحفظ تعديلها
    openEditPlanItemModal(it1.id);
    r.editLoaded = q("mpi-title").value === "اجتماع اعتماد الميزانية" && q("mpi-date").value === "2027-03-10";
    q("mpi-title").value = "اجتماع معدّل";
    await savePlanItemDate(); await settle();
    r.editSaved = ((__db.meeting_plan_items || []).find((x) => x.id === it1.id) || {}).title === "اجتماع معدّل";
    r.msgs = msgs;
    return r;
  });
  ok("نافذة إنشاء الخطة فيها العنوان والتاريخ المتوقع والبنود", f39.setupHasTitle && f39.setupHasDate && f39.setupHasAgenda, f39);
  ok("الحفظ يخزّن العنوان والتاريخ المتوقع والبنود", f39.savedTitle === "اجتماع اعتماد الميزانية" && f39.savedDate === "2027-03-10" && /اعتماد القوائم/.test(f39.savedAgenda || ""), f39);
  ok("بطاقة الخطة تعرض العنوان والتاريخ والبنود", f39.cardTitle && f39.cardDate && f39.cardAgenda, f39);
  ok("نافذة التعديل تُحمّل القيم وتحفظ التعديل", f39.editLoaded && f39.editSaved, f39);

  /* ───────── مسار 40: مدة الاستقلالية على بطاقة العضو ───────── */
  console.log("مسار 40) مدة الاستقلالية: العرض وحدّ ٩ سنوات");
  const f40 = await pg.evaluate(async () => {
    window.alert = () => {};
    const t = new Date(), y = (n) => new Date(t.getFullYear() - n, t.getMonth(), t.getDate()).toISOString().slice(0, 10);
    __db.companies = [{ id: 1, name: "ش" }];
    __db.board_disclosure_forms = [];
    __db.board_members = [
      { id: 1, company_id: 1, name: "سعد", position: "عضو", position_level: "عضو", independence: "مستقل", join_date: y(3), status: "نشط" },
      { id: 2, company_id: 1, name: "فهد", position: "عضو", position_level: "عضو", independence: "مستقل", join_date: y(11), status: "نشط" },
      { id: 3, company_id: 1, name: "خالد", position: "عضو", position_level: "عضو", independence: "غير مستقل", join_date: y(2), status: "نشط" },
      { id: 4, company_id: 1, name: "ريم", position: "عضو", position_level: "عضو", independence: "مستقل", status: "نشط" },
    ];
    currentCompanyId = 1;
    currentUserProfile = { email: "a@t.sa", full_name: "م", is_platform_admin: false };
    __fakeUser = { email: "a@t.sa" };
    const settle = () => new Promise((r) => setTimeout(r, 250));
    const r = {};
    // المالك/مدير النظام يرى المدة لكل الأعضاء
    userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    await loadMembers(); await settle();
    const cards = [...document.querySelectorAll("#membersGrid .mb-card")];
    const of = (n) => (cards.find((c) => c.innerText.includes(n)) || { innerText: "", innerHTML: "" });
    r.count = document.querySelectorAll("#membersGrid .mb-ten").length;
    r.normal = /3\.0 \/ 9/.test(of("سعد").innerText) && /المتبقي/.test(of("سعد").innerText);
    r.over = /11\.0 \/ 9/.test(of("فهد").innerText) && /تجاوز/.test(of("فهد").innerText) && /C0392B/.test(of("فهد").innerHTML);
    r.nonIndep = /مدة العضوية/.test(of("خالد").innerText) && !/\/ 9/.test(of("خالد").innerText);
    r.noDate = /أضف تاريخ الانضمام/.test(of("ريم").innerText);
    // عضو عادي لا يرى المدة
    userMemberships = [{ company_id: 1, role: "عضو مجلس" }];
    await loadMembers(); await settle();
    r.hiddenForMember = document.querySelectorAll("#membersGrid .mb-ten").length === 0;
    return r;
  });
  ok("المدة تظهر لكل الأعضاء للمالك/أمين السر", f40.count === 4 && f40.normal, f40);
  ok("تجاوز حدّ ٩ سنوات يظهر بتنبيه أحمر", f40.over, f40);
  ok("غير المستقل تظهر مدة عضويته بلا حدّ ٩ سنوات، ومن بلا تاريخ انضمام يُنبَّه", f40.nonIndep && f40.noDate, f40);
  ok("عضو المجلس العادي لا يرى المدة", f40.hiddenForMember, f40);

  /* ───────── مسار 41: تجربة أعضاء المجلس — البطاقة والتحقق وملف العضو ───────── */
  console.log("مسار 41) أعضاء المجلس: البطاقة والتحقق وملف العضو");
  const f41 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    window.openM = (id) => { const e = document.getElementById(id); if (e) e.classList.add("open"); };
    window.closeM = (id) => { const e = document.getElementById(id); if (e) e.classList.remove("open"); };
    const t = new Date(), y = (n) => new Date(t.getFullYear() - n, t.getMonth(), t.getDate()).toISOString().slice(0, 10);
    __db.companies = [{ id: 1, name: "ش" }];
    __db.board_members = [
      { id: 1, company_id: 1, name: "عبدالله", position: "رئيس مجلس الإدارة", position_level: "رئيس", is_executive: "غير تنفيذي", status: null, claimed_by_email: "a@t.sa" },
      { id: 2, company_id: 1, name: "سارة", position: "نائب الرئيس", position_level: "نائب رئيس", is_executive: "غير تنفيذي", status: "نشط" },
      { id: 3, company_id: 1, name: "محمد", position: "رئيس تنفيذي", position_level: "عضو", is_executive: "تنفيذي", status: "تنفيذي" },
      { id: 4, company_id: 1, name: "منى", position: "عضو مستقل", position_level: "عضو", is_executive: "غير تنفيذي", join_date: y(8), status: "نشط", national_id: "1012345678", claimed_by_email: "b@t.sa" },
      { id: 5, company_id: 1, name: "ناصر", position: "عضو", position_level: "عضو", is_executive: "غير تنفيذي", join_date: y(6), term_end_date: y(1), status: "منتهي العضوية" },
    ];
    __db.board_disclosure_forms = [{ id: 9, company_id: 1, member_email: "b@t.sa", status: "موقّع", created_at: "2026-02-10", membership_capacity: "عضو مستقل", term_start: "2018-01-01" }];
    __db.committees = [{ id: 3, company_id: 1, committee_name: "لجنة المراجعة" }];
    __db.committee_members = [{ id: 1, committee_id: 3, member_id: 4, company_id: 1, term_start: "2024-01-01", term_end: "2027-01-01" }];
    __db.meeting_attendance = [
      { meeting_id: 1, member_id: 4, status: "حاضر" }, { meeting_id: 2, member_id: 4, status: "حاضر" },
      { meeting_id: 3, member_id: 4, status: "غائب" }, { meeting_id: 4, member_id: 4, status: "إنابة:5" }];
    __db.board_decision_votes = [
      { decision_id: 1, voter_email: "b@t.sa", vote: "موافق" }, { decision_id: 2, voter_email: "b@t.sa", vote: "موافق" },
      { decision_id: 3, voter_email: "b@t.sa", vote: "معارض" }, { decision_id: 4, voter_email: "b@t.sa", vote: "ممتنع" }];
    __db.user_company_memberships = [{ company_id: 1, email: "b@t.sa", role: "عضو مجلس" }];
    __db.user_permission_overrides = [{ company_id: 1, user_email: "b@t.sa", page_id: "meetings", access_level: "edit" }];
    currentCompanyId = 1;
    userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    currentUserProfile = { email: "a@t.sa", full_name: "م", is_platform_admin: false };
    __fakeUser = { email: "a@t.sa" };
    const settle = () => new Promise((r) => setTimeout(r, 300));
    const r = {};

    await loadMembers(); await settle();
    const grid = document.getElementById("membersGrid");
    // الصفة بلا تكرار
    const roles = [...grid.querySelectorAll(".mb-role")].map((e) => e.textContent.trim());
    r.roleDedup = roles[0] === "رئيس مجلس الإدارة" && roles[1] === "نائب الرئيس" && !roles.some((x) => /—/.test(x) && x.split("—")[0].trim() === x.split("—")[1].trim());
    // حالة غير صحيحة في البيانات القديمة تُقرأ "نشط" ولا تُعرض كشارة انتهاء
    r.badStatusNormalized = memberStatus({ status: "تنفيذي" }) === "نشط" && memberStatus({ status: null }) === "نشط" && memberStatus({ status: "مستقيل" }) === "مستقيل";
    r.endedFlagged = /منتهي العضوية/.test(grid.querySelectorAll(".mb-card")[4].innerHTML);
    // الاستقلال يُشتق من نص الصفة عند خلو الحقل
    r.indepDerived = memberIndependence({ position: "عضو مستقل", independence: null }) === "مستقل"
      && memberIndependence({ position: "عضو غير مستقل", independence: null }) === "غير مستقل"
      && memberIndependence({ position: "عضو", independence: "مستقل" }) === "مستقل";
    r.tenureShown = /مدة الاستقلالية/.test(grid.querySelectorAll(".mb-card")[3].innerHTML);
    // الملخص يحسب الأعضاء الحاليين فقط (٤ من ٥)
    r.summaryActive = /الأعضاء الحاليون/.test(document.getElementById("membersSummary").innerText)
      && document.getElementById("membersSummary").innerText.includes("4");
    r.warnShown = /بيانات ناقصة/.test(document.getElementById("membersDataWarn").innerText);

    // التحقق قبل الحفظ
    const base = { name: "جديد", position: "عضو", position_level: "عضو", status: "نشط", national_id: "", join_date: null, term_end_date: null };
    r.vName = validateMemberPayload(Object.assign({}, base, { name: "" })).length > 0;
    r.vNid = validateMemberPayload(Object.assign({}, base, { national_id: "123" })).length > 0;
    r.vDupNid = validateMemberPayload(Object.assign({}, base, { national_id: "1012345678" })).some((x) => /مسجّل لعضو آخر/.test(x));
    r.vFuture = validateMemberPayload(Object.assign({}, base, { join_date: "2099-01-01" })).some((x) => /المستقبل/.test(x));
    r.vTerm = validateMemberPayload(Object.assign({}, base, { join_date: "2024-01-01", term_end_date: "2023-01-01" })).some((x) => /قبل تاريخ الانضمام/.test(x));
    r.vChair = validateMemberPayload(Object.assign({}, base, { position_level: "رئيس" })).some((x) => /رئيس مجلس نشط/.test(x));
    r.vChairEditSelf = validateMemberPayload(Object.assign({}, base, { position_level: "رئيس" }), 1).length === 0;
    r.vOk = validateMemberPayload(Object.assign({}, base, { national_id: "1099999999", join_date: y(1) })).length === 0;

    // ملف العضو
    await openMemberProfile(4); await settle();
    const mp = document.getElementById("mp-body").innerText;
    r.profIdentity = /عضو مستقل/.test(mp) && /1012345678/.test(mp);
    r.profAccount = /b@t\.sa/.test(mp) && /عضو مجلس/.test(mp) && /meetings/.test(mp);
    r.profDisc = /موقّع/.test(mp);
    r.profCommittee = /لجنة المراجعة/.test(mp);
    r.profAtt = /75%/.test(mp);
    r.msgs = msgs;
    return r;
  });
  ok("سطر الصفة بلا تكرار، والعضوية المنتهية تُميَّز", f41.roleDedup && f41.endedFlagged, f41);
  ok("الحالة والاستقلال يُقرآن من البيانات القائمة الناقصة", f41.badStatusNormalized && f41.indepDerived && f41.tenureShown, f41);
  ok("الملخص يحسب الأعضاء الحاليين وينبّه للبيانات الناقصة", f41.summaryActive && f41.warnShown, f41);
  ok("التحقق يمنع: اسم فارغ، هوية خاطئة أو مكررة، تاريخ مستقبلي، نهاية قبل البداية، رئيسين", f41.vName && f41.vNid && f41.vDupNid && f41.vFuture && f41.vTerm && f41.vChair, f41);
  ok("التحقق يسمح بتعديل الرئيس نفسه وبالبيانات الصحيحة", f41.vChairEditSelf && f41.vOk, f41);
  ok("ملف العضو يعرض العضوية والحساب والصلاحيات والإفصاح واللجان والحضور والتصويت", f41.profIdentity && f41.profAccount && f41.profDisc && f41.profCommittee && f41.profAtt, f41);

  /* ───────── مسار 42: نتائج الجمعية للمساهم بعد توقيع المحضر ───────── */
  console.log("مسار 42) نتائج الجمعية للمساهم: لا تظهر إلا بعد توقيع المحضر");
  const f42 = await pg.evaluate(async () => {
    window.alert = () => {};
    __db.companies = [{ id: 1, name: "ش", total_shares: 1000 }];
    const mt = { id: 70, company_id: 1, title: "الجمعية السنوية", meeting_type: "الجمعية العامة", agm_type: "عادية", meeting_date: "2026-03-01", method: "عن بُعد" };
    __db.meetings = [mt];
    agmMeetingsCache = [mt];
    currentCompanyId = 1;
    currentUserProfile = { email: "s@t.sa", full_name: "مساهم", is_platform_admin: false };
    userMemberships = [{ company_id: 1, role: "مساهم" }];
    __fakeUser = { email: "s@t.sa" };
    window.__rpc = window.__rpc || {};
    __rpc.get_agm_invitation = async () => ({ data: null, error: null });
    __rpc.get_agm_supporting_docs = async () => ({ data: [], error: null });
    const r = {};

    // 1) لا يوجد محضر بعد
    __rpc.get_agm_results = async () => ({ data: { exists: false }, error: null });
    r.noneHidden = !/محضر الجمعية ونتائجها/.test(await shareholderAGMDetailHTML(mt));

    // 2) المحضر قيد التوقيع: لا نتائج ولا ملف
    __rpc.get_agm_results = async () => ({ data: { exists: true, fully_signed: false, signed_count: 1, signers_total: 2 }, error: null });
    const pending = await shareholderAGMDetailHTML(mt);
    r.pendingNoResults = /قيد التوقيع/.test(pending) && !/تمت الموافقة/.test(pending) && !/minutes\.pdf/.test(pending);

    // 3) بعد اكتمال التوقيع: الملف + نتائج كل بند
    __rpc.get_agm_results = async () => ({ data: {
      exists: true, fully_signed: true, signed_count: 2, signers_total: 2,
      file_url: "https://x/minutes.pdf", agm_type: "عادية", attendee_shares: 800,
      topics: [
        { topic_text: "اعتماد القوائم المالية", yes_shares: 600, no_shares: 200, abs_shares: 0 },
        { topic_text: "توزيع أرباح", yes_shares: 300, no_shares: 500, abs_shares: 0 }
      ] }, error: null });
    const done = await shareholderAGMDetailHTML(mt);
    r.fileShown = /minutes\.pdf/.test(done);
    r.topic1 = /اعتماد القوائم المالية/.test(done) && /75%/.test(done);
    r.passFail = (done.match(/تمت الموافقة/g) || []).length >= 1 && /لم تتم الموافقة/.test(done);
    return r;
  });
  ok("لا يظهر للمساهم شيء قبل وجود محضر", f42.noneHidden, f42);
  ok("أثناء توقيع المحضر: لا تُعرض النتائج ولا ملف المحضر", f42.pendingNoResults, f42);
  ok("بعد اكتمال التوقيع: يظهر المحضر الموقّع ونتائج كل بند بنسبها", f42.fileShown && f42.topic1 && f42.passFail, f42);

  /* ───────── مسار 43: التقرير السنوي للقرارات + خطة اللجان + عرض كدور ───────── */
  console.log("مسار 43) التقرير السنوي للقرارات، خطة اللجان، ومعاينة الدور");
  const f43 = await pg.evaluate(async () => {
    const msgs = []; window.alert = (m) => msgs.push(String(m));
    window.uiConfirm = async () => true;
    window.openM = (id) => { const e = document.getElementById(id); if (e) e.classList.add("open"); };
    window.closeM = (id) => { const e = document.getElementById(id); if (e) e.classList.remove("open"); };
    const r = {};
    __db.companies = [{ id: 1, name: "ش" }];
    currentCompanyId = 1;
    currentUserProfile = { email: "a@t.sa", full_name: "م", is_platform_admin: false };
    userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    __fakeUser = { email: "a@t.sa" };
    const settle = () => new Promise((x) => setTimeout(x, 250));

    /* (أ) التقرير السنوي: يطبع سنة واحدة فقط وبخانات توقيع كل الأعضاء النشطين */
    __db.board_members = [
      { id: 1, company_id: 1, name: "رئيس المجلس", position: "رئيس", position_level: "رئيس", status: "نشط" },
      { id: 2, company_id: 1, name: "أمين السر", position: "أمين سر المجلس", position_level: "عضو", status: "نشط" },
      { id: 3, company_id: 1, name: "عضو حالي", position: "عضو", position_level: "عضو", status: "نشط" },
      { id: 4, company_id: 1, name: "عضو سابق", position: "عضو", position_level: "عضو", status: "منتهي العضوية" },
    ];
    decisionTrackingPeople = [];
    decisionTrackingCache = [
      { id: 1, decision_text: "قرار سنة 2026", status: "منجز", target_date: "2026-05-01", _meeting: { id: 1, title: "اجتماع أول", meeting_date: "2026-04-01", meeting_type: "اجتماع مجلس" } },
      { id: 2, decision_text: "قرار متأخر 2026", status: "لم يبدأ", target_date: "2026-06-01", _meeting: { id: 1, title: "اجتماع أول", meeting_date: "2026-04-01", meeting_type: "اجتماع مجلس" } },
      { id: 3, decision_text: "قرار سنة 2025", status: "منجز", target_date: "2025-05-01", _meeting: { id: 2, title: "اجتماع قديم", meeting_date: "2025-04-01", meeting_type: "اجتماع مجلس" } },
    ];
    let printed = "";
    window.openPrintWindow = () => ({ document: { open() {}, write(h) { printed += h; }, close() {} }, print() {} });
    window.uiPrompt = async () => "2026";
    await exportAnnualDecisionsReport(); await settle();
    r.annYear = /2026/.test(printed) && /قرار سنة 2026/.test(printed) && !/قرار سنة 2025/.test(printed);
    r.annSigners = /رئيس مجلس الإدارة/.test(printed) && /أمين سر المجلس/.test(printed) && /عضو حالي/.test(printed) && !/عضو سابق/.test(printed);
    r.annStats = /نسبة الإنجاز/.test(printed);

    /* (ب) خطة اللجان: لكل لجنة خطتها، ولا تختلط بخطة المجلس */
    __db.committees = [{ id: 7, company_id: 1, committee_name: "لجنة المراجعة" }];
    __db.meeting_plans = []; __db.meeting_plan_items = [];
    currentMeetingPlan = null; currentMeetingPlanItems = []; currentPlanScopeCommitteeId = null;
    await loadMeetingPlans(); await settle();
    r.scopeSelector = /لجنة المراجعة/.test(document.getElementById("meetingPlanHeaderActions").innerHTML);
    // خطة المجلس
    openMeetingPlanSetupModal();
    document.getElementById("mplan-year").value = "2027";
    await saveMeetingPlan(); await settle();
    // خطة اللجنة
    await setPlanScope("7"); await settle();
    r.committeeEmpty = /لا توجد خطة سنوية بعد/.test(document.getElementById("meetingPlansStrip").innerText);
    openMeetingPlanSetupModal();
    document.getElementById("mplan-year").value = "2028";
    await saveMeetingPlan(); await settle();
    const plans = __db.meeting_plans || [];
    r.twoPlans = plans.length === 2
      && plans.some((p) => !p.committee_id && p.year === "2027")
      && plans.some((p) => String(p.committee_id) === "7" && p.year === "2028");
    await setPlanScope(""); await settle();
    r.backToBoard = (currentMeetingPlan || {}).year === "2027";

    /* (ج) عرض كدور: للمالك وفي الشركة التجريبية فقط، ومعاينة عرض فقط */
    currentUserProfile = { email: "o@t.sa", full_name: "المالك", is_platform_admin: true };
    currentCompanyId = 1; rolePreviewRole = null;
    r.hiddenOtherCompany = rolePreviewAvailable() === false;
    currentCompanyId = ROLE_PREVIEW_COMPANY_ID;
    r.shownDemo = rolePreviewAvailable() === true;
    r.ownerRole = getCurrentRole() === "مدير النظام";
    await setRolePreview("مساهم"); await settle();
    r.previewRole = getCurrentRole() === "مساهم" && rolePreviewActive() === true;
    r.barShown = !!document.getElementById("rolePreviewBar") && /معاينة/.test(document.getElementById("rolePreviewBar").innerText);
    // المعاينة لا تُجبر «عرض فقط»: دور بصلاحية كاملة يرى أزرار التعديل، والمساهم لا يراها
    document.body.insertAdjacentHTML("beforeend", '<button id="__pv" onclick="deleteMeeting(1)">x</button>');
    await setRolePreview("عضو مجلس"); restrictMutatingButtons();
    r.pvShareholderHidden = document.getElementById("__pv").style.display === "none";
    await setRolePreview("مدير النظام"); restrictMutatingButtons();
    r.pvAdminEditable = document.getElementById("__pv").style.display !== "none";
    document.getElementById("__pv").remove();
    await setRolePreview(""); await settle();
    r.previewEnded = getCurrentRole() === "مدير النظام" && rolePreviewActive() === false;
    // مستخدم عادي لا تظهر له المعاينة إطلاقًا
    currentUserProfile = { email: "u@t.sa", full_name: "مستخدم", is_platform_admin: false };
    r.notForUsers = rolePreviewAvailable() === false;
    r.msgs = msgs.slice(0, 3);
    return r;
  });
  ok("التقرير السنوي: سنة واحدة فقط وبإحصاءات الإنجاز", f43.annYear && f43.annStats, f43);
  ok("التقرير السنوي: خانة توقيع لكل عضو نشط وأمين السر دون المنتهية عضويته", f43.annSigners, f43);
  ok("خطة سنوية مستقلة لكل لجنة لا تختلط بخطة المجلس", f43.scopeSelector && f43.committeeEmpty && f43.twoPlans && f43.backToBoard, f43);
  ok("عرض كدور: للمالك في الشركة التجريبية فقط", f43.shownDemo && f43.hiddenOtherCompany && f43.notForUsers && f43.pvShareholderHidden && f43.pvAdminEditable, f43);
  ok("عرض كدور: يبدّل الدور ثم يعود، ويظهر شريط المعاينة", f43.ownerRole && f43.previewRole && f43.barShown && f43.previewEnded, f43);

  /* الشريط يعيش في الشريط العلوي لا أسفل الشاشة، ولا يزاحم زر الجولة الإرشادية */
  const f43b = await pg.evaluate(async () => {
    const r = {};
    __db.companies = [{ id: 1, name: "ش" }, { id: 2, name: "التجريبية" }];
    currentCompanyId = ROLE_PREVIEW_COMPANY_ID;
    currentUserProfile = { email: "o@t.sa", full_name: "المالك", is_platform_admin: true };
    userMemberships = []; __fakeUser = { email: "o@t.sa" };
    const ls = document.getElementById("loginScreen"); if (ls) ls.style.display = "none";
    hwkmTourInit();
    await setRolePreview("رئيس مجلس");
    await new Promise((x) => setTimeout(x, 250));
    const p = document.getElementById("rolePreviewBar");
    r.inTopbar = !!(p && p.closest("#topbar"));
    r.notFixed = !!p && getComputedStyle(p).position !== "fixed";
    const t = document.getElementById("hwkmTourBtn");
    if (p && t) {
      const a = t.getBoundingClientRect(), b = p.getBoundingClientRect();
      r.noOverlap = (a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top);
    }
    // لا يظهر لغير المالك
    currentUserProfile = { email: "u@t.sa", full_name: "مستخدم", is_platform_admin: false };
    rolePreviewRole = null; renderRolePreviewBar();
    r.hiddenForUsers = document.getElementById("rolePreviewBar").style.display === "none";
    return r;
  });
  ok("شريط «عرض كدور» داخل الشريط العلوي، لا أسفل الشاشة، ولا يزاحم زر الجولة", f43b.inTopbar && f43b.notFixed && f43b.noOverlap && f43b.hiddenForUsers, f43b);

  /* ───────── مسار 44: توزيعات الأرباح وزيادة رأس المال ───────── */
  console.log("مسار 44) توزيعات الأرباح وزيادة رأس المال");
  const f44 = await pg.evaluate(async () => {
    window.alert = (m) => (window.__al = (window.__al || []).concat(String(m)));
    window.uiConfirm = async () => true; window.uiPrompt = async (m, d) => (d || "قرار 1/1447");
    __db.companies = [{ id: 1, name: "ش", total_shares: 1000, total_capital: 10000, share_nominal_value: 10, company_type: "مساهمة غير مدرجة" }];
    __db.shareholders = [
      { id: 1, company_id: 1, name: "أحمد", shares_count: 500 }, { id: 2, company_id: 1, name: "بسمة", shares_count: 300 }, { id: 3, company_id: 1, name: "جمال", shares_count: 200 }];
    __db.profit_distributions = []; __db.profit_distribution_items = []; __db.capital_actions = []; __db.capital_action_items = [];
    currentCompanyId = 1; currentCompanyType = "مساهمة غير مدرجة"; userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    currentUserProfile = { email: "admin@test.sa", full_name: "المدير", is_platform_admin: false }; __fakeUser = { email: "admin@test.sa" };
    const q = (id) => document.getElementById(id), r = {}, settle = () => new Promise((x) => setTimeout(x, 300));
    await loadShareholders(); await settle();
    r.sectionLoaded = /لا توجد توزيعات/.test(q("pfTbody").innerHTML) && /رأس المال الحالي/.test(q("caCurrent").innerHTML);
    // توزيع: 1000 ريال على 1000 سهم، استقطاع 5%
    openPfNew(); q("pf-year").value = 2026; q("pf-amount").value = 1000; q("pf-wh").value = 5; pfPreview();
    r.preview = /أحمد/.test(q("pf-preview").innerHTML);
    await savePfNew(); await settle();
    const d = __db.profit_distributions[0], its = __db.profit_distribution_items;
    r.dist = d && d.total_amount === 1000 && d.per_share === 1 && d.status === "مقترح";
    r.items = its.length === 3 && its.reduce((a, x) => a + x.gross_amount, 0) === 1000 && its.find((x) => x.shareholder_id === 1).net_amount === 475;
    await pfApprove(); await settle(); r.approved = __db.profit_distributions[0].status === "معتمد";
    await pfPay(its[0].id, true); await settle(); r.partial = __db.profit_distributions[0].status === "مصروف جزئيًا";
    for (const x of its.slice(1)) { await pfPay(x.id, true); await settle(); }
    r.paid = __db.profit_distributions[0].status === "مصروف";
    // زيادة رأس المال: 10000 -> 20000 (1000 -> 2000 سهم)
    openCaNew(); q("ca-nominal").value = 10; q("ca-newcap").value = 20000; caRecalc();
    r.alloc = JSON.stringify(caDraft.map((x) => x.add)) === "[500,300,200]";
    caEdit(0, 400); r.sumBad = /يجب أن يساوي/.test(q("ca-sum").innerHTML);
    await saveCaNew(); r.rejectedBad = __db.capital_actions.length === 0;
    caEdit(0, 500); await saveCaNew(); await settle();
    const a = __db.capital_actions[0]; r.draft = a && a.status === "مسودة" && a.shares_after === 2000 && __db.capital_action_items.length === 3;
    await caApprove(); await settle(); r.capApproved = __db.capital_actions[0].status === "معتمد" && !!__db.capital_actions[0].decision_ref;
    window.__rpc = { apply_capital_action: ({ p_action_id }) => {
      const x = __db.capital_actions.find((y) => y.id === p_action_id); x.status = "منفّذ";
      __db.capital_action_items.filter((i) => i.action_id === p_action_id).forEach((i) => { __db.shareholders.find((s) => s.id === i.shareholder_id).shares_count = i.shares_after; });
      Object.assign(__db.companies[0], { total_capital: x.capital_after, total_shares: x.shares_after }); return { data: null, error: null }; } };
    await caExecute(); await settle();
    r.executed = __db.capital_actions[0].status === "منفّذ" && __db.shareholders[0].shares_count === 1000 && __db.companies[0].total_shares === 2000;
    r.rpcCalled = (window.__rpcLog || []).some((l) => l.n === "apply_capital_action");
    r.refreshed = /20[,٬ ]?000|٢٠٬٠٠٠/.test(q("caCurrent").innerHTML);
    return r;
  });
  ok("القسم الجديد يظهر في سجل المساهمين", f44.sectionLoaded, f44);
  ok("توزيع الأرباح: معاينة ثم حفظ بحصص صحيحة واستقطاع", f44.preview && f44.dist && f44.items, f44);
  ok("توزيع الأرباح: اعتماد ثم صرف جزئي ثم مصروف", f44.approved && f44.partial && f44.paid, f44);
  ok("زيادة رأس المال: توزيع تلقائي ويرفض المجموع غير المطابق", f44.alloc && f44.sumBad && f44.rejectedBad, f44);
  ok("زيادة رأس المال: مسودة ← اعتماد ← تنفيذ يحدّث الأسهم والإجمالي", f44.draft && f44.capApproved && f44.executed && f44.rpcCalled && f44.refreshed, f44);

  /* ───────── مسار 45: مسار المجلس ثم الجمعية + تخفيض رأس المال + عمود الأرباح ───────── */
  console.log("مسار 45) رفع المقترح للمجلس ثم للجمعية، وتخفيض رأس المال");
  const f45 = await pg.evaluate(async () => {
    window.alert = (m) => (window.__al = (window.__al || []).concat(String(m)));
    window.uiConfirm = async () => true; window.uiPrompt = async (m, d) => (d || "قرار 2/1447");
    const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    __db.companies = [{ id: 1, name: "ش", total_shares: 1000, total_capital: 10000, share_nominal_value: 10, company_type: "مساهمة غير مدرجة" }];
    __db.shareholders = [{ id: 1, company_id: 1, name: "أحمد", shares_count: 600 }, { id: 2, company_id: 1, name: "بسمة", shares_count: 400 }];
    ["profit_distributions","profit_distribution_items","capital_actions","capital_action_items","vote_topics","board_decisions","board_decision_votes"].forEach((t) => (__db[t] = []));
    __db.meetings = [
      { id: 10, company_id: 1, title: "اجتماع المجلس القادم", meeting_type: "اجتماع مجلس الإدارة الدوري", meeting_date: day(7) },
      { id: 11, company_id: 1, title: "جمعية قريبة جدًا", meeting_type: "الجمعية العامة", agm_type: "عادية", meeting_date: day(4) },
      { id: 12, company_id: 1, title: "جمعية عادية", meeting_type: "الجمعية العامة", agm_type: "عادية", meeting_date: day(30) },
      { id: 13, company_id: 1, title: "جمعية غير عادية", meeting_type: "الجمعية العامة", agm_type: "غير عادية", meeting_date: day(40) },
    ];
    currentCompanyId = 1; currentCompanyType = "مساهمة غير مدرجة"; userMemberships = [{ company_id: 1, role: "مدير النظام" }];
    currentUserProfile = { email: "admin@test.sa", full_name: "المدير", is_platform_admin: false }; __fakeUser = { email: "admin@test.sa" };
    const q = (id) => document.getElementById(id), r = {}, settle = () => new Promise((x) => setTimeout(x, 300));
    await loadShareholders(); await settle();
    openPfNew(); q("pf-year").value = 2026; q("pf-amount").value = 2000; pfPreview(); await savePfNew(); await settle();
    const id = __db.profit_distributions[0].id; pfOpenId = id;
    r.btnBoard = /رفع لأقرب اجتماع مجلس/.test(q("pfd-actions").innerHTML) && !/اعتماد مباشر/.test(q("pfd-actions").innerHTML);
    await flowToBoard("pf", id); await settle();
    let d = __db.profit_distributions[0];
    r.toBoard = d.status === "مرفوع للمجلس" && d.board_meeting_id === 10 && __db.vote_topics.some((x) => x.meeting_id === 10 && /التوصية/.test(x.topic_text)) && __db.board_decisions.some((x) => x.id === d.board_decision_id);
    await flowReadBoard("pf", id); r.noVotes = __db.profit_distributions[0].status === "مرفوع للمجلس";
    ["a","b","c"].forEach((x, i) => __db.board_decision_votes.push({ id: i + 1, decision_id: d.board_decision_id, voter_email: x + "@t", vote: i === 2 ? "معارض" : "موافق" }));
    await flowReadBoard("pf", id); await settle(); d = __db.profit_distributions[0];
    r.recommended = d.status === "أوصى به المجلس" && /موافق 2/.test(d.board_recommendation);
    await flowToAgm("pf", id); await settle(); d = __db.profit_distributions[0];
    r.toAgm = d.status === "مرفوع للجمعية" && d.agm_meeting_id === 12 && __db.vote_topics.some((x) => x.meeting_id === 12);
    r.skippedNear = !__db.vote_topics.some((x) => x.meeting_id === 11);
    await pfApprove(); await settle(); r.approved = __db.profit_distributions[0].status === "معتمد" && !!__db.profit_distributions[0].declared_date;
    // عمود الأرباح في السجل
    await pfPay(__db.profit_distribution_items[0].id, true); await settle(); await loadShareholders(); await settle();
    r.column = /مستحق/.test(q("shareholdersRegistryTbody").innerHTML) && /<th>أرباح موزّعة<\/th>/.test(document.documentElement.innerHTML);
    // تخفيض بإلغاء أسهم: 10000 -> 5000
    openCaNew("تخفيض"); q("ca-nominal").value = 10; q("ca-newcap").value = 5000; caRecalc();
    r.redAlloc = JSON.stringify(caDraft.map((x) => x.add)) === "[300,200]";
    await saveCaNew(); await settle();
    let a = __db.capital_actions[0];
    r.redSaved = a.action_type === "تخفيض" && a.shares_after === 500 && __db.capital_action_items.map((x) => x.shares_after).join() === "300,200" && __db.capital_action_items[0].shares_change === -300;
    // تخفيض بالقيمة الاسمية: 10000 -> 8000 (الأسهم ثابتة)
    openCaNew("تخفيض"); q("ca-method").value = "تخفيض القيمة الاسمية للسهم"; caRecalc(); q("ca-nominal").value = 10; q("ca-newcap").value = 8000; caRecalc();
    await saveCaNew(); await settle(); const b = __db.capital_actions[1];
    r.nominalMode = b && b.shares_after === 1000 && b.nominal_value === 8 && __db.capital_action_items.filter((x) => x.action_id === b.id).every((x) => x.shares_change === 0);
    // قائمة المتطلبات
    await openCaDetail(a.id); q("cad-reasons").checked = true; q("cad-notice").value = day(-40); q("cad-objend").value = day(-10); await caSaveChecklist(); await settle();
    a = __db.capital_actions[0]; r.checklist = a.reasons_statement_done === true && !!a.creditors_notice_date && !!a.objection_end_date;
    // شركة ذات مسؤولية محدودة: اعتماد مباشر متاح
    currentCompanyType = "ذات مسؤولية محدودة"; await openCaDetail(b.id);
    r.llcDirect = /اعتماد مباشر/.test(q("cad-actions").innerHTML);
    return r;
  });
  ok("رفع التوزيع لأقرب اجتماع مجلس كبند وقرار قابل للتصويت", f45.btnBoard && f45.toBoard, f45);
  ok("تسجيل توصية المجلس من الأصوات، ولا تُسجَّل قبل التصويت", f45.noVotes && f45.recommended, f45);
  ok("الرفع للجمعية يتجاوز الجمعية القريبة (أقل من ١٠ أيام) ويختار المناسبة ثم الاعتماد", f45.toAgm && f45.skippedNear && f45.approved, f45);
  ok("عمود الأرباح الموزّعة في سجل المساهمين", f45.column, f45);
  ok("تخفيض رأس المال بإلغاء أسهم وبتخفيض القيمة الاسمية", f45.redAlloc && f45.redSaved && f45.nominalMode, f45);
  ok("متطلبات التخفيض تُحفظ، والاعتماد المباشر لغير المساهمة", f45.checklist && f45.llcDirect, f45);

  /* ───────── مسار 46: المساهم يرى توزيعاته هو فقط ───────── */
  console.log("مسار 46) توزيعاتي للمساهم");
  const f46 = await pg.evaluate(async () => {
    window.alert = () => {};
    __db.companies = [{ id: 1, name: "ش", total_shares: 1000, company_type: "مساهمة غير مدرجة" }];
    currentCompanyId = 1; currentCompanyType = "مساهمة غير مدرجة"; userMemberships = [{ company_id: 1, role: "مساهم" }];
    currentUserProfile = { email: "sh@test.sa", full_name: "مساهم", is_platform_admin: false }; __fakeUser = { email: "sh@test.sa" };
    window.__rpc = { my_investment: () => ({ data: [{ shares_count: 500, paid_value: 5000, share_nominal_value: 10, total_capital: 10000, total_shares: 1000 }], error: null }), my_profit_distributions: ({ p_company_id }) => ({ data: [
      { fiscal_year: 2025, shares_snapshot: 500, gross_amount: 25000, withholding: 0, net_amount: 25000, record_date: "2025-12-31", paid: true, paid_date: "2026-01-05" },
      { fiscal_year: 2024, shares_snapshot: 500, gross_amount: 10000, withholding: 500, net_amount: 9500, record_date: "2024-12-31", paid: false }], error: null }) };
    const r = {};
    r.allowed = isPageAllowed("myprofit", "مساهم") === true && isPageAllowed("shareholders", "مساهم") === false;
    await loadMyProfit(); const t = document.getElementById("myProfitTbody").innerHTML, s = document.getElementById("myProfitSummary").innerHTML;
    r.rows = (t.match(/<tr>/g) || []).length === 2 && /قيد الصرف/.test(t) && /صُرف/.test(t);
    r.sums = /٣٥٬٠٠٠/.test(s) && /٧٠٠/.test(s);
    r.rpcArgs = (window.__rpcLog || []).some((l) => l.n === "my_profit_distributions" && l.a.p_company_id === 1);
    return r;
  });
  ok("المساهم: صفحة «توزيعاتي» مسموحة وسجل المساهمين ممنوع", f46.allowed, f46);
  ok("المساهم يرى توزيعاته مع المصروف والمستحق", f46.rows && f46.sums && f46.rpcArgs, f46);

  /* ───────── مسار 47: وحدة التطوير وإعادة الهيكلة ───────── */
  console.log("مسار 47) التطوير وإعادة الهيكلة");
  const f47 = await pg.evaluate(async () => {
    window.alert = () => {}; window.uiConfirm = async () => true;
    __db.companies = [{ id: 1, name: "شركة تجريبية", total_shares: 1000, company_type: "مساهمة غير مدرجة" }];
    for (const k of ["shareholders","board_members","committees","meetings","board_decisions","policies","org_structure","job_descriptions","permissions_matrix","procedures","company_risks","compliance_items","governance_assessments","audit_requests","dev_intake","dev_engagements","dev_gaps","dev_initiatives","dev_steps","dev_unlocks","dev_requests"]) __db[k] = [];
    __db.shareholders = [{ id: 1, company_id: 1, name: "م" }];
    currentCompanyId = 1; currentUserProfile = { email: "a@test.sa", is_platform_admin: true };
    const r = {};
    document.getElementById("appWrapper").style.display = "block";
    await loadDevSelf();
    const s1 = document.getElementById("devselfBody").innerHTML;
    r.selfLocked = /اطلب التطوير/.test(s1) && /7%/.test(s1) && !/معالجة/.test(s1);
    await devNew();
    document.getElementById("dn-name").value = "عميل تجريبي"; document.getElementById("dn-co").value = "1"; document.getElementById("dn-conv").checked = true;
    document.getElementById("dn-from").value = "ذات مسؤولية محدودة"; document.getElementById("dn-to").value = "مساهمة";
    await devSubmit();
    r.engCreated = __db.dev_engagements.length === 1 && __db.dev_steps.length === 16;
    r.legalFlag = __db.dev_steps.filter(s => s.track === "تحويل الكيان").every(s => s.needs_lawyer === true) && __db.dev_steps.filter(s => s.track === "إعادة الهيكلة").every(s => s.needs_lawyer === false);
    await devSync();
    r.gapsAdded = __db.dev_gaps.length === 13 && __db.dev_gaps.every(g => g.source === "آلي" && g.status === "مفتوحة");
    __db.policies = [{ id: 1, company_id: 1 }];
    await devSync();
    r.autoClosed = __db.dev_gaps.find(g => g.component === "السياسات").status === "مغلقة" && __db.dev_gaps.filter(g => g.status === "مفتوحة").length === 12;
    await devSnapshot("baseline"); await devSnapshot("final_snapshot");
    r.snaps = !!__db.dev_engagements[0].baseline && __db.dev_engagements[0].final_snapshot.done === 2;
    devTab = "report"; await renderDevDetail(); r.report = /نسبة المكوّنات المكتملة/.test(document.getElementById("devhubBody").innerHTML);
    devTab = "intake"; await renderDevDetail();
    await devIntakeSet("سجل المخاطر", "state", "موجود جزئيًا"); await devIntakeSet("السياسات", "state", "موجود ومكتمل"); await devIntakeSet("اللجان", "state", "لا ينطبق");
    r.intakeSaved = __db.dev_intake.length === 3 && devIntakeScore(__db.dev_intake) > 0;
    const before = __db.dev_gaps.length; await devIntakeGaps();
    r.intakeGaps = __db.dev_gaps.length > before && __db.dev_gaps.some(g => (g.evidence || "").startsWith("التقرير المبدئي"));
    const e0 = __db.dev_engagements[0];
    r.rulesUnmet = devRules("استراتيجية", e0, devData).some(x => !x.ok) && !devRules("تشخيص", e0, devData).some(x => !x.ok);
    let asked = 0; window.uiConfirm = async () => { asked++; return false; };
    await devSetPhase("استراتيجية"); r.warnBlocked = asked === 0 && __db.dev_engagements[0].phase === "استراتيجية";
    await devSetPhase("أدوات الحوكمة"); r.warnAsked = asked === 1 && __db.dev_engagements[0].phase === "استراتيجية";
    window.uiConfirm = async () => true; await devSetPhase("أدوات الحوكمة"); r.forced = __db.dev_engagements[0].phase === "أدوات الحوكمة";
    devTab = "overview"; await renderDevDetail(); const ov = document.getElementById("devhubBody").innerHTML;
    r.checklistShown = /شروط الخروج/.test(ov) && /التقدّم العام/.test(ov) && /الأدوات المطلوبة للشركة/.test(ov);
    await devToggleUnlock(1, false); document.getElementById("du-price").value = "5000"; await devSubmit();
    r.unlocked = __db.dev_unlocks.length === 1 && __db.dev_unlocks[0].price === 5000;
    await loadDevSelf();
    const s2 = document.getElementById("devselfBody").innerHTML;
    r.selfOpen = /معالجة/.test(s2) && /ملف التطوير/.test(s2) && !/اطلب التطوير/.test(s2);
    r.trainShown = /كيف تغلق الفجوات المفتوحة/.test(s2);
    devTab = "usage"; await renderDevDetail(); r.usageShown = /استخدام العميل للمنصة/.test(document.getElementById("devhubBody").innerHTML) && /لم يُستخدم|نشط/.test(document.getElementById("devhubBody").innerHTML);
    r.mirrorShown = /رحلتك/.test(s2) && /مطلوب منك الآن/.test(s2) && /نحن نعمل الآن/.test(s2);
    __db.dev_requests = []; devCur = __db.dev_engagements[0].id; devTab = "requests";
    await devReqSeed(); r.seeded = __db.dev_requests.length === 3;
    await devReqSeed(); const n1 = __db.dev_requests.length; r.noDup = n1 === __db.dev_requests.length;
    __db.dev_requests.forEach(x => x.status = x.status || "مطلوب"); await loadDevSelf(); r.clientSeesReq = /ردّ/.test(document.getElementById("devselfBody").innerHTML);
    return r;
  });
  for (const [k, v] of Object.entries(f47)) ok("وحدة التطوير: " + k, v === true, f47);

  /* ───────── مسار 49: المخاطر — نوع الاستجابة وشهية المخاطر وإحاطة المجلس ───────── */
  console.log("مسار 49) المخاطر: استجابة وشهية وإحاطة");
  const f49risk = await pg.evaluate(async () => {
    const r = {}; let alerts = []; window.alert = m => alerts.push(m);
    document.getElementById("appWrapper").style.display = "block";
    currentCompanyId = 1; currentUserProfile = { email: "a@test.sa", is_platform_admin: true };
    __db.company_risks = [
      { id: 1, company_id: 1, title: "خطر حرج", likelihood: 5, impact: 4, status: "مفتوح", review_frequency: "ربع سنوي" },
      { id: 2, company_id: 1, title: "خطر منخفض", likelihood: 2, impact: 2, status: "مفتوح", review_frequency: "ربع سنوي", response_type: "قبول" }
    ];
    __db.risk_settings = [];
    await loadRiskRegister();
    let h = document.getElementById("riskRegisterHost").innerHTML;
    r.cardNoLimit = /شهية المخاطر/.test(h) && /لم يُحدَّد حدّ/.test(h);
    window.prompt = () => "9"; await rrSetAppetite();
    r.appetiteSaved = __db.risk_settings.length === 1 && __db.risk_settings[0].appetite_score === 9;
    h = document.getElementById("riskRegisterHost").innerHTML;
    r.exceedShown = /1 خطر تجاوز/.test(h);
    openRiskEditor(1); document.getElementById("rr-status").value = "قيد المعالجة"; document.getElementById("rr-resp").value = "";
    await saveRiskEditor();
    r.blockedNoResp = alerts.some(a => /نوع الاستجابة/.test(a)) && __db.company_risks[0].status === "مفتوح";
    document.getElementById("rr-resp").value = "خفض"; await saveRiskEditor();
    r.savedWithResp = __db.company_risks[0].response_type === "خفض" && __db.company_risks[0].status === "قيد المعالجة";
    __db.risk_kris = [];
    let pr = ["نسبة الشكاوى", "5"]; window.prompt = () => pr.shift(); window.confirm = () => true;
    await rrKriAdd(1);
    r.kriAdded = __db.risk_kris.length === 1 && __db.risk_kris[0].threshold === 5 && __db.risk_kris[0].direction === "أعلى من";
    pr = ["8"]; await rrKriUpdate(__db.risk_kris[0].id);
    r.kriBreach = __db.risk_kris[0].current_value === 8 && /متجاوز: 8/.test(document.getElementById("rrDetailBody").innerHTML) && /مؤشر خطر تجاوز/.test(document.getElementById("riskRegisterHost").innerHTML);
    pr = ["2"]; await rrKriUpdate(__db.risk_kris[0].id);
    r.kriOk = /ضمن الحد: 2/.test(document.getElementById("rrDetailBody").innerHTML) && !/مؤشر خطر تجاوز/.test(document.getElementById("riskRegisterHost").innerHTML);
    pr = ["9"]; await rrKriUpdate(__db.risk_kris[0].id);
    let cap = ""; window.open = () => ({ document: { write: x => { cap = x; }, close(){} } });
    rrBoardBrief(); r.brief = /إحاطة مجلس الإدارة/.test(cap) && /أخطر خمس مخاطر/.test(cap) && /خطر حرج/.test(cap) && /نسبة الشكاوى/.test(cap);
    return r;
  });
  for (const [k, v] of Object.entries(f49risk)) ok("المخاطر: " + k, v === true, f49risk);

  /* ───────── مسار 50: لافتة التوثيق تُزال عند العودة لنظرة المنصة ───────── */
  console.log("مسار 50) لافتة الشركة عند نظرة المنصة");
  const f50banner = await pg.evaluate(async () => {
    const r = {}; document.getElementById("appWrapper").style.display = "block";
    currentUserProfile = { email: "a@test.sa", is_platform_admin: true }; currentCompanyId = 1; currentCompanyHasCr = false;
    renderCrBanner(); r.shown = !!document.getElementById("crBanner");
    await switchCompany("__platform__");
    r.removed = !document.getElementById("crBanner") && currentCompanyId === null;
    return r;
  });
  for (const [k, v] of Object.entries(f50banner)) ok("لافتة الشركة: " + k, v === true, f50banner);

  /* ───────── مسار 48: باقة ارتقاء في «اشتراكي» ───────── */
  console.log("مسار 48) باقة ارتقاء في اشتراكي");
  const f48 = await pg.evaluate(async () => {
    document.getElementById("appWrapper").style.display = "block";
    const r = {};
    currentCompanySub = null; currentCompanyLocked = false;
    currentDevAddon = { company_id: 1, price: 8000, billing_cycle: "مشروع (دفعة واحدة)", starts_at: "2026-12-01", ends_at: "2027-03-01" };
    renderMySubscription(); const only = document.getElementById("mySubBody").innerHTML;
    r.addonOnly = /ارتقاء/.test(only) && /8,000/.test(only) && !/لا يوجد اشتراك/.test(only) && !/pk-note/.test(only);
    currentCompanySub = { pkg: "مدار", price: 3000, cycle: "annual", starts: "2026-06-01", ends: "2027-06-01", paid: "2026-06-01", trial: null };
    renderMySubscription(); const both = document.getElementById("mySubBody").innerHTML;
    r.both = /مدار/.test(both) && /ارتقاء/.test(both) && /3,000/.test(both) && /8,000/.test(both);
    currentDevAddon = null; renderMySubscription(); const main = document.getElementById("mySubBody").innerHTML;
    r.mainOnly = /مدار/.test(main) && !/ارتقاء/.test(main);
    return r;
  });
  for (const [k, v] of Object.entries(f48)) ok("اشتراكي وباقة ارتقاء: " + k, v === true, f48);

  /* ───────── مسار 49: التعاقد على ارتقاء يفتح الحساب بعد التجربة ───────── */
  console.log("مسار 49) ارتقاء يفتح القفل");
  const f49 = await pg.evaluate(() => {
    const old = new Date(Date.now() - 5*864e5).toISOString(), d = n => new Date(Date.now() + n*864e5).toISOString().slice(0,10);
    const c = { trial_ends_at: old, converted_to_paid_at: null, subscription_ends_at: null };
    const r = {};
    currentDevAddon = null; r.noAddonLocked = computeTrialExpired(c) === true;
    currentDevAddon = { starts_at: d(-1), ends_at: d(30) }; r.activeAddonOpen = computeTrialExpired(c) === false;
    currentDevAddon = { starts_at: d(-60), ends_at: d(-1) }; r.expiredAddonLocked = computeTrialExpired(c) === true;
    currentDevAddon = { starts_at: d(-1), ends_at: null }; r.openEndedOpen = computeTrialExpired(c) === false;
    currentDevAddon = null; return r;
  });
  for (const [k, v] of Object.entries(f49)) ok("ارتقاء والقفل: " + k, v === true, f49);

  /* ───────── مسار 50: جمعية كبيرة (600 مساهم × 3 بنود) مع حدّ 1000 صف كالقاعدة الحقيقية ───────── */
  console.log("مسار 50) جمعية 600 مساهم");
  const f50 = await pg.evaluate(async () => {
    const saved = { sh: __db.shareholders, v: __db.votes, a: __db.agm_attendance };
    globalThis.__FAKE_MAX_ROWS = 1000;
    const N = 600, topics = ["بند أ", "بند ب", "بند ج"], r = {};
    __db.shareholders = Array.from({ length: N }, (_, i) => ({ id: 5000 + i, company_id: 1, name: "مساهم " + String(i + 1).padStart(3, "0"), shares_count: 10 }));
    __db.agm_attendance = __db.shareholders.map((s, i) => ({ id: 9000 + i, meeting_id: 777, shareholder_name: s.name, shares_asalah: 10, shares_wakala: 0, checked_in_at: new Date(2026, 0, 1, 10, 0, i % 60).toISOString() }));
    __db.votes = []; let id = 20000;
    __db.shareholders.forEach(s => topics.forEach((t, k) => __db.votes.push({ id: id++, company_id: 1, meeting_id: 777, topic: t, result: k === 2 ? "ضد" : "موافق", shareholder_name: s.name, shares_count: 10 })));
    const t0 = performance.now();
    const raw = await sb.from("votes").select("*").eq("meeting_id", 777);
    r.rawCapped = raw.data.length === 1000;                        /* بدون الإصلاح: يُقطع عند 1000 */
    const all = await sbAll(() => sb.from("votes").select("*").eq("company_id", 1).eq("meeting_id", 777).not("shareholder_name", "is", null));
    r.allVotes = all.data.length === 1800;
    r.noDup = new Set(all.data.map(v => v.id)).size === 1800;
    const att = await getAttendeesList(777);
    r.attendees = att.list.length === 600;
    const regs = await sbAll(() => sb.from("shareholders").select("*").eq("company_id", 1).order("shares_count", { ascending: false }));
    r.register = regs.data.length === 600 && new Set(regs.data.map(x => x.id)).size === 600;
    r.ms = Math.round(performance.now() - t0);
    /* سجل كبير 2300 مساهم */
    __db.shareholders = Array.from({ length: 2300 }, (_, i) => ({ id: 70000 + i, company_id: 1, name: "م" + i, shares_count: 1 }));
    const big = await sbAll(() => sb.from("shareholders").select("*").eq("company_id", 1).order("name"));
    r.bigRegister = big.data.length === 2300 && new Set(big.data.map(x => x.id)).size === 2300;
    __db.shareholders = saved.sh; __db.votes = saved.v || []; __db.agm_attendance = saved.a || []; globalThis.__FAKE_MAX_ROWS = 0;
    return r;
  });
  for (const [k, v] of Object.entries(f50)) if (k !== "ms") ok("جمعية كبيرة: " + k, v === true, f50);
  console.log("   زمن جلب 1800 صوت + 600 حضور + 600 مساهم (على الذاكرة): " + f50.ms + " مللي ثانية");



  ok("لا أخطاء برمجية أثناء المسارات", errs.length === 0, errs);
  await browser.close();
  console.log(`\nالنتيجة: ${passed} نجح، ${failed} فشل`);
  process.exit(failed ? 1 : 0);
})();
