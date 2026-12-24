// Rebuild the offline inline atlas from the two editable WebP source files.
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../assets');
const items=[['botanical','hwatu-botanical.webp'],['emblems','hwatu-emblems.webp']];
const body=items.map(([key,file])=>"  "+key+": 'data:image/webp;base64,"+fs.readFileSync(path.join(dir,file)).toString('base64')+"'").join(',\n');
fs.writeFileSync(path.join(dir,'hwatu-art.js'),'/* Embedded artwork for offline file:// canvas rendering. */\nconst HWATU_ART = {\n'+body+'\n};\n');
