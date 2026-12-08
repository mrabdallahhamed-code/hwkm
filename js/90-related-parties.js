/* ══════════ سجل التعاملات مع الأطراف ذات العلاقة ══════════
   كل تعامل يمر بمسار موثّق: تسجيل ← (أساس عدالة الشروط) ← رأي لجنة المراجعة ← قرار المجلس.
   لا يُعتمد تعامل بلا رأي لجنة المراجعة، ولا يُعتمد بلا إقرار أن ذا العلاقة امتنع عن التصويت.
   كل خطوة تُسجَّل في history بالاسم والوقت، فيبقى أثر التدقيق كاملًا. */
const RPT_STATUS = {
  draft: "مسجّل", audit: "بانتظار لجنة المراجعة", board: "بانتظار المجلس", approved: "معتمد", rejected: "مرفوض"
};
const RPT_BADGE = { "مسجّل": "info", "بانتظار لجنة المراجعة": "pending", "بانتظار المجلس": "pending", "معتمد": "done", "مرفوض": "urgent" };
const RPT_TYPES = ["عقد توريد / مشتريات", "عقد خدمات", "إيجار", "قرض / تمويل", "ضمان / كفالة", "بيع أصول", "استشارات", "أخرى"];
const RPT_RELATIONS = ["عضو مجلس إدارة", "من كبار التنفيذيين", "مساهم كبير", "قريب لأحدهم", "شركة يملك فيها أحدهم حصة مؤثرة", "أخرى"];
let rptCache = [];

function rptNow(){ return new Date().toISOString(); }
function rptMyName(){ return (currentUserProfile && (currentUserProfile.full_name || currentUserProfile.email)) || ""; }
function rptPlatformAdmin(){ return !!(currentUserProfile && currentUserProfile.is_platform_admin === true); }
function rptCanAudit(){
  const r = getCurrentRole() || "";
  return rptPlatformAdmin() || r === "مدير النظام" || r === "سكرتير المجلس" || /لجنة مراجعة|المراجعة/.test(r);
}
function rptCanBoard(){
  const r = getCurrentRole() || "";
  return rptPlatformAdmin() || r === "مدير النظام" || r === "سكرتير المجلس" || r === "رئيس مجلس" || /مجلس/.test(r);
}
function rptMoney(n, cur){ return (n == null || n === "") ? "—" : Number(n).toLocaleString("ar-SA-u-nu-latn") + " " + orgEsc(cur || "ريال"); }
function rptDate(d){ return d ? orgEsc(String(d).slice(0, 10)) : "—"; }
function rptPush(row, action, note){
  const h = Array.isArray(row.history) ? row.history.slice() : [];
  h.push({ at: rptNow(), by: rptMyName(), action, note: note || "" });
  return h;
}

async function loadRelatedParties(){
  const body = document.getElementById("rptTbody");
  if(!body) return;
  const { data, error } = await sb.from("related_party_transactions").select("*").eq("company_id", currentCompanyId).order("id", { ascending: false });
  if(error){ body.innerHTML = errorRowHTML(8, orgEsc(error.message)); return; }
  rptCache = data || [];
  renderRelatedParties();
}

function renderRelatedParties(){
  const body = document.getElementById("rptTbody");
  if(!body) return;
  const f = (document.getElementById("rptFilter") || {}).value || "";
  const all = rptCache;
  const waiting = all.filter(r => r.status === RPT_STATUS.audit || r.status === RPT_STATUS.board).length;
  const approved = all.filter(r => r.status === RPT_STATUS.approved);
  const sum = approved.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const st = document.getElementById("rptStats");
  if(st) st.innerHTML = `
    <div class="kpi" style="min-width:150px"><div class="kpi-label">إجمالي التعاملات</div><div class="kpi-val">${all.length}</div></div>
    <div class="kpi gold" style="min-width:150px"><div class="kpi-label">بانتظار رأي أو قرار</div><div class="kpi-val" id="rptWaitingN">${waiting}</div></div>
    <div class="kpi" style="min-width:150px"><div class="kpi-label">معتمدة</div><div class="kpi-val">${approved.length}</div></div>
    <div class="kpi" style="min-width:150px"><div class="kpi-label">قيمة المعتمد</div><div class="kpi-val" style="font-size:16px">${rptMoney(sum)}</div></div>`;
  const list = f ? all.filter(r => r.status === f) : all;
  if(!list.length){
    body.innerHTML = emptyRowHTML(8, all.length ? "لا توجد تعاملات بهذه الحالة." : 'لا توجد تعاملات مسجّلة. سجّل كل عقد أو تعامل مع عضو مجلس أو كبير تنفيذيين أو قريب لأحدهم، ليمرّ بلجنة المراجعة ثم المجلس.', all.length ? "" : "+ تسجيل تعامل", all.length ? "" : "openRpt(null)");
    return;
  }
  body.innerHTML = list.map(r => `<tr>
    <td>${orgEsc(r.counterparty)}</td>
    <td>${orgEsc(r.related_person)}${r.relationship ? `<div style="font-size:10.5px;color:var(--gray3)">${orgEsc(r.relationship)}</div>` : ""}</td>
    <td>${orgEsc(r.tx_type || "—")}</td>
    <td>${rptMoney(r.amount, r.currency)}</td>
    <td>${rptDate(r.tx_date)}</td>
    <td><span class="badge ${RPT_BADGE[r.status] || "info"}">${orgEsc(r.status)}</span></td>
    <td style="white-space:nowrap">${rptActions(r)}</td>
  </tr>`).join("");
}

