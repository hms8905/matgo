// Offline single HTML distribution; run: node tools/build.cjs output.html
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const out=process.argv[2]||path.join(root,'moonlit-matgo-v25.html');
let html=read('index.html');
html=html.replace(/<link rel="stylesheet" href="src\/style\.css(?:\?[^"]*)?">/,()=>'<style>\n'+read('src/style.css')+'\n</style>');

html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file.split('?')[0]).replace(/<\/script/gi,'<\\/script')+'\n</script>');
// Embed the character portrait files used as image URLs in HTML and character.js.
html=html.replace(/assets\/(?:expressions|characters\/[a-z]+)\/[a-z]+\.webp/g,file=>'data:image/webp;base64,'+fs.readFileSync(path.join(root,file)).toString('base64'));
fs.writeFileSync(out,html);
