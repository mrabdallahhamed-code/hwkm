/* ══════════ CMA BOARD MEMBER DISCLOSURE FORM ══════════
   The 22 compliance survey questions are near-identical in structure (yes/no + a conditional
   details table when "yes") — defined as data and rendered/parsed in a loop instead of writing
   22 nearly-duplicate blocks by hand, which is what makes a form this size manageable. */
const DISCLOSURE_SURVEY_QUESTIONS = [
  { key:"a", label:"أ- هل تملك أو يملك أحد أقاربك ما نسبته خمسة في المئة أو أكثر من أسهم الشركة أو أي شركة من مجموعتها؟", cols:["اسم الشركة","نسبة الملكية"] },
  { key:"b", label:"ب- هل أنت من كبار التنفيذيين خلال العامين الماضيين في الشركة أو في أي شركة من مجموعتها؟", cols:["اسم الشركة","المنصب التنفيذي"] },
  { key:"c", label:"ج- هل توجد لك صلة قرابة بأي من أعضاء مجلس الإدارة أو كبار التنفيذيين في الشركة أو في أي شركة من مجموعتها؟", cols:["اسم القريب ومنصبه","اسم الشركة"] },
  { key:"d", label:"د- هل أنت عضو في مجلس إدارة أو مجلس مديري أي شركة من ضمن مجموعة الشركة؟", cols:["اسم الشركة والتفاصيل"] },
  { key:"e", label:"هـ- هل كنت موظفًا خلال العامين الماضيين لدى الشركة أو شركة أخرى من مجموعتها أو مالكًا لحصص سيطرة أو طرفًا متعاملًا معها؟", cols:["اسم الشركة","اسم الطرف المرتبط","نوع الوظيفة","نسبة الملكية"] },
  { key:"f", label:"و- هل تتقاضى مبالغ مالية من الشركة علاوة على مكافأة العضوية تزيد عن (200,000) ريال أو 50% من مكافأة العام السابق؟", cols:[] },
  { key:"g", label:"ز- هل يوجد لك أي مصلحة مباشرة أو غير مباشرة في الأعمال والعقود التي تتم لحساب الشركة؟", cols:["طبيعة الأعمال والعقود","تاريخ البداية والمدة","القيمة"] },
  { key:"h", label:"ح- هل أنت أو أي من أقاربك عضو في مجلس إدارة أو من كبار تنفيذيي شركة لديها أعمال أو عقود مع الشركة؟", cols:["اسم الشركة","طبيعة الأعمال والعقود","المدة","القيمة"] },
  { key:"i", label:"ط- هل تملك أو تدير أو تشارك في ملكية أو إدارة منشأة لديها أعمال أو عقود مع الشركة؟", cols:["اسم المنشأة","طبيعة الأعمال والعقود","المدة","القيمة"] },
  { key:"j", label:"ي- هل تشارك في أي عمل من شأنه منافسة الشركة أو أي شركة من مجموعتها؟", cols:["اسم الشركة","طبيعة النشاط المنافس"] },
  { key:"k", label:"ك- هل أنت عضو في مجلس إدارة أو من كبار تنفيذيي شركة تشارك في عمل ينافس الشركة؟", cols:["اسم الشركة/المنشأة","طبيعة النشاط المنافس"] },
  { key:"l", label:"ل- هل تملك أو تشارك في ملكية منشأة تشارك في عمل ينافس الشركة؟", cols:["اسم المنشأة","طبيعة النشاط المنافس"] },
  { key:"m", label:"م- هل يوجد أي دعاوى مسؤولية في مواجهتك مرفوعة من قبل الشركة أو أي شركة من مجموعتها؟", cols:["التفاصيل"] },
  { key:"n", label:"ن- هل يوجد أي دعاوى أو شكاوى مرفوعة من قبلك على الشركة أو أي شركة من مجموعتها؟", cols:["التفاصيل"] },
  { key:"o", label:"س- هل هناك أي أحكام غير منفذة صادرة بحقك تكون الشركة طرفًا فيها؟", cols:["التفاصيل"] },
  { key:"p", label:"ع- هل أنت على علم بأي دعاوى أو تحقيق أو إجراء رسمي موجه ضدك؟", cols:["التفاصيل"] },
  { key:"q", label:"ف- هل سبق أن أُشهر إفلاسك في أي وقت داخل أو خارج المملكة؟", cols:["التفاصيل"] },
  { key:"r", label:"ص- هل سبق أن تمت التصفية الإجبارية لأي شركة كنت في مجلس إدارتها؟", cols:["التفاصيل"] },
  { key:"s", label:"ق- هل سبق أن تم منعك من العمل في أي شركة مساهمة بقرار من جهة قضائية؟", cols:["التفاصيل"] },
  { key:"t", label:"ر- هل سبق أن تم عزلك من عضوية مجلس إدارة أو لجنة أي شركة؟", cols:["التفاصيل"] },
  { key:"u", label:"ش- هل سبق وأن تمت إدانتك بسبب الاحتيال أو خيانة الأمانة أو غسل الأموال؟", cols:["التفاصيل"] },
  { key:"v", label:"ت- هل سبق لأي جهة قضائية إصدار حكم بعدم أهليتك لعضوية مجلس إدارة شركة؟", cols:["التفاصيل"] },
];

let disclosureDraft = { qualifications:[], experience:[], other_memberships:[], survey_answers:{} };

function addDisclosureRow(section){
  const templates = {
    qualifications: { degree:"", major:"", date:"", institution:"" },
    experience: { period:"", field:"" },
    other_memberships: { company_name:"", activity:"", capacity:"", appointment_method:"", committee:"", legal_form:"" }
  };
  disclosureDraft[section].push({ ...templates[section] });
  renderDisclosureTable(section);
}

function removeDisclosureRow(section, idx){
  disclosureDraft[section].splice(idx,1);
  renderDisclosureTable(section);
}

const DISCLOSURE_TABLE_FIELDS = {
  qualifications: [["degree","المؤهل"],["major","التخصص"],["date","تاريخ الحصول",'date'],["institution","الجهة المانحة"]],
  experience: [["period","الفترة"],["field","مجالات الخبرة"]],
  other_memberships: [["company_name","اسم الشركة"],["activity","النشاط الرئيس"],["capacity","صفة العضوية"],["appointment_method","طريقة التعيين"],["committee","اللجنة"],["legal_form","الشكل القانوني"]]
};

function renderDisclosureTable(section){
  const box = document.getElementById(`df-${section === 'other_memberships' ? 'memberships' : section}-list`);
  const fields = DISCLOSURE_TABLE_FIELDS[section];
  box.innerHTML = disclosureDraft[section].map((row, i) => `<div style="background:var(--offwhite);border-radius:8px;padding:8px;margin-bottom:6px">
    <div style="display:grid;grid-template-columns:repeat(${fields.length},1fr);gap:6px">
      ${fields.map(([key,label,type]) => `<input class="fi" style="margin:0;font-size:11px" type="${type||'text'}" placeholder="${label}" value="${row[key]||''}" onchange="disclosureDraft['${section}'][${i}]['${key}']=this.value"/>`).join("")}
    </div>
    <button class="btn-xs" style="background:#FDE8E8;color:var(--red);border:none;border-radius:6px;padding:3px 8px;font-size:10px;cursor:pointer;margin-top:6px" onclick="removeDisclosureRow('${section}',${i})">حذف</button>
  </div>`).join("");
}

