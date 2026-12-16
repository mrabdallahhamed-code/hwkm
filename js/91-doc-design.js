/* ══════════ تصميم موحّد لمستندات الاجتماعات (محضر، جدول أعمال، دعوة، تصويت، قرارات بالتمرير) ══════════
   قالب واحد يُستخدم في نافذة الطباعة (PDF) وفي ملفات Word معاً، لذلك يعتمد على الجداول لا على flex/grid
   حتى يظهر بالشكل نفسه في الاثنين. كل النصوص تمرَّر مُهرَّبة (orgEsc) من المستدعي. */
const HWKM_DOC = { navy:"#0D2447", blue:"#1A3A6B", gold:"#D4AF37", line:"#D5DCE8", soft:"#F3F6FB", gray:"#5B6577" };

function hwkmDocCss(){
  const c = HWKM_DOC;
  return `
  @page{size:A4;margin:14mm 13mm 18mm}
  *{box-sizing:border-box}
  body{font-family:'Tajawal','Segoe UI',Arial,sans-serif;direction:rtl;text-align:right;color:${c.navy};font-size:13px;line-height:1.9;margin:0;padding:0}
  .hd{width:100%;border-collapse:collapse;background:${c.navy};border-bottom:4px solid ${c.gold}}
  .hd td{padding:14px 18px;color:#fff;vertical-align:middle;border:none}
  .hd .co{font-size:19px;font-weight:800;line-height:1.5}
  .hd .kind{font-size:12px;color:${c.gold};font-weight:700}
  .hd .brand{text-align:left;font-size:20px;font-weight:800;color:${c.gold};letter-spacing:1px;white-space:nowrap}
  .hd .brand small{display:block;font-size:10px;color:#C9D3E6;font-weight:400;letter-spacing:0}
  .ttl{text-align:center;margin:20px 0 4px;font-size:22px;font-weight:800;color:${c.blue}}
  .sub{text-align:center;font-size:12px;color:${c.gray};margin:0 0 14px}
  .meta{width:100%;border-collapse:collapse;background:${c.soft};border:1px solid ${c.line};margin:8px 0 6px}
  .meta td{padding:7px 14px;border:1px solid ${c.line};font-size:12.5px;vertical-align:top;width:50%}
  .meta b{color:${c.gray};font-weight:700;margin-left:6px}
  h2.sec{font-size:15px;color:${c.blue};background:${c.soft};border-right:5px solid ${c.gold};padding:5px 12px;margin:22px 0 8px;page-break-after:avoid;font-weight:800}
  h3.sub2{font-size:13px;color:${c.blue};margin:14px 0 4px;page-break-after:avoid}
  p{margin:5px 0}
  ol,ul{margin:6px 0;padding-right:24px}
  li{margin:3px 0}
  table.dt{width:100%;border-collapse:collapse;margin:6px 0 4px}
  table.dt th{background:${c.blue};color:#fff;padding:7px 8px;font-size:12px;border:1px solid ${c.blue};text-align:center;font-weight:700}
  table.dt td{padding:6px 8px;font-size:12px;border:1px solid ${c.line};vertical-align:top}
  table.dt tr:nth-child(even) td{background:#FAFBFD}
  table.dt td.c{text-align:center;white-space:nowrap}
  thead{display:table-header-group}
  tr{page-break-inside:avoid}
  .box{border:1px solid ${c.blue};border-right:5px solid ${c.blue};background:${c.soft};padding:10px 16px;margin:10px 0;white-space:pre-line}
  .ok{display:inline-block;padding:1px 10px;border-radius:10px;background:#E6F6EE;color:#166A43;font-weight:700;font-size:11.5px;border:1px solid #BFE5D0}
  .no{display:inline-block;padding:1px 10px;border-radius:10px;background:#FDECEC;color:#B02A2A;font-weight:700;font-size:11.5px;border:1px solid #F3C4C4}
  .wait{display:inline-block;padding:1px 10px;border-radius:10px;background:#FFF6DD;color:#8A6A00;font-weight:700;font-size:11.5px;border:1px solid #F0DFA8}
  .stamp{margin:22px 0;padding:14px 18px;background:#E6F6EE;border:2px solid #1E8E5A;border-radius:10px;color:#166A43;font-weight:800;text-align:center;font-size:14px}
  table.sig{width:100%;border-collapse:collapse;margin-top:46px;page-break-inside:avoid}
  table.sig td{border:none;border-top:1px solid ${c.navy};text-align:center;padding:6px 10px;font-size:12.5px;width:33%}
  table.sig td.gap{border:none;width:6%}
  .note{font-size:11px;color:${c.gray};margin-top:14px}
  .ft{margin-top:26px;border-top:2px solid ${c.gold};padding-top:6px;text-align:center;font-size:10.5px;color:${c.gray}}
  @media print{ .ft{position:fixed;bottom:0;left:0;right:0;background:#fff} body{-webkit-print-color-adjust:exact;print-color-adjust:exact} }
  `;
}

