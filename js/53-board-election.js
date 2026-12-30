/* ══════════ BOARD ELECTION — cumulative or regular voting, per company bylaws ══════════
   The method (تراكمي/عادي) is a company-wide setting (per its Articles of Association),
   editable right here; changing it doesn't touch votes already cast, only how future ones
   and the live tally are interpreted. Cumulative: each shareholder gets (shares × seats)
   votes total, freely allocated across candidates. Regular: a plain موافق/معارض/ممتنع per
   candidate, weighted by shares like every other AGM vote. */
let currentElectionCandidates = [];
const ELECTION_METHOD_HINTS = {
  "تراكمي": "تراكمي: كل مساهم يملك (أسهمه × عدد المقاعد) صوتًا، يوزّعها على المرشحين كيف يحب. هو الأصل في الانتخاب (اللائحة التنفيذية م14).",
  "عادي": "عادي: يصوّت المساهم موافق/معارض/ممتنع على كل مرشح لحاله. لا يجوز إلا إذا نص النظام الأساس عليه (اللائحة التنفيذية م14)."
};

async function loadElectionSection(meetingId){
  const methodSel = document.getElementById("agmView-election-method");
  const seatsInput = document.getElementById("agmView-election-seats");
  const hint = document.getElementById("agmView-electionMethodHint");
  if(!methodSel) return;

  const { data: company } = await sb.from("companies").select("board_election_method").eq("id", currentCompanyId).single();
  const method = company?.board_election_method || "عادي";
  methodSel.value = method;
  if(hint) hint.textContent = ELECTION_METHOD_HINTS[method];

  const { data: candidates } = await sb.from("board_election_candidates").select("*").eq("meeting_id", meetingId).order("id",{ascending:true});
  currentElectionCandidates = candidates || [];
  if(currentElectionCandidates.length && seatsInput) seatsInput.value = currentElectionCandidates[0].seats_available || 1;

  renderElectionCandidatesList();
  renderElectionResults(meetingId, method);
}

/* قرار لجنة الترشيحات على المرشح: قيد المراجعة / مقبول / مرفوض (بسبب موثّق) / بانتظار استكمال النواقص (بمهلة).
   المرفوض ومن بانتظار الاستكمال لا يظهران في اقتراع المساهمين. المرشحون الحاليون بلا قرار (null) يبقون كما هم في الاقتراع. */
const NOM_STATUSES = ["قيد المراجعة", "مقبول", "مرفوض", "بانتظار استكمال النواقص"];
const NOM_BADGE = { "قيد المراجعة": "info", "مقبول": "done", "مرفوض": "urgent", "بانتظار استكمال النواقص": "pending" };
function nomOnBallot(c){ return c.nomination_status !== "مرفوض" && c.nomination_status !== "بانتظار استكمال النواقص"; }
function nomOverdue(c){
  if(c.nomination_status !== "بانتظار استكمال النواقص" || !c.nomination_complete_by) return false;
  const t = new Date(); const today = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  return String(c.nomination_complete_by).slice(0, 10) < today;
}

function renderElectionCandidatesList(){
  const box = document.getElementById("agmView-candidates");
  if(!box) return;
  box.innerHTML = currentElectionCandidates.length
    ? currentElectionCandidates.map((c,i) => {
        const st = c.nomination_status;
        const detail = st === "مرفوض" ? `سبب الرفض: ${orgEsc(c.nomination_reason || "—")}`
          : st === "بانتظار استكمال النواقص" ? `النواقص: ${orgEsc(c.nomination_missing || "—")} — المهلة حتى ${orgEsc(String(c.nomination_complete_by || "—").slice(0,10))}${nomOverdue(c) ? ' <b style="color:var(--red)">(انتهت المهلة)</b>' : ""}`
          : (st === "مقبول" && c.nomination_reason ? orgEsc(c.nomination_reason) : "");
        return `<div class="topic-row" style="flex-wrap:wrap">
        <div class="topic-num">${i+1}</div>
        <div class="topic-text">${orgEsc(c.name)} ${st ? `<span class="badge ${NOM_BADGE[st] || "info"}" style="margin-right:6px">${orgEsc(st)}</span>` : ""}
          ${detail ? `<div style="font-size:11px;color:var(--gray3);margin-top:3px;font-weight:400">${detail}</div>` : ""}</div>
        <button class="btn-xs" onclick="openNominationDecision(${c.id})">قرار اللجنة</button>
        <button class="topic-del" onclick="deleteElectionCandidate(${c.id})"><span class="ico ico-trash" style="width:16px;height:16px"></span></button>
      </div>`; }).join("")
    : '<div style="font-size:11px;color:var(--gray3);padding:6px 0">لا يوجد مرشحون مضافون بعد.</div>';
}