function toggleDisclosureNominator(){
  const isNominated = document.getElementById("df-appointment-nature").value === "معين من قبل مساهم";
  document.getElementById("df-nominator-field").style.display = isNominated ? "block" : "none";
}

function renderDisclosureSurvey(){
  const box = document.getElementById("df-survey-list");
  box.innerHTML = DISCLOSURE_SURVEY_QUESTIONS.map((q, qi) => {
    const ans = disclosureDraft.survey_answers[q.key]; // undefined = not yet answered, on purpose
    const isAnswered = ans !== undefined;
    const isYes = isAnswered && ans.answer === true;
    const isNo = isAnswered && ans.answer === false;
    return `<div style="background:#fff;border:1.5px solid ${isAnswered?'var(--gray1)':'var(--red)'};border-radius:10px;padding:12px;margin-bottom:10px">
      <div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:10px">
        <span style="background:var(--primary);color:#fff;font-weight:800;font-size:10.5px;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0">${qi+1}</span>
        <span style="font-size:12px;font-weight:700;line-height:1.6">${q.label}</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;padding-right:30px">
        <span style="font-size:11px;color:var(--gray3);font-weight:700">الإجابة:</span>
        <button type="button" onclick="setDisclosureAnswer('${q.key}',true)" style="flex:0 0 auto;padding:6px 20px;border-radius:8px;border:2px solid ${isYes?'var(--green)':'var(--gray1)'};background:${isYes?'#E8F8EF':'#fff'};color:${isYes?'var(--green)':'var(--gray3)'};font-weight:800;font-size:12px;cursor:pointer">نعم</button>
        <button type="button" onclick="setDisclosureAnswer('${q.key}',false)" style="flex:0 0 auto;padding:6px 20px;border-radius:8px;border:2px solid ${isNo?'var(--red)':'var(--gray1)'};background:${isNo?'#FDE8E8':'#fff'};color:${isNo?'var(--red)':'var(--gray3)'};font-weight:800;font-size:12px;cursor:pointer">لا</button>
        ${!isAnswered ? '<span style="font-size:10.5px;color:var(--red);font-weight:700"><span class="ico-i ico-warning"></span>لم تتم الإجابة بعد</span>' : ''}
      </div>
      <div id="df-survey-details-${q.key}" style="margin-top:8px;padding-right:30px;display:${isYes&&q.cols.length?'block':'none'}">
        <div style="font-size:10.5px;color:var(--gray3);font-weight:700;margin-bottom:4px">توضيح الإجابة:</div>
        ${q.cols.length ? renderSurveyDetailRows(q.key, q.cols) : ""}
      </div>
    </div>`;
  }).join("");
}

/* أسئلة إضافية تخص الشركة يضيفها سكرتير المجلس (أو مدير النظام) وتظهر لكل عضو في نموذج الإفصاح */
let dfCustomQuestions = [];
async function renderCustomDisclosureQuestions(){
  const box = document.getElementById("df-custom-box");
  if(!box) return;
  const { data } = await sb.from("company_disclosure_questions").select("*").eq("company_id", currentCompanyId).eq("is_active", true).order("id");
  dfCustomQuestions = data || [];
  const canManage = ["سكرتير المجلس","مدير النظام"].includes(getCurrentRole());
  const cur = (disclosureDraft.survey_answers._custom) || {};
  box.innerHTML = (dfCustomQuestions.length ? `<div style="font-size:12px;font-weight:800;margin:12px 0 6px">أسئلة إضافية من الشركة</div>` : "") +
    dfCustomQuestions.map(q => `<div style="background:#fff;border:1.5px solid var(--gray1);border-radius:10px;padding:12px;margin-bottom:10px">
      <div style="font-size:12px;font-weight:700;margin-bottom:6px">${orgEsc(q.question_text)}${canManage ? ` <button type="button" class="btn-xs" style="color:var(--red)" onclick="removeCustomDisclosureQuestion(${q.id})">حذف السؤال</button>` : ""}</div>
      <textarea class="fi" rows="2" oninput="setCustomDisclosureAnswer(${q.id}, this.value)">${orgEsc((cur[q.id]||{}).answer||"")}</textarea></div>`).join("") +
    (canManage ? `<button type="button" class="btn btn-ghost" style="font-size:11px;padding:6px 14px" onclick="addCustomDisclosureQuestion()">+ إضافة سؤال لنموذج الإفصاح</button>` : "");
}
function setCustomDisclosureAnswer(qid, val){
  const q = dfCustomQuestions.find(x => x.id === qid);
  disclosureDraft.survey_answers._custom = disclosureDraft.survey_answers._custom || {};
  disclosureDraft.survey_answers._custom[qid] = { question: q ? q.question_text : "", answer: val };
}
async function addCustomDisclosureQuestion(){
  const t = await uiPrompt("نص السؤال الجديد (يظهر لكل أعضاء المجلس):");
  if(!t || !t.trim()) return;
  const { data: u } = await sb.auth.getUser();
  const { error } = await sb.from("company_disclosure_questions").insert([{ company_id: currentCompanyId, question_text: t.trim(), created_by: u?.user?.email }]);
  if(error){ alert("تعذّرت الإضافة: " + error.message); return; }
  renderCustomDisclosureQuestions();
}
async function removeCustomDisclosureQuestion(id){
  if(!await uiConfirm("إخفاء هذا السؤال من النموذج؟ (الإجابات السابقة تبقى محفوظة)")) return;
  await sb.from("company_disclosure_questions").update({ is_active: false }).eq("id", id);
  renderCustomDisclosureQuestions();
}

function renderSurveyDetailRows(key, cols){
  const ans = disclosureDraft.survey_answers[key] || { answer:false, details:[] };
  const rows = ans.details && ans.details.length ? ans.details : [cols.map(()=>"")];
  return rows.map((row,i) => `<div style="display:grid;grid-template-columns:repeat(${cols.length},1fr);gap:6px;margin-bottom:4px">
    ${cols.map((c,ci) => `<input class="fi" style="margin:0;font-size:10.5px" placeholder="${c}" value="${row[ci]||''}" onchange="updateSurveyDetail('${key}',${i},${ci},this.value)"/>`).join("")}
  </div>`).join("") + `<button class="btn-xs primary" style="margin-top:2px" onclick="addSurveyDetailRow('${key}',${cols.length})">+ إضافة سطر</button>`;
}

function setDisclosureAnswer(key, isYes){
  const existing = disclosureDraft.survey_answers[key];
  disclosureDraft.survey_answers[key] = { answer: isYes, details: (existing && existing.details) || [] };
  renderDisclosureSurvey();
}
function addSurveyDetailRow(key, numCols){
  disclosureDraft.survey_answers[key].details.push(new Array(numCols).fill(""));
  renderDisclosureSurvey();
}
function updateSurveyDetail(key, rowIdx, colIdx, val){
  disclosureDraft.survey_answers[key].details[rowIdx][colIdx] = val;
}

