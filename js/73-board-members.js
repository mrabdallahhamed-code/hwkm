/* ══════════ BOARD MEMBERS ══════════ */
let membersCache = [];
let disclosuresCache = [];
const memberColors = [
  "#0F2138", "#1B5E4A", "#8A6A22", "#7A2E2E", "#2D5F5A", "#3B4A6B"
];

/* ══════════ BOARD TERM RENEWAL — full-board transition tied to an AGM election ══════════
   Ends the sitting term for anyone who doesn't continue, keeps continuing members linked to
   the new term, adds the freshly-elected members, and (since new members always need a CMA
   disclosure) opens one prefilled "تعيين عضو مجلس إدارة جديد" announcement draft per new
   member for review — reusing the existing 86-type announcement engine rather than inventing
   a separate bulk-announcement type that doesn't match real Tadawul practice. */
let newTermMemberRows = 0;

async function openNewBoardTermModal(){
  if(!meetingPlanRoleGuard()) return;
  const agmSel = document.getElementById("bt-agm-select");
  agmSel.innerHTML = '<option value="">جارِ التحميل...</option>';
  const membersBox = document.getElementById("bt-current-members");
  membersBox.innerHTML = '<div style="font-size:11px;color:var(--gray3)">جارِ التحميل...</div>';
  document.getElementById("bt-new-members").innerHTML = "";
  newTermMemberRows = 0;
  document.getElementById("bt-term-start").value = "";
  openM("m-board-term");

  const { data: agms } = await sb.from("meetings").select("id,title,meeting_date")
    .eq("company_id", currentCompanyId).eq("meeting_type","الجمعية العامة").order("meeting_date",{ascending:false});
  agmSel.innerHTML = '<option value="">— اختر —</option>' +
    (agms||[]).map(a => `<option value="${a.id}" data-date="${orgEsc(a.meeting_date||'')}">${orgEsc(a.title||'')} — ${orgEsc(a.meeting_date||'—')}</option>`).join("");
  agmSel.onchange = () => {
    const opt = agmSel.selectedOptions[0];
    if(opt && opt.dataset.date) document.getElementById("bt-term-start").value = opt.dataset.date;
  };

  const { data: members } = await sb.from("board_members").select("*")
    .eq("company_id", currentCompanyId).eq("status","نشط").order("id",{ascending:true});
  membersBox.innerHTML = (members && members.length)
    ? members.map(m => `<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--offwhite);border-radius:8px;margin-bottom:6px;font-size:12px;cursor:pointer">
        <input type="checkbox" data-bt-member-id="${m.id}" data-bt-member-name="${orgEsc((m.name||'').replace(/"/g,''))}" checked style="accent-color:var(--gold);width:15px;height:15px;flex-shrink:0"/>
        <span>${orgEsc(m.name||"")} <span style="color:var(--gray3);font-size:10.5px">— ${orgEsc(m.position||"")}</span></span>
      </label>`).join("")
    : '<div style="font-size:11px;color:var(--gray3)">لا يوجد أعضاء حاليون مسجّلون.</div>';
}

function addNewTermMemberRow(){
  newTermMemberRows++;
  const idx = newTermMemberRows;
  const box = document.getElementById("bt-new-members");
  const row = document.createElement("div");
  row.id = `bt-new-row-${idx}`;
  row.style.cssText = "background:var(--offwhite);border-radius:10px;padding:10px;margin-bottom:8px";
  row.innerHTML = `
    <div class="row2">
      <div class="fg" style="margin-bottom:6px"><input class="fi" id="bt-new-name-${idx}" placeholder="اسم العضو الجديد" style="margin:0"/></div>
      <div class="fg" style="margin-bottom:6px"><input class="fi" id="bt-new-position-${idx}" placeholder="المنصب (مثال: عضو مستقل)" style="margin:0"/></div>
    </div>
    <div style="display:flex;gap:8px;align-items:center">
      <select class="fs" id="bt-new-exec-${idx}" style="flex:1;margin:0"><option>غير تنفيذي</option><option>تنفيذي</option><option>مستقل</option></select>
      <button type="button" onclick="document.getElementById('bt-new-row-${idx}').remove()" style="background:#FDE8E8;color:var(--red);border:none;border-radius:6px;padding:8px 12px;cursor:pointer;font-size:11px"><span class="ico ico-trash" style="width:16px;height:16px"></span></button>
    </div>`;
  box.appendChild(row);
}

