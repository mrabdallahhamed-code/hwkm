/* ══════════ BOARD MINUTES (signed via e-signature) ══════════ */
async function loadMinutesTable(meetings, tbodyId, emptyText){
  const tbody = document.getElementById(tbodyId);
  if(!tbody) return;
  if(!meetings || meetings.length===0){
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--gray3);font-size:12px;padding:14px">${emptyText}</td></tr>`;
    return;
  }

  const signingIds = meetings.map(m=>m.signing_doc_id).filter(Boolean);
  let signingById = {};
  if(signingIds.length){
    const { data: docs } = await sb.from("signing_documents").select("*").in("id", signingIds);
    (docs||[]).forEach(d => { signingById[d.id] = d; });
  }

  tbody.innerHTML = meetings
    .sort((a,b) => (b.meeting_date||"").localeCompare(a.meeting_date||""))
    .map(m => {
      const doc = m.signing_doc_id ? signingById[m.signing_doc_id] : null;
      let statusBadge, actionBtn;
      if(!doc){
        statusBadge = '<span class="badge pending">لم يُربط بعد بمستند توقيع</span>';
        actionBtn = `<button class="btn-xs primary" onclick="linkMeetingToSigningDoc(${m.id})"><span class="ico-i ico-link"></span>ربط بمحضر توقيع</button>`;
      } else if((doc.signers_done||0) >= (doc.signers_total||1) && doc.signers_total){
        statusBadge = `<span class="badge done">موقّع بالكامل ✍️ (${doc.signers_done}/${doc.signers_total})</span>`;
        actionBtn = `<button class="btn-xs gold" onclick="${doc.signer_roles && doc.file_url ? `window.open('${hwkmSafeUrl(doc.file_url)}','_blank')` : `generateSignedMinutesPDF(${m.id})`}"><span class="ico-i ico-scroll"></span>عرض المحضر</button>`;
      } else {
        statusBadge = `<span class="badge info">قيد التوقيع (${doc.signers_done||0}/${doc.signers_total||'?'})</span>`;
        actionBtn = `<button class="btn-xs" style="background:var(--offwhite);color:var(--gray3);border:1px solid var(--gray1);border-radius:6px;padding:5px 10px;font-size:11px;cursor:not-allowed" disabled title="ينتظر اكتمال توقيع كل الأعضاء"><span class="ico-i ico-scroll"></span>عرض المحضر</button>
          <button class="btn-xs" style="background:none;border:none;color:var(--gray3);font-size:10px;cursor:pointer" onclick="linkMeetingToSigningDoc(${m.id})"><span class="ico-i ico-link"></span>تغيير الربط</button>`;
      }
      return `<tr>
        <td>${orgEsc(m.title||"")}</td><td>${orgEsc(m.meeting_type||"—")}</td><td>${orgEsc(m.meeting_date||"—")}</td><td>${orgEsc(m.meeting_time||"—")}</td>
        <td>${statusBadge}</td>
        <td>${actionBtn}</td>
      </tr>`;
    }).join("");
}
async function loadBoardMinutes(boardMeetings){
  loadMinutesTable(boardMeetings, "boardMinutesTbody", "لا توجد اجتماعات مجلس بعد");
}
async function loadCommitteeMinutes(committeeMeetings){
  loadMinutesTable(committeeMeetings, "committeeMinutesTbody", "لا توجد اجتماعات لجان بعد");
}

async function linkMeetingToSigningDoc(meetingId){
  const { data: docs, error } = await sb.from("signing_documents").select("*").eq("company_id", currentCompanyId).order("id",{ascending:false});
  if(error){ alert("تعذّر تحميل مستندات التوقيع: " + error.message); return; }
  if(!docs || docs.length===0){ alert('لا توجد مستندات بصفحة "التوقيع الإلكتروني" بعد. ارفع محضر الاجتماع هناك أولًا كمستند للتوقيع.'); return; }

  const options = docs.map((d,i) => `${i+1}. ${orgEsc(d.document_name)} (${d.signers_done||0}/${d.signers_total||'?'} موقّعين)`).join("\n");
  const choice = await uiPrompt("اختر رقم مستند التوقيع المطابق لمحضر هذا الاجتماع:\n\n" + options);
  const idx = Number(choice) - 1;
  if(!choice || isNaN(idx) || idx < 0 || idx >= docs.length) return;

  const { error: updErr } = await sb.from("meetings").update({ signing_doc_id: docs[idx].id }).eq("id", meetingId);
  if(updErr){ alert("تعذّر الربط: " + updErr.message); return; }
  loadMeetingsAll();
}