let dfRptRows = [];
function dfNorm(x){ return String(x||"").replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/\s+/g," ").trim(); }
async function loadDisclosureRpt(){
  const box = document.getElementById("df-rpt-box"); if(!box) return;
  const name = dfNorm(document.getElementById("df-fullname").value);
  dfRptRows = [];
  if(name && currentCompanyId){
    const { data } = await sb.from("related_party_transactions").select("*").eq("company_id", currentCompanyId).order("id",{ascending:true});
    dfRptRows = (data||[]).filter(r => { const p = dfNorm(r.related_person); return p && (p === name || p.includes(name) || name.includes(p)); });
  }
  const ack = !!(disclosureDraft.survey_answers._rpt && disclosureDraft.survey_answers._rpt.abstain_ack);
  if(!dfRptRows.length){
    box.innerHTML = '<div style="font-size:11.5px;color:var(--gray3)">لا توجد تعاملات مسجلة باسمك في سجل الأطراف ذات العلاقة. إن كان لديك تعامل لم يُسجَّل فأبلغ الشركة لتسجيله.</div>';
    return;
  }
  box.innerHTML = dfRptRows.map(r => `<div style="background:#fff;border:1px solid var(--gray1);border-radius:8px;padding:8px 10px;margin-bottom:6px;font-size:11.5px">
    <b>${orgEsc(r.counterparty)}</b> — ${orgEsc(r.tx_type||"")} ${r.amount!=null?("— "+orgEsc(String(r.amount))+" "+orgEsc(r.currency||"")):""}
    <span class="badge ${RPT_BADGE[r.status]||'info'}" style="margin-right:6px">${orgEsc(r.status)}</span></div>`).join("") +
    `<label style="display:flex;gap:8px;align-items:flex-start;font-size:12px;font-weight:700;margin-top:8px;cursor:pointer">
      <input type="checkbox" id="df-rpt-ack" ${ack?"checked":""} onchange="setDisclosureRptAck(this.checked)"/>
      <span>أُقرّ بأنني سأمتنع عن التصويت على أي قرار يخص التعاملات أعلاه، وأن لي حق رفضها وتسجيل سبب الرفض.</span></label>`;
}
function setDisclosureRptAck(v){
  const cur = disclosureDraft.survey_answers._rpt || {};
  disclosureDraft.survey_answers._rpt = Object.assign({}, cur, { abstain_ack: !!v });
}
function dfRptSnapshot(){
  if(!dfRptRows.length){ delete disclosureDraft.survey_answers._rpt; return; }
  const cur = disclosureDraft.survey_answers._rpt || {};
  disclosureDraft.survey_answers._rpt = { abstain_ack: !!cur.abstain_ack, ack_at: new Date().toISOString(),
    items: dfRptRows.map(r => ({ id:r.id, counterparty:r.counterparty, tx_type:r.tx_type, amount:r.amount, status:r.status })) };
}

async function openDisclosureForm(){
  disclosureDraft = { qualifications:[], experience:[], other_memberships:[], survey_answers:{} };
  document.getElementById("df-nominator-field").style.display = "none";
  ['df-fullname','df-nid','df-address','df-employer','df-jobtitle','df-email','df-mobile','df-nominator-name'].forEach(id => document.getElementById(id).value = "");
  ['df-birthdate','df-term-start','df-term-end'].forEach(id => document.getElementById(id).value = "");

  // If this person already has a disclosure on file, load it as the starting point — editing
  // and resubmitting always creates a NEW version rather than mutating a signed record, so the
  // old signed disclosure stays intact as a historical entry while a fresh cycle begins.
  const { data: userData } = await sb.auth.getUser();
  const myEmail = userData?.user?.email;
  let previous = null;
  if(myEmail && currentCompanyId){
    const { data } = await sb.from("board_disclosure_forms").select("*")
      .eq("company_id", currentCompanyId).eq("member_email", myEmail).order("created_at",{ascending:false}).limit(1);
    previous = (data||[])[0] || null;
  }

  const banner = document.querySelector("#m-disclosure-form p");
  if(previous){
    banner.innerHTML = `📝 لديك إفصاح سابق بتاريخ ${new Date(previous.created_at).toLocaleDateString('ar-SA-u-ca-gregory')} — الحالة: <b>${orgEsc(previous.status)}</b>. عدّل ما يلزم أدناه ثم أرسل — سيُنشأ إفصاح جديد يحل محله للتوقيع، والسابق يبقى بالسجل.`;
    document.getElementById("df-capacity").value = previous.membership_capacity || "عضو تنفيذي";
    document.getElementById("df-appointment-nature").value = previous.appointment_nature || "مرشح بصفته مساهماً";
    document.getElementById("df-nominator-name").value = previous.nominating_shareholder_name || "";
    document.getElementById("df-term-start").value = previous.term_start || "";
    document.getElementById("df-term-end").value = previous.term_end || "";
    document.getElementById("df-fullname").value = previous.full_name || "";
    document.getElementById("df-nid").value = previous.national_id || "";
    document.getElementById("df-nationality").value = previous.nationality || "سعودي";
    document.getElementById("df-birthdate").value = previous.birth_date || "";
    document.getElementById("df-gender").value = previous.gender || "ذكر";
    document.getElementById("df-address").value = previous.national_address || "";
    document.getElementById("df-employer").value = previous.current_employer || "";
    document.getElementById("df-jobtitle").value = previous.job_title || "";
    document.getElementById("df-email").value = previous.personal_email || "";
    document.getElementById("df-mobile").value = previous.mobile || "";
    document.getElementById("df-is-shareholder").value = previous.is_shareholder ? "نعم" : "لا";
    disclosureDraft.qualifications = previous.qualifications || [];
    disclosureDraft.experience = previous.experience || [];
    disclosureDraft.other_memberships = previous.other_memberships || [];
    disclosureDraft.survey_answers = previous.survey_answers || {};
    toggleDisclosureNominator();
  } else {
    banner.textContent = 'يُملأ من العضو المرشّح، ويُرفع قبل ٣ أيام عمل من الجمعية العامة.';
    if(currentUserProfile){
      document.getElementById("df-fullname").value = currentUserProfile.full_name || "";
      document.getElementById("df-nid").value = currentUserProfile.national_id || "";
      document.getElementById("df-email").value = currentUserProfile.email || "";
      document.getElementById("df-mobile").value = currentUserProfile.phone_number || "";
    }
  }

  renderDisclosureTable('qualifications');
  renderDisclosureTable('experience');
  renderDisclosureTable('other_memberships');
  renderDisclosureSurvey();
  await renderCustomDisclosureQuestions();
  const fn = document.getElementById("df-fullname"); fn.onchange = loadDisclosureRpt;
  await loadDisclosureRpt();
  openM("m-disclosure-form");
}