function rptActions(r){
  const b = [`<button class="btn-xs" onclick="openRptView(${r.id})">عرض</button>`];
  if(r.status === RPT_STATUS.draft){
    b.push(`<button class="btn-xs" onclick="openRpt(${r.id})">تعديل</button>`);
    b.push(`<button class="btn-xs primary" onclick="rptSendToAudit(${r.id})">إحالة للجنة المراجعة</button>`);
    b.push(`<button class="btn-xs" style="color:var(--red)" onclick="deleteRpt(${r.id})">حذف</button>`);
  } else if(r.status === RPT_STATUS.audit && rptCanAudit()){
    b.push(`<button class="btn-xs primary" onclick="openRptReview(${r.id},'audit')">رأي لجنة المراجعة</button>`);
  } else if(r.status === RPT_STATUS.board && rptCanBoard()){
    b.push(`<button class="btn-xs primary" onclick="openRptReview(${r.id},'board')">قرار المجلس</button>`);
  }
  return b.join(" ");
}

function openRpt(id){
  const r = id ? rptCache.find(x => x.id === id) : null;
  const set = (k, v) => { const el = document.getElementById("rpt-" + k); if(el) el.value = v == null ? "" : v; };
  document.getElementById("rpt-id").value = r ? r.id : "";
  document.getElementById("rpt-title").innerHTML = '<span class="ico-i ico-handshake"></span>' + (r ? "تعديل تعامل" : "تسجيل تعامل مع طرف ذي علاقة");
  set("counterparty", r && r.counterparty); set("person", r && r.related_person);
  set("relationship", r ? r.relationship : RPT_RELATIONS[0]); set("type", r ? r.tx_type : RPT_TYPES[0]);
  set("desc", r && r.description); set("amount", r && r.amount); set("currency", r ? r.currency : "ريال");
  set("date", r && r.tx_date); set("terms", r && r.terms); set("basis", r && r.market_basis);
  openM("m-rpt");
}

async function saveRpt(){
  const g = k => (document.getElementById("rpt-" + k).value || "").trim();
  const id = g("id");
  if(!g("counterparty")){ alert("اكتب اسم الطرف الآخر في التعامل"); return; }
  if(!g("person")){ alert("اكتب اسم الشخص ذي العلاقة (عضو المجلس أو التنفيذي أو قريبه)"); return; }
  const amount = g("amount") === "" ? null : Number(g("amount"));
  if(amount != null && (!isFinite(amount) || amount < 0)){ alert("قيمة التعامل غير صحيحة"); return; }
  const payload = {
    counterparty: g("counterparty"), related_person: g("person"), relationship: g("relationship") || null, tx_type: g("type") || null,
    description: g("desc") || null, amount, currency: g("currency") || "ريال", tx_date: g("date") || null,
    terms: g("terms") || null, market_basis: g("basis") || null, updated_at: rptNow()
  };
  let error;
  if(id){
    const prev = rptCache.find(x => x.id === Number(id));
    if(prev && prev.status !== RPT_STATUS.draft){ alert("لا يمكن تعديل تعامل خرج من مرحلة التسجيل"); return; }
    ({ error } = await sb.from("related_party_transactions").update(Object.assign(payload, { history: rptPush(prev || {}, "تعديل البيانات") })).eq("id", id));
  } else {
    ({ error } = await sb.from("related_party_transactions").insert([Object.assign(payload, {
      company_id: currentCompanyId, status: RPT_STATUS.draft, created_by: rptMyName(), history: [{ at: rptNow(), by: rptMyName(), action: "تسجيل التعامل", note: "" }]
    })]));
  }
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  logActivity(id ? "تعديل" : "إضافة", "تعامل مع طرف ذي علاقة", payload.counterparty, payload.related_person);
  closeM("m-rpt");
  loadRelatedParties();
}

async function deleteRpt(id){
  const r = rptCache.find(x => x.id === id);
  if(!r || r.status !== RPT_STATUS.draft) return;
  if(!await uiConfirm("حذف هذا التعامل من السجل؟")) return;
  const { error } = await sb.from("related_party_transactions").delete().eq("id", id);
  if(error){ alert("تعذّر الحذف: " + error.message); return; }
  logActivity("حذف", "تعامل مع طرف ذي علاقة", r.counterparty, "");
  loadRelatedParties();
}

