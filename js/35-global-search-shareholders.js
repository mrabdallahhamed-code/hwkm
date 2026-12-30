async function runGlobalSearch(q){
  const box = document.getElementById("globalSearchResults");
  if(!box || !currentCompanyId) return;
  box.style.display = "block";
  box.innerHTML = '<div style="text-align:center;color:var(--gray3);font-size:12px;padding:14px">جارِ البحث...</div>';

  const like = `%${q}%`;
  const [members, meetings, policies, risks, committees, archive, shareholders, structure, signing, ownRisks, decisions] = await Promise.all([
    sb.from("board_members").select("id,name").eq("company_id",currentCompanyId).ilike("name", like).limit(5),
    sb.from("meetings").select("id,title").eq("company_id",currentCompanyId).ilike("title", like).limit(5),
    sb.from("policies").select("id,policy_name").eq("company_id",currentCompanyId).ilike("policy_name", like).limit(5),
    sb.from("risks").select("id,risk_name").eq("company_id",currentCompanyId).ilike("risk_name", like).limit(5),
    sb.from("committees").select("id,committee_name").eq("company_id",currentCompanyId).ilike("committee_name", like).limit(5),
    sb.from("archive_documents").select("id,document_name").eq("company_id",currentCompanyId).ilike("document_name", like).limit(5),
    sb.from("shareholders").select("id,name").eq("company_id",currentCompanyId).ilike("name", like).limit(5),
    sb.from("org_structure").select("id,position_title,holder_name").eq("company_id",currentCompanyId).or(`position_title.ilike.${like},holder_name.ilike.${like}`).limit(5),
    sb.from("signing_documents").select("id,document_name").eq("company_id",currentCompanyId).ilike("document_name", like).limit(5),
    sb.from("company_risks").select("id,title").eq("company_id",currentCompanyId).ilike("title", like).limit(5),
    sb.from("board_decisions").select("id,decision_text").eq("company_id",currentCompanyId).ilike("decision_text", like).limit(5)
  ]);

  const groups = [
    { label:"أعضاء المجلس", icon:"👤", page:"members", items:(members.data||[]).map(r=>r.name) },
    { label:"الاجتماعات", icon:"📅", page:"meetings", items:(meetings.data||[]).map(r=>r.title) },
    { label:"السياسات", icon:"📜", page:"governance", items:(policies.data||[]).map(r=>r.policy_name) },
    { label:"المخاطر", icon:"⚠️", page:"risks", items:(risks.data||[]).map(r=>r.risk_name).concat((ownRisks.data||[]).map(r=>r.title)) },
    { label:"القرارات", icon:"⚖️", page:"decisiontracking", items:(decisions.data||[]).map(r=>String(r.decision_text).slice(0,70)) },
    { label:"اللجان", icon:"🏛️", page:"committees", items:(committees.data||[]).map(r=>r.committee_name) },
    { label:"الأرشيف", icon:"🗄️", page:"archive", items:(archive.data||[]).map(r=>r.document_name) },
    { label:"المساهمون", icon:"📇", page:"shareholders", items:(shareholders.data||[]).map(r=>r.name) },
    { label:"الهيكل التنظيمي", icon:"🌳", page:"structure", items:(structure.data||[]).map(r=>r.position_title+(r.holder_name?(' — '+r.holder_name):'')) },
    { label:"التوقيع الإلكتروني", icon:"✍️", page:"signing", items:(signing.data||[]).map(r=>r.document_name) }
  ].filter(g => g.items.length > 0);

  if(groups.length === 0){
    box.innerHTML = '<div style="text-align:center;color:var(--gray3);font-size:12px;padding:14px">لا توجد نتائج مطابقة.</div>';
    return;
  }

  box.innerHTML = groups.map(g => `
    <div style="padding:8px 8px 4px;font-size:10.5px;font-weight:700;color:var(--gray3)">${g.icon} ${g.label}</div>
    ${g.items.map(item => `<div onclick="go('${g.page}',null);closeGlobalSearch()" style="padding:8px 10px;font-size:12.5px;color:var(--dark);cursor:pointer;border-radius:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" onmouseover="this.style.background='var(--offwhite)'" onmouseout="this.style.background=''">${orgEsc(item)}</div>`).join("")}
  `).join("");
}

