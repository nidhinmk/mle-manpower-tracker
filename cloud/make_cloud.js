// Builds the claude.ai version of the tracker from the local one.
// node make_cloud.js <Manpower_Tracker.html> <cloud_module.js> <out.html>
// The local tracker is not changed. Re-run after any change to the local tracker.
const fs = require('fs');
const [, , src, modFile, out] = process.argv;
let h = fs.readFileSync(src, 'utf8');
const mod = fs.readFileSync(modFile, 'utf8');
let n = 0;
const rep = (a, b) => { const c = h.split(a).length - 1; if (c !== 1) throw new Error('found ' + c + 'x: ' + a.slice(0, 90)); h = h.replace(a, () => b); n++; };
const all = (a, b) => { const c = h.split(a).length - 1; if (!c) throw new Error('missing: ' + a.slice(0, 90)); h = h.split(a).join(b); n += c; };

// 1. The publish skeleton supplies doctype, html, head, body, charset and viewport.
const title = '<title>Harrison Industrial - Site Manpower Tracker</title>';
const headStart = h.indexOf('<style>');
if (!h.slice(0, headStart).includes(title)) throw new Error('title not found');
h = title + '\n<meta name="claude:viewport-fit-sides" content="cover">\n' + h.slice(headStart);
rep('</style>\n</head>\n<body>\n', '</style>\n');
rep('</script>\n</body>\n</html>', '</script>');

// 2. No embedded copy of the data: it comes from the shared database.
const SNAP = '<script id="snapshot" type="application/json">';
const a = h.indexOf(SNAP) + SNAP.length, b = h.indexOf('</script>', a);
h = h.slice(0, a) + 'null' + h.slice(b); n++;

// 3. Cloud switches in the existing code.
rep("  const FS_OK = 'showOpenFilePicker' in window && 'showSaveFilePicker' in window;", "  const CLOUD = true;  // claude.ai build: data in the shared database (see ==CLOUD-START==)\n  const FS_OK = true;");
rep('  const clientCopyFail = (e) => (', '  const clientCopyFail = (e) => CLOUD ? cloudErrText(e) : (');
rep('  async function writeSnapshot(ask) {\n    if (!selfHandle) return false;', '  async function writeSnapshot(ask) {\n    if (CLOUD) return cloudPush();\n    if (!selfHandle) return false;');
all('if (selfHandle) await writeSnapshot(true)', 'if (selfHandle || CLOUD) await writeSnapshot(true)');
all('!!selfHandle && (await writeSnapshot(true))', '(!!selfHandle || CLOUD) && (await writeSnapshot(true))');
rep("    if (!saved) selfMsg('The pane setting applies in this tab only.", "    if (!saved && !CLOUD) selfMsg('The pane setting applies in this tab only.");
rep("' Not saved yet: link the client copy (Manpower_Tracker.html) in the bar above so it is kept.'", "(CLOUD ? ' Not saved: ' + cloudLastErr : ' Not saved yet: link the client copy (Manpower_Tracker.html) in the bar above so it is kept.')");
rep("show('msg-linkself', !selfHandle);", "show('msg-linkself', !selfHandle && !CLOUD);");
rep("      if (planner) {\n        const sel = document.createElement('select');", "      if (planner && (!CLOUD || cloudAdmin)) {\n        const sel = document.createElement('select');");
rep("    document.title = 'Manpower_Report_' + date;\n    window.print();", "    if (CLOUD) { cloudPdf(date); return; }\n    document.title = 'Manpower_Report_' + date;\n    window.print();");
rep("  start();\n  let rt;", "  start();\n  if (CLOUD) cloudInit();\n  let rt;");

// 4. Buttons say what they do online.
rep('>Connect attendance…</button>', '>Upload attendance…</button>');
rep('>Connect calendar…</button>', '>Upload calendar…</button>');
rep('>Connect schedule…</button>', '>Upload schedule…</button>');
rep('>Connect clearance sheet…</button>', '>Upload clearance sheet…</button>');

rep('id="msg-saved" hidden>Saved to the data file.</p>', 'id="msg-saved" hidden>Saved online.</p>');
rep('id="cwa-saved" hidden>Saved to cwa_actuals.csv.</p>', 'id="cwa-saved" hidden>Saved online.</p>');
rep('Numbers saved here go to cwa_actuals.csv in the tracker folder and override', 'Numbers saved here are kept online and override');
rep('<li class="planner-only">Counts are saved in manpower_data.csv (one row per date and shift). It opens in Excel, but close it there before saving from this page.</li>', '<li class="planner-only">Counts are saved online, one row per date and shift. Export counts (CSV) at the top saves a copy for Excel.</li>');
rep(`"The timesheet was read, but the counts weren't saved. If manpower_data.csv is open in Excel, close it and click Refresh again."`, `"The timesheet was read, but the counts weren't saved. " + (CLOUD ? cloudLastErr || 'Try the upload again.' : 'If manpower_data.csv is open in Excel, close it and click Refresh again.')`);

// 5. Online status, last change and CSV exports.
rep('  <div class="filebar planner-only" id="filebar">',
  '  <p class="cloud-note" id="cloud-note" hidden></p>\n' +
  '  <div class="filebar planner-only" id="cloudbar">\n' +
  '    <span>Data: <span class="file-name">saved online</span></span>\n' +
  '    <span class="muted" id="cloud-last"></span>\n' +
  '    <button type="button" class="btn ghost small" id="cloud-exp-counts">Export counts (CSV)</button>\n' +
  '    <button type="button" class="btn ghost small" id="cloud-exp-cwa">Export CWA actuals (CSV)</button>\n' +
  '    <p class="msg" id="cloud-msg" hidden></p>\n' +
  '  </div>\n' +
  '  <div class="filebar planner-only" id="filebar">');
rep('</style>\n',
  '/* Cloud build */\n' +
  '#filebar, #selfbar, #cwabar, #client-load { display: none !important; }\n' +
  'body.cloud-readonly #to-planner, body.cloud-readonly .planner-only { display: none !important; }\n' +
  'body.cloud-noadmin #schbar, body.cloud-noadmin #calbar, body.cloud-noadmin #pc-box, body.cloud-noadmin .sch-toggle, body.cloud-noadmin .pane-ctl { display: none !important; }\n' +
  '.cloud-note { margin: 0; padding: 10px 14px; border-radius: 8px; background: var(--panel); border: 1px solid var(--line); color: var(--muted); font-size: 14px; }\n' +
  '.cloud-note.bad { color: var(--bad); border-color: var(--bad); }\n' +
  '.cloud-note.warn { color: var(--warn); border-color: var(--warn); }\n' +
  '#report.rp-capture { display: block !important; position: absolute; left: -12000px; top: 0; width: 1047px; background: #fff; }\n' +
  '</style>\n');

// 6. The cloud module, just before Start.
rep('  // ---------- Start ----------', mod + '  // ---------- Start ----------');

fs.writeFileSync(out, h);
console.log('changes', n, '| size', h.length);