async function saveBoardTerm(){
  if(!meetingPlanRoleGuard()) return;
  const agm_meeting_id = document.getElementById("bt-agm-select").value;
  const term_start = document.getElementById("bt-term-start").value;
  if(!agm_meeting_id){ alert("الرجاء اختيار الجمعية العامة اللي تم فيها الانتخاب"); return; }
  if(!term_start){ alert("الرجاء تحديد تاريخ بداية الدورة الجديدة"); return; }

  const { data: term, error: termErr } = await sb.from("board_terms")
    .insert([{ company_id: currentCompanyId, agm_meeting_id: Number(agm_meeting_id), term_start, status:"نشطة" }])
    .select().single();
  if(termErr){ alert("تعذّر إنشاء الدورة: " + termErr.message); return; }

  const checkboxes = [...document.querySelectorAll("#bt-current-members [data-bt-member-id]")];
  const continuingNames = [];
  for(const cb of checkboxes){
    const memberId = Number(cb.dataset.btMemberId);
    if(cb.checked){
      await sb.from("board_members").update({ term_id: term.id }).eq("id", memberId);
      continuingNames.push(cb.dataset.btMemberName || "");
    } else {
      await sb.from("board_members").update({ status:"منتهي العضوية", term_end_date: term_start }).eq("id", memberId);
    }
  }

  const newRows = [...document.querySelectorAll("#bt-new-members [id^='bt-new-row-']")];
  const newMembersAdded = [];
  for(const row of newRows){
    const idx = row.id.replace("bt-new-row-","");
    const name = document.getElementById(`bt-new-name-${idx}`).value.trim();
    if(!name) continue;
    const position = document.getElementById(`bt-new-position-${idx}`).value.trim();
    const is_executive = document.getElementById(`bt-new-exec-${idx}`).value;
    await sb.from("board_members").insert([{
      name, position, position_level:"عضو", is_executive, committee_member:"لا",
      join_date: term_start, status:"نشط", term_id: term.id, company_id: currentCompanyId
    }]);
    newMembersAdded.push(name);
  }

  closeM("m-board-term");
  loadMembers();

  const allTermMembers = [...continuingNames, ...newMembersAdded].filter(Boolean);
  if(allTermMembers.length){
    alert("تم اعتماد دورة المجلس الجديدة بنجاح ✅ — جهّزنا لك الآن مسودة «إعلان نتائج الجمعية» معبّاة بأعضاء المجلس الجدد كاملين، للمراجعة والتوليد.");
    await prefillAgmResultsWithElectedBoard(Number(agm_meeting_id), allTermMembers, term_start);
  } else {
    alert("تم اعتماد دورة المجلس الجديدة بنجاح ✅");
  }
}

/* Discloses the WHOLE elected/renewed board in one shot, inside the AGM's own "نتائج
   الجمعية" announcement (the "أعضاء مجلس تم انتخابهم/تعيينهم" field) — matching real Tadawul
   practice for a board elected at a general assembly, instead of one appointment
   announcement per member (that's only for a single seat changing between assemblies). */
async function prefillAgmResultsWithElectedBoard(agmMeetingId, memberNames, termStart){
  const { data: agmRow } = await sb.from("meetings").select("*").eq("id", agmMeetingId).single();
  if(agmRow && !agmMeetingsCache.some(x => x.id === agmMeetingId)) agmMeetingsCache.push(agmRow);
  currentAGMModalMeetingId = agmMeetingId;
  openTadawulAnnouncementForm("نتائج");
  setTimeout(() => {
    const el = document.getElementById("tdwAnn-elected");
    if(el) el.value = memberNames.map(n => `${n} — بداية الدورة: ${termStart}`).join("\n");
  }, 50);
}

