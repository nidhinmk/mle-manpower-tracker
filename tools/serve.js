// Local test server for the tracker: serves <root>/_test_tracker.html on http://127.0.0.1:8765
const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
http.createServer((q,r)=>{const f=path.join(root,'_test_tracker.html');if(!q.url.startsWith('/_test_tracker.html')&&q.url!=='/'){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(f).pipe(r);}).listen(8765,'127.0.0.1');
