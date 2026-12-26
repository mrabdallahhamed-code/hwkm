/* ══════════ ANNUAL MEETING PLAN (non-binding scheduling — no consensus required) ══════════
   One active plan per company: a frequency (سنوية/نصف سنوية/ربع سنوية) + a year, made up of
   numbered items ("الاجتماع الأول", "الثاني"...) each with a rough, non-binding planned
   period. Sits between "الاجتماع الحالي" and "الاجتماعات المجدولة القادمة". Purely a planning
   aid for السكرتير/مدير النظام — doesn't create a real meeting or need anyone's approval. */
const PLAN_FREQ_MIN = { "سنوية":4, "نصف سنوية":2, "ربع سنوية":1 };
const PLAN_ORDINALS = ["الأول","الثاني","الثالث","الرابع","الخامس","السادس","السابع","الثامن","التاسع","العاشر","الحادي عشر","الثاني عشر"];
function planItemLabel(seq){ return "الاجتماع " + (PLAN_ORDINALS[seq-1] || ("رقم "+seq)); }

let currentMeetingPlan = null;
let currentMeetingPlanItems = [];
/* نطاق الخطة: null = مجلس الإدارة، ورقم = لجنة بعينها (لكل لجنة خطتها السنوية المستقلة) */
let currentPlanScopeCommitteeId = null;
let planScopeCommitteesCache = [];
function planScopeLabel(){
  if(!currentPlanScopeCommitteeId) return "مجلس الإدارة";
  const c = planScopeCommitteesCache.find(x => String(x.id) === String(currentPlanScopeCommitteeId));
  return c ? c.committee_name : "اللجنة";
}
async function setPlanScope(val){
  currentPlanScopeCommitteeId = val ? Number(val) : null;
  await loadMeetingPlans();
}
function planScopeSelectorHTML(){
  const opts = ['<option value="">مجلس الإدارة</option>']
    .concat(planScopeCommitteesCache.map(c => `<option value="${c.id}"${String(c.id) === String(currentPlanScopeCommitteeId) ? " selected" : ""}>${orgEsc(c.committee_name || "لجنة")}</option>`));
  return `<select class="fs" style="font-size:11px;padding:6px 10px;width:auto;margin:0" onchange="setPlanScope(this.value)" title="اختر الجهة صاحبة الخطة">${opts.join("")}</select>`;
}

function meetingPlanRoleGuard(){
  const role = getCurrentRole();
  if(role !== "سكرتير المجلس" && role !== "مدير النظام"){
    alert("إدارة الخطة السنوية مقصورة على سكرتير المجلس أو مدير النظام.");
    return false;
  }
  return true;
}