/* Opens the existing generic (86-type) announcement form pre-filled for a specific new
   board member — kept available for a single mid-term seat change (not a full AGM renewal),
   still reachable manually from "الإعلانات" → "تعيين عضو مجلس إدارة جديد". */
function prefillAppointmentAnnouncement(memberName, meetingDate){
  selectAnnouncementType("تعيين عضو مجلس إدارة جديد");
  setTimeout(() => {
    const nameField = document.getElementById("genf-member_name");
    const dateField = document.getElementById("genf-meeting_date");
    const startField = document.getElementById("genf-start_date");
    if(nameField) nameField.value = memberName;
    if(dateField) dateField.value = meetingDate || "";
    if(startField) startField.value = meetingDate || "";
  }, 50);
}

async function loadMembers(){
  const grid = document.getElementById("membersGrid");
  const [{ data, error }, { data: disclosureForms }] = await Promise.all([
    sb.from("board_members").select("*").eq("company_id", currentCompanyId).order("id", { ascending: true }),
    sb.from("board_disclosure_forms").select("member_email,status").eq("company_id", currentCompanyId)
  ]);
  if(error){
    grid.innerHTML = '<div style="font-size:12px;color:var(--red);padding:12px">تعذّر تحميل الأعضاء: '+error.message+'</div>';
    return;
  }
  if(!data || data.length === 0){
    grid.innerHTML = '<div style="font-size:12px;color:var(--gray3);padding:12px">لا يوجد أعضاء بعد. اضغط "+ إضافة عضو" للبدء.</div>';
    return;
  }
  membersCache = data;
  disclosuresCache = disclosureForms || [];
  const isDisc = m => { const d = m.claimed_by_email ? disclosuresCache.find(x => x.member_email === m.claimed_by_email) : null; return !!(d && d.status === "موقّع"); };
  const nDisc = data.filter(isDisc).length, nVote = data.filter(m => !!m.claimed_by_email).length;
  const nIndep = data.filter(m => m.independence === "مستقل").length;
  let sum = document.getElementById("membersSummary");
  if(!sum){ sum = document.createElement("div"); sum.id = "membersSummary"; grid.parentNode.insertBefore(sum, grid); }
  const stat = (l, v, of, c) => `<div class="mb-stat"><div class="mb-stat-l">${l}</div><div class="mb-stat-v"${c ? ` style="color:${c}"` : ""}>${v}${of != null ? `<span> / ${of}</span>` : ""}</div></div>`;
  sum.className = "mb-summary";
  sum.innerHTML = stat("الأعضاء", data.length) + stat("أنهوا الإفصاح", nDisc, data.length, "#1B5E4A") + stat("يحق لهم التصويت", nVote, data.length, "#8A6A22") + stat("المستقلون", nIndep, data.length);
  grid.innerHTML = data.map((m, i) => {
    const initial = (m.name || "?").trim().charAt(0);
    const bg = memberColors[i % memberColors.length];
    const status = m.status || "—";
    const execTxt = m.is_executive === "تنفيذي" ? "تنفيذي" : "غير تنفيذي";
    const disclosed = isDisc(m), claimed = !!m.claimed_by_email;
    const done = (disclosed ? 1 : 0) + (claimed ? 2 : 0);
    const pct = Math.round(done / 3 * 100);
    const chk = (ok, t) => `<span><b style="color:${ok ? "#1B5E4A" : "#B7791F"}">${ok ? "✓" : "○"}</b> ${t}</span>`;
    const missing = [].concat(disclosed ? [] : ["الإفصاح"], claimed ? [] : ["ربط الحساب"]);
    const isChair = /رئيس/.test(m.position_level || "") && !/نائب/.test(m.position_level || "");
    const metaTxt = [execTxt].concat(m.independence ? [m.independence] : []).concat(m.join_date ? ["منذ " + String(m.join_date).slice(0, 4)] : []).concat(status && status !== "—" && status !== "نشط" ? [status] : []).join(" · ");
    /* مدة الاستقلالية (م19: أكثر من 9 سنوات متصلة أو منفصلة) — تظهر لسكرتير المجلس ومدير النظام وسكرتير لجنة الترشيحات فقط.
       تُحسب من تاريخ الانضمام ومدد سجلات الشخص نفسه؛ وإن غاب التاريخ نقول ذلك صراحة. */
    let indepTxt = "";
    if(["سكرتير المجلس","مدير النظام","رئيس لجنة الترشيحات","عضو لجنة الترشيحات"].includes(getCurrentRole())){
      const isIndep = m.independence === "مستقل";
      if(!m.join_date){
        indepTxt = `<div class="mb-ten" style="--ten:#B4923F">
          <div class="mb-ten-top"><span class="mb-ten-l">${isIndep ? "مدة الاستقلالية" : "مدة العضوية"}</span><span class="mb-ten-v">—</span></div>
          <div class="mb-ten-c"><i class="mb-ten-dot"></i>أضف تاريخ الانضمام لحساب المدة</div>
        </div>`;
      } else {
        const now = new Date();
        const same = data.filter(o => o.id === m.id || (m.national_id && o.national_id && String(o.national_id) === String(m.national_id)));
        let yrs = 0;
        same.forEach(o => { if(!o.join_date) return; const en = o.term_end_date ? new Date(o.term_end_date) : now; if(en > new Date(o.join_date)) yrs += (en - new Date(o.join_date)) / (365.25*86400000); });
        const srv = yrs.toFixed(1);
        if(isIndep){
          /* م19/ج/9: أكثر من تسع سنوات (متصلة أو منفصلة) مانع من موانع الاستقلال */
          const left = 9 - yrs, pct = Math.min(100, Math.max(2, yrs/9*100));
          const col = left <= 0 ? "#C0392B" : (left <= 1 ? "#B4923F" : "#1B5E4A");
          const cap = left <= 0
            ? "تجاوز حدّ ٩ سنوات — يُراجع وصف الاستقلال"
            : (left <= 1 ? `يقترب من الحدّ — المتبقي <b>${left.toFixed(1)}</b> سنة` : `المتبقي <b>${left.toFixed(1)}</b> سنة قبل الحدّ`);
          indepTxt = `<div class="mb-ten" style="--ten:${col}">
            <div class="mb-ten-top"><span class="mb-ten-l">مدة الاستقلالية</span><span class="mb-ten-v">${srv} / 9 سنة</span></div>
            <div class="mb-ten-bar"><span style="width:${pct.toFixed(0)}%"></span></div>
            <div class="mb-ten-c"><i class="mb-ten-dot"></i>${cap}</div>
          </div>`;
        } else {
          /* غير المستقل: نعرض المدة فقط — حدّ ٩ سنوات متعلق بوصف الاستقلال لا بالعضوية */
          indepTxt = `<div class="mb-ten" style="--ten:#0F2138">
            <div class="mb-ten-top"><span class="mb-ten-l">مدة العضوية</span><span class="mb-ten-v">${srv} سنة</span></div>
          </div>`;
        }
      }
    }
    return `<div class="mb-card">
      <div class="mb-cover">${isChair ? '<span class="mb-chair">رئيس المجلس</span>' : ""}</div>
      <div class="mb-av" style="background:${bg}">${orgEsc(initial)}</div>
      <div class="mb-body">
        <div class="mb-name">${orgEsc(m.name || "")}</div>
        <div class="mb-role">${orgEsc(m.position_level || "عضو")} — ${orgEsc(m.position || "")}</div>
        <div class="mb-meta">${orgEsc(metaTxt)}</div>${indepTxt}
        <div class="mb-checks">${chk(disclosed, "إفصاح")}${chk(claimed, "حساب")}${chk(claimed, "تصويت")}</div>
        <div class="mb-bar"><div style="width:${pct}%;background:${missing.length ? "#B4923F" : "#1B5E4A"}"></div></div>
        <div class="mb-state" style="color:${missing.length ? "#6B655A" : "#1B5E4A"}">${missing.length ? "ينقص: " + missing.join(" + ") : "الملف مكتمل"}</div>
        <div class="mb-actions">
          <button class="btn-xs primary" onclick="editMember(${m.id})"><span class="ico-i ico-edit"></span>تعديل</button>
          ${claimed ? "" : `<button class="btn-xs mb-outline" onclick="openClaimMemberModal(${m.id})"><span class="ico-i ico-link"></span>ربط بحساب</button>`}
        </div>
      </div>
    </div>`;
  }).join("") + `<div class="mb-add" onclick="document.getElementById('mm-id').value='';document.getElementById('mm-title').textContent='👤 إضافة عضو مجلس إدارة';document.getElementById('mm-independence').value='';document.getElementById('mm-source').value='manual';toggleMemberSource();openM('m-member')"><b class="mb-add-plus">+</b><div>إضافة عضو جديد</div></div>`;
}

