// Reads a clearance sheet with the tracker's own parser and prints the counts: node tools/clr_check.js <tracker.html> <sheet.xlsx> [asOfDate]
const fs=require('fs');const [, , html, f]=process.argv;const h=fs.readFileSync(html,'utf8');const part=(a,b)=>h.split(a)[1].split(b)[0];
const {parseClearance}=new Function(part('// ==TIMESHEET-PARSER-START==','// ==TIMESHEET-PARSER-END==')+part('// ==CLEARANCE-PARSER-START==','// ==CLEARANCE-PARSER-END==')+';return {parseClearance}')();
const b=fs.readFileSync(f);parseClearance(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),process.argv[4]||'2026-11-24').then(d=>{const P=d.people;
 const by={};P.forEach(p=>by[p.status]=(by[p.status]||0)+1);console.log('people',P.length,'| dupes',d.dupes,'| status',JSON.stringify(by),'| review',d.review.map(r=>r.name+': '+r.text).join(' ; '));
 console.log('awaiting:',P.filter(p=>!p.cleared&&!p.tookCall).map(p=>p.name+' ('+p.clearanceText+')').join(', '));
 console.log('took call:',P.filter(p=>p.tookCall).map(p=>p.name).join(', '));
 console.log('client notes:',P.filter(p=>p.clientNote).map(p=>p.name+': '+p.clientNote).join(' ; '));
 console.log('cleared, no orientation:',P.filter(p=>p.cleared&&!p.orientation).map(p=>p.name).join(', ')||'none');
 const ori={};P.filter(p=>p.orientation).forEach(p=>ori[p.orientation]=(ori[p.orientation]||0)+1);console.log('orientation by date',JSON.stringify(ori));
});