async function loadMeetingPlans(){
  const box = document.getElementById("meetingPlansStrip");
  const headerActions = document.getElementById("meetingPlanHeaderActions");
  if(!box) return;

  const { data: comms } = await sb.from("committees").select("id,committee_name").eq("company_id", currentCompanyId).order("id",{ascending:true});
  planScopeCommitteesCache = comms || [];
  if(currentPlanScopeCommitteeId && !planScopeCommitteesCache.some(c => String(c.id) === String(currentPlanScopeCommitteeId))) currentPlanScopeCommitteeId = null;

  let q = sb.from("meeting_plans").select("*").eq("company_id", currentCompanyId);
  q = currentPlanScopeCommitteeId ? q.eq("committee_id", currentPlanScopeCommitteeId) : q.is("committee_id", null);
  const { data: plan, error } = await q.order("id",{ascending:false}).limit(1).maybeSingle();
  if(error){ box.innerHTML = `<div class="plan-empty">تعذّر تحميل الخطة (${orgEsc(error.message)})</div>`; return; }
  currentMeetingPlan = plan || null;

  if(!currentMeetingPlan){
    currentMeetingPlanItems = [];
    if(headerActions) headerActions.innerHTML = planScopeSelectorHTML() + `<button class="btn btn-ghost" style="font-size:11px;padding:6px 14px" onclick="openMeetingPlanSetupModal()">+ إعداد الخطة</button>`;
    box.innerHTML = emptyBlockHTML("🧭", `لا توجد خطة سنوية بعد لـ«${orgEsc(planScopeLabel())}»`, "حدّد عدد الاجتماعات ومواعيدها لهذا العام لتظهر هنا ويتابعها النظام.", "+ إعداد الخطة", "openMeetingPlanSetupModal");
    return;
  }

  if(headerActions) headerActions.innerHTML = planScopeSelectorHTML() + `
    <button class="btn btn-ghost" style="font-size:11px;padding:6px 14px" onclick="addPlanItemToExistingPlan()">+ إضافة اجتماع</button>
    <button class="btn btn-ghost" style="font-size:11px;padding:6px 14px" onclick="downloadMeetingPlanPDF()"><span class="ico-i ico-document"></span>تحميل PDF</button>
    <button class="btn" style="font-size:11px;padding:6px 14px;background:#FDE8E8;color:var(--red);border:none" onclick="deleteMeetingPlan()"><span class="ico-i ico-trash"></span>حذف الخطة</button>`;

  const { data: items } = await sb.from("meeting_plan_items").select("*")
    .eq("plan_id", currentMeetingPlan.id).order("seq_number",{ascending:true});
  currentMeetingPlanItems = items || [];

  if(currentMeetingPlanItems.length === 0){
    box.innerHTML = '<div class="plan-empty">الخطة معدّة (' + currentMeetingPlan.frequency + ' ' + (currentMeetingPlan.year||'') + ') بدون اجتماعات بعد — اضغط "+ إضافة اجتماع".</div>';
    return;
  }

  box.innerHTML = currentMeetingPlanItems.map(it => {
    const converted = it.status === "تحوّل لاجتماع";
    return `<div class="plan-card">
      <div class="plan-pin"><span class="ico ico-pin" style="width:16px;height:16px"></span></div>
      <div class="plan-badge">${converted ? "✅ تحوّل لاجتماع" : "مخطط له"}</div>
      <div class="plan-title">${planItemLabel(it.seq_number)}${it.title ? " — " + orgEsc(it.title) : ""}</div>
      <div class="plan-period"><span class="ico-i ico-calendar"></span>${orgEsc(it.expected_date || it.planned_period || "— لم يُحدَّد بعد")}</div>
      ${(!it.title && !it.tentative_agenda && !converted) ? `<button class="plan-edit" style="width:100%;margin:6px 0;font-size:11px" onclick="openEditPlanItemModal(${it.id})">＋ أضف عنوان الاجتماع والتاريخ المتوقع والبنود</button>` : ""}
      ${it.tentative_agenda ? `<ul style="margin:6px 18px 0;font-size:11.5px;color:var(--dark);text-align:right">${String(it.tentative_agenda).split("\n").filter(x=>x.trim()).map(x=>"<li>"+orgEsc(x)+"</li>").join("")}</ul>` : ""}
      <div class="plan-type">${orgEsc(currentMeetingPlan.frequency)} · ${orgEsc(currentMeetingPlan.year||"")}</div>
      <div class="plan-actions">
        ${converted
          ? `<button class="plan-edit" style="flex:1" onclick="openMeetingDetailModal(${it.linked_meeting_id})"><span class="ico-i ico-folder"></span>عرض الاجتماع</button>`
          : `<button class="plan-convert" onclick="convertPlanItemToMeeting(${it.id})"><span class="ico-i ico-refresh"></span>تحويل</button>
             <button class="plan-edit" onclick="openEditPlanItemModal(${it.id})"><span class="ico ico-edit" style="width:16px;height:16px"></span></button>
             <button class="plan-del" onclick="deletePlanItem(${it.id})"><span class="ico ico-trash" style="width:16px;height:16px"></span></button>`}
      </div>
    </div>`;
  }).join("");
}

/* ── Plan setup modal: choose frequency + year, then fill in each item's rough date ── */
function openMeetingPlanSetupModal(){
  if(!meetingPlanRoleGuard()) return;
  document.getElementById("mplan-frequency").value = currentMeetingPlan ? currentMeetingPlan.frequency : "سنوية";
  document.getElementById("mplan-year").value = currentMeetingPlan ? (currentMeetingPlan.year||"") : "";
  rebuildPlanItemRows();
  openM("m-meeting-plan");
}

function rebuildPlanItemRows(){
  const freq = document.getElementById("mplan-frequency").value;
  const min = PLAN_FREQ_MIN[freq] || 1;
  const list = document.getElementById("mplan-items-list");
  const count = Math.max(min, currentMeetingPlanItems.length);
  let rows = "";
  for(let i=1; i<=count; i++){
    rows += planItemRowHTML(i, currentMeetingPlanItems[i-1] || {});
  }
  list.innerHTML = rows;
}

