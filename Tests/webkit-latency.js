// Test only with nonpersistent storage. firstMesh measures the first draw
// of a new geometry, not display time or completion of the entire blend.
;(async()=>{
const wait=t=>new Promise(r=>setTimeout(r,t)), frame=()=>new Promise(requestAnimationFrame)
const out={errors:[]}
const first=new Set(),data={}
const after=THREE.Mesh.prototype.onAfterRender
let probe
THREE.Mesh.prototype.onAfterRender=function(...args){
 if(this.userData.type){
   if(!first.has(this.geometry)) {
     first.add(this.geometry)
     if(probe&&!data[probe])data[probe]=performance.now()
   }
 }
 return after.apply(this,args)
}
addEventListener('error',e=>out.errors.push(e.message))
db.audio=false
const bench=async(name,fn,ready,windowMs=460)=>{
 let start=await frame(),t=performance.now(),last=start,gaps=[]
 probe=name;fn()
 let sync=performance.now()-t, complete=null
 do{
   let next=await frame()
   if(complete===null&&ready())complete=performance.now()-t
   gaps.push(next-last);last=next
 }while(last-start<windowMs||complete===null&&last-start<4800)
 out[name]={sync,firstMesh:data[name]?data[name]-t:undefined,ready:!data[name]?complete:undefined,max:Math.max(...gaps),long:gaps.filter(x=>x>=25).length}
 if(!complete)throw Error('not ready '+name)
}
try{
 await bench('gallery',()=>gallery(6,1),()=>data[probe])
 await bench('onyx',()=>setFinish(2),()=>data[probe],650)
 await bench('mosaic',()=>setFinish(1),()=>data[probe],650)
 await bench('start',()=>start({...pref(),mode:1}),()=>data[probe])
 let seed=140,t=Western.init(),moves=[]
 for(let i=0;i<150&&!t.result;i++){
  let a=Western.moves(t),m=a[(seed=Math.imul(seed,1664525)+1013904223>>>0)%a.length];t=Western.play(t,m);moves.push(m)
 }
 out.n=moves.length
 const book={...rec,id:42,moves,result:'test'}
 db.books.unshift(book)
 db.crystalView=false
 for(let j=0;j<3;j++){
   home(true);await wait(160)
   await bench('restore'+j,()=>restore(book.id),()=>screen==='game'&&cursor===moves.length,300)
   if(current().fen!==t.fen)throw Error('bad fen')
 }
 kind='five';start({...pref(),mode:1})
 for(let i=0;i<160;i++)db.books.push({...book,id:100+i})
 out.bytes=JSON.stringify(db).length
 persist()
 await wait(480)
 let times=[]
 for(let i=0;i<12;i++){
  await frame()
  let a=performance.now()
  commit({from:-1,to:i})
  times.push(performance.now()-a)
  await wait(230)
 }
 out.commits=times
 await wait(200)
 out.saved=JSON.parse(localStorage.yj2data).books[0].moves.length
 out.workers=[AIRunner.background,Model.background,typeof archive==='undefined'?null:archive.background]
}catch(e){out.errors.push(e.message+' '+e.stack)}
window.report=JSON.stringify(out)
})()
void 0
