// Compares two clearance sheets with the tracker's parser: node tools/clr_compare.js <tracker.html> <old.xlsx> <new.xlsx> <new sheet unzipped dir>
const fs=require('fs');const [, , html, oldF, newF, newDir]=process.argv;const h=fs.readFileSync(html,'utf8');const part=(a,b)=>h.split(a)[1].split(b)[0];
const {parseClearance}=new Function(part('// ==TIMESHEET-PARSER-START==','// ==TIMESHEET-PARSER-END==')+part('// ==CLEARANCE-PARSER-START==','// ==CLEARANCE-PARSER-END==')+';return {parseClearance}')();
const buf=(p)=>{const b=fs.readFileSync(p);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
// header rows of the new sheet
const ss=[];for(const m of fs.readFileSync(newDir+'/xl/sharedStrings.xml','utf8').matchAll(/<si>([\s\S]*?)<\/si>/g))ss.push([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t=>t[1]).join(''));
const x=fs.readFileSync(newDir+'/xl/worksheets/sheet1.xml','utf8');let shown=0;
for(const r of x.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)){if(shown>=3)break;const cells=[...r[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(c=>{const t=(c[2].match(/t="(\w+)"/)||[])[1];let v=((c[3]||'').match(/<v>([\s\S]*?)<\/v>/)||[])[1];if(t==='s'&&v!=null)v=ss[+v];return c[1]+'='+(v||'').slice(0,30);}).filter(s=>!/=$/.test(s));if(cells.length){console.log('row',r[1],cells.join(' | '));shown++;}}
Promise.all([parseClearance(buf(oldF),'2026-11-23'),parseClearance(buf(newF),'2026-11-23')]).then(([o,n])=>{
 const cnt=(d)=>{const P=d.people;return{people:P.length,letter:P.filter(p=>p.letter).length,oriWithLetter:P.filter(p=>p.orientation&&p.letter).length,oriNoLetter:P.filter(p=>p.orientation&&!p.letter).length,loto:P.filter(p=>p.lotoOk).length,mill:P.filter(p=>p.millOk).length,welcome:P.filter(p=>p.welcomeOk).length,review:d.review.length,dupes:d.dupes};};
 console.log('Nov22',JSON.stringify(cnt(o)));console.log('NEW  ',JSON.stringify(cnt(n)));
 const om=new Map(o.people.map(p=>[p.name.toLowerCase(),p])),nm=new Map(n.people.map(p=>[p.name.toLowerCase(),p]));
 const add=n.people.filter(p=>!om.has(p.name.toLowerCase()));console.log('new people',add.length);add.forEach(p=>console.log('  +',p.name,'| letter',p.letter||'-','| ori',p.orientation||'-',p.oriState||'','|',p.clearanceText||''));
 const rem=o.people.filter(p=>!nm.has(p.name.toLowerCase()));console.log('removed',rem.length,rem.map(p=>p.name).join(', '));
 const F=['letter','orientation','oriState','loto','mill','welcome'];let ch=0;
 for(const p of n.people){const q=om.get(p.name.toLowerCase());if(!q)continue;const d=F.filter(f=>String(p[f]||'')!==String(q[f]||''));if(d.length){ch++;console.log('  ~',p.name,d.map(f=>f+': '+(q[f]||'-')+' -> '+(p[f]||'-')).join(' ; '));}}
 console.log('changed',ch);console.log('review cells:',n.review.map(r=>'row '+r.row+' '+r.name+': '+r.text).join(' || '));
 const byDay={};n.people.filter(p=>p.orientation).forEach(p=>{const k=p.orientation+(p.letter?'':' (no letter)');byDay[k]=(byDay[k]||0)+1;});console.log('orientation:',JSON.stringify(byDay));
});