async function submitDisclosureForm(){
  const { data: userData } = await sb.auth.getUser();
  const member_email = userData?.user?.email;
  const payload = {
    company_id: currentCompanyId, member_email,
    membership_capacity: document.getElementById("df-capacity").value,
    appointment_nature: document.getElementById("df-appointment-nature").value,
    nominating_shareholder_name: document.getElementById("df-nominator-name").value,
    term_start: document.getElementById("df-term-start").value || null,
    term_end: document.getElementById("df-term-end").value || null,
    full_name: document.getElementById("df-fullname").value,
    national_id: document.getElementById("df-nid").value,
    nationality: document.getElementById("df-nationality").value,
    birth_date: document.getElementById("df-birthdate").value || null,
    national_address: document.getElementById("df-address").value,
    current_employer: document.getElementById("df-employer").value,
    job_title: document.getElementById("df-jobtitle").value,
    gender: document.getElementById("df-gender").value,
    personal_email: document.getElementById("df-email").value,
    mobile: document.getElementById("df-mobile").value,
    is_shareholder: document.getElementById("df-is-shareholder").value === "نعم",
    qualifications: disclosureDraft.qualifications,
    experience: disclosureDraft.experience,
    other_memberships: disclosureDraft.other_memberships,
    survey_answers: disclosureDraft.survey_answers,
    status: "مسودة"
  };
  if(!payload.full_name){ alert("الرجاء إدخال الاسم الرباعي على الأقل"); return; }

  await loadDisclosureRpt();
  if(dfRptRows.length && !(disclosureDraft.survey_answers._rpt && disclosureDraft.survey_answers._rpt.abstain_ack)){
    alert("لديك تعاملات مسجلة مع أطراف ذات علاقة — يجب الإقرار بالامتناع عن التصويت عليها قبل الإرسال."); return;
  }
  dfRptSnapshot(); payload.survey_answers = disclosureDraft.survey_answers;
  // Every question is mandatory per CMA form requirements — block submission (not just warn)
  // until each one has an explicit answer, rather than silently defaulting unanswered ones.
  const unanswered = DISCLOSURE_SURVEY_QUESTIONS.filter(q => disclosureDraft.survey_answers[q.key] === undefined);
  if(unanswered.length){
    alert(`الرجاء الإجابة على كل الأسئلة الاستقصائية قبل الإرسال — تبقّى ${unanswered.length} سؤال بدون إجابة (السؤال رقم ${DISCLOSURE_SURVEY_QUESTIONS.indexOf(unanswered[0])+1} وما بعده). مرّر لأسفل النموذج للوصول لها.`);
    return;
  }

  const { data: saved, error } = await sb.from("board_disclosure_forms").insert([payload]).select().single();
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }

  const b = await buildDisclosureFormCanvasPages(saved, {}, ["العضو المرشح/المعين"]);
  const bytes = await b.toPDFBytes();
  const blob = new Blob([bytes], { type: "application/pdf" });
  const file_url = await uploadBlobToStorage(blob, "official-documents", `نموذج-إفصاح-${payload.full_name}-${Date.now()}.pdf`);
  if(!file_url) return;

  await sb.from("signing_documents").insert([{
    company_id: currentCompanyId, document_name: `نموذج الإفصاح — ${payload.full_name}`, doc_type: "نموذج إفصاح عضوية مجلس",
    file_url, signers_total: 1, related_disclosure_form_id: saved.id,
    signer_roles: [{ role: "العضو المرشح/المعين", name: payload.full_name }]
  }]);

  await sb.from("board_disclosure_forms").update({ status: "بانتظار التوقيع" }).eq("id", saved.id);
  alert("تم حفظ النموذج ✅ — أكمل التوقيع من صفحة \"التوقيع الإلكتروني\".");
  closeM("m-disclosure-form");
}