async function generateSignedMinutesPDF(meetingId){
  const { data: m, error } = await sb.from("meetings").select("*").eq("id", meetingId).single();
  if(error || !m){ alert("تعذّر تحميل بيانات الاجتماع"); return; }
  const { data: doc } = await sb.from("signing_documents").select("*").eq("id", m.signing_doc_id).single();

  const w = openPrintWindow();
  if(!w){ alert("المتصفح منع فتح نافذة التقرير — الرجاء السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مرة أخرى."); return; }
  const dateNow = new Date().toLocaleDateString("ar-SA-u-ca-gregory");
  const companyName = document.getElementById("reportCompanyName1")?.textContent || (document.getElementById("companySwitcher")?.selectedOptions[0]?.textContent) || "الشركة";
  w.document.open();
  w.document.write(hwkmDocPage({
    autoPrint: true,
    title: "شهادة توقيع محضر الاجتماع",
    company: orgEsc(companyName),
    kind: "محضر اجتماع موقّع إلكترونيًا",
    dateText: dateNow,
    meta: [["عنوان الاجتماع", orgEsc(m.title||"—")], ["النوع", orgEsc(m.meeting_type||"—")], ["التاريخ", orgEsc(m.meeting_date||"—") + (m.meeting_time ? " — الساعة " + orgEsc(m.meeting_time) : "")], ["طريقة الانعقاد", orgEsc(m.method||"—")], ["ملاحظات", m.notes ? orgEsc(m.notes) : ""]],
    body: `<div class="stamp">تم توقيع هذا المحضر إلكترونيًا من ${doc?.signers_done||0} من ${doc?.signers_total||'?'} من الأعضاء المخوّلين، بتاريخ ${dateNow}.</div>` +
      (m.minutes_file_url ? `<p class="note"><a href="${hwkmSafeUrl(m.minutes_file_url)}" target="_blank">فتح ملف المحضر الأصلي</a></p>` : "")
  }));
  w.document.close();
}

/* Board-only cards: shows meetings from this calendar year that haven't happened yet
   (today or later), sorted soonest-first. Committee/AGM meetings are intentionally
   excluded here — they have their own dedicated pages. */
/* Labeled version for the card view: shows a title above the buttons, and keeps a
   dedicated download button visible alongside upload/replace once a file exists. */
function fileCellCard(id, field, url, label){
  return `<div style="text-align:center;flex:1">
    <div style="font-size:9.5px;color:var(--gray3);margin-bottom:4px;font-weight:700">${label}</div>
    <div style="display:flex;gap:4px;justify-content:center">
      ${url ? `<a class="btn-xs primary" href="${url}" target="_blank" rel="noopener" title="تحميل"><span class="ico-i ico-inbox"></span>تحميل</a>` : ""}
      <label class="btn-xs" style="cursor:pointer;display:inline-block;${url ? 'background:var(--offwhite);color:var(--dark)' : 'background:var(--primary);color:#fff'}"><span class="ico-i ico-paperclip"></span>${url?'استبدال':'رفع'}<input type="file" style="display:none" onchange="uploadMeetingFile(${id},'${field}',this)"></label>
      ${url ? `<button style="background:#FDE8E8;color:var(--red);border:none;border-radius:6px;padding:3px 6px;font-size:11px;cursor:pointer" title="حذف الملف" onclick="deleteMeetingFile(${id},'${field}')"><span class="ico ico-trash" style="width:16px;height:16px"></span></button>` : ""}
    </div>
  </div>`;
}

let upcomingMeetingsCache = [];
let allMeetingsCache = [];

/* Spacious, single-column version used inside the detail modal (roomy, not cramped) */
function fileRowWide(id, field, url, label, accept, reloadFn){
  const acceptAttr = accept ? ` accept="${accept}"` : "";
  const reload = reloadFn || "openMeetingDetailModal";
  return `<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--gray1)">
    <div style="font-size:13px;font-weight:800;color:var(--dark)">${label}</div>
    <div style="display:flex;gap:8px">
      ${url ? `<a class="btn btn-outline" style="font-size:11px;padding:6px 14px" href="${url}" target="_blank" rel="noopener"><span class="ico-i ico-inbox"></span>تحميل</a>` : ""}
      <label class="btn ${url?'btn-ghost':'btn-gold'}" style="font-size:11px;padding:6px 14px;cursor:pointer"><span class="ico-i ico-paperclip"></span>${url?'استبدال':'رفع ملف'}<input type="file"${acceptAttr} style="display:none" onchange="uploadMeetingFile(${id},'${field}',this);setTimeout(()=>${reload}(${id}),400)"></label>
      ${url ? `<button class="btn btn-ghost" style="font-size:11px;padding:6px 14px;color:var(--red)" onclick="deleteMeetingFile(${id},'${field}');setTimeout(()=>${reload}(${id}),400)"><span class="ico-i ico-trash"></span>حذف</button>` : ""}
    </div>
  </div>`;
}