function closeGlobalSearch(){
  const box = document.getElementById("globalSearchResults");
  const input = document.getElementById("globalSearchInput");
  if(box) box.style.display = "none";
  if(input) input.value = "";
}

document.addEventListener("click", (e) => {
  const box = document.getElementById("globalSearchResults");
  const input = document.getElementById("globalSearchInput");
  if(box && input && box.style.display !== "none" && !box.contains(e.target) && e.target !== input){
    box.style.display = "none";
  }
});

async function loadShareholders(){
  const tbody = document.getElementById("shareholdersRegistryTbody");
  if(!tbody) return;
  const [{ data, error }, { data: company }] = await Promise.all([
    sbAll(() => sb.from("shareholders").select("*").eq("company_id", currentCompanyId).order("shares_count",{ascending:false})),
    sb.from("companies").select("total_shares,name").eq("id", currentCompanyId).single()
  ]);
  if(error){ tbody.innerHTML = errorRowHTML(11, error.message); return; }
  shareholdersCache = data || [];
  /* أرباح موزّعة لكل مساهم: المصروف فعلًا، والمستحق غير المصروف من توزيعات معتمدة */
  const pfPaid = {}, pfDue = {};
  try{
    const [{ data: ds }, { data: its }] = await Promise.all([
      sb.from("profit_distributions").select("id,status").eq("company_id", currentCompanyId),
      sb.from("profit_distribution_items").select("distribution_id,shareholder_id,net_amount,paid").eq("company_id", currentCompanyId)
    ]);
    const st = {}; (ds || []).forEach(d => { st[d.id] = d.status; });
    (its || []).forEach(i => {
      const s = st[i.distribution_id]; if(!s || ["ملغي","مقترح","مرفوع للمجلس","أوصى به المجلس","لم يوصِ به المجلس","مرفوع للجمعية"].includes(s)) return;
      const k = i.shareholder_id, v = Number(i.net_amount) || 0;
      if(i.paid) pfPaid[k] = (pfPaid[k] || 0) + v; else pfDue[k] = (pfDue[k] || 0) + v;
    });
  }catch(e){}
  const totalRegistered = shareholdersCache.reduce((s,x)=>s+(Number(x.shares_count)||0),0);
  const companyTotal = company ? Number(company.total_shares)||0 : 0;

  const summaryBox = document.getElementById("shareholdersSummary");
  if(summaryBox){
    const diff = companyTotal - totalRegistered;
    summaryBox.innerHTML = `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">
      <div style="text-align:center"><div style="font-size:22px;font-weight:900;color:var(--primary)">${totalRegistered.toLocaleString('ar-SA-u-ca-gregory')}</div><div style="font-size:11px;color:var(--gray3)">إجمالي الأسهم المسجّلة</div></div>
      <div style="text-align:center"><div style="font-size:22px;font-weight:900;color:var(--gold)">${companyTotal.toLocaleString('ar-SA-u-ca-gregory')}</div><div style="font-size:11px;color:var(--gray3)">إجمالي أسهم الشركة</div></div>
      <div style="text-align:center"><div style="font-size:22px;font-weight:900;color:${diff===0?'var(--green)':'var(--red)'}">${diff===0?'✅ مطابق':diff.toLocaleString('ar-SA-u-ca-gregory')}</div><div style="font-size:11px;color:var(--gray3)">${diff===0?'السجل مطابق لإجمالي الشركة':(diff>0?'أسهم غير موزّعة بعد':'زيادة عن إجمالي الشركة!')}</div></div>
    </div>`;
  }

  if(shareholdersCache.length===0){
    tbody.innerHTML = emptyRowHTML(11, 'لا يوجد مساهمون مسجّلون بعد.', '+ إضافة أول مساهم', 'openNewShareholderModal()');
  } else {
    tbody.innerHTML = shareholdersCache.map(s => {
      const pct = companyTotal ? ((Number(s.shares_count)||0)/companyTotal*100).toFixed(2) : "—";
      return `<tr>
        <td>${orgEsc(s.name||"")}${s.shareholder_type==='كيان اعتباري'?' <span style="background:#EAF0F8;color:var(--primary);font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:5px"><span class="ico-i ico-building"></span>كيان اعتباري</span>':''}</td><td>${orgEsc(s.nationality||"—")}</td><td>${orgEsc(s.place_of_residence||"—")}</td><td>${orgEsc(s.profession||"—")}</td><td>${orgEsc(s.certificate_number||"—")}</td>
        <td>${(Number(s.shares_count)||0).toLocaleString('ar-SA-u-ca-gregory')}</td><td>${pct!=="—"?pct+"%":"—"}</td>
        <td>${s.paid_value!=null?Number(s.paid_value).toLocaleString('ar-SA-u-ca-gregory'):"—"}</td>
        <td>${(pfPaid[s.id]||pfDue[s.id]) ? `${(pfPaid[s.id]||0).toLocaleString('ar-SA-u-ca-gregory')}${pfDue[s.id] ? `<div style="font-size:10px;color:var(--orange)">مستحق ${pfDue[s.id].toLocaleString('ar-SA-u-ca-gregory')}</div>` : ""}` : "—"}</td><td>${orgEsc(s.ownership_transfer_date||"—")}</td>
        <td>
          <button class="btn-xs primary" onclick="editShareholder(${s.id})"><span class="ico-i ico-edit"></span>تعديل</button>
          <button class="btn-xs" style="background:#FDE8E8;color:var(--red);border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;margin-right:4px" onclick="deleteShareholder(${s.id})"><span class="ico-i ico-trash"></span>حذف</button>
        </td>
      </tr>`;
    }).join("");
  }

  loadShareTransfers();
  if(typeof loadCapitalSection === "function") loadCapitalSection();
}

