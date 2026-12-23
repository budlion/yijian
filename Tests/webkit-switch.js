window.report=null
;(async()=>{
 const log=[],errors=[]
 const wait=n=>new Promise(r=>setTimeout(r,n))
 const frame=()=>new Promise(requestAnimationFrame)
 const assert=(v,why)=>{if(!v)throw Error(why)}
 window.addEventListener('error',e=>errors.push(e.message))
 const gl=document.querySelector('canvas').getContext('webgl2')||document.querySelector('canvas').getContext('webgl')
 const draw=gl.drawElements.bind(gl),blends=[]
 gl.drawElements=(...args)=>{
    if(args[1]===6&&gl.getParameter(gl.BLEND_SRC_RGB)===gl.CONSTANT_ALPHA)blends.push(gl.getParameter(gl.BLEND_COLOR)[3])
    draw(...args)
 }
 const click=(s)=>document.querySelector(s).click()
 const finish=i=>click('[data-finish="'+i+'"]')
 const stats=async(s,fn,animated=true)=>{
   let canvas=document.querySelector('canvas')
   blends.length=0
   let t=await frame(),k=t,ms=[],a=performance.now()
   fn()
   const cost=performance.now()-a
   assert(canvas===document.querySelector('canvas'),'canvas changed '+s)
   do {let q=await frame();ms.push(q-k);k=q}while(k-t<630)
   const err=gl.getError()
   log.push([s,Math.round(cost),ms.length,Math.round(Math.max(...ms)),blends.length,blends.slice(0,3).map(v=>v.toFixed(2)),err])
   assert(!err,'GL error '+s)
   assert(animated?blends.length>1:!blends.length,'blend frame count '+s)
   assert(!errors.length,errors.join(','))
 }
 try{
 db.audio=false;db.still=false
 await stats('studio-wood',()=>finish(0))
 await stats('studio-mosaic',()=>finish(1))
 await stats('studio-onyx',()=>finish(2))
 await stats('studio-frost',()=>finish(3))
 gallery(6,1);await wait(360)
 await stats('gallery-knight',()=>click('[data-piece="1"]'))
 await stats('gallery-black',()=>click('[data-color="-1"]'))
 await stats('gallery-wood',()=>finish(0))
 assert(exhibitColor===-1&&exhibitIndex===1,'lost piece')
 start({...pref(),mode:1});await wait(500)
 pick(52);pick(36);await wait(500);pick(12)
 const saved=JSON.stringify(current()),v=version
 await stats('board-mosaic',()=>finish(1))
 await stats('board-onyx',()=>finish(2))
 await stats('board-frost',()=>finish(3))
 await stats('rapid',()=>{finish(1);setTimeout(()=>finish(2),80);setTimeout(()=>finish(0),150)})
 assert(chessFinish()===0&&selected===12&&saved===JSON.stringify(current())&&version===v,'changed game')
 db.still=true;document.body.classList.add('still')
 await stats('reduced',()=>finish(3),false)
 pick(28);assert(cursor===2,'lost legal move')
 home(true);await wait(500)
 assert(document.querySelectorAll('canvas').length===1,'wrong canvas count')
 window.report=JSON.stringify({log,ok:true,errors})
 }catch(e){window.report=JSON.stringify({log,ok:false,error:e.message,errors})}
})()
;void 0
