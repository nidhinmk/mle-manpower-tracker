// Copies the live tracker into the repository with its saved data removed, and builds the online version.
// Run from the code folder:  node tools/sync_code.js
// The live tracker (../Manpower_Tracker.html) is only read, never changed.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const repo = path.resolve(__dirname, '..');
const live = path.resolve(repo, '..', 'Manpower_Tracker.html');
const out = path.join(repo, 'Manpower_Tracker.html');

const h = fs.readFileSync(live, 'utf8');
const OPEN = '<script id="snapshot" type="application/json">';
const a = h.indexOf(OPEN);
if (a < 0) throw new Error('No saved-data block found in ' + live);
const b = h.indexOf('</script>', a + OPEN.length);
const code = h.slice(0, a + OPEN.length) + 'null' + h.slice(b);

// Refuse to write if anything that looks like saved data is left.
const leftovers = ['"entries":', '"clrHistory"', '"people":[', '"cwaEntries"', '"planChanges"'].filter((s) => code.includes(s));
if (leftovers.length) throw new Error('Saved data still in the code copy: ' + leftovers.join(', '));

fs.writeFileSync(out, code);
console.log('Manpower_Tracker.html', Math.round(h.length / 1024) + ' KB live ->', Math.round(code.length / 1024) + ' KB code only');

// Online version, built from the code-only copy.
execFileSync('node', [path.join(repo, 'cloud', 'make_cloud.js'), out, path.join(repo, 'cloud', 'cloud_module.js'), path.join(repo, 'cloud', 'Manpower_Tracker_cloud.html')], { stdio: 'inherit' });