function openNominationDecision(id){
  const c = currentElectionCandidates.find(x => x.id === id);
  if(!c) return;
  document.getElementById("nom-id").value = id;
  document.getElementById("nom-name").textContent = c.name;
  const sel = document.getElementById("nom-status");
  sel.innerHTML = NOM_STATUSES.map(s => `<option>${s}</option>`).join("");
  sel.value = c.nomination_status || "قيد المراجعة";
  document.getElementById("nom-reason").value = c.nomination_reason || "";
  document.getElementById("nom-missing").value = c.nomination_missing || "";
  document.getElementById("nom-date").value = c.nomination_complete_by ? String(c.nomination_complete_by).slice(0, 10) : "";
  const h = Array.isArray(c.nomination_history) ? c.nomination_history : [];
  document.getElementById("nom-history").innerHTML = h.length ? h.map(x => `<div style="font-size:11px;padding:3px 0;border-bottom:1px dashed #e3e8f0">${orgEsc(x.status)} — <span style="color:var(--gray3)">${orgEsc(x.by || "")} · ${orgEsc(String(x.at || "").slice(0, 10))}</span>${x.reason ? `<div style="white-space:pre-wrap;color:#4a5568">${orgEsc(x.reason)}</div>` : ""}</div>`).join("") : '<div style="font-size:11px;color:var(--gray3)">لا قرارات سابقة.</div>';
  nominationFormSync();
  openM("m-nomination");
}

function nominationFormSync(){
  const s = document.getElementById("nom-status").value;
  document.getElementById("nom-missing-row").style.display = s === "بانتظار استكمال النواقص" ? "block" : "none";
  document.getElementById("nom-reason-label").textContent = s === "مرفوض" ? "سبب الرفض (مطلوب ويُوثَّق)" : "ملاحظة اللجنة (اختيارية)";
}

async function saveNominationDecision(){
  const id = Number(document.getElementById("nom-id").value);
  const c = currentElectionCandidates.find(x => x.id === id);
  if(!c) return;
  const status = document.getElementById("nom-status").value;
  const reason = (document.getElementById("nom-reason").value || "").trim();
  const missing = (document.getElementById("nom-missing").value || "").trim();
  const by = (document.getElementById("nom-date").value || "").trim();
  if(status === "مرفوض" && !reason){ alert("اكتب سبب رفض المرشح؛ توثيق الأسباب مطلوب."); return; }
  if(status === "بانتظار استكمال النواقص"){
    if(!missing){ alert("اكتب النواقص المطلوب استكمالها."); return; }
    if(!by){ alert("حدّد مهلة الاستكمال."); return; }
  }
  const user = currentUserProfile ? (currentUserProfile.full_name || currentUserProfile.email) : "";
  const hist = (Array.isArray(c.nomination_history) ? c.nomination_history.slice() : []).concat([{ at: new Date().toISOString(), by: user, status, reason: status === "بانتظار استكمال النواقص" ? ("النواقص: " + missing + " — المهلة: " + by + (reason ? " — " + reason : "")) : reason }]);
  const patch = {
    nomination_status: status, nomination_reason: reason || null,
    nomination_missing: status === "بانتظار استكمال النواقص" ? missing : null,
    nomination_complete_by: status === "بانتظار استكمال النواقص" ? by : null,
    nomination_decided_by: user, nomination_decided_at: new Date().toISOString(), nomination_history: hist
  };
  const { error } = await sb.from("board_election_candidates").update(patch).eq("id", id);
  if(error){ alert("تعذّر حفظ القرار: " + error.message); return; }
  logActivity("قرار ترشيح", "مرشح لمجلس الإدارة", c.name, status + (reason ? " — " + reason : ""));
  closeM("m-nomination");
  loadElectionSection(currentAGMModalMeetingId);
}

