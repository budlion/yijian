// Run in a disposable WKWebView. The synthetic pointer and clock checks below
// should never write to a player's database.
;(async()=>{
 const errors=[],ok=[]
 const wait=n=>new Promise(r=>setTimeout(r,n))
 const check=(c,s)=>{if(!c)throw Error(s)}
 const until=async(f,ms=3000)=>{const limit=performance.now()+ms;while(!f()){if(performance.now()>limit)throw Error('timeout '+f);await wait(20)}}
 window.addEventListener('error',e=>errors.push(e.message+' '+e.lineno))
 window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
 const sel=i=>$('[data-pos="'+i+'"]')
 try{
   db.audio=false;db.still=false;db.crystalView=true;kind='chess'
   let camera
   const original=THREE.PerspectiveCamera.prototype.updateMatrixWorld
   THREE.PerspectiveCamera.prototype.updateMatrixWorld=function(...args){camera=this;return original.apply(this,args)}
   start({...pref(),mode:1,time:10})
   await until(()=>$('#table canvas')&&camera&&!Model.waiting($('#table')))
   await wait(560)
   const can=$('#table canvas')
   can.setPointerCapture=()=>{}
   function send(type,sq,id=65,y=.15){
     const b=can.getBoundingClientRect(),v=new THREE.Vector3(sq%8-3.5,y,(sq>>3)-3.5).project(camera)
     can.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:id===65,bubbles:true,
       clientX:b.x+(1+v.x)*b.width/2,clientY:b.y+(1-v.y)*b.height/2,button:0,buttons:type==='pointerup'?0:1}))
   }
   const down=()=>send('pointerdown',52,65,.28)
   for(const action of ['bad','cancel','second','blur']){
     down();send('pointermove',action==='bad'?37:36);await wait(60)
     if(action==='cancel')send('pointercancel',36)
     if(action==='blur')window.dispatchEvent(new Event('blur'))
     if(action==='second'){send('pointerdown',35,66);send('pointerup',35,66)}
     send('pointerup',action==='bad'?37:36)
     check(cursor===0,'unexpected move '+action)
     await wait(235)
   }
   down();send('pointermove',37);send('pointerup',37)
   down();send('pointermove',36);send('pointerup',36)
   check(cursor===1&&rec.moves[0]?.san==='e4','retry '+cursor)
   await until(()=>!moving)
   ok.push('cancel, second touch, blur, immediate retry e4')
   for(let i=0;i<3;i++){chooseInlay(i);await wait(145);check(cursor===1&&three,'inlay')}
   for(let i=0;i<10;i++){setPanel(!(i%2));await wait(55)}
   await wait(350)
   check(!compactPanel&&!$('#matchPanel').inert,'panel open')
   setPanel(true);check(!$('.mini').hidden&&$('.mini .turn')?.textContent==='10:00'||$('.mini .turn')?.textContent?.includes(':'),'clock')
   setPanel(false);openReview(0);check(replay&&cursor===0,'review')
   branch();await until(()=>!replay&&rec.source)
   returnSource();await until(()=>replay&&cursor===0)
   backToPlay();check(cursor===1&&!replay,'resume')
   undo();check(modal.open&&$('.takeback').innerText.includes('e4'),'undo confirmation')
   modal.close();undo(true);check(!cursor,'undo')
   ok.push('3 markers, 10 reversals, return to original, resume, undo')
   for(kind of ['rev','kala']){
     start({...pref(),mode:1})
     const m=legalMoves(current())[0],before=current()
     commit(m)
     if(kind==='kala')check(+sel(m.to).querySelector('b').textContent===0&&+sel(m.path[0]).querySelector('b').textContent===before.b[m.path[0]],'seed staging')
     else check(sel(m.flips[0]).querySelector('.piece.minus'),'flip staging')
     await until(()=>!moving)
     if(kind==='kala')check(+sel(m.path[0]).querySelector('b').textContent===current().b[m.path[0]],'seed end')
     else check(sel(m.flips[0]).querySelector('.piece.plus'),'flip end')
     commit(legalMoves(current())[0]);await wait(48);undo(true);await wait(660)
     check(cursor===1&&!moving,'stale callback '+kind)
     ok.push(kind+' staged counts, interruption')
   }
   kind='five';start({...pref(),mode:1});db.still=true
   for(const i of [30,0,31,1,32,2,33,3])pick(i)
   db.still=false;pick(34)
   check(!$('.target')&&!$('.reviewActions'),'premature win')
   await until(()=>!moving)
   check(document.querySelectorAll('.target').length===5&&$('.reviewActions'),'five')
   ok.push('five win after landing')
   const count=db.books.length
   let n=0
   for(kind of keys){
     for(const [i,q] of lessons[kind].entries()){
       study(i);if(kind==='chess')await until(()=>$('#table canvas')&&!Model.waiting($('#table')))
       if(kind==='chess')await wait(200)
       $('.tip').click();$('.tip').click()
       const to=q.answers[0]
       const [m,position]=lessonPosition(q,to)
       check(position.b.some((v,i)=>v!==q.b[i]),'answer unchanged '+kind+i)
       if(kind==='chess'){
         const el=$('#table canvas');el.setPointerCapture=()=>{}
         for(const index of [q.from,to]){
           for(const type of ['pointerdown','pointerup']){
             const b=el.getBoundingClientRect(),v=new THREE.Vector3(index%8-3.5,.12,(index>>3)-3.5).project(camera)
             el.dispatchEvent(new PointerEvent(type,{pointerId:9,bubbles:true,clientX:b.x+(1+v.x)*b.width/2,clientY:b.y+(1-v.y)*b.height/2,button:0}))
           }
         }
       }else sel(to).click()
       await until(()=>$('.again'),1600).catch(()=>{throw Error('lesson '+kind+i)})
       check(db.done[kind+i]&&!modal.open&&!demonstration,'finish '+kind+i)
       n++
     }
   }
   check(db.books.length===count,'lesson wrote to books')
   $('.advance').click();check(kind===keys[0]&&screen==='study','loop lessons')
   ok.push(n+' lessons, continuous, no books')
 }catch(e){errors.push(String(e)+' '+e.stack)}
 window.report=JSON.stringify({ok,errors})
})()
;void 0