async function buildDisclosureFormCanvasPages(form, signaturesMap, orderedRoles){
  const b = await CanvasPDFBuilder.create(currentCompanyId);
  const { data: company } = await sb.from("companies").select("name").eq("id", form.company_id).single();

  b.wrapAndDraw("نموذج الإفصاح — عضوية مجلس الإدارة", { align:"center", font:`bold ${16*b.scale}px Tajawal, Arial`, color:"#1A3A6B" });
  b.spacer(20);
  b.wrapAndDraw(`اسم الشركة: ${company?.name||""}`, { font:`${11*b.scale}px Tajawal, Arial`, lineHeight:20*b.scale });
  b.spacer(10);

  b.wrapAndDraw("٢. صفة العضوية وطريقة التعيين", { font:`bold ${12*b.scale}px Tajawal, Arial`, color:"#1A3A6B", lineHeight:20*b.scale });
  b.wrapAndDraw(`صفة العضوية: ${form.membership_capacity||"—"}  |  طبيعة العضوية: ${form.appointment_nature||"—"}${form.nominating_shareholder_name?' ('+form.nominating_shareholder_name+')':''}`, { font:`${10.5*b.scale}px Tajawal, Arial`, lineHeight:19*b.scale });
  b.wrapAndDraw(`فترة العضوية: من ${form.term_start||"—"} إلى ${form.term_end||"—"}`, { font:`${10.5*b.scale}px Tajawal, Arial`, lineHeight:19*b.scale });
  b.spacer(10);

  b.wrapAndDraw("٣. البيانات الشخصية", { font:`bold ${12*b.scale}px Tajawal, Arial`, color:"#1A3A6B", lineHeight:20*b.scale });
  [
    `الاسم الرباعي: ${form.full_name||"—"}  |  رقم الهوية: ${form.national_id||"—"}`,
    `الجنسية: ${form.nationality||"—"}  |  تاريخ الميلاد: ${form.birth_date||"—"}  |  الجنس: ${form.gender||"—"}`,
    `العنوان الوطني: ${form.national_address||"—"}`,
    `جهة العمل: ${form.current_employer||"—"}  |  المسمى الوظيفي: ${form.job_title||"—"}`,
    `البريد: ${form.personal_email||"—"}  |  الجوال: ${form.mobile||"—"}`,
    `هل هو مساهم بالشركة؟ ${form.is_shareholder?"نعم":"لا"}`
  ].forEach(line => b.wrapAndDraw(line, { font:`${10.5*b.scale}px Tajawal, Arial`, lineHeight:19*b.scale }));
  b.spacer(10);

  const drawSimpleTable = (title, rows, cols) => {
    if(!rows || rows.length === 0) return;
    b.wrapAndDraw(title, { font:`bold ${12*b.scale}px Tajawal, Arial`, color:"#1A3A6B", lineHeight:20*b.scale });
    b.spacer(4);
    const tableW = b.W - b.margin*2, colW = tableW/cols.length, RM = b.W - b.margin;
    b.ensureSpace(24*b.scale);
    const headerH = 22*b.scale;
    b.ctx.strokeStyle="#333"; b.ctx.lineWidth=0.6*b.scale; b.ctx.font=`bold ${9*b.scale}px Tajawal, Arial`; b.ctx.textAlign="center";
    cols.forEach((c,i) => { const x = RM - colW*(i+1); b.ctx.strokeRect(x, b.y, colW, headerH); b.ctx.fillText(c, x+colW/2, b.y+15*b.scale); });
    b.y += headerH;
    b.ctx.font=`${9*b.scale}px Tajawal, Arial`;
    rows.forEach(row => {
      b.ensureSpace(22*b.scale);
      const rowH = 22*b.scale;
      cols.forEach((c,i) => {
        const x = RM - colW*(i+1);
        b.ctx.strokeRect(x, b.y, colW, rowH);
        const val = String(row[i]||"");
        b.ctx.fillText(val.length>20?val.slice(0,20)+"…":val, x+colW/2, b.y+rowH/2+3*b.scale);
      });
      b.y += rowH;
    });
    b.spacer(10);
  };

  drawSimpleTable("٤. المؤهلات العلمية", (form.qualifications||[]).map(q=>[q.degree,q.major,q.date,q.institution]), ["المؤهل","التخصص","التاريخ","الجهة المانحة"]);
  drawSimpleTable("٥. الخبرات العملية", (form.experience||[]).map(e=>[e.period,e.field]), ["الفترة","مجالات الخبرة"]);
  drawSimpleTable("٦. العضوية في مجالس أخرى", (form.other_memberships||[]).map(m=>[m.company_name,m.activity,m.capacity,m.legal_form]), ["اسم الشركة","النشاط","الصفة","الشكل القانوني"]);

  b.wrapAndDraw("٧. أسئلة استقصائية", { font:`bold ${12*b.scale}px Tajawal, Arial`, color:"#1A3A6B", lineHeight:20*b.scale });
  b.spacer(4);
  DISCLOSURE_SURVEY_QUESTIONS.forEach(q => {
    const rawAns = (form.survey_answers||{})[q.key];
    const answerLabel = rawAns === undefined ? "لم تتم الإجابة" : (rawAns.answer ? "نعم" : "لا");
    b.wrapAndDraw(`${q.label} — ${answerLabel}`, { font:`${9.5*b.scale}px Tajawal, Arial`, lineHeight:17*b.scale, color: rawAns===undefined?"#C0392B":"#0D2447" });
    if(rawAns && rawAns.answer && rawAns.details && rawAns.details.length){
      rawAns.details.forEach(d => b.wrapAndDraw(`   • ${d.filter(Boolean).join(" — ")}`, { font:`${9*b.scale}px Tajawal, Arial`, color:"#8B95A5", lineHeight:16*b.scale }));
    }
  });

  const custom = (form.survey_answers||{})._custom;
  if(custom && Object.keys(custom).length){
    b.spacer(6);
    b.wrapAndDraw("أسئلة إضافية من الشركة", { font:`bold ${12*b.scale}px Tajawal, Arial`, color:"#1A3A6B", lineHeight:20*b.scale });
    Object.values(custom).forEach(c => b.wrapAndDraw(`${c.question} — ${c.answer || "بدون إجابة"}`, { font:`${9.5*b.scale}px Tajawal, Arial`, lineHeight:17*b.scale, color:"#0D2447" }));
  }
  const rpt = (form.survey_answers||{})._rpt;
  if(rpt && rpt.items && rpt.items.length){
    b.spacer(6);
    b.wrapAndDraw("٨. تعاملاتي مع أطراف ذات علاقة (من السجل)", { font:`bold ${12*b.scale}px Tajawal, Arial`, color:"#1A3A6B", lineHeight:20*b.scale });
    rpt.items.forEach(i => b.wrapAndDraw(`   • ${i.counterparty||""} — ${i.tx_type||""} — ${i.status||""}`, { font:`${9.5*b.scale}px Tajawal, Arial`, lineHeight:17*b.scale, color:"#0D2447" }));
    b.wrapAndDraw(rpt.abstain_ack ? "أُقرّ بالامتناع عن التصويت على هذه التعاملات." : "لم يُقرّ بالامتناع بعد.", { font:`bold ${9.5*b.scale}px Tajawal, Arial`, lineHeight:17*b.scale, color:"#0D2447" });
  }

  if(orderedRoles && orderedRoles.length){
    b.spacer(30);
    await b.preloadSignatures(signaturesMap);
    orderedRoles.forEach(role => {
      b.ensureSpace(65*b.scale);
      b.drawSigSlot(role, form.full_name||"", b.W/2, b.y, signaturesMap);
      b.spacer(70);
    });
  }
  return b;
}

async function generateOfficialDoc(docTypeKey, meetingId){
  const config = OFFICIAL_DOC_TYPES[docTypeKey];
  if(!config){ alert("نوع مستند غير معروف"); return; }

  // Auto-suggest names from the real board members registry so the person signing/generating
  // doesn't have to retype what's already on file — still editable via the prompt, just no
  // longer starting blank every time.
  const { data: members } = await sb.from("board_members").select("name,position,position_level").eq("company_id", currentCompanyId);
  const chairman = (members||[]).find(m => m.position_level === "رئيس");
  const secretaryMatch = (members||[]).find(m => (m.position||"").includes("أمين") || (m.position||"").includes("سكرتير") || (m.position||"").includes("سر"));
  const otherMembers = (members||[]).filter(m => m.position_level !== "رئيس" && m !== secretaryMatch);

  const suggestFor = (role) => {
    if(role.includes("رئيس")) return chairman?.name || "";
    if(role.includes("سكرتير") || role.includes("أمين")) return secretaryMatch?.name || "";
    if(role === "عضو اللجنة 1") return otherMembers[0]?.name || "";
    if(role === "عضو اللجنة 2") return otherMembers[1]?.name || "";
    return "";
  };

  const roleNames = {};
  let signerList = config.roles.map(r => ({ role: r }));
  if(config.dynamicRoles){
    signerList = await config.dynamicRoles(meetingId);
    if(!signerList.length){ alert("لا يوجد موقّعون: سجّل حضور الأعضاء أولًا في الاجتماع."); return; }
    signerList.forEach(x => { roleNames[x.role] = x.name; });
  }
  for(const role of (config.dynamicRoles ? [] : config.roles)){
    const suggested = suggestFor(role);
    const name = await uiPrompt(`اسم ${role}${suggested ? ' (مقترح من سجل أعضاء المجلس، عدّله لو مختلف)' : ''}:`, suggested);
    if(name === null) return;
    roleNames[role] = name;
  }
  let extra = {};
  if(docTypeKey === "محضر جمعية عامة"){
    extra.committee1 = await uiPrompt("اسم عضو لجنة الفرز الأول (اختياري):", otherMembers[0]?.name || "") || "";
    extra.committee2 = await uiPrompt("اسم عضو لجنة الفرز الثاني (اختياري):", otherMembers[1]?.name || "") || "";
    extra.quorum_threshold = Number(await uiPrompt("الحد الأدنى النظامي للنصاب (%):", "50")) || 50;
  }

  const data = await config.prepareData(meetingId);
  const b = await CanvasPDFBuilder.create(currentCompanyId);
  await config.draw(b, data, {}, roleNames, extra);
  const bytes = await b.toPDFBytes();
  const blob = new Blob([bytes], { type: "application/pdf" });
  const fileName = `${docTypeKey}-${data.m?.title||''}-${Date.now()}.pdf`;
  const file_url = await uploadBlobToStorage(blob, "official-documents", fileName);
  if(!file_url) return;

  const { data: newDoc, error } = await sb.from("signing_documents").insert([{
    company_id: currentCompanyId, document_name: `${docTypeKey} — ${data.m?.title||'الجمعية'}`, doc_type: docTypeKey,
    file_url, signers_total: signerList.length, related_meeting_id: meetingId,
    signer_roles: signerList.map(x => ({ role: x.role, name: roleNames[x.role], email: x.email })),
    signature_slots: extra
  }]).select().single();
  if(error){ alert("تعذّر الإنشاء: " + error.message); return; }
  if(docTypeKey === "محضر اجتماع مجلس" && newDoc) await sb.from("meetings").update({ signing_doc_id: newDoc.id }).eq("id", meetingId);
  alert(`تم إنشاء "${docTypeKey}" ✅ — بانتظار توقيع: ${signerList.map(x=>x.role).join('، ')}. أكمل التوقيع من صفحة "التوقيع الإلكتروني".`);
}

