// v1.2: the attendance workbook ("Manpower Attendance.xlsx", sheet "Manpower") is the actual boots on ground.
// - New layout: "A/B/C SHIFT DAYS" = day shift, then "A/B/C SHIFT" = nights; "Instrumentation A/B/C shift" (CELCO) counted,
//   on nights when the name says "night shift". Office staff and site superintendents above the first DAYS heading stay out.
// - More notes read: "Orientation." / "Missed orientation" / missed bus, vehicle, funeral, medical, IBEW training.
// - Attendance replaces hand-entered (foreman / PF) counts for every shift it has filled in; shifts it hasn't filled in yet keep them.
// node v12_attendance.js <Manpower_Tracker.html>
const fs = require('fs');
const f = process.argv[2];
let h = fs.readFileSync(f, 'utf8'); let n = 0;
const rep = (a, b) => { const c = h.split(a).length - 1; if (c !== 1) throw new Error('found ' + c + 'x: ' + a.slice(0, 90)); h = h.replace(a, () => b); n++; };

// ---- Cell notes
rep("    if (isNaN(hours) && /^orientation$/.test(low)) return 'orientation';",
  "    if (isNaN(hours) && /^orientation\\W*$/.test(low)) return 'orientation';\n" +
  "    if (/missed orientation|didn.?t make orient/.test(low)) return 'called_in';\n" +
  "    if (/missed (the )?bus|vehicle|funeral|medical|ibew|training|turnover|\\bloa\\b/.test(low)) return 'called_in';");

// ---- Sections
rep("      if (!counting) { if (up === 'A SHIFT') counting = true; continue; }\n      if (up === 'NIGHTS') { shift = 'night'; continue; }\n      if (up === 'INSTRUMENTATION') { shift = 'day'; continue; }\n      if (/^(INSTRUMENTATION )?[ABC] SHIFT$/.test(up) || !name) continue;",
  "      // Older layout: \"A SHIFT\" … \"NIGHTS\" … \"INSTRUMENTATION\". Attendance layout: \"A SHIFT DAYS\" … then \"B SHIFT\" (nights) …\n" +
  "      // \"Instrumentation A shift\" (CELCO, nights when the name says \"night shift\").\n" +
  "      if (/^[ABC] SHIFT DAYS$/.test(up)) { counting = true; layout = 'att'; shift = 'day'; inst = false; continue; }\n" +
  "      if (!counting) { if (up === 'A SHIFT') counting = true; continue; }\n" +
  "      if (up === 'NIGHTS') { shift = 'night'; continue; }\n" +
  "      if (up === 'INSTRUMENTATION') { shift = 'day'; continue; }\n" +
  "      if (layout === 'att' && /^[ABC] SHIFT( NIGHTS?)?$/.test(up)) { shift = 'night'; inst = false; continue; }\n" +
  "      if (layout === 'att' && /^INSTRUMENTATION [ABC] SHIFT$/.test(up)) { inst = true; continue; }\n" +
  "      if (/^(INSTRUMENTATION )?[ABC] SHIFT$/.test(up) || !name) continue;\n" +
  "      const sh = inst ? (/night shift/i.test(name) ? 'night' : 'day') : shift;");
rep("    let counting = false, shift = 'day', people = 0;", "    let counting = false, shift = 'day', people = 0, layout = 'old', inst = false;");
rep("        if (cat === 'review') { review.push({ date, shift, name, row: rowNum,", "        if (cat === 'review') { review.push({ date, shift: sh, name, row: rowNum,");
rep("        const s = (d[shift] = d[shift] || {});", "        const s = (d[sh] = d[sh] || {});");
rep("    return { byDate, review, people };\n  }\n  // ==TIMESHEET-PARSER-END==", "    return { byDate, review, people, layout };\n  }\n  // ==TIMESHEET-PARSER-END==");

// ---- Merge: attendance wins for every shift it has filled in
rep("        if (map[key] && map[key].source !== 'sheet') continue;\n        const e = { date, shift: s, source: 'sheet' };",
  "        // A shift counts as filled in when its people reach half the usual size (the counts already held for it,\n" +
  "        // or the median of the last 7 filled-in days); a half-entered column keeps the hand-entered counts for now.\n" +
  "        const bogOf = (o) => (o ? (+o.shift_count || 0) + (+o.orientation || 0) : 0);\n" +
  "        const prev = Object.keys(parsed.byDate).filter((d) => d < date).sort().slice(-7).map((d) => bogOf(parsed.byDate[d][s])).filter((v) => v > 0).sort((x, y) => x - y);\n" +
  "        const ref = map[key] ? bogOf(map[key]) : prev.length ? prev[Math.floor(prev.length / 2)] : 0;\n" +
  "        if (bogOf(c) < 0.5 * ref) continue;\n" +
  "        if (map[key] && map[key].source !== 'sheet' && parsed.layout !== 'att') continue; // older timesheets don't replace hand-entered counts\n" +
  "        const e = { date, shift: s, source: 'sheet' };");
rep("        if (old && FIELDS.every((f) => +old[f] === e[f])) continue;", "        if (old && old.source === 'sheet' && FIELDS.every((f) => +old[f] === e[f])) continue;");

// ---- Wording: the timesheet is now the attendance sheet
rep('<span>Timesheet: <span class="file-name" id="ts-name">', '<span>Attendance: <span class="file-name" id="ts-name">');
rep('>Allow access to timesheet</button>', '>Allow access to attendance</button>');
rep('>Refresh from timesheet</button>', '>Refresh from attendance</button>');
rep('>Connect timesheet…</button>', '>Connect attendance…</button>');
rep('hidden>These counts come from the timesheet. Saving makes them a manual correction for this date.</p>',
  'hidden>These counts come from the attendance sheet. A correction saved here is replaced at the next attendance upload, so fix the attendance sheet instead.</p>');
rep('hidden>Go back to timesheet counts</button>', 'hidden>Go back to attendance counts</button>');
rep("These cells since Nov 9 didn't match a rule, so they are not counted. Fix the cell in the timesheet and click Refresh, or correct that date in the form.",
  "These cells in the attendance sheet since Nov 9 didn't match a rule, so they are not counted (for example #REF! errors, or a note with no hours). Fix them in the attendance sheet and upload it again.");
rep("tsMsg(changed ? 'Updated ' + changed + ' shift entries from the timesheet.' : 'Timesheet read. No changes.', 'ok');",
  "tsMsg(changed ? 'Updated ' + changed + ' shift entries from the attendance sheet.' : 'Attendance read. No changes.', 'ok');");
rep("else status = '· pick Manpower_Look_Ahead_Schedule_1.xlsx to fill the counts automatically';", "else status = '· pick Manpower Attendance.xlsx to fill the counts automatically';");
rep("      if (r.edited && document.body.classList.contains('planner')) tr.cells[1].textContent += ' · edited';",
  "      if (document.body.classList.contains('planner')) tr.cells[1].textContent += r.edited ? ' · foreman / hand-entered' : ' · attendance';");

fs.writeFileSync(f, h);
console.log('v1.2 changes', n);
