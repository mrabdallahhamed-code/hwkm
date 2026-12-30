/* المخاطر: شهية المخاطر + إحاطة مجلس الإدارة + نوع الاستجابة (يكمل 86-risk-register.js) */
const RR_RESPONSES = ["تجنب", "خفض", "مشاركة", "قبول"];
let rrAppetite = null, rrKris = [];

async function rrLoadSettings(){
  rrAppetite = null; rrKris = [];
  try { const k = await sb.from("risk_kris").select("*").eq("company_id", currentCompanyId).order("id"); if(!k.error) rrKris = k.data || []; } catch(e){}
  try {
    const { data, error } = await sb.from("risk_settings").select("appetite_score").eq("company_id", currentCompanyId).maybeSingle();
    if(!error && data && data.appetite_score) rrAppetite = Number(data.appetite_score);
  } catch(e){}
}
const rrExceeds = r => rrAppetite && r.src === "own" && r.status !== "مغلق" && rrScore(rrPos(r).l, rrPos(r).i) > rrAppetite;

const rrKriBreach = k => k.current_value != null && (k.direction === "أعلى من" ? Number(k.current_value) > Number(k.threshold) : Number(k.current_value) < Number(k.threshold));
const rrKriOpen = () => rrKris.filter(k => rrKriBreach(k) && rrRisks.some(r => r.src === "own" && r.id === k.risk_id && r.status !== "مغلق"));

function rrAppetiteCardHTML(list, canEdit){
  const over = list.filter(rrExceeds), kb = rrKriOpen().length;
  const body = rrAppetite
    ? `<div style="font-size:12.5px;line-height:1.9">الحد المقبول للشركة: درجة <b>${rrAppetite}</b> من 25.</div>
       ${over.length ? `<div style="margin-top:8px;background:#FDE8E8;color:#B3122B;border-radius:10px;padding:8px 10px;font-size:12px;font-weight:700">⚠ ${over.length} ${over.length === 1 ? "خطر تجاوز" : "مخاطر تجاوزت"} الحد المقبول</div>` : `<div style="margin-top:8px;font-size:12px;color:#1E9E78;font-weight:700">لا مخاطر تتجاوز الحد المقبول.</div>`}`
    : `<div style="font-size:12px;color:var(--gray3);line-height:1.9">لم يُحدَّد حدّ لشهية المخاطر بعد. الشهية هي أعلى درجة خطر ترضى بها الشركة دون إجراء إضافي، وعند تحديدها يُنبَّه على كل خطر يتجاوزها.</div>`;
  const kriNote = kb ? `<div style="margin-top:8px;background:#FDE8E8;color:#B3122B;border-radius:10px;padding:8px 10px;font-size:12px;font-weight:700">📈 ${kb} ${kb === 1 ? "مؤشر خطر تجاوز" : "مؤشرات خطر تجاوزت"} حدّها</div>` : "";
  return `<div class="rr-card"><div style="font-weight:800;font-size:13.5px;color:var(--dark);margin-bottom:6px">شهية المخاطر</div>${body}${kriNote}
    <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">${canEdit ? `<button class="btn-xs primary" onclick="rrSetAppetite()">${rrAppetite ? "تعديل الحد" : "تحديد الحد"}</button>` : ""}<button class="btn-xs" onclick="rrBoardBrief()">إحاطة مجلس الإدارة</button></div></div>`;
}

async function rrSetAppetite(){
  const v = prompt("أدخل الحد المقبول لدرجة الخطر من 1 إلى 25 (الدرجة = الاحتمال × الأثر). مثال: 9 يعني أن ما فوق 9 يحتاج معالجة.", rrAppetite || "");
  if(v === null) return;
  const n = Number(v);
  if(!Number.isInteger(n) || n < 1 || n > 25){ alert("أدخل رقمًا صحيحًا من 1 إلى 25."); return; }
  const { error } = await sb.from("risk_settings").upsert([{ company_id: currentCompanyId, appetite_score: n, updated_at: new Date().toISOString() }], { onConflict: "company_id" });
  if(error){ alert("تعذّر الحفظ: " + error.message); return; }
  try { logActivity("تعديل", "سجل المخاطر", "شهية المخاطر", "الحد " + n); } catch(e){}
  uiToast("تم حفظ حد شهية المخاطر."); await loadRiskRegister();
}

