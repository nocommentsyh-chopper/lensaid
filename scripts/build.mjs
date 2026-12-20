import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd(), src=path.join(root,'src'), dist=path.join(root,'dist');
fs.mkdirSync(dist,{recursive:true});
if(fs.existsSync(path.join(src,'marks.js')))throw Error('This build must not bundle device artwork.');
if(fs.existsSync(path.join(dist,'marks.js')))throw Error('Please use a clean public dist directory.');
for(const name of fs.readdirSync(src))fs.copyFileSync(path.join(src,name),path.join(dist,name));
for(const name of ['exifr.js','fflate.js','exifr.LICENSE','fflate.LICENSE'])fs.copyFileSync(path.join(root,'vendor',name),path.join(dist,name));
let html=fs.readFileSync(path.join(src,'index.html'),'utf8').replace(/<link rel="apple-touch-icon"[^>]+>/,'');
html=html.replace('<link rel="stylesheet" href="styles.css">',`<style>${fs.readFileSync(path.join(src,'styles.css'),'utf8')}</style>`);
html=html.replace(/<link rel="manifest"[^>]+>/,'').replace(/<link rel="icon"[^>]+>/,'');
for(const name of ['exifr.js','fflate.js','core.js','brand.js','library.js','frames.js','app.js']){
  const content=fs.readFileSync(path.join(['exifr.js','fflate.js'].includes(name)?path.join(root,'vendor'):src,name),'utf8').replace(/<\/script/gi,'<\\/script');
  html=html.replace(`<script src="${name}"></script>`,()=>`<script>${content}</script>`);
}
const iconData='data:image/svg+xml;base64,'+fs.readFileSync(path.join(src,'icon.svg')).toString('base64');
html=html.replace('src="icon.svg"','src="'+iconData+'"').replace('</head>','<link rel="icon" href="'+iconData+'"></head>');
const demo=fs.readFileSync(path.join(src,'demo.jpg')).toString('base64');
// Keep third-party permission notices with the standalone distribution.
const notices=['LICENSE','vendor/exifr.LICENSE','vendor/fflate.LICENSE','NOTICE.md']
  .map(name=>name+'\n'+fs.readFileSync(path.join(root,name),'utf8').trim()).join('\n\n');
html=html.replace('</body>',()=>'<script type="text/plain" id="licenses">'+notices.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>');
html=html.replace('<script>/* 光笺',`<script>window.DEMO_SOURCE='data:image/jpeg;base64,${demo}';</script>\n<script>/* 光笺`);
// Avoid external requests when the offline file is itself served over HTTP.
html=html.replace("if(location.protocol.startsWith('http') && 'serviceWorker' in navigator)","if(false)");
html=html.replace(/^[ \t]+$/gm,'');
fs.writeFileSync(path.join(root,'光笺-离线版.html'),html);
for(const file of ['LICENSE','NOTICE.md'])fs.copyFileSync(path.join(root,file),path.join(dist,file));
console.log(`Built dist/ and standalone HTML (${(Buffer.byteLength(html)/1024/1024).toFixed(2)} MB)`);
