/* ══════════ DECISION TRACKING (متابعة القرارات) ══════════
   Decisions themselves are still recorded exactly as before, inside each meeting — this page
   never creates a decision, it only adds accountability on top of ones that already exist:
   who owns getting it done, by when, and whether that's actually happening. Overdue ones feed
   the dashboard's proactive alerts, and completion becomes one more automatic input to
   performance evaluation — nobody has to remember to chase this by hand. */
let decisionTrackingCache = [];
let decisionTrackingPeople = [];

function canManageDecisions(){
  const role = getCurrentRole();
  return role === "مدير النظام" || role === "سكرتير المجلس";
}

function computeDecisionStatus(d){
  if(d.status === "منجز") return "منجز";
  if(d.target_date && new Date(d.target_date) < new Date(new Date().toDateString())) return "متأخر";
  return d.status || "لم يبدأ";
}

/* ══════════ SIMPLE DECISIONS (single-manager / single-owner LLC) ══════════
   Deliberately minimal: a decision is text + a date + an optional signature, with none of the
   meeting/quorum/voting machinery — because for exactly one decision-maker, that machinery has
   no one to coordinate with in the first place. */
let simpleDecisionsCache = { manager: [], owner: [] };

async function loadSimpleDecisions(context){
  const { data } = await sb.from("simple_decisions").select("*").eq("company_id", currentCompanyId).eq("context", context).order("decision_date",{ascending:false});
  simpleDecisionsCache[context] = data || [];
  if(context === "manager"){
    const list = simpleDecisionsCache.manager;
    const statsBox = document.getElementById("managerDecisionsStats");
    if(statsBox){
      const total = list.length;
      const done = list.filter(d => computeSimpleDecisionStatus(d) === "منجز").length;
      const overdue = list.filter(d => computeSimpleDecisionStatus(d) === "متأخر").length;
      statsBox.innerHTML = `
        <div class="kpi blue"><div class="kpi-label">إجمالي القرارات</div><div class="kpi-val">${total}</div></div>
        <div class="kpi green"><div class="kpi-label">منجزة</div><div class="kpi-val">${done}</div></div>
        <div class="kpi red"><div class="kpi-label">متأخرة</div><div class="kpi-val">${overdue}</div></div>`;
    }
  }
  renderSimpleDecisionsList(context);
}

function computeSimpleDecisionStatus(d){
  if(d.status === "منجز") return "منجز";
  if(d.target_date && new Date(d.target_date) < new Date(new Date().toDateString())) return "متأخر";
  return d.status || "لم يبدأ";
}

function renderSimpleDecisionsList(context){
  const box = document.getElementById(context === "manager" ? "managerDecisionsList" : "ownerDecisionsList");
  if(!box) return;
  const list = simpleDecisionsCache[context];
  if(!list.length){ box.innerHTML = '<div class="empty-cell" style="display:block;padding:34px 14px">لا توجد قرارات موثَّقة بعد.' + emptyActionBtn("+ توثيق أول قرار", "openSimpleDecisionModal('" + context + "')") + '</div>'; return; }

  const statusColors = { "لم يبدأ": ["#F1F1F1","var(--gray3)"], "قيد التنفيذ": ["#FEF3E2","var(--gold)"], "منجز": ["#E8F8EF","var(--green)"], "متأخر": ["#FBEAEA","var(--red)"] };

  box.innerHTML = list.map(d => {
    const showTracking = context === "manager";
    const actualStatus = showTracking ? computeSimpleDecisionStatus(d) : null;
    const [bg,fg] = actualStatus ? (statusColors[actualStatus]||statusColors["لم يبدأ"]) : [null,null];
    const stCls = {"لم يبدأ":"st-new","قيد التنفيذ":"st-prog","منجز":"st-done","متأخر":"st-late"}[actualStatus]||"st-new";
    return `<div class="card dcard">
      <div class="dcard-top">
        <div class="dcard-title">${orgEsc(d.decision_text)}</div>
        <div style="display:flex;gap:6px;flex-shrink:0;flex-wrap:wrap">
          ${showTracking ? `<span class="dpill ${stCls}">${actualStatus}</span>` : ""}
          ${d.signed_at ? '<span class="dpill st-done"><span class="ico-i ico-check"></span>موقَّع</span>' : '<span class="dpill st-new">غير موقَّع</span>'}
        </div>
      </div>
      <div class="dcard-meta">
        <span><span class="ico-i ico-calendar"></span><small>التاريخ</small> <b>${orgEsc(d.decision_date)}</b></span>
        ${showTracking && d.target_date ? `<span><span class="ico-i ico-clock"></span><small>الموعد المستهدف</small> <b>${orgEsc(d.target_date)}</b></span>` : ""}
        ${d.signed_at ? `<span><span class="ico-i ico-user"></span><small>وقّعه</small> <b>${orgEsc(d.signed_by_name||'')}</b> — ${new Date(d.signed_at).toLocaleDateString('ar-SA-u-ca-gregory')}</span>` : ""}
      </div>
      ${d.signed_at && d.signature_image ? `<img src="${hwkmSafeUrl(d.signature_image)}" style="height:44px;align-self:flex-start"/>` : ""}
      <div class="dcard-actions">
        ${d.signed_at ? "" : `<button class="btn-xs gold" onclick="openSimpleDecisionSignModal(${d.id})"><span class="ico-i ico-signature"></span>توقيع القرار</button>`}
        ${showTracking && actualStatus !== "منجز" ? `
          <button class="btn-xs sec" onclick="updateSimpleDecisionStatus(${d.id},'قيد التنفيذ')">قيد التنفيذ</button>
          <button class="btn-xs sec dok" onclick="updateSimpleDecisionStatus(${d.id},'منجز')"><span class="ico-i ico-check"></span>تحديد كمنجز</button>` : ""}
      </div>
  </div>`;
  }).join("");
}

