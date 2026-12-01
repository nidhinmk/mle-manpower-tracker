// Prints a clearance sheet's raw rows: node tools/clr_raw.js <unzipped dir> <tracker.html> <sheet.xlsx> [name pattern]
const fs=require('fs');const [, , dir, html, f]=process.argv;
const ss=[];for(const m of fs.readFileSync(dir+'/xl/sharedStrings.xml','utf8').matchAll(/<si>([\s\S]*?)<\/si>/g))ss.push([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t=>t[1]).join('').replace(/\s+/g,' '));
const x=fs.readFileSync(dir+'/xl/worksheets/sheet1.xml','utf8');const rows=[];
for(const r of x.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)){const o={r:+r[1]};for(const c of r[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const t=(c[2].match(/t="(\w+)"/)||[])[1];let v=((c[3]||'').match(/<v>([\s\S]*?)<\/v>/)||[])[1];if(t==='s'&&v!=null)v=ss[+v];if(v!=null&&v!=='')o[c[1]]=v;}rows.push(o);}
const want=new RegExp(process.argv[5]||'.', 'i'); // names to show, e.g. "Smith|Jones" (default: everyone)
const show=(o)=>'row '+o.r+': '+['A','B','C','D','E','F','G'].map(k=>k+'='+(o[k]||'')).join(' | ');
rows.forEach((o,i)=>{if(want.test(o.A||''))console.log(show(o)+(rows[i+1]&&!rows[i+1].A?'\n   next '+show(rows[i+1]):''));});
const names={};rows.forEach(o=>{if(o.A){const k=o.A.trim().toLowerCase();(names[k]=names[k]||[]).push(o.r);}});console.log('listed twice:',Object.entries(names).filter(([k,v])=>v.length>1).map(([k,v])=>k+' rows '+v.join('/')).join(', '));
const oriTexts={};rows.forEach(o=>{if(o.C&&isNaN(+o.C))oriTexts[o.C.slice(0,40)]=(oriTexts[o.C.slice(0,40)]||0)+1;});console.log('orientation texts:',JSON.stringify(oriTexts));
const letTexts={};rows.forEach(o=>{if(o.B&&isNaN(+o.B))letTexts[o.B.replace(/\d+/g,'#').slice(0,40)]=(letTexts[o.B.replace(/\d+/g,'#').slice(0,40)]||0)+1;});console.log('letter texts:',JSON.stringify(letTexts));
