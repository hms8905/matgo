// Local rule-expression checks with old/new snapshots (not a Firebase emulator).
const assert=require('node:assert/strict'),fs=require('node:fs')
const raw=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8')).rules
class Snap{
 constructor(tree,path=[]){this.tree=tree;this.path=path}
 val(){let v=this.tree;for(const k of this.path)v=v?.[k];return v??null}
 exists(){return this.val()!==null}
 child(p){return new Snap(this.tree,[...this.path,...String(p).split('/')])}
 parent(){return new Snap(this.tree,this.path.slice(0,-1))}
 isString(){return typeof this.val()==='string'}
 isNumber(){return typeof this.val()==='number'}
 hasChildren(keys){return keys.every(k=>this.child(k).exists())}
}
const code='TESTCODE',p=['rooms',code],copy=x=>JSON.parse(JSON.stringify(x))
const old={rooms:{[code]:{host:'h',name:'Host',mode:'auto',size:4,liveJoin:true,status:'playing',created:1,rules:'{}',guest:{uid:'g',name:'Guest'}}},presence:{[code]:{h:true,g:true}},views:{[code]:{g:{rev:2,payload:'{}'}}}}
function change(tree,path,value){const t=copy(tree);let obj=t;for(const k of path.slice(0,-1))obj=obj[k]??={};if(value===null)delete obj[path.at(-1)];else obj[path.at(-1)]=value;return t}
function testExpr(expr,tree,next,path,auth,uid=auth){return new Function('auth','data','newData','root','$code','$uid','$size','now','return ('+expr+')')({uid:auth},new Snap(tree,path),new Snap(next,path),new Snap(tree),code,uid,'4',123)}
function ruleAt(tree,next,path,user,rule,uid){return testExpr(rule['.write'],tree,next,path,user,uid)}
const room=raw.rooms.$code
// Compile all read/write/validate rule expressions to catch syntax errors.
function compile(r){for(const [k,v] of Object.entries(r)){if(['.read','.write','.validate'].includes(k)&&typeof v==='string')new Function('auth','data','newData','root','$code','$uid','$size','now','return ('+v+')');else if(v&&typeof v==='object')compile(v)}}
compile(raw)
const guest2=[...p,'guest2'],pending={uid:'n',name:'New',pending:true}
let reserved=change(old,guest2,pending)
assert(ruleAt(old,reserved,guest2,'n',room.guest2))
assert(!ruleAt(old,reserved,guest2,'stranger',room.guest2))
assert(!ruleAt(old,change(old,guest2,{uid:'n',name:'New'}),guest2,'n',room.guest2))
assert(!ruleAt(old,change(old,guest2,{uid:'g',name:'Duplicate',pending:true}),guest2,'g',room.guest2))
const legacy=copy(old);delete legacy.rooms[code].liveJoin
assert(!ruleAt(legacy,change(legacy,guest2,pending),guest2,'n',room.guest2))
const lock=change(reserved,[...p,'status'],'advancing')
assert(ruleAt(reserved,lock,[...p,'status'],'h',room.status))
assert(!ruleAt(reserved,lock,[...p,'status'],'n',room.status))
assert(!ruleAt(lock,change(lock,[...p,'guest3'],{uid:'other',name:'Other',pending:true}),[...p,'guest3'],'other',room.guest3))
assert(!ruleAt(lock,change(lock,guest2,null),guest2,'n',room.guest2))
assert(ruleAt(reserved,change(reserved,guest2,null),guest2,'n',room.guest2))
const active=change(change(lock,guest2,{uid:'n',name:'New'}),[...p,'status'],'playing')
assert(ruleAt(lock,active,guest2,'h',room.guest2))
assert(ruleAt(lock,active,[...p,'status'],'h',room.status))
assert(!ruleAt(lock,active,guest2,'n',room.guest2))
assert(!ruleAt(lock,change(lock,guest2,{uid:'stranger',name:'New'}),guest2,'h',room.guest2))
const view=['views',code,'n'],v={rev:3,payload:'{}'},vr=raw.views.$code.$uid
assert(!testExpr(vr['.read'],reserved,reserved,view,'n','n'))
assert(!ruleAt(reserved,change(reserved,view,v),view,'h',vr,'n'))
assert(ruleAt(active,change(active,view,v),view,'h',vr,'n'))
assert(testExpr(vr['.read'],active,active,view,'n','n'))
assert(!testExpr(vr['.read'],active,active,view,'g','n'))
const command=['commands',code,'n'],cr=raw.commands.$code.$uid,a={rev:3,action:'{"type":"ready"}'}
const withView=change(active,view,v)
assert(ruleAt(withView,change(withView,command,a),command,'n',cr,'n'))
assert(!ruleAt(change(reserved,view,v),change(change(reserved,view,v),command,a),command,'n',cr,'n'))
const leaving=change(withView,[...guest2,'leaving'],true)
assert(ruleAt(withView,leaving,guest2,'n',room.guest2))
assert(!ruleAt(withView,leaving,guest2,'g',room.guest2))
assert(!testExpr(vr['.read'],leaving,leaving,view,'n','n'))
assert(!ruleAt(leaving,change(leaving,command,a),command,'n',cr,'n'))
assert(ruleAt(leaving,change(leaving,view,null),view,'h',vr,'n'))
assert(ruleAt(leaving,change(leaving,guest2,null),guest2,'h',room.guest2))
// Initial start locks only a private table or an auto table with at least one guest.
const waiting=change(old,[...p,'status'],'waiting')
assert(ruleAt(waiting,change(waiting,[...p,'status'],'advancing'),[...p,'status'],'h',room.status))
const empty=change(waiting,[...p,'guest'],null)
assert(!ruleAt(empty,change(empty,[...p,'status'],'advancing'),[...p,'status'],'h',room.status))
const privateRoom=change(empty,[...p,'mode'],'private')
assert(ruleAt(privateRoom,change(privateRoom,[...p,'status'],'advancing'),[...p,'status'],'h',room.status))
// Legacy 1:1 room does not gain live joins or the advancing transition.
const two={rooms:{[code]:{host:'h',name:'Host',mode:'auto',size:2,status:'waiting',created:1,rules:'{}'}}}
const joined=change(two,[...p,'guest'],{uid:'g',name:'Guest'})
assert(ruleAt(two,joined,[...p,'guest'],'g',room.guest))
assert(ruleAt(joined,change(joined,[...p,'status'],'playing'),[...p,'status'],'h',room.status))
assert(!ruleAt(joined,change(joined,[...p,'status'],'advancing'),[...p,'status'],'h',room.status))
console.log('Reservation rule expressions: authentication, slot uniqueness, lock, atomic promotion, pending private data/command denial, departure cleanup and legacy 1:1 guards passed')
