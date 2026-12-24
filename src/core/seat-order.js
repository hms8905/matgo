// Seating ring for multi-player single mode. Identities stay fixed (0 = me, 1.. = AIs,
// used as ledger indexes); the ring is the clockwise play order starting from me.
function seatOrders(count){
 const out=[],walk=(left,acc)=>{if(!left.length){out.push(acc);return}for(const x of left)walk(left.filter(y=>y!==x),[...acc,x])}
 walk(Array.from({length:count-1},(_,i)=>i+1),[]);return out.map(a=>[0,...a])
}
// pool: identities that may sit (default 0..count-1). 3-player single picks 2 of 3 AIs,
// so its ring has 3 seats drawn from the 4 identities 0..3.
function normalizeSeatOrder(raw,count,pool=Array.from({length:count},(_,i)=>i)){
 const ring=Array.isArray(raw)?raw.map(Number):[]
 const full=ring[0]===0?ring:[0,...ring]
 const valid=full.length===count&&full.every(n=>Number.isInteger(n)&&pool.includes(n))&&new Set(full).size===count
 return valid?full:pool.slice(0,count)
}
// Move one AI up (-1) or down (+1) in the ring; seat 0 (me) never moves.
function moveSeat(ring,id,step){
 const i=ring.indexOf(id),j=i+step
 if(i<1||j<1||j>=ring.length)return ring.slice()
 const next=ring.slice();[next[i],next[j]]=[next[j],next[i]];return next
}
function ringNext(ring,id){const i=ring.indexOf(id);return ring[(i<0?0:i+1)%ring.length]}
function rotateRing(ring,start){const i=Math.max(0,ring.indexOf(start));return ring.slice(i).concat(ring.slice(0,i))}
if(typeof module!=='undefined')module.exports={seatOrders,normalizeSeatOrder,moveSeat,ringNext,rotateRing}