/* ══ م178: إخطار التنازل عن حصة لغير الشركاء في الشركة ذات المسؤولية المحدودة — حق استرداد خلال 30 يومًا ══
   يُحفظ الإخطار في share_transfers بنوع «إخطار تنازل» (دون تغيير الأرصدة)، ويُغلق يدويًا أو ينتهي بمرور 30 يومًا. */
const ASSIGN_NOTICE_OPEN = "إخطار تنازل (حق الاسترداد)";
const ASSIGN_NOTICE_CLOSED = "إخطار تنازل (مغلق)";
const ASSIGN_NOTICE_RE = /^إخطار تنازل/;
function assignNoticeState(t){
  if(t.transfer_type === ASSIGN_NOTICE_CLOSED) return { open: false, text: "أُغلق الإخطار" };
  const end = new Date(String(t.transfer_date).slice(0,10) + "T00:00:00"); end.setDate(end.getDate() + 30);
  const left = Math.ceil((end - new Date(new Date().toDateString())) / 86400000);
  return left > 0 ? { open: true, left, text: `حق الاسترداد قائم — متبقٍ ${left} يومًا (ينتهي ${end.toISOString().slice(0,10)})` } : { open: false, left, text: "انقضت مدة الـ30 يومًا؛ يجوز التنازل للغير إن لم يُمارس الاسترداد" };
}
function openAssignNotice(){
  const sel = document.getElementById("san-from");
  sel.innerHTML = shareholdersCache.map(s => `<option value="${s.id}">${orgEsc(s.name)}</option>`).join("");
  ["san-buyer","san-shares","san-price"].forEach(i => document.getElementById(i).value = "");
  document.getElementById("san-date").value = new Date().toISOString().slice(0,10);
  openM("m-assign-notice");
}
async function saveAssignNotice(){
  const fromId = Number(document.getElementById("san-from").value), buyer = document.getElementById("san-buyer").value.trim();
  const shares = Number(document.getElementById("san-shares").value), price = document.getElementById("san-price").value, date = document.getElementById("san-date").value;
  if(!fromId || !buyer || !shares || shares <= 0 || !date){ alert("أكمل اسم الشريك والمشتري وعدد الحصص وتاريخ الإبلاغ."); return; }
  const from = shareholdersCache.find(x => x.id === fromId);
  if(from && (Number(from.shares_count) || 0) < shares){ alert(`"${from.name}" يملك ${from.shares_count} حصة فقط.`); return; }
  const { error } = await sb.from("share_transfers").insert([{ company_id: currentCompanyId, from_shareholder_id: fromId, to_shareholder_id: null, shares_count: shares, transfer_type: ASSIGN_NOTICE_OPEN, transfer_date: date, notes: `المشتري: ${buyer}${price ? " | الثمن: " + Number(price).toLocaleString("ar-SA-u-ca-gregory") + " ريال" : ""}` }]);
  if(error){ alert("تعذّر تسجيل الإخطار: " + error.message); return; }
  logActivity("إنشاء", "إخطار تنازل عن حصة", from ? from.name : "", `إلى ${buyer} — ${shares} حصة`);
  closeM("m-assign-notice"); loadShareTransfers();
}
async function closeAssignNotice(id){
  if(!await uiConfirm("إغلاق الإخطار؟ (استُرد الحصة، أو انقضت المدة وتمت الإحالة)")) return;
  await sb.from("share_transfers").update({ transfer_type: ASSIGN_NOTICE_CLOSED }).eq("id", id);
  loadShareTransfers();
}

