/* المخاطر: شهية المخاطر + إحاطة مجلس الإدارة + نوع الاستجابة (يكمل 86-risk-register.js) */
const RR_RESPONSES = ["تجنب", "خفض", "مشاركة", "قبول"];
let rrAppetite = null;

async function rrLoadSettings(){
  rrAppetite = null;
  try {
    const { data, error } = await sb.from("risk_settings").select("appetite_score").eq("company_id", currentCompanyId).maybeSingle();
    if(!error && data && data.appetite_score) rrAppetite = Number(data.appetite_score);
  } catch(e){}
}
const rrExceeds = r => rrAppetite && r.src === "own" && r.status !== "مغلق" && rrScore(rrPos(r).l, rrPos(r).i) > rrAppetite;

function rrAppetiteCardHTML(list, canEdit){
  const over = list.filter(rrExceeds);
  const body = rrAppetite
    ? `<div style="font-size:12.5px;line-height:1.9">الحد المقبول للشركة: درجة <b>${rrAppetite}</b> من 25.</div>
       ${over.length ? `<div style="margin-top:8px;background:#FDE8E8;color:#B3122B;border-radius:10px;padding:8px 10px;font-size:12px;font-weight:700">⚠ ${over.length} ${over.length === 1 ? "خطر تجاوز" : "مخاطر تجاوزت"} الحد المقبول</div>` : `<div style="margin-top:8px;font-size:12px;color:#1E9E78;font-weight:700">لا مخاطر تتجاوز الحد المقبول.</div>`}`
    : `<div style="font-size:12px;color:var(--gray3);line-height:1.9">لم يُحدَّد حدّ لشهية المخاطر بعد. الشهية هي أعلى درجة خطر ترضى بها الشركة دون إجراء إضافي، وعند تحديدها يُنبَّه على كل خطر يتجاوزها.</div>`;
  return `<div class="rr-card"><div style="font-weight:800;font-size:13.5px;color:var(--dark);margin-bottom:6px">شهية المخاطر</div>${body}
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
  <p><b>مراجعات متأخرة:</b></p>${li(late, nm)}<p><b>إقفال متأخر عن الموعد المستهدف:</b></p>${li(closeLate, nm)}
  <div class="n">مصدر البيانات: سجل المخاطر على المنصة وقت الطباعة. الدرجة = الاحتمال × الأثر.</div>
  <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
  const w = window.open("", "_blank"); if(!w){ alert("اسمح بالنوافذ المنبثقة لعرض الإحاطة."); return; }
  w.document.write(html); w.document.close();
}
