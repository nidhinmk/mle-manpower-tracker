// v1.1 fixes to the alignment checks (applied to the live tracker and to align_block.js).
const fs = require('fs');
for (const f of process.argv.slice(2)) {
  let h = fs.readFileSync(f, 'utf8'); let n = 0;
  const rep = (a, b) => { const c = h.split(a).length - 1; if (c !== 1) throw new Error(f + ' found ' + c + 'x: ' + a.slice(0, 80)); h = h.replace(a, () => b); n++; };
  rep("      if (!(m.ms || (m.key && !(m.dur > 0))) || alDone(m) || seen.has(m.id)) continue;", "      if (!m.ms || alDone(m) || seen.has(m.id)) continue;");
  rep("      doneNoActual: own.filter((a) => a.pct >= 1 && !a.finishActual),", "      // RKM's master export writes most actual finishes as plain dates, so this check only applies to the older Elec sheet.\n      doneNoActual: schBase.master ? [] : own.filter((a) => a.pct >= 1 && !a.finishActual),");
  rep("      pctDiff: updData ? own.filter(", "      pctDiff: updData && updData.dataDate >= dd ? own.filter(");
  fs.writeFileSync(f, h); console.log(f, n);
}
