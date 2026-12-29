/* ══ توزيعات الأرباح + الإجراءات على رأس المال (سجل المساهمين) ══
   الجداول: profit_distributions / profit_distribution_items / capital_actions / capital_action_items
   تنفيذ زيادة رأس المال يتم عبر الدالة المحمية apply_capital_action فقط. */
let pfCache = [], caCache = [], pfItemsOpen = [], pfOpenId = null, caCompany = null;
const pfPer = n => (Number(n) || 0).toLocaleString("ar-SA-u-ca-gregory", { maximumFractionDigits: 4 });
/* نصيب السهم: مبلغ + نسبة من القيمة الاسمية (إن وُجدت) */
function pfPerTxt(per, nominal){
  const nv = Number(nominal) || 0;
  return `${pfPer(per)} ريال` + (nv > 0 ? ` (${pfPer(Number(per) / nv * 100)}% من قيمة السهم الاسمية ${pfPer(nv)} ريال)` : "");
}
const PF_DONE = ["معتمد","مصروف جزئيًا","مصروف"];
const pfStat = (v, l, c) => `<div style="flex:1;min-width:140px;text-align:center;padding:10px 6px"><div style="font-size:19px;font-weight:900;color:${c || "var(--navy)"}">${v}</div><div style="font-size:11px;color:var(--gray3);margin-top:2px">${l}</div></div>`;
const pfFmt = n => (Number(n) || 0).toLocaleString("ar-SA-u-ca-gregory", { maximumFractionDigits: 2 });
async function pfWho(){ try{ const { data } = await sb.auth.getUser(); return data && data.user ? data.user.email : null; }catch(_){ return null; } }
const pfRound = n => Math.round((Number(n) || 0) * 100) / 100;
const PF_STATUS_COLOR = { "مقترح": "var(--gray3)", "معتمد": "var(--primary)", "مصروف جزئيًا": "var(--orange)", "مصروف": "var(--green)", "ملغي": "var(--red)", "مسودة": "var(--gray3)", "منفّذ": "var(--green)", "مرفوع للمجلس": "var(--orange)", "أوصى به المجلس": "var(--green)", "لم يوصِ به المجلس": "var(--red)", "مرفوع للجمعية": "var(--orange)" };
const PF_PRE = ["مقترح","مسودة","مرفوع للمجلس","أوصى به المجلس","لم يوصِ به المجلس","مرفوع للجمعية"];
const PF_BOARD_TYPES = ["اجتماع مجلس الإدارة الدوري","اجتماع طارئ"];
const pfIsJSC = () => /مساهمة/.test(currentCompanyType || "");