/* كل اجتماع في الخطة: عنوانه وتاريخه المتوقع وبنوده التقريبية، إضافة للتاريخ التقريبي النصي */
function planItemRowHTML(i, it){
  return `<div style="background:var(--offwhite);border-radius:10px;padding:10px;margin-bottom:10px">
    <div style="font-weight:800;font-size:12px;margin-bottom:6px">${planItemLabel(i)}</div>
    <div class="fg"><label>عنوان الاجتماع</label>
      <input class="fi" data-plan-title="${i}" value="${orgEsc(it.title||"")}" placeholder="مثال: اجتماع اعتماد الميزانية"/></div>
    <div class="row2">
      <div class="fg"><label>التاريخ المتوقع</label>
        <input class="fi" type="date" data-plan-date="${i}" value="${it.expected_date||""}"/></div>
      <div class="fg"><label>تاريخ تقريبي (نصي)</label>
        <input class="fi" data-plan-seq="${i}" value="${orgEsc(it.planned_period||"")}" placeholder="مثال: مارس 2027"/></div>
    </div>
    <div class="fg"><label>بنود تقريبية (بند في كل سطر)</label>
      <textarea class="fi" rows="3" data-plan-agenda="${i}" placeholder="مثال:&#10;اعتماد القوائم المالية&#10;متابعة تنفيذ القرارات">${orgEsc(it.tentative_agenda||"")}</textarea></div>
  </div>`;
}

function addPlanItemRow(){
  const list = document.getElementById("mplan-items-list");
  const nextSeq = list.querySelectorAll("[data-plan-seq]").length + 1;
  const row = document.createElement("div");
  row.innerHTML = planItemRowHTML(nextSeq, {});
  list.appendChild(row);
}

async function saveMeetingPlan(){
  if(!meetingPlanRoleGuard()) return;
  const frequency = document.getElementById("mplan-frequency").value;
  const year = document.getElementById("mplan-year").value.trim();
  const val = (sel, i) => { const el = document.querySelector(`#mplan-items-list [${sel}="${i}"]`); return el ? el.value.trim() : ""; };
  const periods = [...document.querySelectorAll("#mplan-items-list [data-plan-seq]")].map(inp => inp.value.trim());
  if(periods.length === 0){ alert("أضف اجتماعًا واحدًا على الأقل"); return; }

  let planId = currentMeetingPlan ? currentMeetingPlan.id : null;
  if(planId){
    await sb.from("meeting_plans").update({ frequency, year }).eq("id", planId);
    await sb.from("meeting_plan_items").delete().eq("plan_id", planId).eq("status","مخطط له");
  } else {
    const { data: newPlan, error } = await sb.from("meeting_plans")
      .insert([{ frequency, year, company_id: currentCompanyId, committee_id: currentPlanScopeCommitteeId }]).select().single();
    if(error){ alert("تعذّر حفظ الخطة: " + error.message); return; }
    planId = newPlan.id;
  }

  const existingConverted = currentMeetingPlanItems.filter(it => it.status === "تحوّل لاجتماع");
  const convertedSeqs = new Set(existingConverted.map(it => it.seq_number));
  const rows = periods.map((planned_period, i) => ({
    plan_id: planId, seq_number: i+1, planned_period, status: "مخطط له", company_id: currentCompanyId,
    title: val("data-plan-title", i+1) || null,
    expected_date: val("data-plan-date", i+1) || null,
    tentative_agenda: val("data-plan-agenda", i+1) || null
  })).filter(r => !convertedSeqs.has(r.seq_number));
  if(rows.length) await sb.from("meeting_plan_items").insert(rows);

  closeM("m-meeting-plan");
  loadMeetingPlans();
}

function addPlanItemToExistingPlan(){
  if(!meetingPlanRoleGuard() || !currentMeetingPlan) return;
  const nextSeq = currentMeetingPlanItems.length + 1;
  sb.from("meeting_plan_items").insert([{
    plan_id: currentMeetingPlan.id, seq_number: nextSeq, planned_period: "", status:"مخطط له", company_id: currentCompanyId
  }]).then(() => loadMeetingPlans());
}

function openEditPlanItemModal(itemId){
  if(!meetingPlanRoleGuard()) return;
  const it = currentMeetingPlanItems.find(x=>x.id===itemId);
  if(!it) return;
  document.getElementById("mpi-id").value = itemId;
  document.getElementById("mpi-label").textContent = planItemLabel(it.seq_number) + " — تاريخ تقريبي";
  document.getElementById("mpi-period").value = it.planned_period||"";
  document.getElementById("mpi-title").value = it.title||"";
  document.getElementById("mpi-date").value = it.expected_date||"";
  document.getElementById("mpi-agenda").value = it.tentative_agenda||"";
  openM("m-meeting-plan-item");
}

