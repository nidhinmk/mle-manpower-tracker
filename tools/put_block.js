// Replaces a marked code block in the tracker (e.g. ==ALIGN-START== … ==ALIGN-END==) with the block file's content.
// node tools/put_block.js <tracker.html> <block.js> ALIGN
const fs = require('fs');
const [, , html, blockFile, name] = process.argv;
let h = fs.readFileSync(html, 'utf8');
const block = fs.readFileSync(blockFile, 'utf8');
const s = '  // ==' + name + '-START==', e = '  // ==' + name + '-END==\n';
const a = h.indexOf(s), b = h.indexOf(e);
if (a < 0 || b < 0) throw new Error('markers not found in tracker');
const bs = block.indexOf(s), be = block.indexOf(e);
if (bs < 0 || be < 0) throw new Error('markers not found in block file');
h = h.slice(0, a) + block.slice(bs, be + e.length) + h.slice(b + e.length);
fs.writeFileSync(html, h);
console.log('block', name, 'replaced');
