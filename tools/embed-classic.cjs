// Package the 48 extracts from the user-supplied traditional Hwatu sheet.
// The order is exactly the engine's month-major card ID order.
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..'),dir=path.join(root,'assets/hwatu/classic')
const urls=Array.from({length:48},(_,id)=>{
 const file=path.join(dir,String(id).padStart(2,'0')+'.webp')
 return 'data:image/webp;base64,'+fs.readFileSync(file).toString('base64')
})
fs.writeFileSync(path.join(root,'assets/hwatu-classic.js'),'/* User-provided traditional card sheet, split by card ID. */\nconst HWATU_CLASSIC = '+JSON.stringify(urls,null,1)+';\n')