function hwkmDocSection(title, inner){ return `<h2 class="sec">${title}</h2>${inner || ""}`; }

/* جدول: headers مصفوفة عناوين، rows مصفوفة صفوف (كل صف مصفوفة خلايا HTML جاهزة) */
function hwkmDocTable(headers, rows, opts){
  const centerCols = (opts && opts.center) || [];
  if(!rows || !rows.length) return `<p class="note">لا توجد بيانات.</p>`;
  return `<table class="dt"><thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${
    rows.map(r => `<tr>${r.map((cell, i) => `<td${centerCols.includes(i) ? ' class="c"' : ""}>${cell == null || cell === "" ? "—" : cell}</td>`).join("")}</tr>`).join("")
  }</tbody></table>`;
}

function hwkmDocBadge(text, kind){ return `<span class="${kind === "ok" ? "ok" : (kind === "no" ? "no" : "wait")}">${text}</span>`; }

/* توقيعات: labels مصفوفة (مثل: رئيس الاجتماع، أمين السر) */
function hwkmDocSignatures(labels){
  return `<table class="sig"><tr>${labels.map((l, i) => (i ? '<td class="gap"></td>' : "") + `<td>${l}</td>`).join("")}</tr></table>`;
}

/* شبكة توقيعات لعدد كبير من الموقّعين (مجلس كامل): ثلاثة في كل صف، ولا تنقسم عند الطباعة.
   signers: [{name, role}] */
function hwkmDocSignatureGrid(signers){
  if(!signers || !signers.length) return "";
  const cell = (x) => `<div style="flex:0 0 31%;border:1px solid #D8D2C4;border-radius:8px;padding:10px 8px;margin:0 0 10px 1.5%;page-break-inside:avoid;break-inside:avoid">
    <div style="font-size:11px;color:#6B655A">${x.role || "عضو مجلس الإدارة"}</div>
    <div style="font-size:12.5px;font-weight:800;color:#0F2138;margin:2px 0 26px">${x.name || ""}</div>
    <div style="border-top:1px dotted #9A9488;padding-top:4px;font-size:10.5px;color:#8A8372">التوقيع</div>
  </div>`;
  return `<div style="display:flex;flex-wrap:wrap;margin-top:6px">${signers.map(cell).join("")}</div>`;
}

/* المستند الكامل. opts: { title, company, kind, ref, dateText, meta:[[label,value]...], body, note, forWord, autoPrint } */
function hwkmDocPage(opts){
  const o = opts || {};
  const meta = (o.meta || []).filter(x => x && x[1] != null && x[1] !== "");
  let metaHtml = "";
  if(meta.length){
    const rows = [];
    for(let i = 0; i < meta.length; i += 2){
      const a = meta[i], b = meta[i + 1];
      rows.push(`<tr><td><b>${a[0]}:</b> ${a[1]}</td>${b ? `<td><b>${b[0]}:</b> ${b[1]}</td>` : "<td></td>"}</tr>`);
    }
    metaHtml = `<table class="meta">${rows.join("")}</table>`;
  }
  const sub = [o.ref ? "الرقم المرجعي: " + o.ref : "", o.dateText ? "تاريخ الإصدار: " + o.dateText : ""].filter(Boolean).join(" · ");
  const wordNs = o.forWord ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"' : "";
  return `<html dir="rtl" lang="ar"${wordNs}><head><meta charset="UTF-8"><title>${o.title || ""}</title><style>${hwkmDocCss()}</style></head><body>
    <table class="hd"><tr>
      <td><div class="co">${o.company || ""}</div><div class="kind">${o.kind || ""}</div></td>
      <td class="brand">حوكم<small>HWKM · hwkm.net</small></td>
    </tr></table>
    <div class="ttl">${o.title || ""}</div>
    ${sub ? `<div class="sub">${sub}</div>` : ""}
    ${metaHtml}
    ${o.body || ""}
    ${o.note ? `<p class="note">${o.note}</p>` : ""}
    <div class="ft">صدر هذا المستند عن منصة حوكم لحوكمة الشركات · hwkm.net</div>
    ${o.autoPrint ? '<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script>' : ""}
    </body></html>`;
}
