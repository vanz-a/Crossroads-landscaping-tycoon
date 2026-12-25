const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const types={'.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.js':'application/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain'};
function serve(transform=(file,body)=>body){
 return http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),rel=url.pathname.replace(/^\/crossroads\//,'/').replace(/^\//,'')||'index.html';
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(transform(rel,fs.readFileSync(file)));
 });
}
module.exports=serve;
