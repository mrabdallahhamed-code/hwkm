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

/* ══════════ حالة العضوية ووصف الصفة — مصدر واحد تعتمد عليه البطاقة والملف والتقارير ══════════
   بيانات قديمة كُتبت فيها الحالة خطأً ("تنفيذي") أو تُركت فارغة، والاستقلال كُتب داخل نص
   الصفة ("عضو مستقل") بدل حقله. نوحّد القراءة هنا حتى تعمل الشاشات على البيانات القائمة
   والجديدة معًا، دون انتظار تصحيح يدوي لكل سجل. */
const MEMBER_STATUSES = ["نشط","منتهي العضوية","مستقيل","موقوف"];
function memberStatus(m){
  const st = (m.status || "").trim();
  return MEMBER_STATUSES.includes(st) ? st : "نشط";
}
function memberIsActive(m){ return memberStatus(m) === "نشط"; }
/* الاستقلال: الحقل أولًا، وإلا نص الصفة (نفس قاعدة govIndependenceCheck) */
function memberIndependence(m){
  const f = (m.independence || "").trim();
  if(f) return f;
  if(/غير\s*مستقل/.test(m.position || "")) return "غير مستقل";
  if(/مستقل/.test(m.position || "")) return "مستقل";
  return "";
}
/* سطر الصفة بلا تكرار: "رئيس — رئيس مجلس الإدارة" تصبح "رئيس مجلس الإدارة" */
function memberRoleLine(m){
  const lvl = (m.position_level || "عضو").trim();
  const pos = (m.position || "").trim();
  if(!pos) return lvl;
  const norm = (x) => x.replace(/[\u064B-\u0652]/g,"").replace(/\s+/g," ").trim().split(" ").map(w => w.replace(/^ال/,"")).join(" ");
  if(norm(pos) === norm(lvl) || norm(pos).includes(norm(lvl)) || norm(lvl).includes(norm(pos))) return pos.length >= lvl.length ? pos : lvl;
  return `${lvl} — ${pos}`;
}
/* سنوات العضوية: تجمع مدد سجلات الشخص نفسه (الحالي والمنتهية) بالرقم الوطني أو نفس السجل */
function memberYearsServed(m, all){
  if(!m.join_date) return null;
  const now = new Date();
  const same = (all || []).filter(o => o.id === m.id || (m.national_id && o.national_id && String(o.national_id) === String(m.national_id)));
  let yrs = 0;
  (same.length ? same : [m]).forEach(o => {
    if(!o.join_date) return;
    const en = o.term_end_date ? new Date(o.term_end_date) : now;
    if(en > new Date(o.join_date)) yrs += (en - new Date(o.join_date)) / (365.25 * 86400000);
  });
  return yrs;
}
function canSeeMemberTenure(){
  return ["سكرتير المجلس","مدير النظام","رئيس لجنة الترشيحات","عضو لجنة الترشيحات"].includes(getCurrentRole());
}
/* صندوق المدة: حدّ ٩ سنوات (م19/ج/9) يخص وصف الاستقلال وحده، فلا يُعرض لغير المستقل */
function memberTenureHTML(m, all){
  if(!canSeeMemberTenure()) return "";
  const isIndep = memberIndependence(m) === "مستقل";
  if(!m.join_date){
    return `<div class="mb-ten" style="--ten:#B4923F">
      <div class="mb-ten-top"><span class="mb-ten-l">${isIndep ? "مدة الاستقلالية" : "مدة العضوية"}</span><span class="mb-ten-v">—</span></div>
      <div class="mb-ten-c"><i class="mb-ten-dot"></i>أضف تاريخ الانضمام لحساب المدة</div>
    </div>`;
  }
  const yrs = memberYearsServed(m, all), srv = yrs.toFixed(1);
  if(!isIndep){
    return `<div class="mb-ten" style="--ten:#0F2138">
      <div class="mb-ten-top"><span class="mb-ten-l">مدة العضوية</span><span class="mb-ten-v">${srv} سنة</span></div>
    </div>`;
  }
  const left = 9 - yrs, pct = Math.min(100, Math.max(2, yrs / 9 * 100));
  const col = left <= 0 ? "#C0392B" : (left <= 1 ? "#B4923F" : "#1B5E4A");
  const cap = left <= 0 ? "تجاوز حدّ ٩ سنوات — يُراجع وصف الاستقلال"
    : (left <= 1 ? `يقترب من الحدّ — المتبقي <b>${left.toFixed(1)}</b> سنة` : `المتبقي <b>${left.toFixed(1)}</b> سنة قبل الحدّ`);
  return `<div class="mb-ten" style="--ten:${col}">
    <div class="mb-ten-top"><span class="mb-ten-l">مدة الاستقلالية</span><span class="mb-ten-v">${srv} / 9 سنة</span></div>
    <div class="mb-ten-bar"><span style="width:${pct.toFixed(0)}%"></span></div>
    <div class="mb-ten-c"><i class="mb-ten-dot"></i>${cap}</div>
  </div>`;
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
  const active = data.filter(memberIsActive);
  const nDisc = active.filter(isDisc).length, nVote = active.filter(m => !!m.claimed_by_email).length;
  const nIndep = active.filter(m => memberIndependence(m) === "مستقل").length;
  let sum = document.getElementById("membersSummary");
  if(!sum){ sum = document.createElement("div"); sum.id = "membersSummary"; grid.parentNode.insertBefore(sum, grid); }
  const stat = (l, v, of, c) => `<div class="mb-stat"><div class="mb-stat-l">${l}</div><div class="mb-stat-v"${c ? ` style="color:${c}"` : ""}>${v}${of != null ? `<span> / ${of}</span>` : ""}</div></div>`;
  sum.className = "mb-summary";
  sum.innerHTML = stat("الأعضاء الحاليون", active.length) + stat("أنهوا الإفصاح", nDisc, active.length, "#1B5E4A") + stat("يحق لهم التصويت", nVote, active.length, "#8A6A22") + stat("المستقلون", nIndep, active.length);

  /* البيانات الناقصة التي تعطّل وظائف فعلية (التصويت، النصاب، حساب الاستقلالية) — تنبيه واحد
     أعلى الشبكة بدل تركها تُكتشف صدفة من بطاقة بطاقة */
  const noDate = active.filter(m => !m.join_date).length;
  const noAcct = active.filter(m => !m.claimed_by_email).length;
  let warn = document.getElementById("membersDataWarn");
  if(!warn){ warn = document.createElement("div"); warn.id = "membersDataWarn"; sum.parentNode.insertBefore(warn, grid); }
  const gaps = [];
  if(noAcct) gaps.push(`${noAcct} بلا حساب مرتبط (لا يصوّتون ولا يُحتسبون في النصاب)`);
  if(noDate) gaps.push(`${noDate} بلا تاريخ انضمام (لا تُحسب مدة الاستقلالية)`);
  warn.innerHTML = gaps.length
    ? `<div style="background:#FBF4E3;border:1px solid #F0E3C4;border-radius:10px;padding:9px 12px;margin-bottom:12px;font-size:11.5px;color:#8A6A22;font-weight:700">بيانات ناقصة: ${gaps.join(" · ")}</div>`
    : "";

  grid.innerHTML = data.map((m, i) => {
    const initial = (m.name || "?").trim().charAt(0);
    const bg = memberColors[i % memberColors.length];
    const st = memberStatus(m), isOn = memberIsActive(m);
    const indep = memberIndependence(m);
    const execTxt = m.is_executive === "تنفيذي" ? "تنفيذي" : "غير تنفيذي";
    const disclosed = isDisc(m), claimed = !!m.claimed_by_email;
    const done = (disclosed ? 1 : 0) + (claimed ? 2 : 0);
    const pct = Math.round(done / 3 * 100);
    const chk = (ok, t) => `<span><b style="color:${ok ? "#1B5E4A" : "#B7791F"}">${ok ? "✓" : "○"}</b> ${t}</span>`;
    const missing = [].concat(disclosed ? [] : ["الإفصاح"], claimed ? [] : ["ربط الحساب"]);
    const isChair = /رئيس/.test(m.position_level || "") && !/نائب/.test(m.position_level || "");
    const chips = [`<span class="mb-chip">${execTxt}</span>`]
      .concat(indep && !new RegExp(indep.replace(/\s+/g,"\\s*")).test(memberRoleLine(m)) ? [`<span class="mb-chip ${indep === "مستقل" ? "ok" : ""}">${orgEsc(indep)}</span>`] : [])
      .concat(m.join_date ? [`<span class="mb-chip">منذ ${orgEsc(String(m.join_date).slice(0,4))}</span>`] : [])
      .concat(m.committee_member === "نعم" ? ['<span class="mb-chip gold">عضو لجنة</span>'] : [])
      .join("");
    return `<div class="mb-card${isOn ? "" : " is-off"}">
      <div class="mb-cover">${isChair ? '<span class="mb-chair">رئيس المجلس</span>' : ""}${isOn ? "" : `<span class="mb-flag">${orgEsc(st)}</span>`}</div>
      <div class="mb-av" style="background:${bg}">${orgEsc(initial)}</div>
      <div class="mb-body">
        <div class="mb-name">${orgEsc(m.name || "")}</div>
        <div class="mb-role">${orgEsc(memberRoleLine(m))}</div>
        <div class="mb-chips">${chips}</div>
        ${memberTenureHTML(m, data)}
        <div class="mb-checks">${chk(disclosed, "إفصاح")}${chk(claimed, "حساب")}${chk(claimed, "تصويت")}</div>
        <div class="mb-bar"><div style="width:${pct}%;background:${missing.length ? "#B4923F" : "#1B5E4A"}"></div></div>
        <div class="mb-state" style="color:${missing.length ? "#6B655A" : "#1B5E4A"}">${missing.length ? "ينقص: " + missing.join(" + ") : "الملف مكتمل"}</div>
        <div class="mb-actions">
          <button class="btn-xs mb-outline" onclick="openMemberProfile(${m.id})"><span class="ico-i ico-user"></span>الملف</button>
          <button class="btn-xs primary" onclick="editMember(${m.id})"><span class="ico-i ico-edit"></span>تعديل</button>
          ${claimed ? "" : `<button class="btn-xs mb-outline" style="flex:1 1 100%" onclick="openClaimMemberModal(${m.id})"><span class="ico-i ico-link"></span>ربط بحساب</button>`}
        </div>
      </div>
    </div>`;
  }).join("") + `<div class="mb-add" onclick="openNewMemberModal()"><i>＋</i><div>إضافة عضو جديد</div></div>`;
}

