// v1.1 step 1: the schedule reader also reads RKM's master schedule ("All with Subsys (NovXX)"):
// Electrical scope by Resource ID (R-ELEC...), vendor-led (R-Elec-Vend) flagged, milestones kept,
// sub-system columns read, data date from the file name (…-U261130 = Nov 30, 2026).
// node v11_parser.js <Manpower_Tracker.html>
const fs = require('fs');
const f = process.argv[2];
let h = fs.readFileSync(f, 'utf8');
let n = 0;
const rep = (a, b) => { const c = h.split(a).length - 1; if (c !== 1) throw new Error('found ' + c + 'x: ' + a.slice(0, 90)); h = h.replace(a, () => b); n++; };

rep('  async function parseSchedule(buf) {', '  async function parseSchedule(buf, fileName) {');
rep("    const sheetTag = tags.find((t) => /\\bname=\"Elec\"/.test(t)) || tags[0];",
  "    const sheetTag = tags.find((t) => /\\bname=\"Elec\"/.test(t)) || tags.find((t) => /\\bname=\"All with Subsys/i.test(t)) || tags[0];");
rep("      if (/^activity id/.test(h)) col.id = c;\n      else if (/% complete/.test(h)) col.pct = c;",
  "      if (/^activity id/.test(h)) col.id = c;\n      else if (/% complete/.test(h)) col.pct = c;\n" +
  "      else if (/^resource/.test(h)) col.res = c;\n" +
  "      else if (/^sub-?system descr/.test(h)) col.subDesc = c;\n" +
  "      else if (/^sub-?system/.test(h)) col.sub = c;\n" +
  "      else if (/^duration/.test(h)) col.dur = c;");
rep("      if (dataDate) break;\n    }",
  "      if (dataDate) break;\n    }\n" +
  "    // RKM master schedule files carry the update in the name: …-U261130 = Nov 30, 2026.\n" +
  "    if (!dataDate) { const m = String(fileName || '').match(/-U(\\d{2})(\\d{2})(\\d{2})\\b/); if (m) dataDate = '20' + m[1] + '-' + m[2] + '-' + m[3]; }\n" +
  "    const master = !!col.res;");
rep("      const notes = get(row, 'notes') ? get(row, 'notes').v.trim() : '';\n      acts.push({",
  "      const notes = get(row, 'notes') ? get(row, 'notes').v.trim() : '';\n" +
  "      const res = get(row, 'res') ? get(row, 'res').v.trim() : '';\n" +
  "      const har = /(^|[,\\s])R-ELEC/i.test(res), vend = /R-Elec-Vend/i.test(res);\n" +
  "      const ms = num(row, 'dur') === 0 && /milestone|ready for|complete|start-up|\\bMC\\b/i.test(get(row, 'name') ? get(row, 'name').v : '');\n" +
  "      // Master schedule: keep Harrison's (R-ELEC) activities, milestones and key dates only, to stay small.\n" +
  "      if (master && !har && !ms && !inKey) continue;\n" +
  "      const act = ({");
rep("        cause: noteCause(notes)\n      });\n    }\n    return { dataDate, acts };",
  "        cause: noteCause(notes)\n      });\n" +
  "      if (master) {\n" +
  "        act.har = har; if (vend) act.vend = true; if (ms) act.ms = true;\n" +
  "        if (get(row, 'sub')) act.sub = get(row, 'sub').v.trim();\n" +
  "        if (get(row, 'subDesc')) act.subDesc = get(row, 'subDesc').v.trim();\n" +
  "        for (const k of ['notes', 'cause', 'workers', 'row']) delete act[k];\n" +
  "        for (const k of Object.keys(act)) if (act[k] === '' || act[k] === false || act[k] == null) delete act[k];\n" +
  "        act.pct = act.pct || 0;\n" +
  "      }\n" +
  "      acts.push(act);\n" +
  "    }\n" +
  "    return master ? { dataDate, acts, master: true, file: String(fileName || '') } : { dataDate, acts };");
rep('      schBase = await parseSchedule(await f.arrayBuffer());', '      schBase = await parseSchedule(await f.arrayBuffer(), f.name);');

// Harrison activities: by resource on the master schedule, by "HAR" in the name on the old Elec sheet.
rep("  const isHarrison = (a) => /(^|[\\/\\s])HAR\\b/i.test(a.name);", "  const isHarrison = (a) => (a.har != null ? !!a.har : /(^|[\\/\\s])HAR\\b/i.test(a.name));");
rep("        if (seen.has(k) || !(a.workers > 0) || a.pct >= 1 || !a.start || !a.finish || !/(^|[\\/\\s])HAR\\b/i.test(a.name)) continue;",
  "        if (seen.has(k) || !(a.workers > 0) || a.pct >= 1 || !a.start || !a.finish || !(a.har != null ? a.har : /(^|[\\/\\s])HAR\\b/i.test(a.name))) continue;");

// The master schedule has no crew sizes: take each activity's daily crew from the manpower calendar.
rep("  function buildEffective() {\n    schData = effSchedule(schBase, updData, planChanges);",
  "  function buildEffective() {\n    schData = effSchedule(schBase, updData, planChanges);\n" +
  "    if (schData && schBase && schBase.master && calBase && Array.isArray(calBase.tasks)) {\n" +
  "      const crew = new Map(); for (const t of calBase.tasks) crew.set(normId(t.id), t.crew);\n" +
  "      const set = new Set((planChanges || []).filter((c) => c.kind === 'workers').map((c) => c.id));\n" +
  "      for (const a of schData.acts) { const k = normId(a.id); if (!set.has(k) && crew.has(k)) { a.workers = crew.get(k); a.inCal = true; } }\n" +
  "    }");

fs.writeFileSync(f, h);
console.log('parser changes', n);
