// Reads an RKM schedule with the tracker's own parser and prints what it keeps: node tools/sch_check.js <tracker.html> <schedule.xlsx>
const fs = require('fs'); const [, , html, f] = process.argv; const h = fs.readFileSync(html, 'utf8');
const part = (a, b) => h.split(a)[1].split(b)[0];
const { parseSchedule } = new Function(part('// ==TIMESHEET-PARSER-START==', '// ==TIMESHEET-PARSER-END==') + part('// ==SCHEDULE-PARSER-START==', '// ==SCHEDULE-PARSER-END==') + ';return {parseSchedule}')();
const b = fs.readFileSync(f);
parseSchedule(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), require('path').basename(f)).then((s) => {
  const A = s.acts;
  console.log('data date', s.dataDate, '| master', !!s.master, '| kept', A.length, '| harrison', A.filter((a) => a.har).length, '| vendor-led', A.filter((a) => a.vend).length, '| milestones', A.filter((a) => a.ms).length, '| key', A.filter((a) => a.key).length);
  console.log('stored size', JSON.stringify(s).length, 'bytes');
  console.log('sample', JSON.stringify(A.find((a) => a.har && a.pct < 1)));
  console.log('sample ms', JSON.stringify(A.find((a) => a.ms && a.float < 0)));
});
// Packed size as stored online (uses the cloud module's packer).
const cm = fs.readFileSync(require('path').join(__dirname, '..', '..', 'Cloud', 'cloud_module.js'), 'utf8');
const pk = new Function(cm.split('  // The master schedule is stored packed')[1].split('  function cloudPayload')[0].replace(/^[^\n]*\n/, '') + ';return {schPack, schUnpack}')();
parseSchedule(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), require('path').basename(f)).then((s) => {
  const p = pk.schPack(s); const u = pk.schUnpack(JSON.parse(JSON.stringify(p)));
  console.log('packed size', JSON.stringify({ sch: p }).length, '| round trip identical', JSON.stringify(u.acts) === JSON.stringify(s.acts.map((a) => { const o = {}; for (const k of Object.keys(a)) o[k] = a[k]; return o; })) || 'check');
  const diff = s.acts.findIndex((a, i) => JSON.stringify(Object.entries(a).sort()) !== JSON.stringify(Object.entries(u.acts[i]).sort()));
  console.log('first differing act', diff, diff >= 0 ? JSON.stringify(s.acts[diff]) + ' vs ' + JSON.stringify(u.acts[diff]) : '');
});