async function loadShareTransfers(){
  const noticeBtn = document.getElementById("shAssignNoticeBtn");
  if(noticeBtn) noticeBtn.style.display = currentCompanyType === "ذات مسؤولية محدودة" ? "" : "none";
  const tbody = document.getElementById("shareTransfersTbody");
  if(!tbody) return;
  const { data, error } = await sb.from("share_transfers").select("*").eq("company_id", currentCompanyId).order("transfer_date",{ascending:false});
  if(error){ tbody.innerHTML = errorRowHTML(6, error.message); return; }
  if(!data || data.length===0){ tbody.innerHTML = emptyRowHTML(6, "لا توجد تحويلات مسجّلة بعد."); return; }
  const nameOf = id => { const s = shareholdersCache.find(x=>x.id===id); return s ? s.name : (id ? "—" : "إصدار جديد"); };
  tbody.innerHTML = data.map(t => {
    const isNotice = ASSIGN_NOTICE_RE.test(t.transfer_type || "");
    let extra = "";
    if(isNotice){
      const st = assignNoticeState(t);
      extra = `<div style="margin-top:4px;font-weight:700;color:${st.open ? "var(--orange)" : "var(--green)"}">${st.text}</div>` +
        (t.transfer_type === ASSIGN_NOTICE_OPEN ? ` <button class="btn-xs primary" onclick="closeAssignNotice(${t.id})">إغلاق الإخطار</button>` : "");
    }
    return `<tr>
    <td>${orgEsc(t.transfer_date||"—")}</td><td>${orgEsc(nameOf(t.from_shareholder_id))}</td><td>${isNotice ? "—" : orgEsc(nameOf(t.to_shareholder_id))}</td>
    <td>${(Number(t.shares_count)||0).toLocaleString('ar-SA-u-ca-gregory')}</td><td>${orgEsc(t.transfer_type||"—")}</td><td style="font-size:11px;color:var(--gray3)">${orgEsc(t.notes||"")}${extra}</td>
  </tr>`; }).join("");
}

