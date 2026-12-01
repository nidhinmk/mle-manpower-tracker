// Prints every non-empty row of every sheet in an unzipped xlsx folder: node xlsxdump.js <unzipped dir> [maxRows]
const fs = require('fs'), path = require('path');
const [, , dir, maxArg] = process.argv;
const max = +maxArg || 200;
const rd = (p) => { try { return fs.readFileSync(path.join(dir, p), 'utf8'); } catch (e) { return ''; } };
const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const ss = []; for (const m of rd('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push(dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')).replace(/\s+/g, ' ').trim());
const wb = rd('xl/workbook.xml'), rels = rd('xl/_rels/workbook.xml.rels');
const sheets = [...wb.matchAll(/<sheet [^>]*name="([^"]*)"[^>]*r:id="([^"]*)"/g)].map((m) => { const t = (rels.match(new RegExp('Id="' + m[2] + '"[^>]*Target="([^"]*)"')) || rels.match(new RegExp('Target="([^"]*)"[^>]*Id="' + m[2] + '"')) || [])[1]; return { name: dec(m[1]), file: 'xl/' + String(t).replace(/^\/?xl\//, '') }; });
for (const s of sheets) {
  const x = rd(s.file); let n = 0;
  console.log('=== sheet: ' + s.name);
  for (const r of x.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const c of r[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const t = (c[2].match(/t="(\w+)"/) || [])[1];
      let v = ((c[3] || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      if (t === 's' && v != null) v = ss[+v];
      else if (t === 'inlineStr') v = dec(((c[3] || '').match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || '');
      else if (v != null) v = dec(v);
      if (v != null && String(v).trim() !== '') cells.push(c[1] + '=' + String(v).slice(0, +process.env.W || 60));
    }
    if (cells.length) { console.log('r' + r[1] + ': ' + cells.join(' | ')); if (++n >= max) { console.log('...'); break; } }
  }
}
