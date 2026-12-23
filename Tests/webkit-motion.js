window.results={version:'0.6.0',tests:[],errors:[],dragEvents:0,frames:0}
window.frameTimes=[]
let monitoring=false,last=-1,activeDrag=false
function monitor(t){
 if(monitoring&&last>=0)frameTimes.push(t-last)
 last=t
 requestAnimationFrame(monitor)
}
requestAnimationFrame(monitor)
function beginTest(){
 frameTimes.length=0;last=-1;monitoring=true
}
function endTest(name){
 monitoring=false
 const d=frameTimes.slice().sort((a,b)=>a-b)
 const stats={name,n:d.length,median:d[d.length>>1],p95:d[Math.ceil(d.length*.95)-1],max:d.at(-1),gt25:d.filter(t=>t>25).length,gt50:d.filter(t=>t>50).length}
 results.tests.push(stats)
}
window.addEventListener('error',e=>results.errors.push(e.message))
db.audio=false;db.still=false;kind='chess';start({...pref(),mode:1,time:10})
;(async()=>{
while(!document.querySelector('#table canvas'))await new Promise(r=>setTimeout(r,16))
const can=document.querySelector('#table canvas')
can.addEventListener('pointermove',e=>{if(e.buttons===1){results.dragEvents++;if(can.style.cursor==='grabbing')results.grabbing=true}})
can.addEventListener('pointerdown',e=>{results.down=(results.down||0)+1;results.native=e.isTrusted})
let camera
const saveCamera=THREE.PerspectiveCamera.prototype.updateMatrixWorld
THREE.PerspectiveCamera.prototype.updateMatrixWorld=function(...args){camera=this;if(monitoring)results.frames++;return saveCamera.apply(this,args)}
Model.view(54,-8,1)
function xy(sq,y){
 const v=new THREE.Vector3(sq%8-3.5,y,(sq>>3)-3.5).project(camera), b=can.getBoundingClientRect()
 return [b.x+(1+v.x)*b.width/2,b.y+(1-v.y)*b.height/2]
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function bench(){
 results.afterMove=cursor
 if(cursor!==1){results.dragMissed=true;start({...pref(),mode:1,time:10});await wait(360)}
 const src=cursor?12:52,dest=cursor?28:36
 pick(src);await wait(170)
 beginTest()
 pick(dest)
 const next=legalMoves(current())[0].from
 const t=performance.now()
 const stamp=()=>({time:Math.round(performance.now()-t),turn:document.querySelector('.playInfo h2').textContent,lockLeft:Math.max(0,animUntil-Date.now()),selected,elapsed:Math.round(rec.clock[current().t>0?0:1])})
 results.early=[stamp()]
 await wait(82);pick(next);results.early.push(stamp())
 await wait(320);results.early.push(stamp())
 await wait(250);endTest('move')
 start({...pref(),mode:1,time:10})
 await wait(500)
 beginTest()
 for(let i=0;i<4;i++){Model.turnView('flip');await wait(710)}
 endTest('camera')
 beginTest()
 for(let i=0;i<8;i++){setPanel(!(i%2));await wait(395)}
 endTest('panel')
 beginTest()
 results.panelJumps=[];results.pivots=[]
 for(let i=0;i<10;i++){
   const area=document.querySelector('.arena')
   const before=xy(60,.3),pre=area.getBoundingClientRect()
   setPanel(!(i%2))
   const next=area.getBoundingClientRect()
   results.panelJumps.push([Math.round(next.x-pre.x),Math.round(next.width-pre.width),Math.round((next.y+next.height/2)-(pre.y+pre.height/2))])
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const after=xy(60,.3);results.pivots.push(Math.round(Math.hypot(before[0]-after[0],before[1]-after[1])));await wait(85)
 }
 await wait(350)
 endTest('reversePanel')
 results.afterPanel=[compactPanel,can.getBoundingClientRect().width,document.querySelector('.arena').getBoundingClientRect().width]
 beginTest()
 for(let i of [0,2,1,3]){beginTest();setFinish(i);await wait(720);endTest('switch-'+i)}
 
 kind='star';start({...pref(),mode:1,time:10})
 let route=null
 db.still=true
 for(let i=0;i<28;i++){
   const moves=legalMoves(current()).sort((a,b)=>b.path.length-a.path.length)
   if(!moves.length)break
   const m=moves[0]
   if(m.path.length>=4){route=m;break}
   commit(m)
 }
 db.still=false
 if(route){
  await wait(320)
  const a=performance.now()
  pick(route.from);pick(route.to)
  const next=legalMoves(current())[0].from
  const snap=()=>({time:Math.round(performance.now()-a),turn:document.querySelector('.playInfo h2').textContent,lockLeft:Math.max(0,animUntil-Date.now()),selected,elapsed:Math.round(rec.clock[current().t>0?0:1])})
  results.jumps=[route.path,snap()]
  await wait(400);pick(next);results.jumps.push(snap())
  await wait(900);results.jumps.push(snap())
 }
 kind='chess';start({...pref(),mode:1})
 await wait(950)
 results.startYaw=[db.yaw,Math.atan2(camera.position.x,camera.position.z)*180/Math.PI];beginTest();Model.turnView('flip')
 await wait(165);Model.turnView('flip')
 await wait(820);endTest('flipTwice');results.flipResult=[db.yaw,db.pitch,Math.atan2(camera.position.x,camera.position.z)*180/Math.PI]
 return JSON.stringify(results)
}
void 0
async function dragProbe(){
 const src=xy(52,.32),end=xy(36,.32)
 const send=(type,x,y)=>can.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'mouse',isPrimary:true,clientX:x,clientY:y,bubbles:true,button:0,buttons:type==='pointerup'?0:1}))
 const capture=can.setPointerCapture
 can.setPointerCapture=id=>{if(id!==71)capture.call(can,id)}
 beginTest()
 for(let j=0;j<3;j++){
    send('pointerdown',...src)
    for(let i=1;i<=48;i++){
      const t=i/48,u=j<2?Math.sin(t*Math.PI):t
      send('pointermove',src[0]+(end[0]-src[0])*u+28*Math.sin(2*Math.PI*t),src[1]+(end[1]-src[1])*u)
      await wait(12)
    }
    send('pointerup',...(j<2?src:end))
    await wait(330)
 }
 can.setPointerCapture=capture
 endTest('drag')
}
void 0

await wait(1200);await dragProbe();window.report=await bench()
})().catch(e=>window.report='ERR '+e.stack)
;void 0
