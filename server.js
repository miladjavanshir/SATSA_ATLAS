const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.txt':'text/plain; charset=utf-8'};
module.exports = function serve(port=8099){
  return new Promise(res=>{
    const server = http.createServer((req,rep)=>{
      let p = decodeURIComponent(req.url.split('?')[0]);
      if(p==='/') p='/index.html';
      const file = path.join(ROOT,p);
      if(!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()){rep.writeHead(404);rep.end('nf');return;}
      rep.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(file).pipe(rep);
    });
    server.listen(port,'0.0.0.0',()=>res(server));
  });
};
