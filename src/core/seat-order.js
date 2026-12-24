// Seating ring for multi-player single mode. Identities stay fixed (0 = me, 1.. = AIs,
// used as ledger indexes); the ring is the clockwise play order starting from me.
function seatOrders(count){
 const out=[],walk=(left,acc)=>{if(!left.length){out.push(acc);return}for(const x of left)walk(left.filter(y=>y!==x),[...acc,x])}
 walk(Array.from({length:count-1},(_,i)=>i+1),[]);return out.map(a=>[0,...a])
}
function normalizeSeatOrder(raw,count){
 const ring=Array.isArray(raw)?raw.map(Number):[]
 const full=ring[0]===0?ring:[0,...ring]
 const valid=full.length===count&&full.every(n=>Number.isInteger(n)&&n>=0&&n<count)&&new Set(full).size===count
 return valid?full:Array.from({length:count},(_,i)=>i)
}
function ringNext(ring,id){const i=ring.indexOf(id);return ring[(i<0?0:i+1)%ring.length]}
function rotateRing(ring,start){const i=Math.max(0,ring.indexOf(start));return ring.slice(i).concat(ring.slice(0,i))}
if(typeof module!=='undefined')module.exports={seatOrders,normalizeSeatOrder,ringNext,rotateRing}
