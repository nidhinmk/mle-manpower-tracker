// v1.1 step 2: Schedule alignment tab (milestones, manpower forecast, discrepancies, vendor-led, register) + PDF pages.
// node v11_align.js <Manpower_Tracker.html> <align_block.js>
const fs = require('fs');
const [, , f, blockFile] = process.argv;
let h = fs.readFileSync(f, 'utf8');
const block = fs.readFileSync(blockFile, 'utf8');
let n = 0;
const rep = (a, b) => { const c = h.split(a).length - 1; if (c !== 1) throw new Error('found ' + c + 'x: ' + a.slice(0, 90)); h = h.replace(a, () => b); n++; };

// ---- Markup: view tabs under the header, the alignment section before the review card.
rep('  </header>\n', '  </header>\n' +
  '  <nav class="view-tabs" id="view-tabs" aria-label="Views">\n' +
  '    <button type="button" class="view-tab" id="tab-dash" aria-pressed="true">Dashboard</button>\n' +
  '    <button type="button" class="view-tab" id="tab-align" aria-pressed="false">Schedule alignment</button>\n' +
  '  </nav>\n');
const disc = (id, title, cols) => '        <details class="sch-details" id="' + id + '" hidden><summary>' + title + ' (<span id="' + id + '-n">0</span>)</summary><div class="tablewrap"><table class="log al-table"><thead><tr>' + cols.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody id="' + id + '-body"></tbody></table></div></details>\n';
rep('  <section class="card planner-only" id="review-card"',
  '  <section class="card" id="align" aria-labelledby="al-h" hidden>\n' +
  '    <div>\n      <h2 id="al-h">Schedule alignment</h2>\n      <p class="card-sub" id="al-asof"></p>\n    </div>\n' +
  '    <p class="msg muted" id="al-none">Upload the RKM master schedule (the workbook with the sheet "All with Subsys") in the planner view to see how Harrison\'s work lines up with the construction-complete and Pre-Ops milestones.</p>\n' +
  '    <div class="al-body" id="al-body" hidden>\n' +
  '      <div class="kpis">\n' +
  '        <div class="kpi"><span class="kpi-label">Milestones late</span><span class="kpi-num bad-num" id="al-k-late">—</span><span class="kpi-note" id="al-k-late-note">—</span></div>\n' +
  '        <div class="kpi"><span class="kpi-label">At risk (3 days float or less)</span><span class="kpi-num" id="al-k-risk">—</span><span class="kpi-note">still achievable, no margin</span></div>\n' +
  '        <div class="kpi"><span class="kpi-label">On track</span><span class="kpi-num" id="al-k-ok">—</span><span class="kpi-note">more than 3 days float</span></div>\n' +
  '        <div class="kpi"><span class="kpi-label">Harrison activities open</span><span class="kpi-num" id="al-k-open">—</span><span class="kpi-note" id="al-k-open-note">—</span></div>\n' +
  '        <div class="kpi"><span class="kpi-label">Peak crew needed</span><span class="kpi-num" id="al-k-peak">—</span><span class="kpi-note" id="al-k-peak-note">—</span></div>\n' +
  '        <div class="kpi"><span class="kpi-label">Crew short (worst week)</span><span class="kpi-num" id="al-k-short">—</span><span class="kpi-note" id="al-k-short-note">—</span></div>\n' +
  '      </div>\n' +
  '      <div>\n        <h3 class="sub-h">Construction-complete and Pre-Ops milestones <span class="msg muted" id="al-ms-count"></span></h3>\n' +
  '        <p class="card-sub">Milestones still ahead in areas with open Harrison work. Status comes from the schedule\'s total float: late below 0 days, at risk up to 3 days. Driving activities are Harrison activities in the same area that finish before the milestone with float within 1 day of the milestone\'s, so they sit on its critical path.</p>\n' +
  '        <div class="tablewrap"><table class="log al-table"><thead><tr><th>Milestone</th><th>Date</th><th>Float (days)</th><th>Status</th><th>Harrison activities before it</th><th>Last Harrison finish</th><th>Driving activities</th></tr></thead><tbody id="al-ms-body"></tbody></table></div>\n      </div>\n' +
  '      <div>\n        <h3 class="sub-h">Crew needed each week vs crew available</h3>\n' +
  '        <ul class="legend"><li><span class="sw" style="background:var(--plan-blue)"></span>Crew needed (week peak)</li><li><span class="sw" style="background:var(--bad)"></span>Week short of crew</li><li><span class="sw line"></span>Crew available</li></ul>\n' +
  '        <div class="chart" id="al-chart"></div>\n        <p class="card-sub" id="al-mp-note"></p>\n' +
  '        <details class="sch-details"><summary>Crew needed by CWA, week by week</summary><div class="tablewrap"><table class="log al-table al-cwa"><thead id="al-cwa-head"></thead><tbody id="al-cwa-body"></tbody></table></div></details>\n      </div>\n' +
  '      <div>\n        <h3 class="sub-h">Concerns and mitigations <span class="msg muted" id="reg-count"></span></h3>\n' +
  '        <p class="card-sub">Concerns, constraints or discrepancies that could stop Harrison meeting the milestones, with the proposed solution and who owns it. <span id="reg-saved"></span></p>\n' +
  '        <div class="tablewrap"><table class="log al-table reg-table" id="reg-table"><thead><tr><th>#</th><th>Concern</th><th>Milestone</th><th>Days at risk</th><th>Cause / constraint</th><th>Proposed solution / mitigation</th><th>Owner</th><th>Status</th><th class="reg-edit-col" hidden></th></tr></thead><tbody id="reg-body"></tbody></table></div>\n' +
  '        <p class="msg muted" id="reg-empty" hidden>No concerns recorded yet.</p>\n' +
  '        <div class="actions" id="reg-actions" hidden><button type="button" class="btn ghost small" id="reg-add">Add concern</button><button type="button" class="btn small" id="reg-save">Save register</button><span class="msg muted" id="reg-dirty" hidden>Unsaved changes</span></div>\n' +
  '        <p class="msg" id="reg-msg" hidden></p>\n      </div>\n' +
  '      <div>\n        <h3 class="sub-h">Vendor-led activities (R-Elec-Vend) <span class="msg muted" id="al-vend-n"></span></h3>\n' +
  '        <p class="card-sub">Vendor work that Harrison supports. Their dates depend on the vendor; listed apart from Harrison\'s own scope.</p>\n' +
  '        <div class="tablewrap"><table class="log al-table"><thead><tr><th>Activity</th><th>Description</th><th>Sub-system</th><th>Start</th><th>Finish</th><th>Float</th><th>% done</th></tr></thead><tbody id="al-vend-body"></tbody></table></div>\n      </div>\n' +
  '      <div>\n        <h3 class="sub-h">Discrepancies</h3>\n        <p class="card-sub">Where the schedule, the manpower calendar and our own updates don\'t agree.</p>\n' +
  disc('al-d-nocrew', 'Open Harrison activities with no crew in the manpower calendar', ['Activity', 'Description', 'CWA', 'Finish', 'Float']) +
  disc('al-d-calonly', 'Calendar tasks not in the schedule\'s Electrical scope', ['Activity', 'Description', 'CWA', 'Finish', 'Crew']) +
  disc('al-d-late', 'Planned to start before the data date, not started', ['Activity', 'Description', 'CWA', 'Planned start', 'Float']) +
  disc('al-d-noiwp', 'Open activities with no IWP number', ['Activity', 'Description', 'CWA', 'Finish', 'Float']) +
  disc('al-d-noact', '100% complete with no actual finish', ['Activity', 'Description', 'CWA', 'Finish', '% done']) +
  disc('al-d-pct', '% complete differs from our daily update by 10 points or more', ['Activity', 'Description', 'CWA', 'RKM', 'Daily update']) +
  '      </div>\n    </div>\n  </section>\n\n' +
  '  <section class="card planner-only" id="review-card"');