/* ══ مسار المجلس ← الجمعية: يُرفع المقترح كبند لأقرب اجتماع مجلس للتوصية، ثم لأقرب جمعية (عادية للأرباح، غير عادية لرأس المال) ══ */
const PF_KIND = { pf: { table: "profit_distributions", agm: "عادية", cache: () => pfCache, reload: () => openPfDetail }, ca: { table: "capital_actions", agm: "غير عادية", cache: () => caCache, reload: () => openCaDetail } };
function pfDaysTo(dateStr){ return Math.ceil((new Date(String(dateStr).slice(0,10) + "T00:00:00") - new Date(new Date().toDateString())) / 86400000); }
async function pfNearest(types, minDays, agmType){
  const today = new Date().toISOString().slice(0,10);
  const { data, error } = await sb.from("meetings").select("id,title,meeting_date,meeting_type,agm_type").eq("company_id", currentCompanyId).gte("meeting_date", today).order("meeting_date",{ascending:true});
  if(error) return null;
  return (data || []).find(m => types.includes(m.meeting_type) && (!agmType || (m.agm_type || "عادية") === agmType) && pfDaysTo(m.meeting_date) >= minDays) || null;
}
function pfAgendaText(kind, r){
  if(kind === "pf") return `توزيع أرباح عن السنة المالية ${r.fiscal_year} بإجمالي ${pfFmt(r.total_amount)} ريال (${pfFmt(r.per_share)} ريال للسهم)`;
  return `${r.action_type} رأس المال من ${pfFmt(r.capital_before)} إلى ${pfFmt(r.capital_after)} ريال${r.method ? " (" + r.method + ")" : ""}`;
}
async function flowToBoard(kind, id){
  const K = PF_KIND[kind], r = K.cache().find(x => x.id === id); if(!r) return;
  const m = await pfNearest(PF_BOARD_TYPES, 0);
  if(!m){ alert("لا يوجد اجتماع مجلس قادم. أنشئ اجتماع مجلس من صفحة الاجتماعات ثم أعد المحاولة."); return; }
  if(typeof minutesIsLocked === "function" && await minutesIsLocked(m.id)){ alert("بدأ التوقيع على محضر أقرب اجتماع فلا يمكن إضافة بند إليه."); return; }
  const text = "التوصية للجمعية العامة بـ" + pfAgendaText(kind, r);
  if(!await uiConfirm(`سيُضاف بند التوصية إلى «${m.title || m.meeting_type}» بتاريخ ${m.meeting_date}، ليصوّت عليه المجلس. متابعة؟`)) return;
  const { data: ex } = await sb.from("vote_topics").select("id").eq("meeting_id", m.id);
  const t = await sb.from("vote_topics").insert([{ meeting_id: m.id, topic_text: text, sort_order: (ex || []).length, company_id: currentCompanyId }]);
  if(t.error){ alert("تعذّر إضافة البند: " + t.error.message); return; }
  const dec = await sb.from("board_decisions").insert([{ meeting_id: m.id, decision_text: text, company_id: currentCompanyId }]).select().single();
  if(dec.error || !dec.data){ alert("أُضيف البند لكن تعذّر إنشاء القرار القابل للتصويت: " + (dec.error ? dec.error.message : "")); return; }
  const u = await sb.from(K.table).update({ status: "مرفوع للمجلس", board_meeting_id: m.id, board_decision_id: dec.data.id }).eq("id", id);
  if(u.error){ alert(u.error.message); return; }
  logActivity("رفع للمجلس", kind === "pf" ? "توزيع أرباح" : "إجراء رأس المال", text.slice(0, 80), `اجتماع ${m.meeting_date}`);
  await loadCapitalSection(); K.reload()(id);
}
async function flowReadBoard(kind, id){
  const K = PF_KIND[kind], r = K.cache().find(x => x.id === id); if(!r || !r.board_decision_id) return;
  const { data: votes } = await sb.from("board_decision_votes").select("vote").eq("decision_id", r.board_decision_id);
  if(!votes || !votes.length){ alert("لم يصوّت المجلس على البند بعد. بعد التصويت اضغط هذا الزر لتسجيل التوصية."); return; }
  const yes = votes.filter(v => v.vote === "موافق").length, no = votes.filter(v => v.vote === "معارض").length, abs = votes.filter(v => v.vote === "ممتنع").length, conf = votes.filter(v => v.vote === "تعارض مصالح").length;
  const cast = votes.length - conf; let rec;
  if(yes * 2 > cast) rec = true; else if(yes * 2 === cast) rec = await uiConfirm("تساوت الأصوات. هل رجّح رئيس الاجتماع الموافقة؟ (نعم = توصية بالموافقة)"); else rec = false;
  const { error } = await sb.from(K.table).update({ status: rec ? "أوصى به المجلس" : "لم يوصِ به المجلس", board_recommendation: `موافق ${yes} • معارض ${no} • ممتنع ${abs}${conf ? " • تعارض مصالح " + conf : ""}` }).eq("id", id);
  if(error){ alert(error.message); return; }
  await loadCapitalSection(); K.reload()(id);
}
async function flowToAgm(kind, id){
  const K = PF_KIND[kind], r = K.cache().find(x => x.id === id); if(!r) return;
  const m = await pfNearest(["الجمعية العامة"], 10, K.agm);
  if(!m){ alert(`لا توجد جمعية عامة ${K.agm} قادمة يتبقى على موعدها ١٠ أيام أو أكثر. أنشئ الجمعية من صفحة الجمعيات العامة ثم أعد المحاولة.`); return; }
  if(!await uiConfirm(`سيُضاف بند «${pfAgendaText(kind, r)}» إلى جمعية ${K.agm} بتاريخ ${m.meeting_date}. متابعة؟`)) return;
  const { data: ex } = await sb.from("vote_topics").select("id").eq("meeting_id", m.id);
  const t = await sb.from("vote_topics").insert([{ meeting_id: m.id, topic_text: "الموافقة على " + pfAgendaText(kind, r), sort_order: (ex || []).length, company_id: currentCompanyId }]).select().single();
  if(t.error){ alert("تعذّر إضافة البند: " + t.error.message); return; }
  const u = await sb.from(K.table).update({ status: "مرفوع للجمعية", agm_meeting_id: m.id, agm_topic_id: t.data ? t.data.id : null }).eq("id", id);
  if(u.error){ alert(u.error.message); return; }
  logActivity("رفع للجمعية", kind === "pf" ? "توزيع أرباح" : "إجراء رأس المال", pfAgendaText(kind, r).slice(0, 80), `جمعية ${m.meeting_date}`);
  await loadCapitalSection(); K.reload()(id);
}
async function flowMeetingsInfo(r){
  const ids = [r.board_meeting_id, r.agm_meeting_id].filter(Boolean); if(!ids.length) return "";
  const { data } = await sb.from("meetings").select("id,title,meeting_date").in("id", ids);
  const f = id => { const m = (data || []).find(x => x.id === id); return m ? `${orgEsc(m.title || "")} (${orgEsc(m.meeting_date || "")})` : ""; };
  return (r.board_meeting_id ? `<div>اجتماع المجلس: ${f(r.board_meeting_id)}${r.board_recommendation ? " — توصية: " + orgEsc(r.board_recommendation) : ""}</div>` : "") + (r.agm_meeting_id ? `<div>الجمعية العامة: ${f(r.agm_meeting_id)}</div>` : "");
}
function flowButtons(kind, r){
  const first = r.status === "مقترح" || r.status === "مسودة", jsc = pfIsJSC(), id = r.id;
  const b = (fn, label, gold) => `<button class="btn ${gold ? "btn-gold" : "btn-ghost"}" style="font-size:11px" onclick="${fn}">${label}</button> `;
  let h = "";
  if(first) h += b(`flowToBoard('${kind}',${id})`, "رفع لأقرب اجتماع مجلس للتوصية", true);
  if(r.status === "مرفوع للمجلس") h += b(`flowReadBoard('${kind}',${id})`, "تسجيل نتيجة تصويت المجلس", true);
  if(r.status === "أوصى به المجلس") h += b(`flowToAgm('${kind}',${id})`, "رفع لأقرب جمعية عامة", true);
  if(r.status === "لم يوصِ به المجلس") h += b(`flowToAgm('${kind}',${id})`, "رفع للجمعية رغم عدم التوصية");
  if(r.status === "مرفوع للجمعية") h += b(kind === "pf" ? "pfApprove()" : "caApprove()", "اعتماد بعد قرار الجمعية", true);
  if(!jsc && PF_PRE.includes(r.status) && r.status !== "مرفوع للجمعية") h += b(kind === "pf" ? "pfApprove()" : "caApprove()", "اعتماد مباشر بقرار الشركاء/المالك");
  return h;
}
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
    const done = pfCache.filter(x => PF_DONE.includes(x.status)), tot = done.reduce((a, x) => a + Number(x.total_amount || 0), 0), cap = Number(caCompany.total_capital) || 0;
    const sm = document.getElementById("pfSummary");
    if(sm) sm.innerHTML = done.length ? `<div class="card"><div class="card-body" style="display:flex;flex-wrap:wrap;gap:4px;padding:6px 10px">${pfStat(pfFmt(tot), "إجمالي ما وُزّع (ريال)", "var(--green)")}${pfStat(done.length, "عدد التوزيعات المعتمدة")}${pfStat([...new Set(done.map(x => x.fiscal_year))].length, "عدد السنوات")}${cap > 0 ? pfStat(pfPer(tot / cap * 100) + "%", "نسبة المُوزَّع من رأس المال") : ""}${cap > 0 ? pfStat(pfPer(tot / cap * 100 / Math.max(1, new Set(done.map(x => x.fiscal_year)).size)) + "%", "متوسط العائد السنوي على رأس المال") : ""}</div></div>` : "";
    pfBody.innerHTML = pfCache.length ? pfCache.map(x => `<tr>
      <td>${x.fiscal_year}</td><td>${orgEsc(x.kind)}</td><td>${pfFmt(x.total_amount)}</td><td>${x.per_share != null ? pfPer(x.per_share) : "—"}${Number(caCompany.share_nominal_value) > 0 && x.per_share != null ? `<div style="font-size:10.5px;color:var(--gray3)">${pfPer(Number(x.per_share) / Number(caCompany.share_nominal_value) * 100)}% من القيمة الاسمية</div>` : ""}</td>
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
  box.innerHTML = `<div style="font-size:11.5px;margin-bottom:6px">إجمالي الأسهم: <b>${pfFmt(r.totalShares)}</b> • الإجمالي: <b>${pfFmt(r.total)}</b> ريال • نصيب السهم: <b>${pfPerTxt(r.per, caCompany && caCompany.share_nominal_value)}</b></div>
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
  document.getElementById("pfd-info").innerHTML = `الحالة: ${pfBadge(d.status)} • الإجمالي: <b>${pfFmt(d.total_amount)}</b> ريال • نصيب السهم: <b>${pfPerTxt(d.per_share, caCompany && caCompany.share_nominal_value)}</b> • تاريخ الاستحقاق: ${orgEsc(d.record_date || "—")} • مرجع القرار: ${orgEsc(d.decision_ref || "—")} • المصروف لهم: ${paidN} من ${pfItemsOpen.length}`;
  document.getElementById("pfd-actions").innerHTML = flowButtons("pf", d) +
    (d.status === "مقترح" ? `<button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="pfDelete()">حذف</button> ` : "") +
    (d.status !== "ملغي" && d.status !== "مصروف" && d.status !== "مقترح" ? `<button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="pfCancel()">إلغاء التوزيع</button> ` : "") +
    `<button class="btn btn-ghost" style="font-size:11px" onclick="pfExport()">تصدير Excel</button>`;
  document.getElementById("pfd-flow").innerHTML = await flowMeetingsInfo(d);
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
  if(!d.declared_date){ const dd = await uiPrompt("تاريخ قرار التوزيع (YYYY-MM-DD):", new Date().toISOString().slice(0,10)); if(!dd || !/^\d{4}-\d{2}-\d{2}$/.test(dd)){ alert("تاريخ غير صحيح."); return; }
    const { error } = await sb.from("profit_distributions").update({ declared_date: dd }).eq("id", pfOpenId); if(error){ alert(error.message); return; } }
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

/* ───── زيادة / تخفيض رأس المال ───── */
let caDraft = [], caOpenId = null;
const caType = () => (document.getElementById("ca-type").value || "زيادة");
function openCaNew(type){
  type = type === "تخفيض" ? "تخفيض" : "زيادة";
  if(!pfBaseRows().length){ alert("سجّل المساهمين وأسهمهم أولًا."); return; }
  const nv = Number(caCompany && caCompany.share_nominal_value) || 0;
  document.getElementById("ca-type").value = type;
  document.getElementById("ca-new-title").textContent = type === "زيادة" ? "زيادة رأس المال" : "تخفيض رأس المال";
  document.getElementById("ca-method").innerHTML = (type === "زيادة" ? ["نقدية","أسهم مجانية من الأرباح المبقاة","تحويل دين إلى أسهم","أخرى"] : ["إلغاء أسهم","تخفيض القيمة الاسمية للسهم"]).map(x => `<option>${x}</option>`).join("");
  document.getElementById("ca-reason-wrap").style.display = type === "تخفيض" ? "" : "none";
  document.getElementById("ca-reason").value = "";
  document.getElementById("ca-newcap").value = ""; document.getElementById("ca-nominal").value = nv || "";
  ["ca-decision","ca-date","ca-notes"].forEach(i => document.getElementById(i).value = "");
  caDraft = []; caRecalc(); openM("m-ca-new");
}
function caMethodNominal(){ return caType() === "تخفيض" && document.getElementById("ca-method").value === "تخفيض القيمة الاسمية للسهم"; }
function caState(){
  const oldShares = pfBaseRows().reduce((s,x) => s + Number(x.shares_count), 0), oldCap = Number(caCompany && caCompany.total_capital) || 0;
  const nominal = Number(document.getElementById("ca-nominal").value) || 0, newCap = Number(document.getElementById("ca-newcap").value) || 0, type = caType();
  return { oldShares, oldCap, nominal, newCap, type };
}
function caRecalc(){
  const { oldShares, oldCap, nominal, newCap, type } = caState();
  const info = document.getElementById("ca-info"), box = document.getElementById("ca-preview");
  caDraft = []; box.innerHTML = "";
  const bad = m => { info.textContent = m; };
  if(!nominal || !newCap) return bad("أدخل قيمة السهم الحالية ورأس المال الجديد.");
  if(type === "زيادة" && newCap <= oldCap) return bad("رأس المال الجديد يجب أن يكون أكبر من الحالي.");
  if(type === "تخفيض" && newCap >= oldCap) return bad("رأس المال الجديد يجب أن يكون أصغر من الحالي.");
  let newShares, delta;
  if(caMethodNominal()){
    const nn = newCap / oldShares;
    info.innerHTML = `الأسهم ثابتة (<b>${pfFmt(oldShares)}</b>) وتصبح قيمة السهم الاسمية <b>${pfFmt(nn)}</b> ريال بدل ${pfFmt(nominal)}. لا يتغير عدد أسهم أي مساهم.`;
    caDraft = pfBaseRows().map(s => ({ id: s.id, name: s.name, before: Number(s.shares_count), add: 0 }));
    return;
  }
  newShares = Math.round(newCap / nominal);
  if(Math.abs(newShares * nominal - newCap) > 0.001) return bad("رأس المال الجديد لا يقبل القسمة على قيمة السهم.");
  delta = Math.abs(newShares - oldShares);
  if(delta <= 0) return bad("عدد الأسهم الجديد يجب أن يختلف عن الحالي.");
  if(type === "تخفيض" && newShares < 1) return bad("لا يمكن إلغاء جميع الأسهم.");
  const sign = type === "زيادة" ? 1 : -1;
  info.innerHTML = `الأسهم الحالية (في السجل): <b>${pfFmt(oldShares)}</b> ← الجديدة: <b>${pfFmt(newShares)}</b> (${type === "زيادة" ? "إضافة" : "إلغاء"} <b>${pfFmt(delta)}</b> سهم). التوزيع الافتراضي بنسبة الملكية، ويمكن تعديله.`;
  let alloc = pfBaseRows().map(s => ({ id: s.id, name: s.name, before: Number(s.shares_count), add: Math.floor(Number(s.shares_count) * delta / oldShares) }));
  const rest = delta - alloc.reduce((s,x) => s + x.add, 0);
  if(rest) alloc.reduce((a,b) => b.before > a.before ? b : a).add += rest;
  if(type === "تخفيض") alloc.forEach(x => { if(x.add > x.before) x.add = x.before; });
  caDraft = alloc;
  box.innerHTML = `<div style="max-height:230px;overflow:auto"><table class="tbl"><thead><tr><th>المساهم</th><th>قبل</th><th>${type === "زيادة" ? "أسهم مضافة" : "أسهم ملغاة"}</th><th>بعد</th></tr></thead><tbody>${alloc.map((x,i) => `<tr><td>${orgEsc(x.name)}</td><td>${pfFmt(x.before)}</td><td><input type="number" min="0" class="fi" style="width:110px;padding:4px" value="${x.add}" oninput="caEdit(${i},this.value)"></td><td id="ca-after-${i}">${pfFmt(x.before + sign * x.add)}</td></tr>`).join("")}</tbody></table></div><div id="ca-sum" style="font-size:11.5px;margin-top:6px"></div>`;
  caSum();
}
function caEdit(i, v){
  const sign = caType() === "زيادة" ? 1 : -1;
  caDraft[i].add = Math.max(0, Math.floor(Number(v) || 0));
  document.getElementById("ca-after-" + i).textContent = pfFmt(caDraft[i].before + sign * caDraft[i].add); caSum();
}
function caTargetAdd(){ const { oldShares, nominal, newCap } = caState(); return caMethodNominal() ? 0 : Math.abs(Math.round(newCap / nominal) - oldShares); }
function caSum(){
  const got = caDraft.reduce((s,x) => s + x.add, 0), need = caTargetAdd(), el = document.getElementById("ca-sum");
  const neg = caType() === "تخفيض" && caDraft.some(x => x.add > x.before);
  if(el) el.innerHTML = neg ? '<span style="color:var(--red);font-weight:700">لا يمكن إلغاء أسهم أكثر مما يملكه المساهم</span>' : (got === need ? '<span style="color:var(--green);font-weight:700">✔ المجموع مطابق</span>' : `<span style="color:var(--red);font-weight:700">المجموع ${pfFmt(got)} ويجب أن يساوي ${pfFmt(need)}</span>`);
}
async function saveCaNew(){
  const { oldShares, oldCap, nominal, newCap, type } = caState();
  if(!caDraft.length || caDraft.reduce((s,x) => s + x.add, 0) !== caTargetAdd() || (type === "تخفيض" && caDraft.some(x => x.add > x.before))){ alert("راجع توزيع الأسهم: يجب أن يطابق المجموع."); return; }
  const sign = type === "زيادة" ? 1 : -1, nomMode = caMethodNominal();
  const newShares = oldShares + sign * caTargetAdd(), newNominal = nomMode ? newCap / oldShares : nominal;
  const g = id => document.getElementById(id).value || null;
  const { data: a, error } = await sb.from("capital_actions").insert([{ company_id: currentCompanyId, action_type: type, method: g("ca-method"), reason: type === "تخفيض" ? g("ca-reason") : null, capital_before: oldCap || oldShares * nominal, capital_after: newCap, shares_before: oldShares, shares_after: newShares, nominal_value: newNominal, decision_ref: g("ca-decision"), decision_date: g("ca-date"), notes: g("ca-notes"), status: "مسودة", created_by: await pfWho() }]).select().single();
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  const { error: e2 } = await sb.from("capital_action_items").insert(caDraft.map(x => ({ action_id: a.id, company_id: currentCompanyId, shareholder_id: x.id, shareholder_name: x.name, shares_before: x.before, shares_change: sign * x.add, shares_after: x.before + sign * x.add })));
  if(e2){ await sb.from("capital_actions").delete().eq("id", a.id); alert("تعذّر حفظ التفاصيل: " + e2.message); return; }
  logActivity("إنشاء", type + " رأس المال", `إلى ${pfFmt(newCap)}`, g("ca-method") || "");
  closeM("m-ca-new"); await loadCapitalSection(); openCaDetail(a.id);
}
async function openCaDetail(id){
  caOpenId = id; const a = caCache.find(x => x.id === id); if(!a) return;
  const { data, error } = await sb.from("capital_action_items").select("*").eq("action_id", id).order("shares_after",{ascending:false});
  if(error){ alert(error.message); return; }
  const red = a.action_type === "تخفيض", live = !["منفّذ","ملغي"].includes(a.status);
  document.getElementById("cad-title").textContent = `${a.action_type} رأس المال${a.method ? " — " + a.method : ""}`;
  document.getElementById("cad-info").innerHTML = `الحالة: ${pfBadge(a.status)} • رأس المال: <b>${pfFmt(a.capital_before)}</b> ← <b>${pfFmt(a.capital_after)}</b> • الأسهم: ${pfFmt(a.shares_before)} ← ${pfFmt(a.shares_after)}${a.nominal_value ? ` • قيمة السهم: ${pfFmt(a.nominal_value)}` : ""} • القرار: ${orgEsc(a.decision_ref || "—")} ${orgEsc(a.decision_date || "")}${a.reason ? ` • السبب: ${orgEsc(a.reason)}` : ""}`;
  document.getElementById("cad-flow").innerHTML = await flowMeetingsInfo(a);
  let chk = "";
  if(red && live){
    chk = `<div style="background:#FBF4E3;border:1px solid #F0E3C4;border-radius:10px;padding:10px 12px;margin:8px 0;font-size:12px;line-height:2">
      <b>متطلبات التخفيض قبل التنفيذ</b> (نموذجا «بيان الأسباب الموجبة» و«دعوة الدائنين» منشوران في دليل تخفيض رأس المال على موقع وزارة التجارة):<br>
      <label><input type="checkbox" ${a.reasons_statement_done ? "checked" : ""} onchange="caSaveChecklist()" id="cad-reasons"> أُعدّ بيان الأسباب الموجبة للتخفيض</label><br>
      دعوة الدائنين بتاريخ: <input type="date" class="fi" style="width:150px;padding:3px" id="cad-notice" value="${orgEsc(a.creditors_notice_date || "")}" onchange="caSaveChecklist()">
      ونهاية مهلة الاعتراض: <input type="date" class="fi" style="width:150px;padding:3px" id="cad-objend" value="${orgEsc(a.objection_end_date || "")}" onchange="caSaveChecklist()">
      <div style="font-size:11px;color:var(--gray3)">المدة يحددها النظام والإجراء المعتمد؛ أدخل التاريخ الذي تنتهي فيه المهلة، ولا يُنفَّذ التخفيض قبله.</div></div>`;
  }
  document.getElementById("cad-check").innerHTML = chk;
  document.getElementById("cad-actions").innerHTML = flowButtons("ca", a) +
    (a.status === "مسودة" ? `<button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="caDelete()">حذف المسودة</button> ` : "") +
    (a.status === "معتمد" ? `<button class="btn btn-gold" style="font-size:11px" onclick="caExecute()">تنفيذ ${a.action_type === "زيادة" ? "الزيادة" : "التخفيض"} وتحديث السجل</button> ` : "") +
    (live && a.status !== "مسودة" ? `<button class="btn btn-ghost" style="font-size:11px;color:var(--red)" onclick="caCancel()">إلغاء</button>` : "");
  document.getElementById("cad-tbody").innerHTML = (data || []).map(x => `<tr><td>${orgEsc(x.shareholder_name || "—")}</td><td>${pfFmt(x.shares_before)}</td><td><span dir="ltr">${Number(x.shares_change) > 0 ? "+" : ""}${pfFmt(x.shares_change)}</span></td><td>${pfFmt(x.shares_after)}</td></tr>`).join("");
  openM("m-ca-detail");
}
async function caSaveChecklist(){
  const patch = { reasons_statement_done: document.getElementById("cad-reasons").checked, creditors_notice_date: document.getElementById("cad-notice").value || null, objection_end_date: document.getElementById("cad-objend").value || null };
  if(patch.creditors_notice_date && patch.objection_end_date && patch.objection_end_date < patch.creditors_notice_date){ alert("نهاية المهلة قبل تاريخ الدعوة."); return; }
  const { error } = await sb.from("capital_actions").update(patch).eq("id", caOpenId);
  if(error){ alert(error.message); return; }
  const a = caCache.find(x => x.id === caOpenId); if(a) Object.assign(a, patch);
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
  if(!await uiConfirm("تنفيذ الإجراء؟ ستتحدّث أسهم المساهمين وإجمالي أسهم الشركة ورأس المال، ولا يمكن التراجع من الواجهة.")) return;
  const { error } = await sb.rpc("apply_capital_action", { p_action_id: caOpenId });
  if(error){ alert("تعذّر التنفيذ: " + error.message); return; }
  logActivity("تنفيذ", "إجراء على رأس المال", "", `إجراء ${caOpenId}`);
  await loadShareholders(); await loadCapitalSection(); openCaDetail(caOpenId);
}
async function caCancel(){ if(!await uiConfirm("إلغاء الإجراء؟")) return; await sb.from("capital_actions").update({ status: "ملغي" }).eq("id", caOpenId); await loadCapitalSection(); openCaDetail(caOpenId); }
async function caDelete(){ if(!await uiConfirm("حذف المسودة نهائيًا؟")) return; const { error } = await sb.from("capital_actions").delete().eq("id", caOpenId).eq("status","مسودة"); if(error){ alert(error.message); return; } closeM("m-ca-detail"); loadCapitalSection(); }

/* ───── توزيعاتي: المساهم يرى توزيعاته المعتمدة هو فقط (دالة محمية في قاعدة البيانات) ───── */
async function loadMyProfit(){
  const tb = document.getElementById("myProfitTbody"), sm = document.getElementById("myProfitSummary");
  if(!tb) return;
  const { data, error } = await sb.rpc("my_profit_distributions", { p_company_id: currentCompanyId });
  if(error){ tb.innerHTML = errorRowHTML(8, orgEsc(error.message)); return; }
  const rows = data || [];
  const inv = ((await sb.rpc("my_investment", { p_company_id: currentCompanyId })).data || [])[0] || {};
  const sh = Number(inv.shares_count) || 0, nominal = Number(inv.share_nominal_value) || 0;
  const invested = Number(inv.paid_value) || (nominal * sh), cap = Number(inv.total_capital) || 0;
  const gross = rows.reduce((a, x) => a + Number(x.gross_amount || 0), 0), net = rows.reduce((a, x) => a + Number(x.net_amount || 0), 0);
  const paid = rows.filter(x => x.paid).reduce((a, x) => a + Number(x.net_amount || 0), 0), due = net - paid;
  const yrs = new Set(rows.map(x => x.fiscal_year)).size;
  sm.innerHTML = rows.length ? `<div style="display:flex;flex-wrap:wrap;gap:4px">${invested > 0 ? pfStat(pfFmt(invested), "قيمة استثمارك المدفوعة (ريال)") : ""}${pfStat(pfFmt(sh), "عدد أسهمك")}${pfStat(pfFmt(gross), "إجمالي ما وُزّع لك (ريال)", "var(--green)")}${invested > 0 ? pfStat(pfPer(gross / invested * 100) + "%", "نسبة ما وُزّع إلى استثمارك") : ""}${invested > 0 && yrs ? pfStat(pfPer(gross / invested * 100 / yrs) + "%", `متوسط العائد السنوي (${yrs} ${yrs > 2 && yrs < 11 ? "سنوات" : "سنة"})`) : ""}${pfStat(pfFmt(paid), "المصروف لك (ريال)")}${pfStat(pfFmt(due), "مستحق غير مصروف (ريال)", "var(--orange)")}</div>
  <div style="font-size:10.5px;color:var(--gray3);margin-top:6px">الإجمالي قبل الاستقطاع إن وُجد. النسب محسوبة على ما وُزّع فعليًا ومعتمدًا فقط.</div>` : '<div style="font-size:12px;color:var(--gray3)">لا توزيعات معتمدة بعد.</div>';
  const { data: co } = await sb.from("companies").select("share_nominal_value").eq("id", currentCompanyId).single();
  const nv = Number(co && co.share_nominal_value) || 0;
  tb.innerHTML = rows.length ? rows.map(x => { const per = Number(x.shares_snapshot) ? Number(x.gross_amount) / Number(x.shares_snapshot) : 0; return `<tr><td>${x.fiscal_year}</td><td>${pfFmt(x.shares_snapshot)}</td><td><b>${pfPer(per)}</b> ريال${nv > 0 ? `<div style="font-size:10.5px;color:var(--gray3)">${pfPer(per / nv * 100)}% من القيمة الاسمية</div>` : ""}</td><td>${pfFmt(x.gross_amount)}</td><td>${pfFmt(x.withholding)}</td><td>${pfFmt(x.net_amount)}</td><td>${orgEsc(x.record_date || "—")}</td><td>${x.paid ? `<span style="color:var(--green);font-weight:700">صُرف ${orgEsc(x.paid_date || "")}</span>` : '<span style="color:var(--orange);font-weight:700">قيد الصرف</span>'}</td></tr>`; }).join("") : emptyRowHTML(8, "لا توجد توزيعات أرباح معتمدة لك حتى الآن.");
}