async function saveElectionMethod(){
  const method = document.getElementById("agmView-election-method").value;
  if(method === "عادي" && !await uiConfirm("الأصل في انتخاب المجلس هو التصويت التراكمي، ولا يجوز التصويت العادي إلا إذا نص عليه النظام الأساس للشركة. هل ينص نظامكم الأساس على ذلك؟")){
    if(currentAGMModalMeetingId) loadElectionSection(currentAGMModalMeetingId); return;
  }
  await sb.from("companies").update({ board_election_method: method }).eq("id", currentCompanyId);
  const hint = document.getElementById("agmView-electionMethodHint");
  if(hint) hint.textContent = ELECTION_METHOD_HINTS[method];
  if(currentAGMModalMeetingId) renderElectionResults(currentAGMModalMeetingId, method);
}

async function saveElectionSeats(){
  if(!currentAGMModalMeetingId) return;
  const seats = Number(document.getElementById("agmView-election-seats").value) || 1;
  await sb.from("board_election_candidates").update({ seats_available: seats }).eq("meeting_id", currentAGMModalMeetingId);
  loadElectionSection(currentAGMModalMeetingId);
}

async function addElectionCandidate(){
  const input = document.getElementById("agmView-newcandidate");
  const name = input.value.trim();
  if(!name || !currentAGMModalMeetingId) return;
  const seats = Number(document.getElementById("agmView-election-seats").value) || 1;
  const { error } = await sb.from("board_election_candidates").insert([{
    meeting_id: currentAGMModalMeetingId, name, seats_available: seats, company_id: currentCompanyId
  }]);
  if(error){ alert("تعذّر إضافة المرشح: " + error.message); return; }
  input.value = "";
  loadElectionSection(currentAGMModalMeetingId);
}

async function deleteElectionCandidate(id){
  if(!await uiConfirm("حذف هذا المرشح؟ سيُحذف معه أي أصوات مسجّلة له.")) return;
  await sb.from("board_election_candidates").delete().eq("id", id);
  loadElectionSection(currentAGMModalMeetingId);
}

