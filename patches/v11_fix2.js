// v1.1: PDF layout - alignment page carries the manpower chart and the top 14 milestones; the register gets its own page.
const fs = require('fs');
for (const f of process.argv.slice(2)) {
  let h = fs.readFileSync(f, 'utf8'); let n = 0;
  const rep = (a, b) => { const c = h.split(a).length - 1; if (c !== 1) throw new Error(f + ' found ' + c + 'x: ' + a.slice(0, 80)); h = h.replace(a, () => b); n++; };
  rep("    h += '</div>';\n    const rows = A.ms.slice(0, 24);", "    h += '</div>';\n    h += '<div class=\"rp-sec\"><h3>Crew needed each week (bars, red = short) vs crew available (dashed line)</h3><span class=\"rp-meta\">Needed: calendar crews on the schedule\'s dates · Available: ' + fmt(A.base) + ' on site + ' + fmt(A.joiners) + ' booked to start</span></div>';\n    h += '<div class=\"chart\" id=\"rp-align-chart\"></div>';\n    const rows = A.ms.slice(0, 14);");
  rep("    if (A.ms.length > rows.length) h += '<p class=\"rp-key\">' + (A.ms.length - rows.length) + ' more milestones on track are shown in the tracker.</p>';",
      "    if (A.ms.length > rows.length) h += '<p class=\"rp-key\">Showing the ' + rows.length + ' most critical of ' + A.ms.length + ' milestones; the full list is in the tracker\'s Schedule alignment tab.</p>';");
  rep("<h1 class=\"rp-title\">Manpower forecast and concerns</h1></div>';", "<h1 class=\"rp-title\">Concerns and mitigations</h1></div>';");
  rep("<br>Needed: calendar crews on the schedule\'s dates · Available: ' + fmt(A.base) + ' on site + ' + fmt(A.joiners) + ' booked to start</div></div>';\n    h += '<div class=\"chart\" id=\"rp-align-chart\"></div>';",
      "<br>Concerns, constraints and discrepancies that could affect Harrison\'s milestones, with proposed solutions</div></div>';");
  fs.writeFileSync(f, h); console.log(f, n);
}