/* إحاطة ربع سنوية جاهزة للطباعة من بيانات السجل */
function rrBoardBrief(){
  const own = rrRisks.filter(r => r.src === "own"), open = own.filter(r => r.status !== "مغلق");
  const sc = r => rrScore(rrPos(r).l, rrPos(r).i), today = rrToday();
  const crit = open.filter(r => sc(r) >= 15), top = [...open].sort((a, b) => sc(b) - sc(a)).slice(0, 5);
  const noResp = crit.filter(r => !r.resp), noPlan = crit.filter(r => !(r.plan || "").trim());
  const late = open.filter(r => r.nextReview && new Date(r.nextReview) < today), closeLate = open.filter(r => r.targetClose && new Date(r.targetClose) < today);
  const over = open.filter(rrExceeds), up = open.filter(r => r.pl && r.pi && sc(r) > rrScore(r.pl, r.pi));
  const li = (arr, f) => arr.length ? "<ul>" + arr.map(x => "<li>" + f(x) + "</li>").join("") + "</ul>" : "<p>لا يوجد.</p>";
  const nm = r => orgEsc(r.title) + " (الدرجة " + sc(r) + (r.owner ? "، المسؤول: " + orgEsc(r.owner) : "") + ")";
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>إحاطة مخاطر</title><style>body{font-family:Tahoma,Arial,sans-serif;margin:28px;color:#111;line-height:1.9}h1{font-size:20px}h2{font-size:15px;border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:18px}li{font-size:13px}td,th{border:1px solid #bbb;padding:5px 8px;font-size:12.5px;text-align:right}table{border-collapse:collapse;width:100%}.n{font-size:11px;color:#666;margin-top:20px}</style></head><body>
  <h1>إحاطة مجلس الإدارة: وضع المخاطر</h1><div style="font-size:12px;color:#555">${orgEsc((typeof companySettings !== "undefined" && companySettings.name) || "")} — بتاريخ ${new Date().toLocaleDateString("ar-SA-u-ca-gregory")}</div>
  <h2>الملخص</h2><p>المخاطر المفتوحة: <b>${open.length}</b>. الحرجة: <b>${crit.length}</b>. ${rrAppetite ? "الحد المقبول للشركة: درجة " + rrAppetite + "، والمتجاوزة له: <b>" + over.length + "</b>." : "لم يُحدَّد حدّ لشهية المخاطر."}</p>
  <h2>أخطر خمس مخاطر</h2>${top.length ? "<table><tr><th>الخطر</th><th>الدرجة</th><th>الاستجابة</th><th>المسؤول</th><th>الحالة</th></tr>" + top.map(r => `<tr><td>${orgEsc(r.title)}</td><td>${sc(r)}</td><td>${orgEsc(r.resp || "غير محدد")}</td><td>${orgEsc(r.owner || "—")}</td><td>${orgEsc(r.status)}</td></tr>`).join("") + "</table>" : "<p>لا يوجد.</p>"}
  <h2>الاستثناءات التي تحتاج قرارًا</h2>
  <p><b>مخاطر حرجة بلا نوع استجابة:</b></p>${li(noResp, nm)}<p><b>مخاطر حرجة بلا خطة معالجة:</b></p>${li(noPlan, nm)}
  <p><b>مخاطر تجاوزت الحد المقبول:</b></p>${li(over, nm)}<p><b>مخاطر ارتفعت درجتها منذ المراجعة السابقة:</b></p>${li(up, nm)}
  <p><b>مؤشرات خطر تجاوزت حدّها:</b></p>${li(rrKriOpen(), k => orgEsc(k.name) + " — القراءة " + k.current_value + " (الحد: " + orgEsc(k.direction) + " " + k.threshold + ")")}
  <p><b>مراجعات متأخرة:</b></p>${li(late, nm)}<p><b>إقفال متأخر عن الموعد المستهدف:</b></p>${li(closeLate, nm)}
  <div class="n">مصدر البيانات: سجل المخاطر على المنصة وقت الطباعة. الدرجة = الاحتمال × الأثر.</div>
  <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
  const w = window.open("", "_blank"); if(!w){ alert("اسمح بالنوافذ المنبثقة لعرض الإحاطة."); return; }
  w.document.write(html); w.document.close();
}

/* ───────── مؤشرات المخاطر الرئيسية (KRI) داخل تفاصيل الخطر ───────── */
function rrKriSectionHTML(r){
  if(r.src !== "own") return "";
  const canEdit = rrCanEdit() && rrTableReady, list = rrKris.filter(k => k.risk_id === r.id);
  const rows = list.map(k => {
    const b = rrKriBreach(k), cur = k.current_value == null ? "—" : k.current_value;
    return `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px;flex-wrap:wrap">
      <div><b>${orgEsc(k.name)}</b><div style="color:var(--gray3)">يُنبَّه إذا كان ${orgEsc(k.direction)} ${orgEsc(k.threshold)}</div></div>
      <div><span style="font-weight:800;color:${k.current_value == null ? "var(--gray3)" : b ? "#B3122B" : "#1E9E78"}">${k.current_value == null ? "لم تُسجَّل قراءة" : (b ? "متجاوز: " : "ضمن الحد: ") + cur}</span>
      ${canEdit ? ` <button class="btn-xs" onclick="rrKriUpdate(${k.id})">تحديث القراءة</button> <button class="btn-xs" onclick="rrKriDel(${k.id})">حذف</button>` : ""}</div></div>`;
  }).join("");
  return `<div style="margin-top:12px"><div style="font-weight:800;font-size:13px;margin-bottom:4px">مؤشرات الخطر الرئيسية</div>${rows || '<div style="font-size:12px;color:var(--gray3)">لا توجد مؤشرات. المؤشر رقم تقيسه دوريًا (مثل: نسبة الشكاوى) ويُنبَّه عند تجاوز حدّه.</div>'}${canEdit ? `<button class="btn-xs primary" style="margin-top:6px" onclick="rrKriAdd(${r.id})">+ مؤشر</button>` : ""}</div>`;
}
async function rrKriReload(riskId){ await loadRiskRegister(); openRiskDetail("own", riskId); }
async function rrKriAdd(riskId){
  const name = (prompt("اسم المؤشر (مثال: عدد شكاوى العملاء الشهرية)") || "").trim(); if(!name) return;
  const thv = prompt("الحد الذي يُنبَّه عنده (رقم)"); if(thv === null) return; const th = thv.trim() === "" ? NaN : Number(thv);
  if(!isFinite(th)){ alert("أدخل رقمًا للحد."); return; }
  const dir = confirm("هل الخطر يزيد عند ارتفاع المؤشر فوق الحد؟\nموافق = التنبيه إذا كان أعلى من الحد، إلغاء = التنبيه إذا كان أقل من الحد") ? "أعلى من" : "أقل من";
  const { error } = await sb.from("risk_kris").insert([{ company_id: currentCompanyId, risk_id: riskId, name, threshold: th, direction: dir }]);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; } await rrKriReload(riskId);
}
async function rrKriUpdate(id){
  const k = rrKris.find(x => x.id === id); if(!k) return;
  const v = prompt("القراءة الحالية للمؤشر «" + k.name + "»", k.current_value == null ? "" : k.current_value); if(v === null) return;
  const n = Number(v); if(v.trim() === "" || !isFinite(n)){ alert("أدخل رقمًا."); return; }
  const { error } = await sb.from("risk_kris").update({ current_value: n, updated_value_at: new Date().toISOString() }).eq("id", id);
  if(error){ alert("تعذّر الحفظ: " + error.message); return; } await rrKriReload(k.risk_id);
}
async function rrKriDel(id){
  const k = rrKris.find(x => x.id === id); if(!k) return;
  if(!await uiConfirm("حذف المؤشر «" + k.name + "»؟")) return;
  const { error } = await sb.from("risk_kris").delete().eq("id", id);
  if(error){ alert(error.message); return; } await rrKriReload(k.risk_id);
}
