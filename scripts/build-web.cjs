const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'), dir=path.join(root,'www');
fs.rmSync(dir,{recursive:true,force:true});
fs.mkdirSync(dir,{recursive:true});
for(const f of ['index.html','manifest.webmanifest','cloverwick-lt-v1.webmanifest','apple-touch-icon.png','crossroads-vanza.webmanifest','privacy.html','iphone-test.html','install.html','sw.js','assets'])fs.cpSync(path.join(root,f),path.join(dir,f),{recursive:true});
console.log('Native web bundle ready: www/');