function openNewShareholderModal(){
  document.getElementById("msh-id").value = "";
  document.getElementById("msh-title-h").textContent = "+ إضافة مساهم";
  ["msh-name","msh-nationality","msh-residence","msh-profession","msh-certificate","msh-shares","msh-paidvalue","msh-transferdate","msh-nationalid","msh-phone","msh-idexpiry","msh-email","msh-notes","msh-entity-cr","msh-authorized-rep"].forEach(id => { document.getElementById(id).value = ""; });
  document.getElementById("msh-type").value = "فرد";
  toggleShareholderEntityFields();
  const more = document.getElementById("msh-more"); if(more) more.open = false;
  openM("m-shareholder");
}

function toggleShareholderEntityFields(){
  const isEntity = document.getElementById("msh-type").value === "كيان اعتباري";
  document.getElementById("msh-entity-fields").style.display = isEntity ? "block" : "none";
  document.getElementById("msh-name-label").textContent = isEntity ? "اسم الكيان (الشركة/المؤسسة)" : "اسم المساهم";
  document.getElementById("msh-nationalid-label").textContent = isEntity ? "رقم هوية الشخص المخوّل" : "رقم الهوية";
}

function editShareholder(id){
  const s = shareholdersCache.find(x => x.id === id);
  if(!s) return;
  document.getElementById("msh-id").value = s.id;
  document.getElementById("msh-title-h").textContent = "✏️ تعديل مساهم";
  document.getElementById("msh-type").value = s.shareholder_type || "فرد";
  document.getElementById("msh-name").value = s.name || "";
  document.getElementById("msh-entity-cr").value = s.entity_cr_number || "";
  document.getElementById("msh-authorized-rep").value = s.authorized_rep_name || "";
  document.getElementById("msh-nationality").value = s.nationality || "";
  document.getElementById("msh-residence").value = s.place_of_residence || "";
  document.getElementById("msh-profession").value = s.profession || "";
  document.getElementById("msh-certificate").value = s.certificate_number || "";
  document.getElementById("msh-shares").value = s.shares_count ?? "";
  document.getElementById("msh-paidvalue").value = s.paid_value ?? "";
  document.getElementById("msh-transferdate").value = s.ownership_transfer_date || "";
  document.getElementById("msh-nationalid").value = s.national_id || "";
  document.getElementById("msh-phone").value = s.phone_number || s.phone || "";
  document.getElementById("msh-idexpiry").value = s.id_expiry_date || "";
  document.getElementById("msh-email").value = s.email || "";
  document.getElementById("msh-notes").value = s.notes || "";
  toggleShareholderEntityFields();
  // عند التعديل نفتح «البيانات الإضافية» إن كان فيها شيء محفوظ، حتى لا يخفى عن المستخدم
  const more = document.getElementById("msh-more");
  if(more) more.open = ["msh-nationality","msh-residence","msh-profession","msh-certificate","msh-paidvalue","msh-transferdate","msh-idexpiry","msh-email","msh-notes"].some(i => document.getElementById(i).value);
  openM("m-shareholder");
}

async function saveShareholder(){
  const id = document.getElementById("msh-id").value;
  const name = document.getElementById("msh-name").value.trim();
  if(!name){ alert("الرجاء إدخال اسم المساهم"); return; }
  const shareholder_type = document.getElementById("msh-type").value;
  const entity_cr_number = document.getElementById("msh-entity-cr").value.trim();
  if(shareholder_type === "كيان اعتباري" && !entity_cr_number){
    alert("رقم السجل التجاري إلزامي عند اختيار \"كيان اعتباري\" — هذا الرقم للتوثيق فقط، ولا يُستخدم لأي ربط تلقائي (الربط يعتمد فقط على رقم هوية الشخص المخوّل).");
    return;
  }
  const payload = {
    name,
    shareholder_type,
    entity_cr_number: shareholder_type === "كيان اعتباري" ? entity_cr_number : null,
    authorized_rep_name: shareholder_type === "كيان اعتباري" ? document.getElementById("msh-authorized-rep").value.trim() : null,
    nationality: document.getElementById("msh-nationality").value.trim(),
    place_of_residence: document.getElementById("msh-residence").value.trim(),
    profession: document.getElementById("msh-profession").value.trim(),
    certificate_number: document.getElementById("msh-certificate").value.trim(),
    shares_count: Number(document.getElementById("msh-shares").value) || 0,
    paid_value: document.getElementById("msh-paidvalue").value ? Number(document.getElementById("msh-paidvalue").value) : null,
    ownership_transfer_date: document.getElementById("msh-transferdate").value || null,
    national_id: document.getElementById("msh-nationalid").value.trim(),
    phone_number: document.getElementById("msh-phone").value.trim(),
    id_expiry_date: document.getElementById("msh-idexpiry").value || null,
    email: document.getElementById("msh-email").value.trim(),
    notes: document.getElementById("msh-notes").value.trim(),
    company_id: currentCompanyId
  };
  const { error } = id
    ? await sb.from("shareholders").update(payload).eq("id", id)
    : await sb.from("shareholders").insert([payload]);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  logActivity(id?"تعديل":"إنشاء", "مساهم", name, "");
  closeM("m-shareholder");
  loadShareholders();
}