async function renderElectionResults(meetingId, method){
  const box = document.getElementById("agmView-electionResults");
  if(!box) return;
  if(!currentElectionCandidates || currentElectionCandidates.length === 0){ box.innerHTML = ""; return; }
  method = method || document.getElementById("agmView-election-method")?.value || "عادي";
  const seats = currentElectionCandidates[0]?.seats_available || 1;

  const candidateIds = currentElectionCandidates.map(c=>c.id);
  const { data: allVotes } = await sb.from("board_election_votes").select("*").in("candidate_id", candidateIds);

  const tallies = currentElectionCandidates.map(c => {
    const votes = (allVotes||[]).filter(v=>v.candidate_id===c.id);
    let score;
    if(method === "تراكمي"){
      score = votes.reduce((s,v)=> s + (Number(v.votes_allocated)||0), 0);
    } else {
      const yesShares = votes.filter(v=>v.vote==="موافق").reduce((s,v)=>s+(Number(v.shares_count)||0),0);
      const noShares = votes.filter(v=>v.vote==="معارض").reduce((s,v)=>s+(Number(v.shares_count)||0),0);
      score = yesShares - noShares;
    }
    return { ...c, score, voterCount: votes.length };
  }).sort((a,b) => b.score - a.score);

  box.innerHTML = `<div style="font-size:11.5px;font-weight:800;color:var(--dark);margin-bottom:8px"><span class="ico-i ico-dashboard"></span>النتائج الحية (أعلى ${seats} يفوزون)</div>` +
    tallies.map((c,i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:${i<seats?'#E8F8EF':'var(--offwhite)'};border-radius:8px;margin-bottom:6px">
      <span style="font-size:12px;font-weight:700;color:var(--dark)">${i+1}. ${orgEsc(c.name)} ${i<seats?'<span style="color:var(--green);font-weight:800"><span class="ico-i ico-check"></span>منتخب</span>':''}</span>
      <span style="font-size:11.5px;color:var(--gray3)">${method==="تراكمي" ? c.score.toLocaleString('ar-SA-u-ca-gregory')+" صوت" : c.score.toLocaleString('ar-SA-u-ca-gregory')+" صافي"} (${c.voterCount} صوّت)</span>
    </div>`).join("");
}

function isoToDatetimeLocal(iso){
  if(!iso) return "";
  const d = new Date(iso);
  const pad = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function saveAGMVotingDates(){
  if(!currentAGMModalMeetingId) return;
  const startRaw = document.getElementById("agmView-voting-start").value;
  const endRaw = document.getElementById("agmView-voting-end").value;
  const voting_start = startRaw ? new Date(startRaw).toISOString() : null;
  const voting_end = endRaw ? new Date(endRaw).toISOString() : null;
  const agm_type = document.getElementById("agmView-agm-type").value;
  const call_number = Number(document.getElementById("agmView-call-number").value);
  const { error } = await sb.from("meetings").update({ voting_start, voting_end, agm_type, call_number }).eq("id", currentAGMModalMeetingId);
  if(error){ alert("تعذّر حفظ المواعيد: " + error.message); return; }
  alert("تم حفظ المواعيد والنوع ✅");
  await loadMeetingsAll();
  renderAGMQuorumWidget(currentAGMModalMeetingId);
}

/* Determines the legally-required quorum % for this specific AGM sitting (ordinary/
   extraordinary × 1st/2nd/3rd call), per the Saudi Companies Law defaults — each
   configurable per company in case the Articles of Association set different thresholds. */
function getAGMQuorumThreshold(company, agmType, callNumber){
  if(agmType === "غير عادية"){
    if(callNumber===1) return Number(company.agm_extraordinary_quorum_1 ?? 50);
    if(callNumber===2) return Number(company.agm_extraordinary_quorum_2 ?? 25);
    return Number(company.agm_extraordinary_quorum_3 ?? 0);
  }
  if(callNumber===1) return Number(company.agm_ordinary_quorum_1 ?? 25);
  return Number(company.agm_ordinary_quorum_2 ?? 0);
}

/* Quorum panel — now driven by real check-in records (agm_attendance), not by who has
   cast a vote, since attendance and voting are two different facts: someone can attend
   and abstain from every topic, and still count toward quorum. */
async function renderAGMQuorumWidget(meetingId){
  const box = document.getElementById("agmView-quorum");
  if(!box) return;
  const [{ data: m }, { data: attendance }, { data: company }] = await Promise.all([
    sb.from("meetings").select("*").eq("id", meetingId).single(),
    sbAll(() => sb.from("agm_attendance").select("*").eq("meeting_id", meetingId).order("checked_in_at",{ascending:true})),
    sb.from("companies").select("*").eq("id", currentCompanyId).single()
  ]);
  if(!m || !company){ box.innerHTML = ""; return; }

  const rows = attendance || [];
  const totalShares = Number(company.total_shares) || 0;
  const { data: regRows } = await sbAll(() => sb.from("shareholders").select("shares_count").eq("company_id", currentCompanyId));
  const regSum = (regRows || []).reduce((t, r) => t + (Number(r.shares_count) || 0), 0);
  const mismatch = !totalShares ? "⚠️ إجمالي أسهم الشركة غير مُدخل، فلن يُحسب النصاب بشكل صحيح. أدخله من بيانات الشركة."
    : (regSum && regSum !== totalShares ? "⚠️ مجموع أسهم سجل المساهمين (" + regSum.toLocaleString("ar-SA-u-ca-gregory") + ") لا يساوي إجمالي أسهم الشركة (" + totalShares.toLocaleString("ar-SA-u-ca-gregory") + "). راجع أحدهما قبل الاعتماد على النصاب." : "");
  const attendingShares = rows.reduce((s,r) => s + (Number(r.shares_asalah)||0) + (Number(r.shares_wakala)||0), 0);
  const attendancePct = totalShares ? (attendingShares/totalShares)*100 : 0;
  const threshold = getAGMQuorumThreshold(company, m.agm_type||"عادية", m.call_number||1);
  const met = attendancePct >= threshold;

  box.innerHTML = (mismatch ? `<div style="background:#FDE8E8;color:var(--red);border-radius:10px;padding:10px 12px;font-size:12px;font-weight:700;margin-bottom:8px">${mismatch}</div>` : "") + `
    <div class="quorum-banner ${met?'ok':'pending'}">
      ${met?'✅':'⏳'} النصاب المطلوب ${threshold}% — الحضور الحالي ${attendancePct.toFixed(1)}% ${met?'(تحقق النصاب)':'(لم يتحقق بعد)'}
    </div>
    <div class="stat-mini-grid" style="margin-top:10px">
      <div class="stat-mini"><div class="stat-mini-num">${rows.length}</div><div class="stat-mini-label">مساهم حاضر</div></div>
      <div class="stat-mini"><div class="stat-mini-num">${attendingShares.toLocaleString('ar-SA-u-ca-gregory')}</div><div class="stat-mini-label">سهم ممثَّل</div></div>
    </div>`;
}

/* "معدل التصويت حتى الآن" — a live snapshot of how much of the capital has actually cast
   a vote so far, pulled fresh from the votes table every time this page opens (same data
   the voting page itself works from). Distinct from quorum/attendance above on purpose. */
async function renderAGMVotingRateWidget(meetingId){
  const box = document.getElementById("agmView-votingRate");
  if(!box) return;
  const [{ data: votes }, { data: company }] = await Promise.all([
    sbAll(() => sb.from("votes").select("shareholder_name,shares_count,id").eq("meeting_id", meetingId).not("shareholder_name","is",null)),
    sb.from("companies").select("total_shares").eq("id", currentCompanyId).single()
  ]);
  const totalShares = Number(company?.total_shares) || 0;
  const byShareholder = {};
  (votes||[]).forEach(v => {
    const key = v.shareholder_name;
    if(!byShareholder[key] || v.id >= byShareholder[key].lastId){
      byShareholder[key] = { shares: Number(v.shares_count)||0, lastId: v.id };
    }
  });
  const voterCount = Object.keys(byShareholder).length;
  const votedShares = Object.values(byShareholder).reduce((s,x)=>s+x.shares,0);
  const votedPct = totalShares ? (votedShares/totalShares*100) : 0;

  box.innerHTML = `<div class="stat-mini-grid">
      <div class="stat-mini"><div class="stat-mini-num">${voterCount}</div><div class="stat-mini-label">مساهم صوّت حتى الآن</div></div>
      <div class="stat-mini"><div class="stat-mini-num">${votedPct.toFixed(1)}%</div><div class="stat-mini-label">من رأس المال صوّت</div></div>
    </div>`;
}

function goToAGMVoting(){
  if(!currentAGMModalMeetingId) return;
  currentVotingMeetingId = currentAGMModalMeetingId;
  closeM("m-agm-view");
  go('voting');
}

// Calls the "create-teams-meeting" Edge Function to auto-generate a real Teams join link —
// works the moment that function is deployed with valid Teams credentials, no platform code
// changes needed later. Until then, it fails gracefully with a clear status message.
/* يولّد رابط اجتماع حوكم بصمت ويعيده (أو null عند الفشل) — لإنشاء الرابط تلقائيًا بلا ضغط زر. */
async function __jitsiCreateUrl(){
  try{
    const { data:{ session } } = await sb.auth.getSession();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/jitsi-meeting`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (session ? session.access_token : ""), apikey: SUPABASE_KEY },
      body: JSON.stringify({ action: "create", company_id: currentCompanyId })
    });
    const data = await res.json();
    return (res.ok && data.joinUrl) ? data.joinUrl : null;
  }catch(e){ return null; }
}
/* اجتماع بلا رابط: مدير النظام يولّد الرابط ويُحفظ على الاجتماع فيظهر زر الانضمام للجميع. */
async function generateLinkForMeeting(meetingId){
  const url = await __jitsiCreateUrl();
  if(!url){ alert("⚠️ تعذّر توليد الرابط الآن. حاول بعد قليل أو أضف رابطًا يدويًا."); return; }
  const { error } = await sb.from("meetings").update({ meeting_link: url }).eq("id", meetingId);
  if(error){ alert("تعذّر حفظ الرابط: " + error.message); return; }
  uiToast("تم توليد رابط الاجتماع ✅");
  if(typeof openMeetingDetailModal === "function") openMeetingDetailModal(meetingId);
}
async function __genJitsiLink(inputId, dateId){
  if(!document.getElementById(dateId).value){ alert("حدد تاريخ الاجتماع أولًا قبل توليد الرابط"); return; }
  try{
    const { data:{ session } } = await sb.auth.getSession();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/jitsi-meeting`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (session ? session.access_token : ""), apikey: SUPABASE_KEY },
      body: JSON.stringify({ action: "create", company_id: currentCompanyId })
    });
    const data = await res.json();
    if(!res.ok || !data.joinUrl){
      alert("⚠️ توليد الرابط التلقائي غير مفعّل بعد — اكتب الرابط يدويًا مؤقتًا.");
      return;
    }
    document.getElementById(inputId).value = data.joinUrl;
    alert("تم توليد رابط الاجتماع تلقائيًا ✅");
  }catch(e){
    alert("⚠️ توليد الرابط التلقائي غير مفعّل بعد — اكتب الرابط يدويًا مؤقتًا.");
  }
}
// اسم الدالتين باقٍ كما هو لأن الأزرار تستدعيهما (تعمل الآن عبر Jitsi لا Teams)
async function generateTeamsMeetingLink(){ return __genJitsiLink("mt-link","mt-date"); }
async function generateTeamsMeetingLinkForRequest(){ return __genJitsiLink("mtr-link","mtr-date"); }

// Shows the committee picker on the request form when "اجتماع لجنة" is chosen — mirrors
// toggleVotingDatesFields()'s committee-field logic for the direct-creation form.
async function toggleRequestCommitteeField(){
  const type = document.getElementById("mtr-type").value;
  const field = document.getElementById("mtr-committee-field");
  if(!field) return;
  field.style.display = (type === "اجتماع لجنة") ? "block" : "none";
  if(type === "اجتماع لجنة"){
    const sel = document.getElementById("mtr-committee-id");
    const { data } = await sb.from("committees").select("*").eq("company_id", currentCompanyId).order("id",{ascending:true});
    sel.innerHTML = '<option value="">— اختر اللجنة —</option>' + (data||[]).map(c => `<option value="${c.id}">${orgEsc(c.committee_name)}</option>`).join("");
  }
}

async function toggleVotingDatesFields(){
  const type = document.getElementById("mt-type").value;
  const box = document.getElementById("mt-voting-dates");
  if(box) box.style.display = (type === "الجمعية العامة") ? "block" : "none";
  if(type !== "الجمعية العامة"){
    document.getElementById("mt-is-listed-agm").checked = false;
  }
  toggleListedAgmMode();

  const committeeField = document.getElementById("mt-committee-field");
  if(committeeField){
    committeeField.style.display = (type === "اجتماع لجنة") ? "block" : "none";
    if(type === "اجتماع لجنة"){
      const sel = document.getElementById("mt-committee-id");
      const { data } = await sb.from("committees").select("*").eq("company_id", currentCompanyId).order("id",{ascending:true});
      sel.innerHTML = '<option value="">— اختر اللجنة —</option>' + (data||[]).map(c => `<option value="${c.id}">${orgEsc(c.committee_name)}</option>`).join("");
    }
  }
}

// A listed company's AGM votes through Tadawul, not our own voting system — hide the internal
// voting-window fields entirely in that case, since opening/closing an internal vote here would
// be meaningless (and potentially confusing) for a meeting whose real vote happens elsewhere.
function toggleListedAgmMode(){
  const isListed = document.getElementById("mt-is-listed-agm").checked;
  const votingStartField = document.getElementById("mt-voting-start").closest(".fg");
  const votingEndField = document.getElementById("mt-voting-end").closest(".fg");
  if(votingStartField) votingStartField.style.display = isListed ? "none" : "block";
  if(votingEndField) votingEndField.style.display = isListed ? "none" : "block";
}
