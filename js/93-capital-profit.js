/* ══ توزيعات الأرباح + الإجراءات على رأس المال (سجل المساهمين) ══
   الجداول: profit_distributions / profit_distribution_items / capital_actions / capital_action_items
   تنفيذ زيادة رأس المال يتم عبر الدالة المحمية apply_capital_action فقط. */
let pfCache = [], caCache = [], pfItemsOpen = [], pfOpenId = null, caCompany = null;
const pfFmt = n => (Number(n) || 0).toLocaleString("ar-SA-u-ca-gregory", { maximumFractionDigits: 2 });
async function pfWho(){ try{ const { data } = await sb.auth.getUser(); return data && data.user ? data.user.email : null; }catch(_){ return null; } }
const pfRound = n => Math.round((Number(n) || 0) * 100) / 100;
const PF_STATUS_COLOR = { "مقترح": "var(--gray3)", "معتمد": "var(--primary)", "مصروف جزئيًا": "var(--orange)", "مصروف": "var(--green)", "ملغي": "var(--red)", "مسودة": "var(--gray3)", "منفّذ": "var(--green)" };
const pfBadge = s => `<span style="font-weight:800;font-size:11px;color:${PF_STATUS_COLOR[s] || "var(--gray3)"}">${orgEsc(s)}</span>`;

async function loadCapitalSection(){
  const pfBody = document.getElementById("pfTbody"), caBody = document.getElementById("caTbody");
  if(!pfBody || !caBody) return;
  const [d, c, co] = await Promise.all([
    sb.from("profit_distributions").select("*").eq("company_id", currentCompanyId).order("fiscal_year",{ascending:false}).order("id",{ascending:false}),
    sb.from("capital_actions").select("*").eq("company_id", currentCompanyId).order("id",{ascending:false}),
    sb.from("companies").select("total_capital,total_shares,share_nominal_value").eq("id", currentCompanyId).single()
  ]);
  caCompany = co.data || {};
  const note = document.getElementById("caCurrent");
  if(note) note.innerHTML = `رأس المال الحالي: <b>${pfFmt(caCompany.total_capital)}</b> ريال • إجمالي الأسهم: <b>${pfFmt(caCompany.total_shares)}</b>${caCompany.share_nominal_value ? ` • قيمة السهم: <b>${pfFmt(caCompany.share_nominal_value)}</b>` : ""}`;
  if(d.error){ pfBody.innerHTML = errorRowHTML(7, orgEsc(d.error.message)); } else {
    pfCache = d.data || [];
    pfBody.innerHTML = pfCache.length ? pfCache.map(x => `<tr>
      <td>${x.fiscal_year}</td><td>${orgEsc(x.kind)}</td><td>${pfFmt(x.total_amount)}</td><td>${x.per_share != null ? pfFmt(x.per_share) : "—"}</td>
      <td>${orgEsc(x.record_date || "—")}</td><td>${pfBadge(x.status)}</td>
      <td><button class="btn-xs primary" onclick="openPfDetail(${x.id})">عرض وإدارة</button></td></tr>`).join("")
      : emptyRowHTML(7, "لا توجد توزيعات أرباح مسجّلة بعد.", "+ توزيع أرباح جديد", "openPfNew()");
  }
  if(c.error){ caBody.innerHTML = errorRowHTML(7, orgEsc(c.error.message)); } else {
    caCache = c.data || [];
    caBody.innerHTML = caCache.length ? caCache.map(x => `<tr>
      <td>${orgEsc(x.decision_date || (x.created_at||"").slice(0,10))}</td><td>${orgEsc(x.action_type)}${x.method ? " — " + orgEsc(x.method) : ""}</td>
      <td>${pfFmt(x.capital_before)} ← ${pfFmt(x.capital_after)}</td><td>${pfFmt(x.shares_before)} ← ${pfFmt(x.shares_after)}</td>
      <td>${orgEsc(x.decision_ref || "—")}</td><td>${pfBadge(x.status)}</td>
      <td><button class="btn-xs primary" onclick="openCaDetail(${x.id})">عرض وإدارة</button></td></tr>`).join("")
      : emptyRowHTML(7, "لا توجد إجراءات على رأس المال مسجّلة بعد.", "+ زيادة رأس المال", "openCaNew()");
  }
}