// Re-draws the entire document from scratch with every signature collected so far embedded at
// its correct slot, then replaces the stored file — called after every single new signature.
async function regenerateOfficialDoc(signingDocId){
  const { data: doc } = await sb.from("signing_documents").select("*").eq("id", signingDocId).single();
  if(!doc || !doc.doc_type) return null;

  if(doc.doc_type === "نموذج إفصاح عضوية مجلس"){
    if(!doc.related_disclosure_form_id) return null;
    const [{ data: form }, { data: sigs }] = await Promise.all([
      sb.from("board_disclosure_forms").select("*").eq("id", doc.related_disclosure_form_id).single(),
      sb.from("official_doc_signatures").select("*").eq("document_id", signingDocId)
    ]);
    if(!form) return null;
    const signaturesMap = {};
    (sigs||[]).forEach(s => { signaturesMap[s.role] = { name: s.signer_name, image: s.signature_image }; });
    const roles = (doc.signer_roles||[]).map(r => r.role);
    const b = await buildDisclosureFormCanvasPages(form, signaturesMap, roles);
    const bytes = await b.toPDFBytes();
    const blob = new Blob([bytes], { type: "application/pdf" });
    const file_url = await uploadBlobToStorage(blob, "official-documents", `نموذج-إفصاح-${Date.now()}.pdf`);
    if(!file_url) return null;
    const allSigned = roles.every(r => signaturesMap[r]);
    await sb.from("signing_documents").update({ file_url }).eq("id", signingDocId);
    if(allSigned) await sb.from("board_disclosure_forms").update({ status: "موقّع" }).eq("id", doc.related_disclosure_form_id);
    return file_url;
  }

  if(doc.doc_type === "نموذج هيئة ووزارة"){
    const snap = doc.signature_slots && doc.signature_slots.cma;
    if(!snap) return null;
    const { data: sigs } = await sb.from("official_doc_signatures").select("*").eq("document_id", signingDocId);
    const signaturesMap = {};
    (sigs||[]).forEach(x => { signaturesMap[x.role] = { name: x.signer_name, image: x.signature_image }; });
    const roles = doc.signer_roles || [];
    const b = await cmaBuildPdf(snap, signaturesMap, roles.map(r => r.role), roles);
    const blob = new Blob([await b.toPDFBytes()], { type: "application/pdf" });
    const file_url = await uploadBlobToStorage(blob, "official-documents", "cma-form-" + snap.id + "-" + Date.now() + ".pdf");
    if(!file_url) return null;
    await sb.from("signing_documents").update({ file_url }).eq("id", signingDocId);
    return file_url;
  }

  if(!OFFICIAL_DOC_TYPES[doc.doc_type] || !doc.related_meeting_id) return null;
  const config = OFFICIAL_DOC_TYPES[doc.doc_type];
  const roleNames = {};
  (doc.signer_roles||[]).forEach(r => { roleNames[r.role] = r.name; });

  const [data, { data: sigs }] = await Promise.all([
    config.prepareData(doc.related_meeting_id),
    sb.from("official_doc_signatures").select("*").eq("document_id", signingDocId)
  ]);
  const signaturesMap = {};
  (sigs||[]).forEach(s => { signaturesMap[s.role] = { name: s.signer_name, image: s.signature_image }; });

  const b = await CanvasPDFBuilder.create(currentCompanyId);
  await config.draw(b, data, signaturesMap, roleNames, doc.signature_slots||{});
  const bytes = await b.toPDFBytes();
  const blob = new Blob([bytes], { type: "application/pdf" });
  const file_url = await uploadBlobToStorage(blob, "official-documents", `${doc.doc_type}-${Date.now()}.pdf`);
  if(!file_url) return null;
  await sb.from("signing_documents").update({ file_url }).eq("id", signingDocId);
  return file_url;
}

/* Convenience wrappers matching the button labels already wired in the AGM detail view */
async function generateAGMInvitationDoc(meetingId){ return generateOfficialDoc("دعوة جمعية عامة", meetingId); }
async function generateAGMMinutesDoc(meetingId){ return generateOfficialDoc("محضر جمعية عامة", meetingId); }
async function generateVoteMinutesPDF(meetingId){ return generateOfficialDoc("محضر فرز الأصوات", meetingId); }
async function generateAttendanceSheet(meetingId){ return generateOfficialDoc("كشف حضور", meetingId || currentVotingMeetingId); }