async function updateSimpleDecisionStatus(id, newStatus){
  const { error } = await sb.from("simple_decisions").update({ status: newStatus }).eq("id", id);
  if(error){ alert("تعذّر التحديث: " + error.message); return; }
  loadSimpleDecisions("manager");
}

function openSimpleDecisionModal(context){
  document.getElementById("sd-context").value = context;
  document.getElementById("sd-text").value = "";
  document.getElementById("sd-date").value = new Date().toISOString().slice(0,10);
  document.getElementById("sd-target-date").value = "";
  document.getElementById("sd-target-date-row").style.display = context === "manager" ? "block" : "none";
  document.getElementById("sd-title").innerHTML = `<span class="ico-i ico-signature"></span>توثيق قرار ${context==='manager'?'مدير':'مالك'} جديد`;
  openM("m-simple-decision");
}

async function saveSimpleDecision(){
  const context = document.getElementById("sd-context").value;
  const decision_text = document.getElementById("sd-text").value.trim();
  const decision_date = document.getElementById("sd-date").value;
  const target_date = context === "manager" ? (document.getElementById("sd-target-date").value || null) : null;
  if(!decision_text){ alert("الرجاء كتابة نص القرار"); return; }
  const payload = { company_id: currentCompanyId, context, decision_text, decision_date };
  if(context === "manager"){ payload.target_date = target_date; payload.status = "لم يبدأ"; }
  const { error } = await sb.from("simple_decisions").insert([payload]);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  closeM("m-simple-decision");
  loadSimpleDecisions(context);
}

let simpleDecisionSigContext = null, simpleDecisionSigCtx = null, simpleDecisionSigDrawing = false;

function openSimpleDecisionSignModal(decisionId){
  const context = document.getElementById("p-managerdecisions").classList.contains("active") ? "manager" : "owner";
  simpleDecisionSigContext = context;
  const d = simpleDecisionsCache[context].find(x => x.id === decisionId);
  if(!d) return;
  document.getElementById("sds-decision-id").value = decisionId;
  document.getElementById("sds-decision-text").textContent = d.decision_text;
  document.getElementById("sds-name").value = currentUserProfile ? (currentUserProfile.full_name||"") : "";
  openM("m-simple-decision-sign");
  setTimeout(initSimpleDecisionSigPad, 50);
}