/* Linking a formal board_members row to an actual login (claimed_by_email) is what makes
   that person count for quorum, attendance, and decision voting — being invited to the
   platform with role "عضو مجلس" is NOT enough by itself, since board_members is a separate
   roster from user_company_memberships. This is normally set automatically when someone signs
   up with a matching national ID; this modal covers everyone else (e.g. invited by link). */
async function openClaimMemberModal(memberId){
  const m = membersCache.find(x => x.id === memberId);
  if(!m) return;
  document.getElementById("cm-member-id").value = memberId;
  document.getElementById("cm-member-name").textContent = m.name || "";
  const sel = document.getElementById("cm-email-select");
  sel.innerHTML = '<option value="">جارِ التحميل...</option>';
  openM("m-claim-member");

  const { data: memberships } = await sb.from("user_company_memberships").select("email,role").eq("company_id", currentCompanyId);
  const emails = (memberships||[]).map(x=>x.email);
  const { data: profiles } = emails.length ? await sb.from("user_profiles").select("email,full_name").in("email", emails) : { data: [] };
  const nameByEmail = {};
  (profiles||[]).forEach(p => { nameByEmail[p.email] = p.full_name; });

  if(!memberships || memberships.length === 0){
    sel.innerHTML = '<option value="">لا يوجد أعضاء بالفريق بعد</option>';
    return;
  }
  sel.innerHTML = '<option value="">— اختر حساب الدخول —</option>' +
    memberships.map(x => `<option value="${orgEsc(x.email)}">${orgEsc(nameByEmail[x.email]||x.email)} (${orgEsc(x.role)}) — ${orgEsc(x.email)}</option>`).join("");
}