/* ══════════ ملف العضو — كل ما يخص العضو في شاشة واحدة ══════════
   يجمع بيانات العضوية والإفصاح واللجان والحضور والتصويت وحساب الدخول وصلاحياته، لأن هذه
   البيانات موزّعة اليوم على خمس شاشات ولا يمكن للسكرتير التحقق من عضو واحد دون التنقل بينها. */
async function openMemberProfile(memberId){
  const m = membersCache.find(x => x.id === memberId);
  if(!m) return;
  document.getElementById("mp-title-name").textContent = m.name || "";
  const body = document.getElementById("mp-body");
  body.innerHTML = '<div class="mp-empty">جارِ التحميل...</div>';
  openM("m-member-profile");

  const email = (m.claimed_by_email || "").toLowerCase();
  const [links, disc, att, votes, membership, overrides] = await Promise.all([
    sb.from("committee_members").select("committee_id,term_start,term_end").eq("member_id", m.id),
    email ? sb.from("board_disclosure_forms").select("*").ilike("member_email", likeEsc(email)).order("id",{ascending:false}).limit(1) : Promise.resolve({ data: [] }),
    sb.from("meeting_attendance").select("meeting_id,status").eq("member_id", m.id),
    email ? sb.from("board_decision_votes").select("vote").ilike("voter_email", likeEsc(email)) : Promise.resolve({ data: [] }),
    email ? sb.from("user_company_memberships").select("role").eq("company_id", currentCompanyId).ilike("email", likeEsc(email)).limit(1) : Promise.resolve({ data: [] }),
    email ? sb.from("user_permission_overrides").select("page_id,access_level").eq("company_id", currentCompanyId).ilike("user_email", likeEsc(email)) : Promise.resolve({ data: [] })
  ]);
  const cIds = (links.data || []).map(l => l.committee_id);
  const { data: committees } = cIds.length ? await sb.from("committees").select("id,committee_name").in("id", cIds) : { data: [] };
  const cName = {}; (committees || []).forEach(c => { cName[c.id] = c.committee_name; });

  const a = att.data || [];
  const isProxy = st => /^إنابة:\d+$/.test(st || "");
  const present = a.filter(x => x.status === "حاضر").length;
  const proxy = a.filter(x => isProxy(x.status)).length;
  const absent = a.filter(x => x.status === "غائب").length;
  const attPct = a.length ? Math.round((present + proxy) / a.length * 100) : null;
  const v = votes.data || [];
  const vYes = v.filter(x => x.vote === "موافق").length;
  const vNo = v.filter(x => x.vote === "معارض" || x.vote === "رفض").length;
  const vAbs = v.filter(x => x.vote === "ممتنع").length;
  const vConf = v.filter(x => x.vote === "تعارض مصالح").length;
  const d = (disc.data || [])[0];
  const yrs = memberYearsServed(m, membersCache);
  const row = (l, val) => `<div class="mp-row"><span>${l}</span><b>${val || "—"}</b></div>`;
  const tenureRow = canSeeMemberTenure()
    ? row(memberIndependence(m) === "مستقل" ? "مدة الاستقلالية" : "مدة العضوية", yrs == null ? "— (أضف تاريخ الانضمام)" : yrs.toFixed(1) + " سنة")
    : "";

  body.innerHTML = `
    <div class="mp-sec"><h4>بيانات العضوية</h4><div class="mp-rows">
      ${row("الصفة", orgEsc(memberRoleLine(m)))}
      ${row("نوع العضوية", orgEsc(m.is_executive || "غير تنفيذي"))}
      ${row("الاستقلال", orgEsc(memberIndependence(m) || "غير محدد"))}
      ${row("الحالة", orgEsc(memberStatus(m)))}
      ${row("تاريخ الانضمام", orgEsc(m.join_date || ""))}
      ${row("نهاية المدة", orgEsc(m.term_end_date || ""))}
      ${tenureRow}
      ${row("رقم الهوية", orgEsc(m.national_id || ""))}
      ${row("الجوال", orgEsc(m.phone || ""))}
    </div></div>

    <div class="mp-sec"><h4>الحساب والصلاحيات</h4><div class="mp-rows">
      ${row("حساب الدخول", orgEsc(m.claimed_by_email || "غير مرتبط"))}
      ${row("الدور في المنصة", orgEsc(((membership.data || [])[0] || {}).role || "—"))}
      ${row("يحق له التصويت", m.claimed_by_email ? "نعم" : "لا — يلزم ربط حساب")}
      ${row("يُحتسب في النصاب", m.claimed_by_email ? "نعم" : "لا")}
    </div>
    ${(overrides.data || []).length ? `<div style="margin-top:8px;font-size:11.5px;color:#6B655A">صلاحيات خاصة: ${(overrides.data || []).map(o => `${orgEsc(o.page_id)} (${orgEsc(o.access_level)})`).join("، ")}</div>` : ""}
    ${m.claimed_by_email ? "" : `<button class="btn-xs mb-outline" style="margin-top:8px" onclick="closeM('m-member-profile');openClaimMemberModal(${m.id})">ربط بحساب الآن</button>`}
    </div>

    <div class="mp-sec"><h4>الإفصاح</h4>
      ${d ? `<div class="mp-rows">${row("الحالة", orgEsc(d.status || "—"))}${row("تاريخ النموذج", orgEsc(String(d.created_at || "").slice(0,10)))}${row("صفة العضوية", orgEsc(d.membership_capacity || ""))}${row("بداية المدة", orgEsc(d.term_start || ""))}</div>`
        : `<div class="mp-empty">${m.claimed_by_email ? "لم يعبّئ نموذج الإفصاح بعد." : "يلزم ربط حساب أولًا حتى يعبّئ العضو إفصاحه."}</div>`}
    </div>

    <div id="mp-cma"></div>

    <div class="mp-sec"><h4>اللجان</h4>
      ${(links.data || []).length
        ? (links.data || []).map(l => `<div class="mp-row"><span>${orgEsc(cName[l.committee_id] || "لجنة")}</span><b>${l.term_start || l.term_end ? orgEsc((l.term_start || "—") + " ← " + (l.term_end || "—")) : "بدون مدة محددة"}</b></div>`).join("")
        : '<div class="mp-empty">غير مرشّح في أي لجنة.</div>'}
    </div>

    <div class="mp-sec"><h4>الحضور والتصويت</h4>
      <div class="mp-kpi">
        <div><b>${a.length}</b><span>اجتماعات مسجّلة</span></div>
        <div><b>${present}</b><span>حضور</span></div>
        <div><b>${proxy}</b><span>إنابة</span></div>
        <div><b>${absent}</b><span>غياب</span></div>
      </div>
      <div style="font-size:11.5px;color:#6B655A;margin:8px 0 10px">${attPct == null ? "لا توجد اجتماعات مسجّلة بعد." : "نسبة الحضور: <b>" + attPct + "%</b>"}</div>
      <div class="mp-kpi">
        <div><b>${vYes}</b><span>موافق</span></div>
        <div><b>${vNo}</b><span>معارض</span></div>
        <div><b>${vAbs}</b><span>ممتنع</span></div>
        <div><b>${vConf}</b><span>تعارض مصالح</span></div>
      </div>
    </div>`;
  if(typeof cmaRenderProfileSection === "function") cmaRenderProfileSection(m);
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
  document.getElementById("mm-independence").value = memberIndependence(m) || "";
  document.getElementById("mm-joindate").value = m.join_date || "";
  document.getElementById("mm-termend").value = m.term_end_date || "";
  document.getElementById("mm-status").value = memberStatus(m);
  document.getElementById("mm-national-id").value = m.national_id || "";
  document.getElementById("mm-phone").value = m.phone || "";
  showMemberErrors([]);
  openM("m-member");
}

