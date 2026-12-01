// Merges an attendance workbook into a counts document exactly as the tracker does on upload, and writes the result.
// node tools/apply_attendance.js <tracker.html> <attendance.xlsx> <counts.json in> <counts.json out>
const fs = require('fs');
const [, , html, file, inFile, outFile] = process.argv;
const h = fs.readFileSync(html, 'utf8');
const part = (a, b) => h.split(a)[1].split(b)[0];
const parser = part('// ==TIMESHEET-PARSER-START==', '// ==TIMESHEET-PARSER-END==');
const merge = 'function mergeTimesheet' + h.split('  function mergeTimesheet')[1].split('\n  async function refreshTimesheet')[0];
// The tracker's plan starts on its first client manning-plan date (Nov 9, 2026); pass another as the 5th argument if that changes.
const ps = process.argv[6] || '2026-11-09';
const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const { parseTimesheet, mergeTimesheet } = new Function('PLAN_START', 'today', "const SHIFTS = ['day', 'night']; const FIELDS = ['shift_count', 'orientation', 'called_in', 'sick'];" + parser + merge + ';return {parseTimesheet, mergeTimesheet}')(ps, today);
const doc = JSON.parse(fs.readFileSync(inFile, 'utf8'));
const b = fs.readFileSync(file);
parseTimesheet(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).then((t) => {
  const map = doc.entries;
  const changed = mergeTimesheet(map, t);
  fs.writeFileSync(outFile, JSON.stringify({ entries: map, savedAt: new Date().toISOString(), savedBy: '' }));
  console.log('PLAN_START', ps, '| changed shift entries', changed, '| entries', Object.keys(map).length, '| review cells', t.review.length);
});