let currentAttendanceMeetingId = null;
async function openMeetingDetailModal(id){
  const m = allMeetingsCache.find(x => x.id === id);
  if(!m) return;
  currentAttendanceMeetingId = id;

  document.getElementById("mdView-title").textContent = m.title||"";
  document.getElementById("mdView-headerIcon").textContent = m.committee_id ? "🧩" : (m.meeting_type==="اجتماع طارئ" ? "🔴" : "🤝");
  const timeRange = m.meeting_time ? (" — من الساعة "+m.meeting_time+(m.time_end?(" إلى "+m.time_end):"")) : "";
  document.getElementById("mdView-meta").innerHTML =
    `📅 ${m.meeting_date||"—"}${timeRange} &nbsp;·&nbsp; 📍 ${m.method||"—"}` +
    (m.notes ? `<br><span class="ico-i ico-edit"></span>${orgEsc(m.notes)}` : "");

  startMeetingCountdown(m, "mdView-countdown");
  const linkBox = document.getElementById("mdView-linkBtn");
  if(m.meeting_link){
    linkBox.style.display = "block";
    linkBox.innerHTML = `<a href="${hwkmSafeUrl(m.meeting_link)}" target="_blank" rel="noopener" class="btn btn-gold" style="width:100%;text-align:center;display:block;text-decoration:none"><span class="ico-i ico-link"></span>انضم للاجتماع الآن</a>`;
  } else if(/عن بُعد|هجين/.test(m.method||"") && (getCurrentRole()==="مدير النظام" || (typeof gaIsPlatformOwner==="function" && gaIsPlatformOwner()))){
    linkBox.style.display = "block";
    linkBox.innerHTML = `<button class="btn btn-gold" style="width:100%" onclick="generateLinkForMeeting(${m.id})"><span class="ico-i ico-link"></span>توليد رابط الاجتماع</button><div style="font-size:11px;color:var(--gray3);margin-top:4px;text-align:center">لا يوجد رابط لهذا الاجتماع بعد</div>`;
  } else {
    linkBox.style.display = "none";
  }

  // Tab 2a: agenda + invitation — the agenda is always generated live from the actual agenda
  // items (vote_topics), never a separately-uploaded file that could go missing or get out of
  // sync if someone deletes it; "عرض" always reflects the current, real agenda.
  document.getElementById("mdView-agendaInviteFiles").innerHTML =
    `<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--gray1)">
      <div style="font-size:13px;font-weight:800;color:var(--dark)"><span class="ico-i ico-document"></span>جدول الأعمال</div>
      <button class="btn-xs primary" onclick="viewMeetingAgenda(${m.id})"><span class="ico-i ico-eye"></span>عرض</button>
    </div>` +
    (await meetingInvitationRowHTML(m));

  // Tab 2b: minutes — shown as "المحضر النهائي" only once fully signed via the same
  // signing_documents workflow used across the platform; otherwise shows exactly where
  // it stands (not linked yet / awaiting signatures), never a bare unsigned file.
  await renderFinalMinutesBox(m);

  // Tab 2c: reminders, calendar, sharing
  document.getElementById("mdView-utilityActions").innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--gray1)">
      <div style="font-size:12.5px;font-weight:700;color:var(--dark)"><span class="ico-i ico-mail"></span>إرسال تذكير بريدي لفريق الشركة</div>
      <button class="btn" style="background:var(--offwhite);color:var(--dark);border:1px solid var(--gray1);font-size:11px;padding:6px 14px" onclick="sendMeetingReminderEmails(${m.id})"><span class="ico-i ico-mail"></span>إرسال</button>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--gray1)">
      <div style="font-size:12.5px;font-weight:700;color:var(--dark)">📆 إضافة للتقويم الشخصي</div>
      <div style="display:flex;gap:6px">
        <button class="btn-xs" style="background:var(--offwhite);color:var(--dark);border:1px solid var(--gray1);border-radius:6px;padding:5px 12px;font-size:11px;cursor:pointer" onclick="addToCalendar(${m.id},'google',false)">Google</button>
        <button class="btn-xs" style="background:var(--offwhite);color:var(--dark);border:1px solid var(--gray1);border-radius:6px;padding:5px 12px;font-size:11px;cursor:pointer" onclick="addToCalendar(${m.id},'outlook',false)">Outlook</button>
      </div>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0">
      <div style="font-size:12.5px;font-weight:700;color:var(--dark)"><span class="ico-i ico-phone"></span>مشاركة عبر واتساب</div>
      <button class="btn-xs" style="background:#E8F8EF;color:var(--green);border:none;border-radius:6px;padding:5px 12px;font-size:11px;cursor:pointer" onclick="shareMeetingViaWhatsApp(${m.id},false)"><span class="ico-i ico-phone"></span>مشاركة</button>
    </div>`;

  loadMeetingSupportingDocs(id);
  loadMeetingAttendanceSection(id);
  loadMeetingTopics(id);
  loadMeetingDecisionsGrid(id);
  switchMeetingDetailTab('support');
  openM("m-meeting-view");

  autoGenerateMinutesIfDue(id).then(generated => {
    // Only refresh the modal if minutes were actually just created — never loop otherwise.
    if(generated && currentAttendanceMeetingId === id) openMeetingDetailModal(id);
  });
}

/* "المحضر النهائي" — reuses the exact same signing_documents mechanism the rest of the
   platform already uses (link a meeting to a signing document, collect every signature,
   only then is it final). Nothing calling itself "final" here is ever an unsigned draft. */
async function renderFinalMinutesBox(m){
  const box = document.getElementById("mdView-minutesFile");
  if(!box) return;
  if(!m.signing_doc_id){
    box.innerHTML = `<p class="modal-section-hint" style="margin-bottom:10px">المحضر يتولّد تلقائيًا بعد انتهاء الاجتماع، أو ولّده يدويًا الآن.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-gold" style="font-size:11px;padding:8px 16px" onclick="generateMeetingMinutesDoc(${m.id})"><span class="ico-i ico-edit"></span>تحميل مسودة الآن</button>
        <button class="btn btn-gold" style="font-size:11px;padding:8px 16px" onclick="generateOfficialDoc('محضر اجتماع مجلس',${m.id}).then(()=>loadMeetingsAll())"><span class="ico-i ico-scroll"></span>إنشاء المحضر للتوقيع (كل الحاضرين وأمين السر)</button>
        <button class="btn btn-outline" style="font-size:11px;padding:8px 16px" onclick="linkMeetingToSigningDoc(${m.id})"><span class="ico-i ico-link"></span>ربط بمستند توقيع آخر يدويًا</button>
      </div>`;
    return;
  }
  const { data: doc } = await sb.from("signing_documents").select("*").eq("id", m.signing_doc_id).single();
  if(!doc){ box.innerHTML = `<p class="modal-section-hint">تعذّر تحميل مستند التوقيع المرتبط.</p>`; return; }
  const fullySigned = (doc.signers_done||0) >= (doc.signers_total||1) && doc.signers_total;
  if(fullySigned){
    box.innerHTML = `<div style="background:#E8F8EF;border-radius:10px;padding:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <div><div style="font-weight:800;color:var(--green);font-size:12.5px"><span class="ico-i ico-check"></span>المحضر النهائي — موقّع بالكامل (${doc.signers_done}/${doc.signers_total})</div></div>
        <button class="btn btn-gold" style="font-size:11px;padding:8px 16px" onclick="generateSignedMinutesPDF(${m.id})"><span class="ico-i ico-scroll"></span>عرض المحضر النهائي</button>
      </div>`;
  } else {
    box.innerHTML = `<div style="background:var(--offwhite);border-radius:10px;padding:12px">
        <div style="font-weight:700;color:var(--dark);font-size:12px;margin-bottom:8px">⏳ قيد التوقيع (${doc.signers_done||0}/${doc.signers_total||'?'}) — لن يظهر كمحضر نهائي إلا بعد اكتمال كل التوقيعات.</div>
        <button class="btn-xs" style="background:none;border:none;color:var(--primary);font-size:11px;cursor:pointer;text-decoration:underline" onclick="linkMeetingToSigningDoc(${m.id})"><span class="ico-i ico-link"></span>تغيير الربط</button>
      </div>`;
  }
}

/* الدعوة الرسمية لاجتماع المجلس/اللجنة: توليد ← توقيع رئيس الاجتماع إلكترونياً ← إرسالها للأعضاء */
async function meetingInvitationRowHTML(m){
  const { data: docs } = await sb.from("signing_documents").select("id,file_url,signers_total").eq("related_meeting_id", m.id).eq("doc_type","دعوة اجتماع").order("id",{ascending:false}).limit(1);
  const doc = (docs||[])[0];
  const wrap = (inner) => `<div style="padding:12px 0;border-bottom:1px solid var(--gray1)">${inner}</div>`;
  const canWrite = canManageDecisions();
  if(!doc){
    return wrap(`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <div style="font-size:13px;font-weight:800;color:var(--dark)">📨 الدعوة الرسمية <span style="font-size:11px;font-weight:600;color:var(--gray3)">— لم تُولَّد بعد</span></div>
      ${canWrite ? `<button class="btn btn-gold" style="font-size:11px;padding:6px 14px" onclick="generateMeetingInvitationDoc(${m.id})"><span class="ico-i ico-edit"></span>توليد الدعوة للتوقيع</button>` : ""}
    </div>`) + (m.invitation_file_url ? fileRowWide(m.id,'invitation_file_url',m.invitation_file_url,'📄 نسخة وورد من الدعوة') : "");
  }
  const { data: sigs } = await sb.from("official_doc_signatures").select("id").eq("document_id", doc.id);
  const signed = (sigs||[]).length >= (doc.signers_total||1);
  const status = signed
    ? (m.invitation_published_at ? '<span class="file-card-status ok"><span class="ico-i ico-check"></span>موقّعة ومُرسلة للأعضاء</span>' : '<span class="file-card-status ok"><span class="ico-i ico-check"></span>موقّعة — لم تُرسل للأعضاء بعد</span>')
    : '<span class="file-card-status pending"><span class="ico-i ico-dot"></span>بانتظار توقيع رئيس الاجتماع (من صفحة التوقيع الإلكتروني)</span>';
  return wrap(`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <div><div style="font-size:13px;font-weight:800;color:var(--dark)">📨 الدعوة الرسمية</div><div style="margin-top:4px">${status}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn btn-outline" style="font-size:11px;padding:6px 14px" href="${hwkmSafeUrl(doc.file_url)}" target="_blank" rel="noopener"><span class="ico-i ico-inbox"></span>عرض/تحميل</a>
        ${signed && canWrite ? `<button class="btn btn-gold" style="font-size:11px;padding:6px 14px" onclick="sendInvitationToMembers(${m.id})"><span class="ico-i ico-send"></span>${m.invitation_published_at ? "إعادة إرسال الدعوة للأعضاء" : "إرسال الدعوة للأعضاء"}</button>` : ""}
      </div>
    </div>`);
}
async function generateMeetingInvitationDoc(meetingId){
  await generateOfficialDoc("دعوة اجتماع", meetingId);
  try{ openMeetingDetailModal(meetingId); }catch(e){}
}
async function sendInvitationToMembers(meetingId){
  const { data: m } = await sb.from("meetings").select("*").eq("id", meetingId).single();
  if(!m){ alert("تعذّر تحديد الاجتماع"); return; }
  const [{ data: docs }, { data: company }, { data: topics }, { data: sup }] = await Promise.all([
    sb.from("signing_documents").select("*").eq("related_meeting_id", meetingId).eq("doc_type","دعوة اجتماع").order("id",{ascending:false}).limit(1),
    sb.from("companies").select("name").eq("id", currentCompanyId).single(),
    sb.from("vote_topics").select("topic_text").eq("meeting_id", meetingId).order("sort_order",{ascending:true}).order("id",{ascending:true}),
    sb.from("meeting_supporting_docs").select("document_name,file_url").eq("meeting_id", meetingId)
  ]);
  const doc = (docs||[])[0];
  if(!doc){ alert("ولّد الدعوة الرسمية أولاً."); return; }
  const { count } = await sb.from("official_doc_signatures").select("*", { count:"exact", head:true }).eq("document_id", doc.id);
  if((count||0) < (doc.signers_total||1)){ alert("لا يمكن إرسال الدعوة قبل اكتمال توقيع رئيس الاجتماع."); return; }

  let members;
  if(m.committee_id){
    const { data: links } = await sb.from("committee_members").select("member_id").eq("committee_id", m.committee_id);
    const ids = (links||[]).map(l => l.member_id);
    members = ids.length ? (await sb.from("board_members").select("*").in("id", ids)).data : [];
  } else {
    members = (await sb.from("board_members").select("*").eq("company_id", currentCompanyId)).data;
  }
  const recipients = (members||[]).map(x => ({ name: x.name, email: x.claimed_by_email || x.email })).filter(x => x.email);
  const missing = (members||[]).length - recipients.length;
  if(!recipients.length){ alert("لا يوجد بريد مسجَّل للأعضاء. يُسجَّل بريد العضو عند ربط حسابه بالمنصة."); return; }
  if(!await uiConfirm(`ستُرسل الدعوة الموقّعة وجدول الأعمال بالبريد إلى ${recipients.length} عضو${missing>0 ? ` (${missing} عضو بلا بريد مسجَّل لن تصلهم)` : ""}. متابعة؟`)) return;

  const subject = `دعوة لحضور ${m.title||"اجتماع"} — ${company?.name||""}`;
  const agenda = (topics||[]).map((t,i) => `<li>${orgEsc(t.topic_text)}</li>`).join("");
  const supLinks = (sup||[]).filter(d => d.file_url).map(d => `<li><a href="${hwkmSafeUrl(d.file_url)}" target="_blank">${orgEsc(d.document_name||"وثيقة")}</a></li>`).join("");
  let sent = 0, failed = 0;
  for(const r of recipients){
    const html = `<div style="font-family:Tahoma,Arial,sans-serif;direction:rtl;text-align:right;padding:20px">
      <h2 style="color:#1A3A6B">دعوة لحضور ${orgEsc(m.title||"الاجتماع")}</h2>
      <p>السيد/ة ${orgEsc(r.name||"")} المحترم/ة،</p>
      <p>يسرّنا دعوتكم لحضور الاجتماع المذكور يوم <b>${orgEsc(m.meeting_date||"—")}</b>${m.meeting_time ? " من الساعة <b>" + orgEsc(m.meeting_time) + "</b>" + (m.time_end ? " إلى <b>" + orgEsc(m.time_end) + "</b>" : "") : ""}${m.method ? "، " + orgEsc(m.method) : ""}.</p>
      ${agenda ? `<p><b>جدول الأعمال:</b></p><ol>${agenda}</ol>` : ""}
      ${supLinks ? `<p><b>الوثائق المرفقة:</b></p><ul>${supLinks}</ul>` : ""}
      <p><a href="${hwkmSafeUrl(doc.file_url)}" target="_blank">عرض الدعوة الرسمية الموقّعة (PDF)</a></p>
      <p style="color:#8B95A5;font-size:12px;margin-top:20px">هذه رسالة تلقائية من منصّة حوكم.</p></div>`;
    const res = await sendNotificationEmail(r.email, subject, html);
    if(res && res.success) sent++; else failed++;
  }
  if(sent > 0) await sb.from("meetings").update({ invitation_published_at: new Date().toISOString() }).eq("id", meetingId);
  alert(`أُرسلت الدعوة بالبريد إلى ${sent} عضو${failed ? `، وفشل الإرسال إلى ${failed}` : ""}.`);
  try{ openMeetingDetailModal(meetingId); }catch(e){}
}

/* ── Supporting documents tab (same pattern/table already used for AGM, own container id) ── */
async function loadMeetingSupportingDocs(meetingId){
  const box = document.getElementById("mdView-supdocs");
  if(!box) return;
  const { data, error } = await sb.from("meeting_supporting_docs").select("*").eq("meeting_id", meetingId).order("id",{ascending:false});
  if(error){ box.innerHTML = '<div style="font-size:11px;color:var(--red)">تعذّر التحميل</div>'; return; }
  if(!data || data.length===0){ box.innerHTML = '<div style="font-size:11px;color:var(--gray3)">لا توجد وثائق داعمة مرفوعة بعد.</div>'; return; }
  box.innerHTML = data.map(d => `<div class="sh-doc-row">
      <div class="sh-doc-name"><span class="ico-i ico-paperclip"></span>${orgEsc(d.document_name||"وثيقة")}</div>
      <div style="display:flex;gap:6px">
        <a class="btn-xs" style="background:var(--gray1);color:var(--primary);border:none" href="${hwkmSafeUrl(d.file_url)}" target="_blank" rel="noopener"><span class="ico-i ico-eye"></span>عرض</a>
        <a class="btn-xs primary" href="${hwkmSafeUrl(d.file_url)}" download><span class="ico-i ico-inbox"></span>تحميل</a>
        <button class="btn-xs" style="background:#FDE8E8;color:var(--red);border:none" onclick="deleteMeetingSupportingDoc(${d.id},${meetingId})"><span class="ico ico-trash" style="width:16px;height:16px"></span></button>
      </div>
    </div>`).join("");
}
async function uploadMeetingSupportingDoc(inputEl){
  const meetingId = currentAttendanceMeetingId;
  if(!meetingId || !inputEl.files || !inputEl.files[0]) return;
  const file_url = await uploadFile(inputEl, "meeting-docs");
  if(!file_url) return;
  const document_name = inputEl.files[0].name;
  const { error } = await sb.from("meeting_supporting_docs").insert([{ meeting_id: meetingId, document_name, file_url, company_id: currentCompanyId }]);
  if(error){ alert("تعذّر رفع الوثيقة: " + error.message); return; }
  inputEl.value = "";
  loadMeetingSupportingDocs(meetingId);
}
async function deleteMeetingSupportingDoc(docId, meetingId){
  if(!await uiConfirm("حذف هذه الوثيقة؟")) return;
  await sb.from("meeting_supporting_docs").delete().eq("id", docId);
  loadMeetingSupportingDocs(meetingId);
}

/* Agenda items (بنود جدول الأعمال) for board/committee meetings — the same vote_topics
   table AGM meetings already use, and the exact table generateMeetingMinutesDoc() already
   reads from. Without this section the minutes generator always fell back to the free-text
   "notes" field because nothing ever populated vote_topics for non-AGM meetings. Writing
   agenda items is limited to سكرتير المجلس / مدير النظام, same as decisions. */
async function loadMeetingTopics(meetingId){
  const wrap = document.getElementById("mdView-topicsWrap");
  const box = document.getElementById("mdView-topics");
  const addRow = document.getElementById("mdView-topicsAddRow");
  if(!box) return;

  const { data: meetingRow } = await sb.from("meetings").select("committee_id").eq("id", meetingId).single();
  const committeeId = meetingRow ? meetingRow.committee_id : null;
  const role = getCurrentRole();
  const isFullAccess = isFullAccessRole(role);
  if(committeeId && !isFullAccess){
    const eligibleVoters = await getEligibleDecisionVoters(meetingId);
    const { data: userData } = await sb.auth.getUser();
    const myEmail = userData?.user?.email;
    const iAmEligible = eligibleVoters.some(v => v.claimed_by_email === myEmail);
    if(!iAmEligible){ if(wrap) wrap.style.display = "none"; return; }
  }
  if(wrap) wrap.style.display = "block";

  const canWrite = role === "سكرتير المجلس" || role === "مدير النظام";
  if(addRow) addRow.style.display = canWrite ? "flex" : "none";

  const { data, error } = await sb.from("vote_topics").select("*").eq("meeting_id", meetingId)
    .order("sort_order",{ascending:true}).order("id",{ascending:true});
  if(error){ box.innerHTML = `<div style="color:var(--red);font-size:11px">تعذّر التحميل: ${orgEsc(error.message)}</div>`; return; }
  if(!data || data.length === 0){
    box.innerHTML = '<div style="font-size:11px;color:var(--gray3);padding:6px 0">لا توجد بنود مضافة بعد.</div>';
    return;
  }
  const notesBlock = await minutesNotesBlockHTML(meetingId, canWrite);
  box.innerHTML = data.map((t,i) => {
    /* ملخص المناقشة يُكتب للبنود الموضوعية فقط، لا لبندَي الافتتاح والختام الثابتين */
    const fixed = t.topic_text === AGENDA_OPENING_ITEM || t.topic_text === AGENDA_CLOSING_ITEM;
    const disc = fixed ? "" : (canWrite
      ? `<textarea class="fs" rows="2" placeholder="ملخص المناقشة التي دارت حول هذا البند (يظهر في المحضر)" style="width:100%;margin-top:6px;font-size:12px" onchange="saveTopicDiscussion(${t.id},this)">${orgEsc(t.discussion_summary || "")}</textarea>`
      : (t.discussion_summary ? `<div style="font-size:12px;color:var(--gray3);margin-top:4px;white-space:pre-line">${orgEsc(t.discussion_summary)}</div>` : ""));
    return `<div class="topic-row" style="flex-wrap:wrap">
      <div class="topic-num">${i+1}</div>
      <div class="topic-text">${orgEsc(t.topic_text)}</div>
      ${canWrite ? `<button class="topic-del" onclick="deleteMeetingTopic(${t.id},${meetingId})"><span class="ico ico-trash" style="width:16px;height:16px"></span></button>` : ""}
      ${disc ? `<div style="flex-basis:100%">${disc}</div>` : ""}
    </div>`;
  }).join("") + notesBlock;
}

/* المحضر يُحرَّر داخل المنصة ثم يُولَّد PDF؛ بعد أول توقيع يُقفل النص حتى لا يتغير ما وُقِّع عليه */
async function minutesIsLocked(meetingId){
  const { data: m } = await sb.from("meetings").select("signing_doc_id").eq("id", meetingId).maybeSingle();
  if(!m || !m.signing_doc_id) return false;
  const { count } = await sb.from("official_doc_signatures").select("*", { count: "exact", head: true }).eq("document_id", m.signing_doc_id);
  return (count || 0) > 0;
}
async function minutesNotesBlockHTML(meetingId, canWrite){
  const { data: m } = await sb.from("meetings").select("minutes_notes").eq("id", meetingId).maybeSingle();
  const locked = await minutesIsLocked(meetingId);
  const txt = (m && m.minutes_notes) || "";
  if(!canWrite && !txt) return "";
  return `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--gray1)">
    <div style="font-size:12px;font-weight:800;margin-bottom:4px">ملاحظات المحضر وما يستجد من أعمال (يظهر في المحضر)</div>
    <textarea class="fs" rows="3" style="width:100%;font-size:12px" ${canWrite && !locked ? "" : "disabled"} onchange="saveMinutesNotes(${meetingId}, this)">${orgEsc(txt)}</textarea>
    ${canWrite ? (locked
      ? '<div style="font-size:11px;color:var(--gray3);margin-top:6px">بدأ التوقيع على المحضر، فأُقفل النص حتى لا يتغير ما وُقِّع عليه.</div>'
      : `<button class="btn btn-gold" style="margin-top:8px;font-size:12px;padding:7px 16px" onclick="refreshMinutesPdf(${meetingId})">تحديث ملف المحضر (PDF) وإرساله للتوقيع</button>`) : ""}
  </div>`;
}
async function saveMinutesNotes(meetingId, el){
  const role = getCurrentRole();
  if(role !== "سكرتير المجلس" && role !== "مدير النظام"){ alert("تحرير المحضر مقصور على سكرتير المجلس أو مدير النظام."); return; }
  if(await minutesIsLocked(meetingId)){ alert("بدأ التوقيع على المحضر فلا يمكن تعديل نصه."); return; }
  const { error } = await sb.from("meetings").update({ minutes_notes: (el.value || "").trim() || null }).eq("id", meetingId);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  if(typeof uiToast === "function") uiToast("تم حفظ ملاحظات المحضر");
}
async function refreshMinutesPdf(meetingId){
  if(await minutesIsLocked(meetingId)){ alert("بدأ التوقيع على المحضر فلا يمكن تحديثه."); return; }
  const { data: m } = await sb.from("meetings").select("*").eq("id", meetingId).single();
  if(!m) return;
  const id = await createOfficialMinutesDoc(meetingId, m, m.signing_doc_id || null);
  if(typeof uiToast === "function") uiToast(id ? "تم تحديث المحضر وإرساله للتوقيع من صفحة «التوقيع الإلكتروني»." : "تعذّر إنشاء المحضر: لا يوجد أعضاء موقّعون في هذا الاجتماع.");
}

async function saveTopicDiscussion(topicId, el){
  const role = getCurrentRole();
  if(role !== "سكرتير المجلس" && role !== "مدير النظام"){ alert("تسجيل ملخص المناقشة مقصور على سكرتير المجلس أو مدير النظام."); return; }
  { const { data: mt } = await sb.from("vote_topics").select("meeting_id").eq("id", topicId).maybeSingle();
    if(mt && await minutesIsLocked(mt.meeting_id)){ alert("بدأ التوقيع على المحضر فلا يمكن تعديل نصه."); return; } }
  const discussion_summary = (el.value || "").trim() || null;
  const { error } = await sb.from("vote_topics").update({ discussion_summary }).eq("id", topicId);
  if(error){ alert("تعذّر حفظ ملخص المناقشة: " + error.message); return; }
  if(typeof uiToast === "function") uiToast("تم حفظ ملخص المناقشة");
}

async function addMeetingTopic(){
  const role = getCurrentRole();
  if(role !== "سكرتير المجلس" && role !== "مدير النظام"){
    alert("إضافة بنود جدول الأعمال مقصورة على سكرتير المجلس أو مدير النظام.");
    return;
  }
  const input = document.getElementById("mdView-newtopic");
  const topic_text = input.value.trim();
  if(!topic_text || !currentAttendanceMeetingId) return;
  const { data: existing } = await sb.from("vote_topics").select("id").eq("meeting_id", currentAttendanceMeetingId);
  const { error } = await sb.from("vote_topics").insert([{
    meeting_id: currentAttendanceMeetingId, topic_text, sort_order: (existing||[]).length, company_id: currentCompanyId
  }]);
  if(error){ alert("تعذّر إضافة البند: " + error.message); return; }
  // Every real agenda item automatically becomes a decision members can vote on — no
  // separate re-typing step needed. (The two fixed opening/closing items never go through
  // this function, so they're never mistakenly turned into votable "decisions".)
  await sb.from("board_decisions").insert([{ meeting_id: currentAttendanceMeetingId, decision_text: topic_text, company_id: currentCompanyId }]);
  input.value = "";
  loadMeetingTopics(currentAttendanceMeetingId);
  loadMeetingDecisionsGrid(currentAttendanceMeetingId);
}

async function deleteMeetingTopic(topicId, meetingId){
  if(!await uiConfirm("حذف هذا البند نهائيًا؟")) return;
  const { error } = await sb.from("vote_topics").delete().eq("id", topicId);
  if(error){ alert("تعذّر الحذف: " + error.message); return; }
  loadMeetingTopics(meetingId);
}