function openNewMemberModal(){
  document.getElementById("mm-id").value = "";
  document.getElementById("mm-title").textContent = "إضافة عضو مجلس إدارة";
  document.getElementById("mm-source").value = "manual";
  document.getElementById("mm-shareholder-picker-wrap").style.display = "none";
  ["mm-name","mm-position","mm-joindate","mm-termend","mm-national-id","mm-phone"].forEach(id => { const e = document.getElementById(id); if(e){ e.value = ""; e.disabled = false; e.style.background = ""; } });
  document.getElementById("mm-position-level").value = "عضو";
  document.getElementById("mm-executive").value = "غير تنفيذي";
  document.getElementById("mm-committee").value = "لا";
  document.getElementById("mm-independence").value = "";
  document.getElementById("mm-status").value = "نشط";
  showMemberErrors([]);
  openM("m-member");
}

function showMemberErrors(list){
  const box = document.getElementById("mm-errors");
  if(!box) return;
  box.style.display = list.length ? "block" : "none";
  box.innerHTML = list.map(x => "• " + orgEsc(x)).join("<br>");
}

/* التحقق من البيانات قبل الحفظ — يمنع الأخطاء التي تفسد النصاب والتقارير لاحقًا:
   رقم هوية مكرر أو غير صحيح، تاريخ انضمام مستقبلي، نهاية مدة قبل بدايتها، أكثر من رئيس نشط. */