async function buildMeetingMinutesHTML(meetingId){
  const { data: m, error: mErr } = await sb.from("meetings").select("*").eq("id", meetingId).single();
  if(mErr || !m) return null;

  const { data: topics } = await sb.from("vote_topics").select("*").eq("meeting_id", meetingId).order("sort_order",{ascending:true}).order("id",{ascending:true});
  const { data: decisions } = await sb.from("board_decisions").select("*").eq("meeting_id", meetingId).order("id",{ascending:true});
  const decisionIds = (decisions||[]).map(d=>d.id);
  const { data: decisionVotes } = decisionIds.length ? await sb.from("board_decision_votes").select("*").in("decision_id", decisionIds) : { data: [] };

  const { data: company } = await sb.from("companies").select("*").eq("id", currentCompanyId).single();
  let members, scopeLabel = "مجلس الإدارة";
  if(m.committee_id){
    const { data: committee } = await sb.from("committees").select("*").eq("id", m.committee_id).single();
    scopeLabel = committee ? committee.committee_name : "اللجنة";
    const { data: links } = await sb.from("committee_members").select("member_id").eq("committee_id", m.committee_id);
    const memberIds = (links||[]).map(l => l.member_id);
    const { data } = memberIds.length ? await sb.from("board_members").select("*").in("id", memberIds) : { data: [] };
    members = data || [];
  } else {
    const { data } = await sb.from("board_members").select("*").eq("company_id", currentCompanyId);
    members = data || [];
  }

  const { data: attendance } = await sb.from("meeting_attendance").select("*").eq("meeting_id", meetingId);
  const byMember = {};
  (attendance||[]).forEach(a => { byMember[a.member_id] = a.status; });
  /* الإنابة تُحفظ «إنابة:رقم_النائب» وتُحتسب حضورًا كما في شاشة النصاب (م81/1) */
  const isProxySt = st => /^إنابة:\d+$/.test(st || "");
  const presentCount = (attendance||[]).filter(a => a.status === "حاضر" || isProxySt(a.status)).length;
  const totalCount = members.length;
  const pctPresent = totalCount ? (presentCount/totalCount)*100 : 0;
  const threshold = Number(company?.board_quorum_percentage ?? 50);
  /* لائحة حوكمة الشركات م30/د: ألا يقل الحاضرون عن ثلاثة أعضاء (لمجلس الإدارة) إضافة إلى نسبة النصاب */
  const quorumMet = pctPresent >= threshold && (m.committee_id || presentCount >= 3 || totalCount < 3);

  /* رقم المحضر: تسلسل اجتماعات الجهة نفسها (المجلس أو اللجنة) في السنة الميلادية نفسها بحسب التاريخ */
  let minuteNo = "—";
  try{
    const yr = String(m.meeting_date || "").slice(0,4);
    if(yr){
      let q = sb.from("meetings").select("id,meeting_date").eq("company_id", currentCompanyId).gte("meeting_date", yr+"-01-01").lte("meeting_date", yr+"-12-31");
      q = m.committee_id ? q.eq("committee_id", m.committee_id) : q.is("committee_id", null);
      const { data: sameYear } = await q;
      const sorted = (sameYear||[]).slice().sort((a,b) => String(a.meeting_date).localeCompare(String(b.meeting_date)) || (a.id - b.id));
      const idx = sorted.findIndex(x => x.id === m.id);
      if(idx >= 0) minuteNo = (idx+1) + "/" + yr;
    }
  }catch(e){}

  /* أسماء الأعضاء بحسب البريد (للمسؤول عن التنفيذ) وبحسب الرقم (لمن أناب عنه) */
  const { data: allMembers } = await sb.from("board_members").select("*").eq("company_id", currentCompanyId);
  const nameById = {}, nameByEmail = {};
  (allMembers||[]).forEach(x => { nameById[x.id] = x.name; const em = x.claimed_by_email || x.email; if(em) nameByEmail[String(em).toLowerCase()] = x.name + (x.position ? " (" + x.position + ")" : ""); });
  const chairMember = (members||[]).find(x => /رئيس/.test(x.position_level || "") && !/نائب/.test(x.position_level || "")) || (members||[]).find(x => /^رئيس/.test(x.position || ""));
  const remoteMode = /عن بُعد/.test(m.method || ""), inPersonMode = /حضوري/.test(m.method || "");

  const companyName = document.getElementById("reportCompanyName1")?.textContent || (document.getElementById("companySwitcher")?.selectedOptions[0]?.textContent) || "الشركة";
  const dateNow = new Date().toLocaleDateString("ar-SA-u-ca-gregory");
  const timeRange = m.meeting_time ? (' — من الساعة '+m.meeting_time+(m.time_end?(' إلى '+m.time_end):'')) : '';

  // The attendee list is built directly from the real attendance record (meeting_attendance),
  // never typed by hand — this is the "يكتب فيه أعضاء المجلس الحاضرين" part done automatically.
  const attLabel = (st) => {
    if(!st) return "لم يُسجَّل";
    if(isProxySt(st)){ const pid = Number(st.split(":")[1]); return "أناب عنه: " + orgEsc(nameById[pid] || "عضوًا آخر"); }
    if(st === "حاضر") return remoteMode ? "حاضر عبر الاتصال المرئي" : (inPersonMode ? "حاضر حضوريًا" : "حاضر");
    return orgEsc(st);
  };

  const attendeeRows = members.map((mem,i) => [String(i+1), orgEsc(mem.name||""), orgEsc(mem.position||"—"), attLabel(byMember[mem.id])]);
  const decisionRows = (decisions||[]).map((d,i) => {
    const votes = (decisionVotes||[]).filter(v => v.decision_id === d.id);
    const yes = votes.filter(v=>v.vote==="موافق").length, no = votes.filter(v=>v.vote==="معارض").length, abs = votes.filter(v=>v.vote==="ممتنع").length;
    /* تصدر القرارات بأغلبية أصوات الحاضرين؛ والامتناع لا يُحتسب موافقة */
    const base = presentCount || (yes + no + abs);
    const passed = yes > no && yes > base / 2;
    const outcome = passed ? hwkmDocBadge(no === 0 && abs === 0 ? "معتمد بالإجماع" : "معتمد بالأغلبية","ok") : hwkmDocBadge("غير معتمد","no");
    const resp = d.responsible_email ? orgEsc(nameByEmail[String(d.responsible_email).toLowerCase()] || d.responsible_email) : "—";
    const no_ = minuteNo !== "—" ? minuteNo + "-" + (i+1) : String(i+1);
    return [no_, orgEsc(d.decision_text), String(yes), String(no), String(abs), outcome, resp, d.target_date ? orgEsc(d.target_date) : "—"];
  });
  /* تثبيت الاعتراض والامتناع وأسبابهما بالاسم (يُثبَّت في المحضر عند الاقتضاء) */
  const objections = (decisions||[]).map((d,i) => {
    const dv = (decisionVotes||[]).filter(v => v.decision_id === d.id && (v.vote === "معارض" || v.vote === "ممتنع"));
    if(!dv.length) return "";
    return `<li>القرار (${i+1}): ${dv.map(v => `${orgEsc(v.voter_name || v.voter_email || "عضو")} — ${v.vote}${v.justification ? " — السبب: " + orgEsc(v.justification) : ""}`).join("؛ ")}</li>`;
  }).filter(Boolean).join("");
  const body =
    hwkmDocSection("أولاً: الحضور والنصاب",
      `<p>النصاب المطلوب: <b>${threshold}%</b> (${Math.ceil(totalCount*threshold/100)} من ${totalCount}) — الحاضرون فعليًا: <b>${presentCount}/${totalCount}</b> (${pctPresent.toFixed(0)}%)</p>
       <p>${quorumMet ? hwkmDocBadge("تحقق النصاب اللازم لصحة انعقاد الاجتماع وصدور قراراته","ok") : hwkmDocBadge("لم يتحقق النصاب اللازم — لا يجوز اتخاذ قرارات ملزمة في هذا الاجتماع","no")}</p>` +
      (attendeeRows.length ? hwkmDocTable(["#","الاسم","المنصب","الحالة"], attendeeRows, { center:[0] }) : "<p>لا يوجد أعضاء مسجّلون.</p>")) +
    hwkmDocSection("ثانياً: جدول الأعمال والمناقشات",
      (topics && topics.length) ? `<ol>${topics.map(t=>`<li><b>${orgEsc(t.topic_text)}</b>${t.discussion_summary ? `<div style="margin:2px 0 8px;color:#333;white-space:pre-line">المناقشة: ${orgEsc(t.discussion_summary)}</div>` : ""}</li>`).join("")}</ol>` : `<p>${orgEsc(m.notes ? m.notes : "لم تُسجَّل ملاحظات أو بنود جدول أعمال لهذا الاجتماع.")}</p>`) +
    hwkmDocSection("ثالثاً: القرارات الصادرة ونتائج التصويت",
      decisionRows.length
        ? hwkmDocTable(["رقم القرار","نص القرار","موافق","معارض","ممتنع","النتيجة","المسؤول عن التنفيذ","موعد التنفيذ"], decisionRows, { center:[0,2,3,4,5,7] }) +
          (objections ? `<h3 class="sub2">اعتراض الأعضاء وامتناعهم وتحفظاتهم</h3><ul>${objections}</ul>` : `<p class="note">لم يُسجَّل اعتراض أو امتناع أو تحفظ على القرارات الصادرة.</p>`)
        : `<p>لم تُطرح قرارات للتصويت بهذا الاجتماع.</p>`) +
    hwkmDocSection("رابعاً: خاتمة", `<p>وبعد استكمال بنود جدول الأعمال، اختُتم الاجتماع ${m.meeting_date ? "بتاريخ " + orgEsc(m.meeting_date) : ""}${m.time_end ? " في تمام الساعة " + orgEsc(m.time_end) : ""}. ويُعتمد هذا المحضر بتوقيع رئيس الاجتماع وأمين السر، وتُحفظ نسخة منه في سجل الشركة.</p>`) +
    hwkmDocSignatures([chairMember ? "رئيس الاجتماع: " + orgEsc(chairMember.name) : "رئيس الاجتماع","أمين السر"]);
  const html = hwkmDocPage({
    forWord: true,
    title: "محضر اجتماع " + orgEsc(scopeLabel),
    company: orgEsc(companyName),
    kind: "محضر اجتماع " + orgEsc(scopeLabel),
    dateText: dateNow,
    meta: [["رقم المحضر", "(" + minuteNo + ")"], ["عنوان الاجتماع", orgEsc(m.title||"—")], ["النوع", orgEsc(m.meeting_type||"—")], ["التاريخ", orgEsc(m.meeting_date||"—") + timeRange], ["طريقة الانعقاد", orgEsc(m.method||"—")]],
    body
  });
  return { html, m, scopeLabel };
}