async function rptSendToAudit(id){
  const r = rptCache.find(x => x.id === id);
  if(!r) return;
  if(!(r.market_basis || "").trim()){ alert("اكتب أولًا «أساس عدالة الشروط» (مقارنة بالسوق أو عروض مماثلة) من زر تعديل؛ لجنة المراجعة تحتاجه لتقيّم عدالة التعامل."); return; }
  if(!await uiConfirm("إحالة التعامل إلى لجنة المراجعة؟ لن يمكن تعديل بياناته بعد الإحالة.")) return;
  const { error } = await sb.from("related_party_transactions").update({ status: RPT_STATUS.audit, history: rptPush(r, "أُحيل للجنة المراجعة"), updated_at: rptNow() }).eq("id", id);
  if(error){ alert("تعذّرت الإحالة: " + error.message); return; }
  logActivity("إحالة", "تعامل مع طرف ذي علاقة", r.counterparty, "إلى لجنة المراجعة");
  loadRelatedParties();
}

function openRptReview(id, step){
  const r = rptCache.find(x => x.id === id);
  if(!r) return;
  document.getElementById("rptr-id").value = id;
  document.getElementById("rptr-step").value = step;
  const isAudit = step === "audit";
  document.getElementById("rptr-title").innerHTML = '<span class="ico-i ico-shield"></span>' + (isAudit ? "رأي لجنة المراجعة" : "قرار مجلس الإدارة");
  document.getElementById("rptr-summary").innerHTML = rptSummaryHTML(r);
  document.getElementById("rptr-choice").innerHTML = isAudit
    ? '<option value="توصية بالموافقة">توصية بالموافقة</option><option value="توصية بعدم الموافقة">توصية بعدم الموافقة</option>'
    : '<option value="اعتماد">اعتماد التعامل</option><option value="رفض">رفض التعامل</option>';
  document.getElementById("rptr-note").value = "";
  document.getElementById("rptr-abstain-row").style.display = isAudit ? "none" : "block";
  document.getElementById("rptr-abstain").checked = false;
  document.getElementById("rptr-note-label").textContent = isAudit ? "رأي اللجنة في عدالة الشروط (مطلوب)" : "ملاحظة المجلس (مطلوبة عند الرفض)";
  openM("m-rpt-review");
}

async function saveRptReview(){
  const id = Number(document.getElementById("rptr-id").value);
  const step = document.getElementById("rptr-step").value;
  const choice = document.getElementById("rptr-choice").value;
  const note = (document.getElementById("rptr-note").value || "").trim();
  const r = rptCache.find(x => x.id === id);
  if(!r) return;
  let patch;
  if(step === "audit"){
    if(r.status !== RPT_STATUS.audit) return;
    if(!note){ alert("اكتب رأي اللجنة في عدالة الشروط؛ لا يُقبل رأي بلا تعليل."); return; }
    patch = { status: RPT_STATUS.board, audit_opinion: note, audit_recommendation: choice, audit_reviewed_by: rptMyName(), audit_reviewed_at: rptNow(), history: rptPush(r, "رأي لجنة المراجعة: " + choice, note) };
  } else {
    if(r.status !== RPT_STATUS.board) return;
    const abstained = document.getElementById("rptr-abstain").checked;
    if(choice === "اعتماد" && !abstained){ alert("لا يُعتمد التعامل قبل الإقرار بأن عضو المجلس ذا العلاقة امتنع عن التصويت."); return; }
    if(choice === "رفض" && !note){ alert("اكتب سبب الرفض."); return; }
    patch = { status: choice === "اعتماد" ? RPT_STATUS.approved : RPT_STATUS.rejected, board_decision: choice, board_note: note || null, related_abstained: abstained, board_decided_by: rptMyName(), board_decided_at: rptNow(), history: rptPush(r, "قرار المجلس: " + choice, note) };
  }
  patch.updated_at = rptNow();
  const { error } = await sb.from("related_party_transactions").update(patch).eq("id", id);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  logActivity(step === "audit" ? "رأي" : "قرار", "تعامل مع طرف ذي علاقة", r.counterparty, choice);
  closeM("m-rpt-review");
  loadRelatedParties();
}