/* ───── توزيع الأرباح ───── */
function pfBaseRows(){ return (shareholdersCache || []).filter(s => (Number(s.shares_count) || 0) > 0); }
function openPfNew(){
  if(!pfBaseRows().length){ alert("سجّل المساهمين وأسهمهم أولًا."); return; }
  document.getElementById("pf-year").value = new Date().getFullYear();
  ["pf-amount","pf-decision","pf-wh"].forEach(i => document.getElementById(i).value = "");
  document.getElementById("pf-mode").value = "total";
  document.getElementById("pf-record").value = ""; document.getElementById("pf-declared").value = "";
  document.getElementById("pf-pay").value = ""; document.getElementById("pf-notes").value = "";
  pfPreview(); openM("m-pf-new");
}
function pfCompute(){
  const rows = pfBaseRows(), totalShares = rows.reduce((s,x) => s + Number(x.shares_count), 0);
  const mode = document.getElementById("pf-mode").value, amt = Number(document.getElementById("pf-amount").value) || 0;
  const wh = Math.min(100, Math.max(0, Number(document.getElementById("pf-wh").value) || 0));
  const total = mode === "total" ? amt : pfRound(amt * totalShares);
  const per = totalShares ? total / totalShares : 0;
  let items = rows.map(s => ({ shareholder_id: s.id, shareholder_name: s.name, shares_snapshot: Number(s.shares_count), gross_amount: pfRound(Number(s.shares_count) * per) }));
  const diff = pfRound(total - items.reduce((s,x) => s + x.gross_amount, 0));
  if(items.length && diff){ const big = items.reduce((a,b) => b.shares_snapshot > a.shares_snapshot ? b : a); big.gross_amount = pfRound(big.gross_amount + diff); }
  items.forEach(x => { x.withholding = pfRound(x.gross_amount * wh / 100); x.net_amount = pfRound(x.gross_amount - x.withholding); });
  return { items, total, per, totalShares, wh };
}
function pfPreview(){
  const box = document.getElementById("pf-preview"); if(!box) return;
  const r = pfCompute();
  if(!r.total){ box.innerHTML = '<div style="color:var(--gray3);font-size:12px;padding:8px">أدخل المبلغ لتظهر حصة كل مساهم.</div>'; return; }
  box.innerHTML = `<div style="font-size:11.5px;margin-bottom:6px">إجمالي الأسهم: <b>${pfFmt(r.totalShares)}</b> • الإجمالي: <b>${pfFmt(r.total)}</b> ريال • للسهم: <b>${pfFmt(r.per)}</b> ريال</div>
  <div style="max-height:220px;overflow:auto"><table class="tbl"><thead><tr><th>المساهم</th><th>الأسهم</th><th>المبلغ</th>${r.wh ? "<th>الاستقطاع</th><th>الصافي</th>" : ""}</tr></thead><tbody>${r.items.map(x => `<tr><td>${orgEsc(x.shareholder_name)}</td><td>${pfFmt(x.shares_snapshot)}</td><td>${pfFmt(x.gross_amount)}</td>${r.wh ? `<td>${pfFmt(x.withholding)}</td><td>${pfFmt(x.net_amount)}</td>` : ""}</tr>`).join("")}</tbody></table></div>`;
}
async function savePfNew(){
  const year = Number(document.getElementById("pf-year").value), r = pfCompute();
  if(!year || !r.total || r.total <= 0){ alert("أدخل السنة المالية والمبلغ."); return; }
  const g = id => document.getElementById(id).value || null;
  const { data: dist, error } = await sb.from("profit_distributions").insert([{ company_id: currentCompanyId, fiscal_year: year, kind: "نقدي", status: "مقترح", total_amount: r.total, per_share: pfRound(r.per * 10000) / 10000, shares_basis: r.totalShares, declared_date: g("pf-declared"), record_date: g("pf-record"), payment_date: g("pf-pay"), decision_ref: g("pf-decision"), notes: g("pf-notes"), created_by: await pfWho() }]).select().single();
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  const { error: e2 } = await sb.from("profit_distribution_items").insert(r.items.map(x => ({ ...x, distribution_id: dist.id, company_id: currentCompanyId })));
  if(e2){ await sb.from("profit_distributions").delete().eq("id", dist.id); alert("تعذّر حفظ تفاصيل المساهمين: " + e2.message); return; }
  logActivity("إنشاء", "توزيع أرباح", `سنة ${year}`, `${pfFmt(r.total)} ريال`);
  closeM("m-pf-new"); await loadCapitalSection(); openPfDetail(dist.id);
}
async function openPfDetail(id){
  pfOpenId = id; const d = pfCache.find(x => x.id === id); if(!d) return;
  const { data, error } = await sb.from("profit_distribution_items").select("*").eq("distribution_id", id).order("gross_amount",{ascending:false});
  if(error){ alert(error.message); return; }
  pfItemsOpen = data || [];
  const paidN = pfItemsOpen.filter(x => x.paid).length;
  document.getElementById("pfd-title").textContent = `توزيع أرباح سنة ${d.fiscal_year}`;
  document.getElementById("pfd-info").innerHTML = `الحالة: ${pfBadge(d.status)} • الإجمالي: <b>${pfFmt(d.total_amount)}</b> ريال • للسهم: <b>${pfFmt(d.per_share)}</b> • تاريخ الاستحقاق: ${orgEsc(d.record_date || "—")} • مرجع القرار: ${orgEsc(d.decision_ref || "—")} • المصروف لهم: ${paidN} من ${pfItemsOpen.length}`;
  document.getElementById("pfd-actions").innerHTML =
    (d.status === "مقترح" ? `<button class="btn btn-gold" style="font-size:11px" onclick="pfApprove()">اعتماد التوزيع (بقرار الجمعية/الشركاء)</button> <button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="pfDelete()">حذف</button>` : "") +
    (d.status !== "ملغي" && d.status !== "مصروف" && d.status !== "مقترح" ? ` <button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="pfCancel()">إلغاء التوزيع</button>` : "") +
    ` <button class="btn btn-ghost" style="font-size:11px" onclick="pfExport()">تصدير Excel</button>`;
  const canPay = d.status === "معتمد" || d.status === "مصروف جزئيًا" || d.status === "مصروف";
  document.getElementById("pfd-tbody").innerHTML = pfItemsOpen.map(x => `<tr><td>${orgEsc(x.shareholder_name || "—")}</td><td>${pfFmt(x.shares_snapshot)}</td><td>${pfFmt(x.gross_amount)}</td><td>${pfFmt(x.withholding)}</td><td>${pfFmt(x.net_amount)}</td>
    <td>${x.paid ? `<span style="color:var(--green);font-weight:700">صُرف ${orgEsc(x.paid_date || "")}</span>${canPay && d.status !== "مصروف" ? ` <button class="btn-xs" onclick="pfPay(${x.id},false)">تراجع</button>` : ""}` : (canPay ? `<button class="btn-xs primary" onclick="pfPay(${x.id},true)">تعليم كمصروف</button>` : "—")}</td></tr>`).join("");
  openM("m-pf-detail");
}
async function pfSetStatus(status){
  const { error } = await sb.from("profit_distributions").update({ status }).eq("id", pfOpenId);
  if(error){ alert("تعذّر التحديث: " + error.message); return false; }
  await loadCapitalSection(); return true;
}
async function pfApprove(){
  const d = pfCache.find(x => x.id === pfOpenId);
  if(!d.decision_ref){ const ref = await uiPrompt("أدخل مرجع قرار الجمعية العامة أو الشركاء باعتماد التوزيع (رقم/تاريخ):"); if(!ref) return;
    const { error } = await sb.from("profit_distributions").update({ decision_ref: ref }).eq("id", pfOpenId); if(error){ alert(error.message); return; } }
  if(!await uiConfirm("اعتماد التوزيع؟ بعد الاعتماد لا يمكن تعديل المبالغ، ويبدأ تعليم الصرف.")) return;
  if(await pfSetStatus("معتمد")){ logActivity("اعتماد", "توزيع أرباح", `سنة ${d.fiscal_year}`, d.decision_ref || ""); openPfDetail(pfOpenId); }
}
async function pfCancel(){ if(!await uiConfirm("إلغاء التوزيع؟ يبقى محفوظًا في السجل بحالة ملغي.")) return; if(await pfSetStatus("ملغي")) openPfDetail(pfOpenId); }
async function pfDelete(){
  if(!await uiConfirm("حذف هذا التوزيع المقترح نهائيًا؟")) return;
  const { error } = await sb.from("profit_distributions").delete().eq("id", pfOpenId).eq("status", "مقترح");
  if(error){ alert(error.message); return; }
  closeM("m-pf-detail"); loadCapitalSection();
}
async function pfPay(itemId, paid){
  const patch = paid ? { paid: true, paid_date: new Date().toISOString().slice(0,10) } : { paid: false, paid_date: null };
  const { error } = await sb.from("profit_distribution_items").update(patch).eq("id", itemId);
  if(error){ alert("تعذّر التحديث: " + error.message); return; }
  const { data } = await sb.from("profit_distribution_items").select("paid").eq("distribution_id", pfOpenId);
  const n = (data || []).filter(x => x.paid).length;
  await sb.from("profit_distributions").update({ status: n === 0 ? "معتمد" : (n === data.length ? "مصروف" : "مصروف جزئيًا") }).eq("id", pfOpenId);
  await loadCapitalSection(); openPfDetail(pfOpenId);
}
function pfExport(){
  const d = pfCache.find(x => x.id === pfOpenId);
  exportToExcel(pfItemsOpen, [
    { label:"المساهم", key:"shareholder_name" }, { label:"الأسهم", key:"shares_snapshot" }, { label:"المبلغ", key:"gross_amount" },
    { label:"الاستقطاع", key:"withholding" }, { label:"الصافي", key:"net_amount" },
    { label:"الصرف", key:"paid", value: r => r.paid ? "صُرف " + (r.paid_date || "") : "لم يُصرف" }
  ], `توزيع أرباح ${d ? d.fiscal_year : ""}`);
}