async function confirmClaimMember(){
  const memberId = document.getElementById("cm-member-id").value;
  const email = document.getElementById("cm-email-select").value;
  if(!email){ alert("الرجاء اختيار حساب الدخول اللي تبي تربطه بهذا العضو"); return; }
  const { error } = await sb.from("board_members").update({ claimed_by_email: email }).eq("id", memberId);
  if(error){ alert("تعذّر الربط: " + error.message); return; }
  closeM("m-claim-member");
  alert("تم الربط بنجاح ✅ — هذا العضو الآن يقدر يصوّت على قرارات المجلس/اللجان، ويُحسب ضمن الحضور والنصاب.");
  loadMembers();
}

function editMember(id){
  const m = membersCache.find(x => x.id === id);
  if(!m) return;
  document.getElementById("mm-id").value = m.id;
  document.getElementById("mm-title").textContent = "✏️ تعديل عضو مجلس إدارة";
  document.getElementById("mm-source").value = "manual";
  document.getElementById("mm-shareholder-picker-wrap").style.display = "none";
  document.getElementById("mm-name").disabled = false; document.getElementById("mm-name").style.background = "";
  document.getElementById("mm-national-id").disabled = false; document.getElementById("mm-national-id").style.background = "";
  document.getElementById("mm-name").value = m.name || "";
  document.getElementById("mm-position").value = m.position || "";
  document.getElementById("mm-position-level").value = m.position_level || "عضو";
  document.getElementById("mm-executive").value = m.is_executive || "غير تنفيذي";
  document.getElementById("mm-committee").value = m.committee_member || "لا";
  document.getElementById("mm-independence").value = m.independence || "";
  document.getElementById("mm-joindate").value = m.join_date || "";
  document.getElementById("mm-status").value = m.status || "نشط";
  document.getElementById("mm-national-id").value = m.national_id || "";
  openM("m-member");
}