/* Closes the loop between the generated minutes (which already bakes in real attendance,
   agenda, and decision vote tallies) and the "المحضر النهائي" signing workflow — instead of
   someone manually uploading a separate, disconnected file to sign. If a signing document
   isn't linked yet, one is created automatically requiring every eligible member's signature;
   if one exists but hasn't collected any signatures yet, its file is kept in sync so it
   always reflects the latest votes right up until someone actually starts signing it. */
/* المحضر الذي تولّده المنصة يُوقَّع كمستند رسمي: ملف PDF تظهر فيه التواقيع داخله بالاسم والمنصب (رئيس، أعضاء، أمين السر)،
   ويبقى ملف Word مسودةً يعدّلها أمين السر. المحاضر القديمة التي لم يوقّعها أحد تُحوَّل إلى الصيغة نفسها. */
async function createOfficialMinutesDoc(meetingId, m, existingDocId){
  const config = OFFICIAL_DOC_TYPES["محضر اجتماع مجلس"];
  const signerList = await config.dynamicRoles(meetingId);
  if(!signerList.length) return null;
  const roleNames = {}; signerList.forEach(x => { roleNames[x.role] = x.name; });
  const data = await config.prepareData(meetingId);
  const b = await CanvasPDFBuilder.create(currentCompanyId);
  await config.draw(b, data, {}, roleNames, {});
  const blob = new Blob([await b.toPDFBytes()], { type: "application/pdf" });
  const file_url = await uploadBlobToStorage(blob, "official-documents", `محضر-${(m && m.title) || "اجتماع"}-${Date.now()}.pdf`);
  if(!file_url) return null;
  const fields = {
    document_name: `محضر اجتماع — ${(m && m.title) || ""}`, doc_type: "محضر اجتماع مجلس", file_url,
    signers_total: signerList.length, related_meeting_id: meetingId, signature_slots: {},
    signer_roles: signerList.map(x => ({ role: x.role, name: x.name, email: x.email }))
  };
  if(existingDocId){
    const { error } = await sb.from("signing_documents").update(Object.assign({ status: "قيد التوقيع", signers_done: 0 }, fields)).eq("id", existingDocId);
    return error ? null : existingDocId;
  }
  const { data: doc, error } = await sb.from("signing_documents").insert([Object.assign({ company_id: currentCompanyId, status: "قيد التوقيع", signers_done: 0 }, fields)]).select().single();
  if(error || !doc) return null;
  await sb.from("meetings").update({ signing_doc_id: doc.id }).eq("id", meetingId);
  return doc.id;
}
async function linkGeneratedMinutesForSigning(meetingId, file_url, m){
  if(m.signing_doc_id){
    const { data: existingDoc } = await sb.from("signing_documents").select("*").eq("id", m.signing_doc_id).single();
    if(existingDoc && !existingDoc.signer_roles){
      const { count } = await sb.from("document_signatures").select("*", { count: "exact", head: true }).eq("document_id", m.signing_doc_id);
      if(!count) await createOfficialMinutesDoc(meetingId, m, m.signing_doc_id);
    }
    return;
  }
  await createOfficialMinutesDoc(meetingId, m, null);
}

async function generateMeetingMinutesDoc(meetingId){
  const built = await buildMeetingMinutesHTML(meetingId);
  if(!built){ alert("تعذّر تحميل بيانات الاجتماع"); return; }
  const { html, m, scopeLabel } = built;
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `محضر ${m.title||scopeLabel}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* Auto-generates the minutes the moment someone opens a board/committee meeting whose end
   time has already passed and that doesn't have a minutes file yet — uploaded to storage and
   auto-archived, not just a local download, so it exists as a real record without anyone
   having to remember to click "توليد". The manual "توليد" button above still works too, e.g.
   to regenerate after attendance gets corrected later. */
async function autoGenerateMinutesIfDue(meetingId){
  const { data: m } = await sb.from("meetings").select("*")
    .eq("id", meetingId).single();
  if(!m || m.minutes_file_url) return false;
  if(!BOARD_COMMITTEE_MEETING_TYPES.includes(m.meeting_type)) return false;
  if(!m.meeting_date) return false;
  const endClock = m.time_end || m.meeting_time || "23:59";
  const meetingEndsAt = new Date(`${m.meeting_date}T${endClock}`);
  if(isNaN(meetingEndsAt.getTime()) || meetingEndsAt > new Date()) return false; // meeting hasn't ended yet

  const built = await buildMeetingMinutesHTML(meetingId);
  if(!built) return false;
  const blob = new Blob(['\ufeff', built.html], { type: 'application/msword' });
  const file_url = await uploadBlobToStorage(blob, "meeting-minutes", `محضر-${m.title||built.scopeLabel}-${Date.now()}.doc`);
  if(!file_url) return false;
  await sb.from("meetings").update({ minutes_file_url: file_url }).eq("id", meetingId);
  // مسودة Word لا تُؤرشف؛ يدخل الأرشيف المحضر الموقّع النهائي فقط
  await linkGeneratedMinutesForSigning(meetingId, file_url, m);
  return true;
}