/* ───── زيادة رأس المال ───── */
let caDraft = [];
function openCaNew(){
  if(!pfBaseRows().length){ alert("سجّل المساهمين وأسهمهم أولًا."); return; }
  const nv = Number(caCompany && caCompany.share_nominal_value) || 0;
  document.getElementById("ca-method").value = "نقدية";
  document.getElementById("ca-newcap").value = ""; document.getElementById("ca-nominal").value = nv || "";
  ["ca-decision","ca-date","ca-notes"].forEach(i => document.getElementById(i).value = "");
  caDraft = []; caRecalc(); openM("m-ca-new");
}
function caRecalc(){
  const oldShares = pfBaseRows().reduce((s,x) => s + Number(x.shares_count), 0);
  const oldCap = Number(caCompany && caCompany.total_capital) || 0;
  const nominal = Number(document.getElementById("ca-nominal").value) || 0;
  const newCap = Number(document.getElementById("ca-newcap").value) || 0;
  const info = document.getElementById("ca-info"), box = document.getElementById("ca-preview");
  if(!nominal || newCap <= oldCap){ info.textContent = "أدخل قيمة السهم ورأس المال الجديد (أكبر من الحالي).";  box.innerHTML = ""; caDraft = []; return; }
  const newShares = Math.round(newCap / nominal);
  if(Math.abs(newShares * nominal - newCap) > 0.001){ info.textContent = "رأس المال الجديد لا يقبل القسمة على قيمة السهم."; box.innerHTML = ""; caDraft = []; return; }
  const add = newShares - oldShares;
  if(add <= 0){ info.textContent = "عدد الأسهم الجديد يجب أن يزيد عن الحالي."; box.innerHTML = ""; caDraft = []; return; }
  info.innerHTML = `الأسهم الحالية (في السجل): <b>${pfFmt(oldShares)}</b> ← الجديدة: <b>${pfFmt(newShares)}</b> (إضافة <b>${pfFmt(add)}</b> سهم). التوزيع الافتراضي بنسبة الملكية، ويمكن تعديله (مثلًا من لم يكتتب).`;
  let alloc = pfBaseRows().map(s => ({ id: s.id, name: s.name, before: Number(s.shares_count), add: Math.floor(Number(s.shares_count) * add / oldShares) }));
  const rest = add - alloc.reduce((s,x) => s + x.add, 0);
  if(rest) alloc.reduce((a,b) => b.before > a.before ? b : a).add += rest;
  caDraft = alloc;
  box.innerHTML = `<div style="max-height:230px;overflow:auto"><table class="tbl"><thead><tr><th>المساهم</th><th>قبل</th><th>أسهم مضافة</th><th>بعد</th></tr></thead><tbody>${alloc.map((x,i) => `<tr><td>${orgEsc(x.name)}</td><td>${pfFmt(x.before)}</td><td><input type="number" min="0" class="fi" style="width:110px;padding:4px" value="${x.add}" oninput="caEdit(${i},this.value)"></td><td id="ca-after-${i}">${pfFmt(x.before + x.add)}</td></tr>`).join("")}</tbody></table></div><div id="ca-sum" style="font-size:11.5px;margin-top:6px"></div>`;
  caSum();
}
function caEdit(i, v){ caDraft[i].add = Math.max(0, Math.floor(Number(v) || 0)); document.getElementById("ca-after-" + i).textContent = pfFmt(caDraft[i].before + caDraft[i].add); caSum(); }
function caTargetAdd(){ const nominal = Number(document.getElementById("ca-nominal").value) || 0, nc = Number(document.getElementById("ca-newcap").value) || 0; return Math.round(nc / nominal) - pfBaseRows().reduce((s,x) => s + Number(x.shares_count), 0); }
function caSum(){
  const got = caDraft.reduce((s,x) => s + x.add, 0), need = caTargetAdd(), el = document.getElementById("ca-sum");
  if(el) el.innerHTML = got === need ? '<span style="color:var(--green);font-weight:700">✔ المجموع مطابق</span>' : `<span style="color:var(--red);font-weight:700">المجموع ${pfFmt(got)} ويجب أن يساوي ${pfFmt(need)}</span>`;
}
async function saveCaNew(){
  if(!caDraft.length || caDraft.reduce((s,x) => s + x.add, 0) !== caTargetAdd()){ alert("راجع توزيع الأسهم الجديدة: يجب أن يطابق المجموع."); return; }
  const nominal = Number(document.getElementById("ca-nominal").value), newCap = Number(document.getElementById("ca-newcap").value);
  const oldShares = caDraft.reduce((s,x) => s + x.before, 0), newShares = oldShares + caTargetAdd();
  const g = id => document.getElementById(id).value || null;
  const { data: a, error } = await sb.from("capital_actions").insert([{ company_id: currentCompanyId, action_type: "زيادة", method: g("ca-method"), capital_before: Number(caCompany.total_capital) || oldShares * nominal, capital_after: newCap, shares_before: oldShares, shares_after: newShares, nominal_value: nominal, decision_ref: g("ca-decision"), decision_date: g("ca-date"), notes: g("ca-notes"), status: "مسودة", created_by: await pfWho() }]).select().single();
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  const { error: e2 } = await sb.from("capital_action_items").insert(caDraft.map(x => ({ action_id: a.id, company_id: currentCompanyId, shareholder_id: x.id, shareholder_name: x.name, shares_before: x.before, shares_change: x.add, shares_after: x.before + x.add })));
  if(e2){ await sb.from("capital_actions").delete().eq("id", a.id); alert("تعذّر حفظ التفاصيل: " + e2.message); return; }
  logActivity("إنشاء", "زيادة رأس المال", `إلى ${pfFmt(newCap)}`, g("ca-method") || "");
  closeM("m-ca-new"); await loadCapitalSection(); openCaDetail(a.id);
}
let caOpenId = null;
async function openCaDetail(id){
  caOpenId = id; const a = caCache.find(x => x.id === id); if(!a) return;
  const { data, error } = await sb.from("capital_action_items").select("*").eq("action_id", id).order("shares_after",{ascending:false});
  if(error){ alert(error.message); return; }
  document.getElementById("cad-title").textContent = `${a.action_type} رأس المال${a.method ? " — " + a.method : ""}`;
  document.getElementById("cad-info").innerHTML = `الحالة: ${pfBadge(a.status)} • رأس المال: <b>${pfFmt(a.capital_before)}</b> ← <b>${pfFmt(a.capital_after)}</b> • الأسهم: ${pfFmt(a.shares_before)} ← ${pfFmt(a.shares_after)} • القرار: ${orgEsc(a.decision_ref || "—")} ${orgEsc(a.decision_date || "")}`;
  document.getElementById("cad-actions").innerHTML =
    (a.status === "مسودة" ? `<button class="btn btn-gold" style="font-size:11px" onclick="caApprove()">اعتماد بقرار الجمعية غير العادية / الشركاء</button> <button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="caDelete()">حذف المسودة</button>` : "") +
    (a.status === "معتمد" ? `<button class="btn btn-gold" style="font-size:11px" onclick="caExecute()">تنفيذ الزيادة وتحديث السجل</button> <button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="caCancel()">إلغاء</button>` : "");
  document.getElementById("cad-tbody").innerHTML = (data || []).map(x => `<tr><td>${orgEsc(x.shareholder_name || "—")}</td><td>${pfFmt(x.shares_before)}</td><td>${pfFmt(x.shares_change)}</td><td>${pfFmt(x.shares_after)}</td></tr>`).join("");
  openM("m-ca-detail");
}
async function caApprove(){
  const a = caCache.find(x => x.id === caOpenId), patch = {};
  if(!a.decision_ref){ const r = await uiPrompt("أدخل مرجع قرار الجمعية غير العادية أو الشركاء (رقم):"); if(!r) return; patch.decision_ref = r; }
  if(!a.decision_date){ const d = await uiPrompt("تاريخ القرار (YYYY-MM-DD):", new Date().toISOString().slice(0,10)); if(!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)){ alert("تاريخ غير صحيح."); return; } patch.decision_date = d; }
  if(!await uiConfirm("اعتماد الإجراء؟ لن تتغير أسهم المساهمين إلا عند الضغط على «تنفيذ».")) return;
  const { error } = await sb.from("capital_actions").update({ ...patch, status: "معتمد" }).eq("id", caOpenId);
  if(error){ alert(error.message); return; }
  await loadCapitalSection(); openCaDetail(caOpenId);
}
async function caExecute(){
  if(!await uiConfirm("تنفيذ زيادة رأس المال؟ ستتحدّث أسهم المساهمين وإجمالي أسهم الشركة ورأس المال، ولا يمكن التراجع من الواجهة.")) return;
  const { error } = await sb.rpc("apply_capital_action", { p_action_id: caOpenId });
  if(error){ alert("تعذّر التنفيذ: " + error.message); return; }
  logActivity("تنفيذ", "زيادة رأس المال", "", `إجراء ${caOpenId}`);
  await loadShareholders(); await loadCapitalSection(); openCaDetail(caOpenId);
}
async function caCancel(){ if(!await uiConfirm("إلغاء الإجراء؟")) return; await sb.from("capital_actions").update({ status: "ملغي" }).eq("id", caOpenId); await loadCapitalSection(); openCaDetail(caOpenId); }
async function caDelete(){ if(!await uiConfirm("حذف المسودة نهائيًا؟")) return; const { error } = await sb.from("capital_actions").delete().eq("id", caOpenId).eq("status","مسودة"); if(error){ alert(error.message); return; } closeM("m-ca-detail"); loadCapitalSection(); }