// ---- Styles
rep('</style>\n', '/* Schedule alignment tab */\n' +
  '.view-tabs { display: flex; flex-wrap: wrap; gap: 4px; border-bottom: 1px solid var(--line); }\n' +
  '.view-tab { font: inherit; font-weight: 600; background: none; border: 0; border-bottom: 3px solid transparent; padding: 8px 14px; color: var(--muted); cursor: pointer; }\n' +
  '.view-tab[aria-pressed="true"] { color: var(--fg); border-bottom-color: var(--orange); }\n' +
  '.view-tab:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }\n' +
  'body.view-align .wrap > *:not(.page-head):not(#view-tabs):not(#align):not(#cloud-note):not(.page-foot) { display: none !important; }\n' +
  'body:not(.view-align) #align { display: none !important; }\n' +
  '.al-body { display: flex; flex-direction: column; gap: 22px; }\n' +
  '.al-sub { font-size: 12px; color: var(--muted); }\n' +
  '.al-table td { vertical-align: top; }\n' +
  '.al-ms-row.behind td:first-child { box-shadow: inset 3px 0 0 var(--bad); }\n' +
  '.al-ms-row.risk td:first-child { box-shadow: inset 3px 0 0 var(--warn); }\n' +
  '.al-drivers { margin: 4px 0 0; padding-left: 16px; font-size: 12px; color: var(--muted); }\n' +
  '.al-cwa td, .al-cwa th { white-space: nowrap; text-align: right; } .al-cwa td:first-child, .al-cwa th:first-child { text-align: left; }\n' +
  '.al-total td { font-weight: 700; } .al-table td.bad { color: var(--bad); }\n' +
  '.reg-table textarea { width: 100%; min-width: 150px; font: inherit; font-size: 13px; }\n' +
  '.reg-table input[type=number] { width: 70px; }\n' +
  '.reg-table td, .reg-table th { white-space: normal; text-align: left; }\n' +
  '.reg-internal td { background: var(--bg); color: var(--muted); }\n' +
  '.reg-int { display: flex; align-items: center; gap: 4px; font-size: 12px; white-space: nowrap; margin-bottom: 6px; }\n' +
  '.rp .rp-reg td { white-space: normal; } .rp .rp-reg { font-size: 9px; }\n' +
  '</style>\n');