function rptSummaryHTML(r){
  const row = (k, v) => v ? `<div style="display:flex;gap:8px;padding:4px 0;border-bottom:1px solid #eef1f6"><b style="min-width:120px;color:var(--gray3);font-size:11.5px">${k}</b><span style="font-size:12.5px;white-space:pre-wrap">${orgEsc(v)}</span></div>` : "";
  return row("الطرف الآخر", r.counterparty) + row("الشخص ذو العلاقة", r.related_person) + row("طبيعة العلاقة", r.relationship) + row("نوع التعامل", r.tx_type)
    + row("الوصف", r.description) + row("القيمة", r.amount != null ? rptMoney(r.amount, r.currency) : "") + row("التاريخ", r.tx_date ? String(r.tx_date).slice(0, 10) : "")
    + row("الشروط الأساسية", r.terms) + row("أساس عدالة الشروط", r.market_basis);
}

function openRptView(id){
  const r = rptCache.find(x => x.id === id);
  if(!r) return;
  let html = rptSummaryHTML(r);
  if(r.audit_opinion) html += `<div style="margin-top:10px;font-weight:800;font-size:12.5px">رأي لجنة المراجعة (${orgEsc(r.audit_recommendation || "")})</div><div style="font-size:12.5px;white-space:pre-wrap;margin:4px 0 8px">${orgEsc(r.audit_opinion)}<div style="font-size:10.5px;color:var(--gray3)">${orgEsc(r.audit_reviewed_by || "")} · ${rptDate(r.audit_reviewed_at)}</div></div>`;
  if(r.board_decision) html += `<div style="margin-top:10px;font-weight:800;font-size:12.5px">قرار المجلس: ${orgEsc(r.board_decision)}${r.related_abstained ? " — مع امتناع ذي العلاقة عن التصويت" : ""}</div>${r.board_note ? `<div style="font-size:12.5px;white-space:pre-wrap;margin:4px 0">${orgEsc(r.board_note)}</div>` : ""}<div style="font-size:10.5px;color:var(--gray3)">${orgEsc(r.board_decided_by || "")} · ${rptDate(r.board_decided_at)}</div>`;
  const h = Array.isArray(r.history) ? r.history : [];
  if(h.length) html += `<div style="margin-top:12px;font-weight:800;font-size:12.5px">سجل الخطوات</div>` + h.map(x => `<div style="font-size:11.5px;padding:3px 0;border-bottom:1px dashed #e3e8f0">${orgEsc(x.action)} — <span style="color:var(--gray3)">${orgEsc(x.by || "")} · ${rptDate(x.at)}</span>${x.note ? `<div style="color:#4a5568;white-space:pre-wrap">${orgEsc(x.note)}</div>` : ""}</div>`).join("");
  document.getElementById("rptv-body").innerHTML = html;
  openM("m-rpt-view");
}

/* جدول بند «الأعمال والعقود مع أطراف ذات علاقة» في التقرير السنوي: يُبنى من السجل وحده (لا إدخال يدوي) لسنة التقرير */
function rptYearOf(r){ const d = r.tx_date || r.created_at; return d ? new Date(d).getFullYear() : null; }
function rptDecisionText(r){
  return r.status === "معتمد" ? "اعتمده المجلس" + (r.related_abstained ? " مع امتناع ذي العلاقة عن التصويت" : "")
    : r.status === "مرفوض" ? "رفضه المجلس" + (r.board_note ? ": " + r.board_note : "")
    : r.status === "بانتظار المجلس" ? "أوصت لجنة المراجعة (" + (r.audit_recommendation || "—") + ") وبانتظار قرار المجلس"
    : r.status === "بانتظار لجنة المراجعة" ? "بانتظار رأي لجنة المراجعة" : "مسجّل ولم يُحَل بعد";
}
function rptReportTableHTML(rows, year){
  const list = (rows || []).filter(r => rptYearOf(r) === year);
  if(!list.length) return '<p>لا توجد تعاملات مسجّلة مع أطراف ذات علاقة خلال هذه السنة.</p>';
  return `<table><thead><tr><th>الطرف الآخر</th><th>الشخص ذو العلاقة</th><th>نوع التعامل</th><th>القيمة</th><th>التاريخ</th><th>الحالة والقرار</th></tr></thead><tbody>${list.map(r => `<tr><td>${orgEsc(r.counterparty)}</td><td>${orgEsc(r.related_person)}${r.relationship ? " (" + orgEsc(r.relationship) + ")" : ""}</td><td>${orgEsc(r.tx_type || "—")}</td><td>${orgEsc(rptMoney(r.amount, r.currency))}</td><td>${orgEsc(String(r.tx_date || r.created_at || "").slice(0, 10) || "—")}</td><td>${orgEsc(rptDecisionText(r))}</td></tr>`).join("")}</tbody></table>`;
}
async function loadRptReportAuto(year){
  const box = document.getElementById("rptReportAuto");
  if(!box) return;
  const { data, error } = await sb.from("related_party_transactions").select("*").eq("company_id", currentCompanyId).order("id", { ascending: true });
  box.innerHTML = error ? '<p style="color:var(--red)">تعذّر تحميل السجل.</p>' : rptReportTableHTML(data, year);
}