async function deleteShareholder(id){
  const s = shareholdersCache.find(x=>x.id===id);
  if(!await uiConfirm(`حذف المساهم "${s?s.name:''}"؟ هذا لا يحذف سجل التحويلات القديمة المرتبطة به.`)) return;
  const { error } = await sb.from("shareholders").delete().eq("id", id);
  if(error){ alert("تعذّر الحذف: " + error.message); return; }
  logActivity("حذف", "مساهم", s?s.name:"", "");
  loadShareholders();
}

async function deleteAllShareholders(){
  if(shareholdersCache.length===0){ alert("لا يوجد مساهمون لحذفهم."); return; }
  if(!await uiConfirm(`⚠️ سيتم حذف جميع المساهمين المسجّلين (${shareholdersCache.length}) نهائيًا. هذا الإجراء لا يمكن التراجع عنه. متابعة؟`)) return;
  if(!await uiConfirm("تأكيد أخير: هل أنت متأكد فعلاً؟ سجل تحويلات الملكية القديمة سيبقى لكن أسماء المساهمين المرتبطة به ستفقد.")) return;
  const { error } = await sb.from("shareholders").delete().eq("company_id", currentCompanyId);
  if(error){ alert("تعذّر الحذف: " + error.message); return; }
  logActivity("حذف", "مساهمون", "الكل", `حذف جماعي لـ ${shareholdersCache.length} مساهم`);
  alert("تم حذف جميع المساهمين ✅");
  loadShareholders();
}

function openTransferModal(){
  const fromSel = document.getElementById("shtr-from");
  const toSel = document.getElementById("shtr-to");
  fromSel.innerHTML = '<option value="">— إصدار جديد (بدون مساهم مصدر) —</option>' +
    shareholdersCache.map(s => `<option value="${s.id}">${orgEsc(s.name)} (${(Number(s.shares_count)||0).toLocaleString('ar-SA-u-ca-gregory')} سهم)</option>`).join("");
  toSel.innerHTML = '<option value="">— اختر —</option><option value="__new__"><span class="ico-i ico-add"></span>مساهم جديد...</option>' +
    shareholdersCache.map(s => `<option value="${s.id}">${orgEsc(s.name)}</option>`).join("");
  document.getElementById("shtr-to-new").style.display = "none";
  document.getElementById("shtr-to-new-name").value = "";
  document.getElementById("shtr-shares").value = "";
  document.getElementById("shtr-notes").value = "";
  document.getElementById("shtr-date").value = new Date().toISOString().slice(0,10);
  openM("m-transfer");
}

