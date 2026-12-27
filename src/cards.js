/*
 * Original seasonal flower-card art.
 * Each month has its own plant composition; special cards add unique motifs.
 * Rendered once per card, cached as a WebP data URL for offline play.
 */
async function createCardArt(){
 const cache=new Map(), W=120,H=180, SCALE=2;
 // Data URLs keep canvas export working even when index.html is opened as file://.
 const load=src=>new Promise(resolve=>{if(!src){resolve(null);return}let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=src})
 const assets=typeof HWATU_ART==='undefined'?{}:HWATU_ART
 const [botanical,emblems]=await Promise.all([load(assets.botanical),load(assets.emblems)])
 function cell(img,m){
  let col=(m-1)%4,row=Math.floor((m-1)/4),w=img.naturalWidth/4,h=img.naturalHeight/3
  return [col*w+3,row*h+3,w-6,h-6]
 }
 function botanicalBase(c,m,variant){
  let [x,y,w,h]=cell(botanical,m)
  // Slightly different crops keep the four same-month cards related but not identical.
  const zoom=variant===3?1.11:variant===2?1.04:1.015
  const sw=w/zoom,sh=h/zoom
  x+=(w-sw)*(variant===3?.82:.18);y+=(h-sh)*(variant===3?.72:.22)
  c.drawImage(botanical,x,y,sw,sh,7,7,106,166)
 }
 function stamp(c,m){
  if(!emblems)return false
  let [x,y,w,h]=cell(emblems,m)
  const sizes={1:[5,48,110,118],2:[8,63,104,104],3:[5,83,110,92],4:[5,48,110,112],5:[6,80,108,95],6:[5,50,110,110],7:[5,70,110,104],8:[5,19,110,106],9:[5,76,110,98],10:[5,47,110,128],11:[5,37,110,137],12:[5,36,110,137]}
  const [dx,dy,dw,dh]=sizes[m]
  // Preserve sprite aspect ratio; crop bounds are transparent around the ink drawing.
  const sc=Math.min(dw/w,dh/h),tw=w*sc,th=h*sc
  const left=dx+(dw-tw)/2,top=dy+(dh-th)/2
  // A pale cel-illustration contour makes the animal readable on the tiny hand cards.
  const mask=document.createElement('canvas');mask.width=Math.ceil(tw*SCALE);mask.height=Math.ceil(th*SCALE)
  const ctx=mask.getContext('2d');ctx.drawImage(emblems,x,y,w,h,0,0,mask.width,mask.height)
  ctx.globalCompositeOperation='source-in';ctx.fillStyle='#fffdf4';ctx.fillRect(0,0,mask.width,mask.height)
  c.save()
  for(let a=0;a<8;a++){let t=a*Math.PI/4;c.drawImage(mask,left+Math.cos(t)*1.1,top+Math.sin(t)*1.1,tw,th)}
  c.drawImage(emblems,x,y,w,h,left,top,tw,th);c.restore()
  return true
 }
 const ink='#252b29', rose='#c83341', vermilion='#b52632', leaf='#47724c', pale='#fff6df', gold='#e3b04e';
 const palette=['#365a46','#b6475a','#dd7a87','#8d6bac','#9a57a4','#ce4f46','#bd493f','#6f7659','#b78635','#b74a32','#aa7aa7','#627e8b'];
 const random=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 function painter(c){
  function shape(fill,stroke,width,draw){c.beginPath();draw(c);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
  function path(stroke,width,draw){c.beginPath();draw(c);c.strokeStyle=stroke;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}
  function ellipse(x,y,rx,ry,fill,rot=0,stroke=null){shape(fill,stroke,1.3,p=>p.ellipse(x,y,rx,ry,rot,0,Math.PI*2))}
  function line(x,y,X,Y,color,w=1){path(color,w,p=>{p.moveTo(x,y);p.lineTo(X,Y)})}
  function blade(x,y,len,a,color=leaf,w=7){c.save();c.translate(x,y);c.rotate(a);shape(color,ink,.65,p=>{p.moveTo(0,0);p.quadraticCurveTo(-w,-len*.53,0,-len);p.quadraticCurveTo(w,-len*.55,0,0)});line(0,-3,0,-len*.77,'#2c4e39',.65);c.restore()}
  function bloom(x,y,r,col=rose,count=5){c.save();c.translate(x,y);for(let i=0;i<count;i++){c.save();c.rotate(i*2*Math.PI/count);ellipse(0,-r*.61,r*.47,r*.68,col,0,ink);c.restore()}ellipse(0,0,r*.36,r*.36,gold,0,ink);for(let i=0;i<6;i++)ellipse(Math.cos(i)*r*.22,Math.sin(i)*r*.22,.9,.9,ink);c.restore()}
  function branch(x,y,X,Y,thick=5){path('#46332d',thick,p=>{p.moveTo(x,y);p.quadraticCurveTo(x+(X-x)*.75,y+(Y-y)*.25,X,Y)})}
  function bird(x,y,s,col='#f1e8d4',dir=1){c.save();c.translate(x,y);c.scale(s*dir,s);shape(col,ink,1.4,p=>{p.moveTo(-24,6);p.quadraticCurveTo(-12,-11,6,-7);p.quadraticCurveTo(12,-23,21,-17);p.quadraticCurveTo(28,-14,23,-7);p.quadraticCurveTo(20,0,12,4);p.quadraticCurveTo(3,24,-19,13);p.lineTo(-35,18);p.lineTo(-24,6)});shape('#343b35',ink,1,p=>{p.moveTo(-17,4);p.quadraticCurveTo(-6,-17,11,-6);p.quadraticCurveTo(3,15,-17,4)});shape('#d98a35',ink,.9,p=>{p.moveTo(22,-13);p.lineTo(34,-10);p.lineTo(22,-7)});ellipse(20,-14,1.8,1.8,ink);c.restore()}
  function crane(x,y,s){c.save();c.translate(x,y);c.scale(s,s);shape('#fff9e9',ink,1.4,p=>{p.moveTo(-39,-8);p.quadraticCurveTo(-18,-11,-8,4);p.quadraticCurveTo(-12,-13,-4,-22);p.quadraticCurveTo(10,-37,17,-27);p.quadraticCurveTo(22,-21,13,-15);p.quadraticCurveTo(3,-15,2,-3);p.quadraticCurveTo(8,10,12,16);p.quadraticCurveTo(-15,27,-27,10);p.lineTo(-39,-8)});shape(ink,null,0,p=>{p.moveTo(-34,-7);p.lineTo(-21,9);p.lineTo(-10,12);p.lineTo(-16,-2)});ellipse(12,-28,6,3,rose);ellipse(15,-25,1.5,1.5,ink);line(18,-24,34,-20,ink,2);line(-6,17,-16,34,rose,1.7);line(0,18,-7,38,rose,1.7);c.restore()}
  function moon(x,y,r,color='#fff4c9'){ellipse(x,y,r,r,color,0,ink)}
  function ribbon(col,letter){
   // Traditional graphic strip, cel-shaded but without ornament or metallic effects.
   c.save();c.translate(60,78);c.rotate(.13)
   shape(col,'#2b2023',1.8,p=>{p.rect(-17,-48,34,96)})
   shape(col==='#244f9d'?'#15316b':'#a91d2b',null,0,p=>{p.rect(10,-47,6,94)})
   line(-13,-43,-13,41,'#fff2d1',.9);
   if(letter){c.font='bold 23px serif';c.textAlign='center';c.fillStyle='#fffdf4';[...letter].forEach((ch,i)=>c.fillText(ch,0,-8+i*29))}
   c.restore()
  }
  function bright(){ellipse(93,25,17,17,'#fffaf0',0,'#1c1818');ellipse(93,25,14.8,14.8,'#c9282d');c.font='bold 21px serif';c.fillStyle='#fffdf5';c.textAlign='center';c.fillText('光',93,32)}
  return {shape,path,ellipse,line,blade,bloom,branch,bird,crane,moon,ribbon,bright}
 }
 function art(card){
  if(cache.has(card.id))return cache.get(card.id);
  const canvas=document.createElement('canvas');canvas.width=W*SCALE;canvas.height=H*SCALE;
  const c=canvas.getContext('2d');c.scale(SCALE,SCALE);const d=painter(c),{shape,path,ellipse,line,blade,bloom,branch,bird,crane,moon,ribbon,bright}=d;
  const m=card.m,variant=card.id%4,r=random(card.id+41),col=palette[m-1];
  c.fillStyle='#be252c';c.fillRect(0,0,W,H)
  c.fillStyle='#fffdf4';c.fillRect(4,4,112,172)
  c.strokeStyle='#302523';c.lineWidth=1.25;c.strokeRect(6,6,108,168);
  c.save();c.beginPath();c.rect(7,7,106,166);c.clip();
  // Individual seasonal compositions, with distinct silhouettes.
  if(m===0){
   const color=['#f9dc81','#f2a8de','#a4e7ff','#bbedd5'][variant],night=['#22294d','#46224d','#183a60','#1b4244'][variant]
   const nebula=c.createLinearGradient(7,7,113,173);nebula.addColorStop(0,night);nebula.addColorStop(.5,'#2f214b');nebula.addColorStop(1,'#100e29');c.fillStyle=nebula;c.fillRect(7,7,106,166)
   for(let j=0;j<45;j++){let x=12+r()*96,y=15+r()*150;ellipse(x,y,.5+r()*1.2,.5+r()*1.2,j%5?color:'#fff5ea')}
   c.strokeStyle=color;c.lineWidth=.75;c.strokeRect(11,11,98,158)
   for(let i=0;i<4;i++){
    c.save();c.translate(i%2?104:16,i>1?164:16);c.rotate(i*Math.PI/2)
    path(color,1.1,p=>{p.moveTo(0,13);p.quadraticCurveTo(14,14,14,0);p.quadraticCurveTo(14,-7,8,-3);p.quadraticCurveTo(3,1,9,4)});ellipse(0,0,2.7,2.7,color);c.restore()
   }
   const glow=c.createRadialGradient(60,81,5,60,81,48);glow.addColorStop(0,color+'b0');glow.addColorStop(1,color+'00');ellipse(60,81,48,48,glow)
   c.strokeStyle=color;c.lineWidth=1;c.beginPath();c.ellipse(60,80,39,49,-.47,0,Math.PI*2);c.stroke()
   shape(color,'#fff5df',1.2,p=>{p.moveTo(73,36);p.bezierCurveTo(22,31,12,99,56,121);p.bezierCurveTo(79,131,99,107,91,87);p.bezierCurveTo(62,110,38,78,59,48);p.quadraticCurveTo(66,40,73,36)})
   function star(x,y,size){shape('#fff9e8',color,.8,p=>{p.moveTo(x,y-size);p.quadraticCurveTo(x+2,y-2,x+size*.55,y);p.quadraticCurveTo(x+2,y+2,x,y+size);p.quadraticCurveTo(x-2,y+2,x-size*.55,y);p.quadraticCurveTo(x-2,y-2,x,y-size)})}
   star(79,57,23);star(30,51,9);star(90,112,8);star(34,120,7)
   c.textAlign='center';c.fillStyle=color;c.font='bold 20px serif';c.fillText('JOKER',60,148);c.font='10px serif';c.fillText('✦  ☾  ✦',60,161)
  }else if(botanical){
   botanicalBase(c,m,variant)
  }else if(m===1){
   shape('#d85446',null,0,p=>{p.arc(84,98,39,0,Math.PI*2)});branch(6,177,80,33,11);
   for(let i=0;i<7;i++){let x=13+i*12,y=118-i*13;branch(x,y,x+31,y-23,4);for(let j=0;j<8;j++)line(x+18,y-12,x+18+Math.cos(j*.52-2)*33,y-12+Math.sin(j*.52-2)*28,'#304f3c',2.6)}
  }else if(m===2||m===3){
   branch(4,170,100,18,7);branch(35,119,10,59,4);branch(51,90,111,66,4);
   for(let i=0;i<12;i++){let x=12+r()*96,y=21+r()*112;let rr=(m===2?9:10)+r()*5;bloom(x,y,rr,m===2?'#c73c4b':'#e795a5',5)}
   if(m===3){shape('#b9343e',ink,1.5,p=>{p.moveTo(7,136);p.lineTo(113,113);p.lineTo(113,166);p.lineTo(7,166)});for(let i=0;i<6;i++)line(12+i*17,137,12+i*17,169,'#f2cb91',2)}
  }else if(m===4){
   branch(15,5,104,38,6);for(let i=0;i<7;i++){let x=12+14*i,y=15+r()*20;blade(x,y,18,-.9,'#517453');for(let j=0;j<7;j++)ellipse(x+Math.sin(j+i)*5,y+j*13,7-j*.5,5.8,'#9e78ae',.1,ink)}
  }else if(m===5){
   for(let i=0;i<13;i++)blade(15+r()*88,173,55+r()*99,(r()-.5)*1.4,'#486749',5);
   for(let i=0;i<4;i++){const x=17+i*27,y=42+r()*37;line(x,162,x,y,leaf,2);for(let j=0;j<3;j++)ellipse(x+(j-1)*9,y+4,10,17,'#8962a0',(j-1)*.65,ink);ellipse(x,y+1,4,6,gold)}
   shape('#7d503b',ink,1.2,p=>{p.moveTo(0,112);p.lineTo(120,131);p.lineTo(120,144);p.lineTo(0,126)})
  }else if(m===6){
   for(let i=0;i<9;i++)blade(10+r()*95,170,30+r()*78,(r()-.5)*2.4,'#376a4d',13);
   for(let i=0;i<3;i++)bloom(23+i*34,63+r()*32,22,'#ce4e57',9);
  }else if(m===7){
   shape('#ba644a',ink,1,p=>{p.moveTo(0,135);p.quadraticCurveTo(55,103,120,149);p.lineTo(120,180);p.lineTo(0,180)});
   for(let i=0;i<13;i++){let x=7+r()*106,y=81+r()*84;line(x,y,x+4,y-65,'#456f47',1.4);for(let j=1;j<4;j++){blade(x,y-j*12,13,-1,'#578153',4);blade(x,y-j*12,13,.95,'#578153',4)}bloom(x+3,y-65,6,'#d65a68',5)}
  }else if(m===8){
   shape('#bc4445',null,0,p=>{p.rect(7,7,106,84)});if(card.k==='광')moon(61,48,31);
   shape('#3b4040',ink,1,p=>{p.moveTo(5,128);p.quadraticCurveTo(63,36,118,128);p.lineTo(118,180);p.lineTo(5,180)});
   for(let i=0;i<18;i++){let x=r()*120,y=170;let dx=(r()-.5)*30;path('#b99558',1.4,p=>{p.moveTo(x,y);p.quadraticCurveTo(x+dx,100,x+dx,77+r()*25)})}
  }else if(m===9){
   for(let i=0;i<8;i++)blade(10+r()*100,172,42+r()*104,(r()-.5)*1.8,'#356b4f',9);
   for(let i=0;i<4;i++)bloom(18+i*28,45+r()*50,16,'#e4b443',14);
  }else if(m===10){
   branch(4,20,110,141,7);for(let i=0;i<10;i++){let x=14+r()*92,y=22+r()*111;c.save();c.translate(x,y);c.rotate(r()*5);shape('#ba4932',ink,1.1,p=>{p.moveTo(0,18);p.lineTo(-18,2);p.lineTo(-9,2);p.lineTo(-15,-13);p.lineTo(-4,-7);p.lineTo(0,-23);p.lineTo(6,-7);p.lineTo(16,-13);p.lineTo(10,2);p.lineTo(19,2);p.lineTo(0,18)});line(0,18,0,-16,'#7a3c2b',1.3);c.restore()}
  }else if(m===11){
   for(let i=0;i<4;i++){let x=15+i*27;blade(x,169,110,(i-1.5)*.16,'#3e6e50',13);for(let j=0;j<4;j++)bloom(x+Math.sin(j)*8,32+j*17,8,'#aa79a6',5)}
  }else{
   c.fillStyle='#c9c5b2';c.fillRect(7,7,106,166);for(let i=0;i<24;i++){let x=r()*130,y=r()*165;line(x,y,x-13,y+27,'#546f78',1.8)}
   branch(118,172,34,8,8);for(let i=0;i<13;i++){let x=33+r()*83,y=12+r()*132;path('#365b47',2,p=>{p.moveTo(x,y);p.quadraticCurveTo(x-17,y+29,x-10,y+49)})}
  }
  // Special-card motifs: bright, animals, and distinctly colored ribbons.
  if(card.k==='광'){
   if(m===8&&botanical){ellipse(58,51,31,31,'#fffdf2',0,'#261d22');shape('#e5dcc8',null,0,p=>{p.arc(58,51,29,.12,1.82);p.quadraticCurveTo(76,73,87,54)})}
   else if(m!==8&&stamp(c,m)){}
   else if(m===1)crane(62,91,1.0);
   if(!emblems&&m===3){shape('#b52e43',ink,1.5,p=>{p.rect(8,112,104,57)});for(let i=0;i<5;i++)line(13+i*22,114,13+i*22,169,'#efcf9a',3)}
   if(!emblems&&m===11){bird(60,98,1.17,'#eac264');for(let i=0;i<7;i++)blade(45+i*5,119,44,(i-3)*.32,'#d19b44',5)}
   if(!emblems&&m===12){shape('#282d3b',ink,1.2,p=>{p.moveTo(10,79);p.quadraticCurveTo(60,10,110,79);p.lineTo(10,79)});line(60,55,60,142,ink,3);ellipse(60,97,10,12,'#e9c4a3',0,ink);shape('#b53d48',ink,1.3,p=>{p.moveTo(50,107);p.lineTo(70,107);p.lineTo(83,166);p.lineTo(39,166)})}
   bright()
  }else if(card.k==='새'){
   if(stamp(c,m)){}
   else if(m===8){bird(42,71,.82,'#363c35');bird(77,91,.62,'#363c35',-1);bird(28,106,.54,'#363c35')}
   else bird(60,106,1.05,m===2?'#e3c06b':'#38473d',m===2?1:-1)
  }else if(card.k==='열끗'){
   if(m!==12&&stamp(c,m)){}
   else if(m===5)shape('#a74736',ink,2,p=>{p.rect(10,111,100,13)});
   if(!emblems&&m===6){for(let i of [-1,1]){ellipse(56+i*17,83,18,25,'#e4b64b',i*.45,ink);ellipse(56+i*13,110,13,17,'#d97040',-i*.45,ink)}ellipse(56,95,5,28,ink)}
   if(!emblems&&(m===7||m===10)){let deer=m===10;ellipse(62,119,31,19,'#a67a55',-.15,ink);ellipse(88,100,12,14,'#b99162',-.12,ink);ellipse(94,85,4,8,'#b99162',.3,ink);ellipse(92,97,2,2,ink);for(let x of [43,56,75,85])line(x,130,x-3,157,ink,3);if(deer){line(83,89,79,69,ink,2);line(79,76,72,73,ink,2);line(89,88,98,68,ink,2);line(96,74,104,73,ink,2)}}
   if(!emblems&&m===9){ellipse(60,105,35,15,'#d69538',0,ink);shape('#b03638',ink,1.2,p=>{p.moveTo(25,105);p.quadraticCurveTo(60,154,95,105);p.quadraticCurveTo(60,120,25,105)});ellipse(60,104,29,9,'#f2d68c')}
   if(m===12){
    c.save();c.translate(60,85)
    shape('#fcf3de','#fff3e1',2.5,p=>{p.moveTo(42,-6);p.quadraticCurveTo(25,-10,14,-6);p.quadraticCurveTo(0,-35,-24,-43);p.quadraticCurveTo(-19,-13,-11,2);p.lineTo(-48,24);p.lineTo(-13,16);p.lineTo(-39,37);p.quadraticCurveTo(-6,25,9,12);p.quadraticCurveTo(26,9,42,-6)})
    shape('#1b3556','#14233e',1.2,p=>{p.moveTo(42,-6);p.quadraticCurveTo(25,-10,14,-6);p.quadraticCurveTo(0,-35,-24,-43);p.quadraticCurveTo(-19,-13,-11,2);p.lineTo(-48,24);p.lineTo(-13,16);p.lineTo(-39,37);p.quadraticCurveTo(-6,25,9,12);p.quadraticCurveTo(26,9,42,-6)})
    shape('#f6e6d5','#14233e',.8,p=>{p.moveTo(36,-4);p.quadraticCurveTo(22,16,4,12);p.quadraticCurveTo(15,3,25,-1);p.closePath()})
    shape('#c54d4c',null,0,p=>{p.moveTo(34,-5);p.lineTo(25,-2);p.lineTo(32,3);p.closePath()})
    path('#6992b7',1,p=>{p.moveTo(-21,-35);p.quadraticCurveTo(-7,-10,4,-3);p.lineTo(-17,11)})
    ellipse(33,-5,1.4,1.4,'#ffebd6');c.restore()
   }
  }else if(['홍단','청단','초단','띠'].includes(card.k))ribbon(card.k==='청단'?'#244f9d':'#cd2b36',card.k==='홍단'?'紅短':card.k==='청단'?'青短':'');
  else if(m!==0){
   // Pip variants: vary botanical arrangement with an unobtrusive second motif.
   if(card.k==='쌍피'){ellipse(42,142,13,13,'#c92e32',0,'#fffdf1');ellipse(78,142,13,13,'#c92e32',0,'#fffdf1');c.fillStyle='#fffdf1';c.font='bold 17px serif';c.textAlign='center';c.fillText('雙',42,148);c.fillText('雙',78,148)}
   else if(!botanical&&variant===3){blade(92,154,36,-.9,col,9);blade(20,160,31,.6,col,9)}
  }
  c.restore();
  c.strokeStyle='#faf4e6';c.lineWidth=.7;c.strokeRect(4.5,4.5,111,171)
  cache.set(card.id,canvas.toDataURL('image/webp',.95));return cache.get(card.id)
 }
 return art;
}

// Card skin is one preference shared by single/online. A damaged or missing
// classic set falls back as a *whole* deck rather than mixing two sets.
const cardSkinKey='moonlit-card-skin-v13'
function hasClassicCardSet(classic){
 return Array.isArray(classic)&&classic.length===48&&Array.from({length:48},(_,i)=>typeof classic[i]==='string'&&classic[i].length>0).every(Boolean)
}
function normalizeCardSkin(value,classicAvailable=true){return value==='classic'&&classicAvailable?'classic':'anime'}
function readCardSkin(fallback='classic',classicAvailable=true){
 let value=fallback
 try{const saved=localStorage.getItem(cardSkinKey);if(saved==='classic'||saved==='anime')value=saved}catch{}
 return normalizeCardSkin(value,classicAvailable)
}
function updateCardSkinSelect(select,skin,classicAvailable){
 const option=select.querySelector('option[value="classic"]')
 if(option&&!classicAvailable){option.disabled=true;option.textContent='전통 화투 (불러오기 실패)'}
 select.value=skin
}
// The supplied classic artwork contains only the 48 month cards. Draw four
// original bonus cards in a matching flat, red-bordered print style; do not
// edit or replace any of the supplied 48 faces. IDs distinguish the four jokers.
function createClassicJokerArt(){
 const cache=new Map()
 const colors=['#b6202c','#245d3e','#244d82','#9b4b23']
 return card=>{
  if(cache.has(card.id))return cache.get(card.id)
  const canvas=document.createElement('canvas');canvas.width=232;canvas.height=361
  const c=canvas.getContext('2d');c.scale(2,2)
  const color=colors[card.id-48]||colors[0],cx=58,cy=82
  c.fillStyle='#e60012';c.fillRect(0,0,116,180.5)
  c.fillStyle='#fff9e9';c.fillRect(5,5,106,170.5)
  c.strokeStyle='#2b211d';c.lineWidth=1;c.strokeRect(8,8,100,164.5)
  c.strokeStyle=color;c.lineWidth=.8;c.strokeRect(12,12,92,156.5)
  // Flat ink seal and stylized petals, in the same red/cream proportions.
  c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(cx,cy,35,0,Math.PI*2);c.stroke()
  c.fillStyle=color
  for(let i=0;i<5;i++){
   const t=i*Math.PI*2/5-Math.PI/2
   c.save();c.translate(cx+Math.cos(t)*18,cy+Math.sin(t)*18);c.rotate(t+Math.PI/2)
   c.beginPath();c.ellipse(0,0,9,15,0,0,Math.PI*2);c.fill();c.restore()
  }
  c.fillStyle='#fff9e9';c.beginPath();c.arc(cx,cy,9,0,Math.PI*2);c.fill()
  c.fillStyle=color;c.beginPath();c.arc(cx,cy,5,0,Math.PI*2);c.fill()
  c.textAlign='center';c.textBaseline='middle';c.font='bold 17px serif';c.fillText('JOKER',cx,135)
  c.fillStyle='#302523';c.font='bold 9px sans-serif';c.fillText('BONUS',cx,150)
  const src=canvas.toDataURL('image/webp',.95);cache.set(card.id,src);return src
 }
}
// Traditional artwork is addressed by immutable engine card ID. Converted
// gukjin retains its artwork; the existing 쌍피 marker indicates its role.
function createSkinArt(legacy,classic,getSkin,classicJoker=createClassicJokerArt()){
 const available=hasClassicCardSet(classic)
 return card=>{
  if(normalizeCardSkin(getSkin(),available)==='classic'){
   if(Number.isInteger(card.id)&&card.id>=0&&card.id<48)return classic[card.id]
   if(card.m===0&&card.id>=48&&card.id<52)return classicJoker(card)
  }
  return legacy(card)
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSkinArt,hasClassicCardSet,normalizeCardSkin,readCardSkin,updateCardSkinSelect,createClassicJokerArt}