async function savePlanItemDate(){
  const id = document.getElementById("mpi-id").value;
  const planned_period = document.getElementById("mpi-period").value.trim();
  const title = document.getElementById("mpi-title").value.trim() || null;
  const expected_date = document.getElementById("mpi-date").value || null;
  const tentative_agenda = document.getElementById("mpi-agenda").value.trim() || null;
  const { error } = await sb.from("meeting_plan_items").update({ planned_period, title, expected_date, tentative_agenda }).eq("id", id);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  closeM("m-meeting-plan-item");
  loadMeetingPlans();
}

async function deletePlanItem(itemId){
  if(!meetingPlanRoleGuard()) return;
  if(!await uiConfirm("حذف هذا الاجتماع من الخطة؟")) return;
  await sb.from("meeting_plan_items").delete().eq("id", itemId);
  loadMeetingPlans();
}

async function deleteMeetingPlan(){
  if(!meetingPlanRoleGuard() || !currentMeetingPlan) return;
  if(!await uiConfirm("حذف الخطة السنوية كاملة بكل اجتماعاتها؟")) return;
  await sb.from("meeting_plans").delete().eq("id", currentMeetingPlan.id);
  loadMeetingPlans();
}

let convertingPlanItemId = null;
function convertPlanItemToMeeting(itemId){
  if(!meetingPlanRoleGuard()) return;
  const it = currentMeetingPlanItems.find(x=>x.id===itemId);
  if(!it) return;
  document.getElementById("mt-title").value = it.title || (planItemLabel(it.seq_number) + " — " + (currentMeetingPlan.frequency) + " " + (currentMeetingPlan.year||""));
  if(it.expected_date && document.getElementById("mt-date")) document.getElementById("mt-date").value = it.expected_date;
  document.getElementById("mt-type").value = currentPlanScopeCommitteeId ? "اجتماع لجنة" : "اجتماع مجلس الإدارة الدوري";
  toggleVotingDatesFields();
  if(currentPlanScopeCommitteeId){
    /* خطة لجنة: نضبط نوع الاجتماع واللجنة مسبقًا حتى لا يُحفظ اجتماع اللجنة كاجتماع مجلس */
    setTimeout(() => { const sel = document.getElementById("mt-committee-id"); if(sel) sel.value = String(currentPlanScopeCommitteeId); }, 120);
  }
  newMeetingTopics = [];
  renderNewMeetingTopics();
  convertingPlanItemId = itemId;
  openM("m-meeting");
  alert(`جهّزنا نموذج الاجتماع مسبقًا — حدّد التاريخ والوقت الفعلي بالأسفل ثم احفظ.`);
}

/* Prints a clean PDF-ready page of the whole plan — so a board member can see the full year's
   schedule without opening the app and clicking into every single meeting. */
function downloadMeetingPlanPDF(){
  if(!currentMeetingPlan) return;
  const companyName = document.getElementById("reportCompanyName1")?.textContent
    || (document.getElementById("companySwitcher")?.selectedOptions[0]?.textContent) || "الشركة";
  const rows = currentMeetingPlanItems.map(it => `
    <tr><td>${planItemLabel(it.seq_number)}${it.title ? " — " + orgEsc(it.title) : ""}</td><td>${orgEsc(it.expected_date || it.planned_period || "—")}</td><td>${it.tentative_agenda ? orgEsc(String(it.tentative_agenda)).split("\n").filter(x=>x.trim()).join("، ") : "—"}</td><td>${orgEsc(it.status||"مخطط له")}</td></tr>
  `).join("");
  const html = `<html><head><meta charset="UTF-8"><title>الخطة السنوية للاجتماعات</title>
    <style>
      body{font-family:Tahoma,Arial,sans-serif;direction:rtl;text-align:right;padding:30px;color:#0D2447}
      h1{text-align:center;color:#1A3A6B;border-bottom:2px solid #D4AF37;padding-bottom:10px}
      table{width:100%;border-collapse:collapse;margin-top:20px}
      th,td{border:1px solid #999;padding:10px;font-size:13px}
      th{background:#EAF0F8}
    </style></head><body>
      <h1>الخطة السنوية للاجتماعات — ${planScopeLabel()}</h1>
      <p><b>الشركة:</b> ${companyName}</p>
      <p><b>الدورية:</b> ${orgEsc(currentMeetingPlan.frequency)} &nbsp; <b>السنة:</b> ${orgEsc(currentMeetingPlan.year||"—")}</p>
      <table><thead><tr><th>الاجتماع</th><th>الموعد المتوقع</th><th>البنود التقريبية</th><th>الحالة</th></tr></thead><tbody>${rows}</tbody></table>
    </body></html>`;
  const w = openPrintWindow();
  w.document.write(html);
  w.document.close();
  setTimeout(() => w.print(), 300);
}