async function executeShareTransfer(){
  const fromId = document.getElementById("shtr-from").value ? Number(document.getElementById("shtr-from").value) : null;
  const toVal = document.getElementById("shtr-to").value;
  const shares = Number(document.getElementById("shtr-shares").value);
  const transfer_type = document.getElementById("shtr-type").value;
  const transfer_date = document.getElementById("shtr-date").value || null;
  const notes = document.getElementById("shtr-notes").value.trim();

  if(!shares || shares <= 0){ alert("الرجاء إدخال عدد أسهم صحيح"); return; }
  if(!toVal){ alert("الرجاء تحديد الطرف المستلم"); return; }

  const fromShareholder = fromId ? shareholdersCache.find(s => s.id === fromId) : null;
  if(fromShareholder && (Number(fromShareholder.shares_count)||0) < shares){
    alert(`"${fromShareholder.name}" يملك ${fromShareholder.shares_count} سهم فقط — لا يمكن نقل ${shares} سهم.`);
    return;
  }

  /* م178/2: التنازل عن حصة لغير الشركاء في المسؤولية المحدودة يتطلب إخطارًا ومرور 30 يومًا دون استرداد (عدا الإرث) */
  if(currentCompanyType === "ذات مسؤولية محدودة" && fromShareholder && toVal === "__new__" && !/إرث|تأسيس/.test(transfer_type)){
    const { data: nts } = await sb.from("share_transfers").select("*").eq("company_id", currentCompanyId).eq("from_shareholder_id", fromShareholder.id).eq("transfer_type", ASSIGN_NOTICE_OPEN);
    const ready = (nts || []).filter(n => !assignNoticeState(n).open);
    if(!ready.length){
      alert((nts && nts.length) ? "لا يجوز إتمام التنازل لغير الشركاء قبل انقضاء 30 يومًا على إبلاغ المدير (حق الاسترداد، م178). راجع الإخطار القائم في سجل التحويلات." : "التنازل عن حصة لغير الشركاء يتطلب أولًا تسجيل «إخطار تنازل» (زر «إخطار تنازل عن حصة») وانقضاء 30 يومًا على إبلاغ المدير دون أن يستردّها أحد الشركاء (م178).");
      return;
    }
    await sb.from("share_transfers").update({ transfer_type: ASSIGN_NOTICE_CLOSED }).eq("id", ready[0].id);
  }

  let toId;
  let toName;
  if(toVal === "__new__"){
    const newName = document.getElementById("shtr-to-new-name").value.trim();
    if(!newName){ alert("الرجاء إدخال اسم المساهم الجديد"); return; }
    const { data: created, error: cErr } = await sb.from("shareholders").insert([{ name: newName, shares_count: shares, company_id: currentCompanyId }]).select().single();
    if(cErr){ alert("تعذّر إنشاء المساهم الجديد: " + cErr.message); return; }
    toId = created.id; toName = newName;
  } else {
    toId = Number(toVal);
    const toShareholder = shareholdersCache.find(s => s.id === toId);
    toName = toShareholder ? toShareholder.name : "";
    const newCount = (Number(toShareholder.shares_count)||0) + shares;
    const { error: uErr } = await sb.from("shareholders").update({ shares_count: newCount }).eq("id", toId);
    if(uErr){ alert("تعذّر تحديث رصيد المستلم: " + uErr.message); return; }
  }

  if(fromShareholder){
    const newFromCount = (Number(fromShareholder.shares_count)||0) - shares;
    const { error: fErr } = await sb.from("shareholders").update({ shares_count: newFromCount }).eq("id", fromShareholder.id);
    if(fErr){ alert("تعذّر تحديث رصيد المصدر: " + fErr.message); return; }
  }

  const { error: tErr } = await sb.from("share_transfers").insert([{
    company_id: currentCompanyId, from_shareholder_id: fromShareholder?fromShareholder.id:null, to_shareholder_id: toId,
    shares_count: shares, transfer_type, transfer_date, notes
  }]);
  if(tErr){ alert("تم تحديث الأرصدة لكن تعذّر تسجيل حركة التحويل: " + tErr.message); }

  logActivity("تعديل", "نقل ملكية", `${fromShareholder?fromShareholder.name:'إصدار جديد'} ← ${toName}`, `${shares} سهم — ${transfer_type}`);
  alert("تم تنفيذ التحويل بنجاح ✅");
  closeM("m-transfer");
  loadShareholders();
}