// ---- State, saving and loading
rep("  let planChanges = [];", "  let alignReg = { items: [] }; // concerns and mitigations register (Schedule alignment tab)\n  let planChanges = [];");
rep("      if (Array.isArray(s.planChanges)) planChanges = s.planChanges;", "      if (Array.isArray(s.planChanges)) planChanges = s.planChanges;\n      if (s.alignReg && Array.isArray(s.alignReg.items)) alignReg = s.alignReg;");
rep("upd: updData, updReadAt, planChanges, hiddenPanes };", "upd: updData, updReadAt, planChanges, hiddenPanes, alignReg };");
rep("  const PANES = { chart: 'bog-card', clearance: 'clearance', schedule: 'schedule', calendar: 'calendar' };", "  const PANES = { chart: 'bog-card', clearance: 'clearance', schedule: 'schedule', calendar: 'calendar', align: 'align' };");
rep("    renderCalendar();\n    applyPanes();", "    renderCalendar();\n    renderAlign();\n    applyPanes();");

// ---- Report pages
rep("    h += '</div>';\n    $('report').innerHTML = h;", "    h += alignReportPages(date);\n    h += '</div>';\n    $('report').innerHTML = h;");
rep("    if ($('rp-cal')) buildCalChart($('rp-cal'), { width: 1040, height: 260, noTip: true });",
  "    if ($('rp-cal')) buildCalChart($('rp-cal'), { width: 1040, height: 260, noTip: true });\n    if ($('rp-align-chart')) buildAlignChart($('rp-align-chart'), alignCompute(), { width: 1040, height: 230 });");

// ---- The alignment code, and its controls
rep('  // ---------- Actual workers per CWA entered in the tracker', block + '  // ---------- Actual workers per CWA entered in the tracker');
rep("  $('pc-add').addEventListener('click', addPlanChange);",
  "  $('pc-add').addEventListener('click', addPlanChange);\n" +
  "  function setView(align) {\n" +
  "    document.body.classList.toggle('view-align', align);\n" +
  "    $('tab-dash').setAttribute('aria-pressed', String(!align)); $('tab-align').setAttribute('aria-pressed', String(align));\n" +
  "    render(); window.scrollTo(0, 0);\n" +
  "  }\n" +
  "  $('tab-dash').addEventListener('click', () => setView(false));\n" +
  "  $('tab-align').addEventListener('click', () => setView(true));\n" +
  "  if (location.hash === '#alignment') { document.body.classList.add('view-align'); $('tab-dash').setAttribute('aria-pressed', 'false'); $('tab-align').setAttribute('aria-pressed', 'true'); }\n" +
  "  $('reg-add').addEventListener('click', () => { if (!regDraft) regDraft = JSON.parse(JSON.stringify(regRows())); regDraft.push({ concern: '', ms: '', risk: null, cause: '', action: '', owner: 'Harrison', status: 'Open' }); show('reg-dirty'); renderRegister(); const t = $('reg-concern-' + (regDraft.length - 1)); if (t) t.focus(); });\n" +
  "  $('reg-save').addEventListener('click', saveRegister);");

fs.writeFileSync(f, h);
console.log('align changes', n, '| size', h.length);