async function toggleMemberSource(){
  const source = document.getElementById("mm-source").value;
  const wrap = document.getElementById("mm-shareholder-picker-wrap");
  const nameField = document.getElementById("mm-name");
  const nationalIdField = document.getElementById("mm-national-id");
  if(source === "shareholder"){
    wrap.style.display = "block";
    nameField.disabled = true; nameField.style.background = "var(--gray1)";
    nationalIdField.disabled = true; nationalIdField.style.background = "var(--gray1)";
    const picker = document.getElementById("mm-shareholder-picker");
    const { data, error } = await sb.from("shareholders").select("id,name,national_id").eq("company_id", currentCompanyId).order("name",{ascending:true});
    if(error){ picker.innerHTML = '<option value="">تعذّر التحميل</option>'; return; }
    picker.innerHTML = '<option value="">— اختر —</option>' + (data||[]).map(s => `<option value="${s.id}" data-name="${orgEsc(s.name||'')}" data-national-id="${orgEsc(s.national_id||'')}">${orgEsc(s.name||'—')}</option>`).join("");
  } else {
    wrap.style.display = "none";
    nameField.disabled = false; nameField.style.background = "";
    nationalIdField.disabled = false; nationalIdField.style.background = "";
    nameField.value = ""; nationalIdField.value = "";
  }
}

function fillMemberFromShareholder(){
  const picker = document.getElementById("mm-shareholder-picker");
  const opt = picker.selectedOptions[0];
  if(!opt || !opt.value) return;
  document.getElementById("mm-name").value = opt.dataset.name || "";
  document.getElementById("mm-national-id").value = opt.dataset.nationalId || "";
}

async function saveMember(){
  const id = document.getElementById("mm-id").value;
  const name = document.getElementById("mm-name").value.trim();
  const position = document.getElementById("mm-position").value.trim();
  const position_level = document.getElementById("mm-position-level").value;
  const is_executive = document.getElementById("mm-executive").value;
  const committee_member = document.getElementById("mm-committee").value;
  const independence = document.getElementById("mm-independence").value || null;
  const join_date = document.getElementById("mm-joindate").value || null;
  const status = document.getElementById("mm-status").value;
  const national_id = document.getElementById("mm-national-id").value.trim();
  if(!name){ alert("الرجاء إدخال اسم العضو"); return; }

  const payload = { name, position, position_level, is_executive, committee_member, independence, join_date, status, national_id, company_id: currentCompanyId };
  const { error } = id
    ? await sb.from("board_members").update(payload).eq("id", id)
    : await sb.from("board_members").insert([payload]);
  if(error){
    const rls = /row-level security|permission denied/i.test(error.message||"");
    alert(rls ? "ليست لديك صلاحية تعديل أعضاء المجلس بهذا الحساب.\nصلاحيتك هنا «عرض فقط». اطلب من مدير النظام منحك صلاحية «تعديل» على صفحة الأعضاء." : "خطأ أثناء الحفظ: " + error.message);
    return;
  }

  document.getElementById("mm-id").value = "";
  document.getElementById("mm-title").textContent = "👤 إضافة عضو مجلس إدارة";
  document.getElementById("mm-name").value = "";
  document.getElementById("mm-position").value = "";
  document.getElementById("mm-joindate").value = "";
  document.getElementById("mm-national-id").value = "";
  document.getElementById("mm-independence").value = "";
  closeM("m-member");
  loadMembers();
}