function validateMemberPayload(p, id){
  const errs = [];
  if(!p.name) errs.push("اسم العضو مطلوب.");
  if(p.national_id && !/^\d{10}$/.test(p.national_id)) errs.push("رقم الهوية يجب أن يكون ١٠ أرقام.");
  const today = new Date().toISOString().slice(0,10);
  if(p.join_date && p.join_date > today) errs.push("تاريخ الانضمام لا يكون في المستقبل.");
  if(p.term_end_date && p.join_date && p.term_end_date < p.join_date) errs.push("تاريخ نهاية المدة قبل تاريخ الانضمام.");
  const others = (membersCache || []).filter(x => String(x.id) !== String(id));
  if(p.national_id && others.some(x => x.national_id && String(x.national_id) === p.national_id))
    errs.push("رقم الهوية مسجّل لعضو آخر في هذه الشركة.");
  if(p.position_level === "رئيس" && p.status === "نشط" &&
     others.some(x => x.position_level === "رئيس" && memberIsActive(x)))
    errs.push("يوجد رئيس مجلس نشط بالفعل — أنهِ عضويته أو غيّر صفته أولًا.");
  return errs;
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
    const { data, error } = await sbAll(() => sb.from("shareholders").select("id,name,national_id").eq("company_id", currentCompanyId).order("name",{ascending:true}));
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
  const join_date = document.getElementById("mm-joindate").value || null;
  const term_end_date = document.getElementById("mm-termend").value || null;
  const status = document.getElementById("mm-status").value;
  const national_id = document.getElementById("mm-national-id").value.trim();
  const phone = document.getElementById("mm-phone").value.trim() || null;
  /* الاستقلال تُرك فارغًا كثيرًا وكُتب داخل نص الصفة؛ نشتقه من النص حتى تعمل تقارير
     الاستقلالية على ما يُدخله المستخدم فعلًا */
  const independence = document.getElementById("mm-independence").value
    || memberIndependence({ position, independence: "" }) || null;

  const payload = { name, position, position_level, is_executive, committee_member, independence, join_date, term_end_date, status, national_id, phone, company_id: currentCompanyId };
  const errs = validateMemberPayload(payload, id);
  if(errs.length){ showMemberErrors(errs); return; }
  showMemberErrors([]);
  const { error } = id
    ? await sb.from("board_members").update(payload).eq("id", id)
    : await sb.from("board_members").insert([payload]);
  if(error){
    const rls = /row-level security|permission denied/i.test(error.message||"");
    alert(rls ? "ليست لديك صلاحية تعديل أعضاء المجلس بهذا الحساب.\nصلاحيتك هنا «عرض فقط». اطلب من مدير النظام منحك صلاحية «تعديل» على صفحة الأعضاء." : "خطأ أثناء الحفظ: " + error.message);
    return;
  }

  openNewMemberModal();
  closeM("m-member");
  loadMembers();
}