function initSimpleDecisionSigPad(){
  const canvas = document.getElementById("simpleDecisionSigCanvas");
  if(!canvas) return;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width; canvas.height = rect.height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle = "#0D2447"; ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
  simpleDecisionSigCtx = ctx;
  const getPos = (e) => { const r = canvas.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return { x: p.clientX - r.left, y: p.clientY - r.top }; };
  const start = (e) => { e.preventDefault(); simpleDecisionSigDrawing = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
  const move = (e) => { if(!simpleDecisionSigDrawing) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
  const end = () => { simpleDecisionSigDrawing = false; };
  canvas.onmousedown = start; canvas.onmousemove = move; canvas.onmouseup = end; canvas.onmouseleave = end;
  canvas.ontouchstart = start; canvas.ontouchmove = move; canvas.ontouchend = end;
  applyLockedSignature("simpleDecisionSigCanvas");
}

function clearSimpleDecisionSigPad(){
  if(!simpleDecisionSigCtx) return;
  const canvas = document.getElementById("simpleDecisionSigCanvas");
  simpleDecisionSigCtx.clearRect(0,0,canvas.width,canvas.height);
}

function isSimpleDecisionSigPadEmpty(){
  const canvas = document.getElementById("simpleDecisionSigCanvas");
  if(!canvas) return true;
  const ctx = canvas.getContext("2d");
  const data = ctx.getImageData(0,0,canvas.width,canvas.height).data;
  for(let i=3; i<data.length; i+=4){ if(data[i] !== 0) return false; }
  return true;
}

async function confirmSimpleDecisionSignature(){
  if(isSimpleDecisionSigPadEmpty()){ alert("الرجاء رسم التوقيع أولًا"); return; }
  const id = Number(document.getElementById("sds-decision-id").value);
  const signed_by_name = document.getElementById("sds-name").value.trim();
  if(!signed_by_name){ alert("الرجاء إدخال الاسم"); return; }
  if(!(await lockFirstSignature("simpleDecisionSigCanvas"))) return;
  const canvas = document.getElementById("simpleDecisionSigCanvas");
  const signature_image = canvas.toDataURL("image/png");
  const { error } = await sb.from("simple_decisions").update({ signed_by_name, signature_image, signed_at: new Date().toISOString() }).eq("id", id);
  if(error){ alert("تعذّر حفظ التوقيع: " + error.message); return; }
  closeM("m-simple-decision-sign");
  loadSimpleDecisions(simpleDecisionSigContext);
}

/* معلومات الوقت للقرار: الأيام المتبقية ونسبة الوقت المنقضي (من تاريخ الاجتماع أو إنشاء القرار إلى الموعد) */
function stClsKey(st){ return ({"لم يبدأ":"new","قيد التنفيذ":"prog","منجز":"done","متأخر":"late"})[st]||"new"; }
function toggleDecisionActions(btn){
  const card = btn.closest(".dcard"); if(!card) return;
  const open = card.classList.toggle("dt-open");
  const t = card.querySelector(".dt-toggle"); if(t) t.textContent = open ? "›" : "‹";
}
function decisionTimeInfo(d){
  if(!d.target_date) return null;
  const DAY = 86400000;
  const today = new Date(new Date().toDateString());
  const target = new Date(d.target_date);
  if(isNaN(target)) return null;
  const startSrc = (d._meeting && d._meeting.meeting_date) || d.created_at;
  let start = startSrc ? new Date(new Date(startSrc).toDateString()) : today;
  if(isNaN(start) || start > target) start = today < target ? today : target;
  const left = Math.round((target - today) / DAY);
  const total = Math.max(1, Math.round((target - start) / DAY));
  const elapsed = Math.round((today - start) / DAY);
  const pct = Math.max(0, Math.min(100, Math.round(elapsed / total * 100)));
  return { left, total, elapsed, pct };
}

async function loadDecisionTracking(){
  const [{ data: decisions }, { data: meetings }, people] = await Promise.all([
    sb.from("board_decisions").select("*").eq("company_id", currentCompanyId).order("id",{ascending:false}),
    sb.from("meetings").select("id,title,meeting_date,meeting_type").eq("company_id", currentCompanyId),
    getEvaluableBoardMembers()
  ]);
  decisionTrackingPeople = people.slice();
  try {
    const { data: bm } = await sb.from("board_members").select("name,claimed_by_email").eq("company_id", currentCompanyId);
    (bm||[]).forEach(m => { const em = m.claimed_by_email; if(em && !decisionTrackingPeople.some(p => p.email === em)) decisionTrackingPeople.push({ name: m.name, email: em }); });
  } catch(e){}
  const meetingById = {}; (meetings||[]).forEach(m => { meetingById[m.id] = m; });
  decisionTrackingCache = (decisions||[]).map(d => ({ ...d, _meeting: meetingById[d.meeting_id] }));

  const respFilter = document.getElementById("dt-responsible-filter");
  if(respFilter){
    const current = respFilter.value;
    respFilter.innerHTML = '<option value="">كل المسؤولين</option>' + decisionTrackingPeople.map(p => `<option value="${orgEsc(p.email)}">${orgEsc(p.name)}</option>`).join("");
    respFilter.value = current;
  }

  const total = decisionTrackingCache.length;
  const completed = decisionTrackingCache.filter(d => computeDecisionStatus(d) === "منجز").length;
  const overdue = decisionTrackingCache.filter(d => computeDecisionStatus(d) === "متأخر").length;
  const rate = total ? Math.round(completed/total*100) : 0;
  const statsGrid = document.getElementById("dtStatsGrid");
  if(statsGrid){
    const inProg = decisionTrackingCache.filter(d => computeDecisionStatus(d) === "قيد التنفيذ").length;
    const soon = decisionTrackingCache.filter(d => { const st = computeDecisionStatus(d); if(st === "منجز" || st === "متأخر") return false; const t = decisionTimeInfo(d); return t && t.left >= 0 && t.left <= 7; }).length;
    statsGrid.innerHTML = `
      <div class="kpi blue"><div class="kpi-label">إجمالي القرارات</div><div class="kpi-val">${total}</div></div>
      <div class="kpi green"><div class="kpi-label">منجزة</div><div class="kpi-val">${completed}</div></div>
      <div class="kpi blue"><div class="kpi-label">قيد التنفيذ</div><div class="kpi-val">${inProg}</div></div>
      <div class="kpi red"><div class="kpi-label">متأخرة</div><div class="kpi-val">${overdue}</div></div>
      <div class="kpi gold"><div class="kpi-label">تستحق خلال 7 أيام</div><div class="kpi-val">${soon}</div></div>
      <div class="kpi gold"><div class="kpi-label">نسبة الإنجاز</div><div class="kpi-val">${rate}%</div><div class="dt-bar"><i style="width:${rate}%"></i></div></div>`;
  }

  const navBadge = document.getElementById("decisionOverdueBadge");
  if(navBadge){ navBadge.style.display = overdue > 0 ? "inline-flex" : "none"; navBadge.textContent = overdue; }

  dtFillMeetingFilter();
  renderDecisionTrackingList();
}

function dtMeetingLabel(m){ return m ? ((m.title || m.meeting_type || "اجتماع") + (m.meeting_date ? " — " + m.meeting_date : "")) : "قرارات بدون اجتماع"; }
function dtFilteredDecisions(){
  const statusFilter = document.getElementById("dt-status-filter")?.value || "";
  const respFilterVal = document.getElementById("dt-responsible-filter")?.value || "";
  const meetingFilter = document.getElementById("dt-meeting-filter")?.value || "";
  const q = (document.getElementById("dt-search")?.value || "").trim().toLowerCase();
  return (decisionTrackingCache || []).filter(d => {
    if(statusFilter && computeDecisionStatus(d) !== statusFilter) return false;
    if(respFilterVal && d.responsible_email !== respFilterVal) return false;
    if(meetingFilter && String(d.meeting_id || "none") !== meetingFilter) return false;
    if(q && !((d.decision_text || "") + " " + dtMeetingLabel(d._meeting)).toLowerCase().includes(q)) return false;
    return true;
  });
}
function dtFillMeetingFilter(){
  const sel = document.getElementById("dt-meeting-filter"); if(!sel) return;
  const cur = sel.value;
  const seen = new Map();
  (decisionTrackingCache || []).forEach(d => { const k = String(d.meeting_id || "none"); if(!seen.has(k)) seen.set(k, d._meeting); });
  const items = [...seen.entries()].sort((a,b) => String(b[1]?.meeting_date||"").localeCompare(String(a[1]?.meeting_date||"")));
  sel.innerHTML = '<option value="">كل الاجتماعات</option>' + items.map(([k,m]) => `<option value="${k}">${orgEsc(dtMeetingLabel(m))}</option>`).join("");
  sel.value = [...seen.keys()].includes(cur) ? cur : "";
}
function renderDecisionTrackingList(){
  const box = document.getElementById("decisionTrackingList");
  if(!box) return;
  const filtered = dtFilteredDecisions();

  if(filtered.length === 0){
    box.innerHTML = '<div style="text-align:center;color:var(--gray3);font-size:12px;padding:20px">لا توجد قرارات مطابقة.</div>';
    return;
  }

  const rank = d => { const st = computeDecisionStatus(d); return st === "متأخر" ? 0 : st === "منجز" ? 3 : (d.target_date ? 1 : 2); };
  filtered.sort((a,b) => rank(a) - rank(b) || String(a.target_date||"9999").localeCompare(String(b.target_date||"9999")));
  const canManage = canManageDecisions();
  const cardHtml = d => {
    const actualStatus = computeDecisionStatus(d);
    const statusColors = { "لم يبدأ": ["#F1F1F1","var(--gray3)"], "قيد التنفيذ": ["#FEF3E2","var(--gold)"], "منجز": ["#E8F8EF","var(--green)"], "متأخر": ["#FBEAEA","var(--red)"] };
    const [bg,fg] = statusColors[actualStatus] || statusColors["لم يبدأ"];
    const meetingLabel = d._meeting ? `${orgEsc(d._meeting.meeting_type||"اجتماع")} — ${orgEsc(d._meeting.meeting_date||"")}` : "—";
    const isResponsible = currentUserProfile && d.responsible_email === currentUserProfile.email;

    const stCls = {"لم يبدأ":"st-new","قيد التنفيذ":"st-prog","منجز":"st-done","متأخر":"st-late"}[actualStatus]||"st-new";
    const who = orgEsc(d.responsible_email ? (decisionTrackingPeople.find(p=>p.email===d.responsible_email)?.name || d.responsible_email) : "لم يُحدَّد بعد");
    const t = decisionTimeInfo(d);
    let timeHtml = "";
    if(actualStatus === "منجز"){
      const doneAt = d.completed_at ? String(d.completed_at).slice(0,10) : "";
      timeHtml = `<div class="dt-time done"><div class="dt-time-top"><b>✓ تم الإنجاز</b><span>${doneAt ? "بتاريخ " + orgEsc(doneAt) : ""}</span></div><div class="dt-track"><i style="width:100%"></i></div></div>`;
    } else if(t){
      const cls = t.left < 0 ? "late" : (t.left <= 7 ? "soon" : "ok");
      const label = t.left < 0 ? `متأخر ${Math.abs(t.left)} ${Math.abs(t.left)===1?"يوم":"أيام"}` : (t.left === 0 ? "ينتهي اليوم" : (t.left === 1 ? "متبقٍّ يوم واحد" : `متبقٍّ ${t.left} ${t.left<=10?"أيام":"يوماً"}`));
      const w = t.left < 0 ? 100 : t.pct;
      timeHtml = `<div class="dt-time ${cls}"><div class="dt-time-top"><b>${label}</b><span>${t.left < 0 ? "انتهى الموعد المحدد" : "مضى " + t.elapsed + " من " + t.total + " يوماً"}</span></div><div class="dt-track"><i style="width:${w}%"></i></div></div>`;
    } else {
      timeHtml = `<div class="dt-time none"><div class="dt-time-top"><b>لم يُحدَّد موعد التنفيذ</b></div></div>`;
    }
    const dbStatus = d.status || "لم يبدأ";
    const canAct = (canManage || isResponsible) && actualStatus !== "منجز";
    const actions = [];
    if(canAct) actions.push(`<button class="btn-xs dt-primary" onclick="updateDecisionStatus(${d.id},'منجز')"><span class="ico-i ico-check"></span>تحديد كمنجز</button>`);
    if(canAct && dbStatus === "لم يبدأ") actions.push(`<button class="btn-xs sec" onclick="updateDecisionStatus(${d.id},'قيد التنفيذ')">بدء التنفيذ</button>`);
    if(canManage && actualStatus !== "منجز") actions.push(`<button class="btn-xs sec" onclick="openDecisionAssignModal(${d.id})"><span class="ico-i ico-edit"></span>${actualStatus === "متأخر" ? "تمديد الموعد / تغيير المسؤول" : "تعديل المسؤول والموعد"}</button>`);
    actions.push(`<button class="btn-xs sec dt-link" onclick="openGovLinkPicker('decision',${d.id})" title="ربط القرار بعنصر آخر في الحوكمة">🔗 ربط</button>`);
    return `<div class="card dcard dcard-${stClsKey(actualStatus)}">
        <div class="dcard-top">
          <div class="dcard-title">${orgEsc(d.decision_text||"")}</div>
          <span class="dpill ${stCls}">${actualStatus}</span>
          <button class="dt-toggle" title="إظهار / إخفاء الإجراءات" onclick="toggleDecisionActions(this)">‹</button>
        </div>
        <div class="dcard-meta">
          <span><span class="ico-i ico-user"></span><small>المسؤول</small> <b>${who}</b></span>
          <span><span class="ico-i ico-calendar"></span><small>الموعد</small> <b>${orgEsc(d.target_date || "غير محدَّد")}</b></span>
        </div>
        ${timeHtml}
        ${d.progress_note ? `<div class="dcard-note"><small>آخر ملاحظة:</small> ${orgEsc(d.progress_note)}</div>` : ""}
        <div class="dt-side"><div class="dt-side-title">الإجراءات<button class="dt-close" onclick="toggleDecisionActions(this)" title="إغلاق">×</button></div>${actions.join("")}</div>
        <div class="glinks" id="glk-decision-${d.id}" data-glinks="decision:${d.id}"></div>
    </div>`;
  };
  const groups = new Map();
  filtered.forEach(d => { const k = String(d.meeting_id || "none"); if(!groups.has(k)) groups.set(k, []); groups.get(k).push(d); });
  const ordered = [...groups.entries()].sort((a,b) => String(b[1][0]._meeting?.meeting_date||"").localeCompare(String(a[1][0]._meeting?.meeting_date||"")));
  box.innerHTML = ordered.map(([k, list]) => {
    const m = list[0]._meeting;
    const late = list.filter(x => computeDecisionStatus(x) === "متأخر").length;
    const done = list.filter(x => computeDecisionStatus(x) === "منجز").length;
    return `<section class="dt-group">
      <div class="dt-group-head" onclick="this.parentElement.classList.toggle('collapsed')">
        <div class="dt-group-title"><span class="ico-i ico-calendar"></span><b>${orgEsc(m ? (m.title || m.meeting_type || "اجتماع") : "قرارات بدون اجتماع")}</b>${m && m.meeting_date ? `<span class="dt-group-date">${orgEsc(m.meeting_date)}</span>` : ""}</div>
        <div class="dt-group-stats"><span>${list.length} ${list.length===1?"قرار":"قرارات"}</span><span class="ok">${done} منجز</span>${late ? `<span class="bad">${late} متأخر</span>` : ""}<i class="dt-chev">⌄</i></div>
      </div>
      <div class="dt-grid">${list.map(cardHtml).join("")}</div>
    </section>`;
  }).join("");
  filtered.forEach(d => renderGovLinks(`glk-decision-${d.id}`, "decision", d.id));
}

async function openDecisionAssignModal(decisionId){
  const d = decisionTrackingCache.find(x => x.id === decisionId);
  if(!d) return;
  document.getElementById("da-decision-id").value = decisionId;
  document.getElementById("da-decision-text").textContent = d.decision_text||"";
  document.getElementById("da-target-date").value = d.target_date||"";

  const people = await getEvaluableBoardMembers();
  const sel = document.getElementById("da-responsible");
  sel.innerHTML = '<option value="">— اختر —</option>' + people.map(p => `<option value="${orgEsc(p.email)}" ${p.email===d.responsible_email?'selected':''}>${orgEsc(p.name)}</option>`).join("");
  openM("m-decision-assign");
}

async function saveDecisionAssignment(){
  const id = Number(document.getElementById("da-decision-id").value);
  const responsible_email = document.getElementById("da-responsible").value || null;
  const target_date = document.getElementById("da-target-date").value || null;
  const { error } = await sb.from("board_decisions").update({ responsible_email, target_date }).eq("id", id);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  closeM("m-decision-assign");
  loadDecisionTracking();
}

async function updateDecisionStatus(id, newStatus){
  const payload = { status: newStatus };
  if(newStatus === "منجز") payload.completed_at = new Date().toISOString();
  const { error } = await sb.from("board_decisions").update(payload).eq("id", id);
  if(error){ alert("تعذّر التحديث: " + error.message); return; }
  loadDecisionTracking();
}


/* تقرير PDF لمتابعة القرارات: يحترم الفلاتر المختارة في الصفحة (الحالة والمسؤول) */
function exportDecisionTrackingPDF(){
  const statusFilter = document.getElementById("dt-status-filter")?.value || "";
  const respFilterVal = document.getElementById("dt-responsible-filter")?.value || "";
  const list = dtFilteredDecisions();
  if(!list.length){ alert("لا توجد قرارات مطابقة للطباعة."); return; }
  const w = openPrintWindow();
  if(!w){ alert("المتصفح منع فتح نافذة التقرير — اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة."); return; }
  const total = (decisionTrackingCache || []).length;
  const completed = (decisionTrackingCache || []).filter(d => computeDecisionStatus(d) === "منجز").length;
  const overdue = (decisionTrackingCache || []).filter(d => computeDecisionStatus(d) === "متأخر").length;
  const rate = total ? Math.round(completed / total * 100) : 0;
  const companyName = document.getElementById("reportCompanyName1")?.textContent || (document.getElementById("companySwitcher")?.selectedOptions[0]?.textContent) || "الشركة";
  const badge = st => hwkmDocBadge(orgEsc(st), st === "منجز" ? "ok" : (st === "متأخر" ? "no" : "wait"));
  const rows = list.map((d, i) => {
    const who = d.responsible_email ? (decisionTrackingPeople.find(p => p.email === d.responsible_email)?.name || d.responsible_email) : "غير محدَّد";
    const src = d._meeting ? `${d._meeting.meeting_type || "اجتماع"} — ${d._meeting.meeting_date || ""}` : "—";
    return [String(i + 1), orgEsc(d.decision_text || ""), orgEsc(src), orgEsc(who), orgEsc(d.target_date || "غير محدَّد"), badge(computeDecisionStatus(d))];
  });
  const filterNote = [statusFilter ? "الحالة: " + statusFilter : "", respFilterVal ? "المسؤول: " + (decisionTrackingPeople.find(p => p.email === respFilterVal)?.name || respFilterVal) : ""].filter(Boolean).join(" · ");
  w.document.open();
  w.document.write(hwkmDocPage({
    autoPrint: true,
    title: "تقرير متابعة القرارات",
    company: orgEsc(companyName),
    kind: "متابعة تنفيذ قرارات المجلس",
    dateText: new Date().toLocaleDateString("ar-SA-u-ca-gregory"),
    meta: [["إجمالي القرارات", String(total)], ["المنجزة", String(completed)], ["المتأخرة", String(overdue)], ["نسبة الإنجاز", rate + "%"], ["عدد القرارات في هذا التقرير", String(list.length)], ["الفلتر", orgEsc(filterNote || "كل القرارات")]],
    body: hwkmDocSection("القرارات", hwkmDocTable(["#", "القرار", "مصدر القرار", "المسؤول", "الموعد", "الحالة"], rows, { center: [0, 4, 5] }))
  }));
  w.document.close();
}


/* ══════════ التقرير السنوي لقرارات المجلس — موقّع من كل الأعضاء ══════════
   تقرير نهاية السنة الذي يعرضه السكرتير على المجلس: ملخص الإنجاز، والقرارات مرتّبة حسب
   اجتماعاتها، ثم خانة توقيع لكل عضو نشط وأمين السر. مصمَّم للطباعة: الجداول وخانات
   التوقيع لا تنقسم بين صفحتين. */
function decisionYearOf(d){
  const src = (d._meeting && d._meeting.meeting_date) || d.target_date || d.created_at || "";
  return String(src).slice(0, 4);
}

async function exportAnnualDecisionsReport(){
  const all = decisionTrackingCache || [];
  if(!all.length){ alert("لا توجد قرارات مسجّلة بعد."); return; }
  const years = [...new Set(all.map(decisionYearOf).filter(Boolean))].sort().reverse();
  const defYear = years[0] || String(new Date().getFullYear());
  const year = await uiPrompt("سنة التقرير:\n(السنوات المتاحة: " + years.join("، ") + ")", defYear);
  if(year === null) return;
  const y = String(year).trim();
  const list = all.filter(d => decisionYearOf(d) === y);
  if(!list.length){ alert("لا توجد قرارات في سنة " + y + "."); return; }

  const { data: members } = await sb.from("board_members").select("name,position,position_level,status,claimed_by_email")
    .eq("company_id", currentCompanyId).order("id", { ascending: true });
  const isOn = (m) => !["منتهي العضوية","مستقيل","موقوف"].includes((m.status || "").trim());
  const activeMembers = (members || []).filter(isOn);
  const signers = activeMembers.map(m => ({
    name: m.name || "",
    role: /أمين|سكرتير/.test(m.position || "") ? "أمين سر المجلس"
      : (/رئيس/.test(m.position_level || "") && !/نائب/.test(m.position_level || "") ? "رئيس مجلس الإدارة"
      : (m.position_level === "نائب رئيس" ? "نائب رئيس المجلس" : "عضو مجلس الإدارة"))
  }));

  const st = (d) => computeDecisionStatus(d);
  const total = list.length;
  const completed = list.filter(d => st(d) === "منجز").length;
  const overdue = list.filter(d => st(d) === "متأخر").length;
  const inProg = list.filter(d => st(d) === "قيد التنفيذ").length;
  const notStarted = total - completed - overdue - inProg;
  const rate = total ? Math.round(completed / total * 100) : 0;
  const badge = (x) => hwkmDocBadge(orgEsc(x), x === "منجز" ? "ok" : (x === "متأخر" ? "no" : "wait"));
  const whoOf = (d) => d.responsible_email
    ? ((decisionTrackingPeople.find(p => p.email === d.responsible_email) || {}).name || d.responsible_email)
    : "غير محدَّد";

  /* التجميع حسب الاجتماع يجعل التقرير مقروءًا في المجلس: كل اجتماع وقراراته تحته */
  const groups = {};
  list.forEach(d => {
    const k = d._meeting ? `${d._meeting.meeting_date || "—"}|${d._meeting.title || d._meeting.meeting_type || "اجتماع"}` : "—|قرارات غير مرتبطة باجتماع";
    (groups[k] = groups[k] || []).push(d);
  });
  const sections = Object.keys(groups).sort().reverse().map(k => {
    const [date, title] = k.split("|");
    const rows = groups[k].map((d, i) => [
      String(i + 1), orgEsc(d.decision_text || ""), orgEsc(whoOf(d)),
      orgEsc(d.target_date || "غير محدَّد"), badge(st(d))
    ]);
    return hwkmDocSection(`${orgEsc(title)}${date && date !== "—" ? " — " + orgEsc(date) : ""}`,
      hwkmDocTable(["#", "القرار", "المسؤول", "الموعد", "الحالة"], rows, { center: [0, 3, 4] }));
  }).join("");

  const companyName = document.getElementById("reportCompanyName1")?.textContent
    || (document.getElementById("companySwitcher")?.selectedOptions[0]?.textContent) || "الشركة";
  const w = openPrintWindow();
  if(!w){ alert("المتصفح منع فتح نافذة التقرير — اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة."); return; }
  w.document.open();
  w.document.write(hwkmDocPage({
    autoPrint: true,
    title: `التقرير السنوي لقرارات مجلس الإدارة ${orgEsc(y)}`,
    company: orgEsc(companyName),
    kind: "متابعة تنفيذ قرارات المجلس — تقرير سنوي",
    dateText: new Date().toLocaleDateString("ar-SA-u-ca-gregory"),
    meta: [["السنة", orgEsc(y)], ["إجمالي القرارات", String(total)], ["المنجزة", String(completed)],
           ["قيد التنفيذ", String(inProg)], ["المتأخرة", String(overdue)], ["لم تبدأ", String(notStarted)],
           ["نسبة الإنجاز", rate + "%"]],
    body: sections + hwkmDocSection("اعتماد المجلس",
      `<p class="note">اطّلع أعضاء مجلس الإدارة على ما ورد في هذا التقرير من قرارات صادرة خلال سنة ${orgEsc(y)} وحالة تنفيذها، ويوقّعون عليه اعتمادًا لما تضمّنه.</p>`
      + hwkmDocSignatureGrid(signers.length ? signers : [{ name: "", role: "عضو مجلس الإدارة" }]))
  }));
  w.document.close();
}
