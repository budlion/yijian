// Run on a disposable profile only.
;(async()=>{
 const ok=[],errors=[]
 const check=(v,msg)=>{if(!v)throw Error(msg)}
 const settle=()=>new Promise(requestAnimationFrame)
 async function until(f){
   const stop=performance.now()+12000
   while(!f()){
     if(performance.now()>stop)throw Error('Timeout: '+f)
     await new Promise(r=>setTimeout(r,40))
   }
 }
 const count=n=>$('[data-players="'+n+'"]').click()
 const move=()=>{
   const m=legalMoves(current())[0]
   for(const i of [m.from,m.to])$('[data-pos="'+i+'"]').click()
 }
 try{
   db.audio=false;db.still=true
   check(db.lang==='en'&&document.title==='Yijian','English default')
   for(const k of keys){
     browse(k,0,true)
     await settle()
     check(!!$('.playerPicker')===(k==='star'),'selector visibility '+k)
     check(!/[一-龥]/.test(main.innerText),'untranslated '+k+' '+main.innerText)
   }
   browse('star',0,true)
   const records=[]
   for(const n of [2,3,4,6]){
     count(n)
     $('.modes button:last-child').click()
     await settle()
     check($('.playerPicker [aria-pressed=true]').dataset.players==n,'count')
     check(document.querySelectorAll('.previewBeads i').length===n,'shelf')
     $('.primary').click()
     const seats=Engine.starOrder(n)
     check(document.querySelectorAll('#table .piece').length===10*n,'board')
     check(rec.clock.length===n&&document.querySelectorAll('.clock').length===n,'clocks')
     for(let i=0;i<3*n+1;i++){
       const idx=i%n
       check(current().t===seats[idx]&&!bot(),'active seat')
       const time=rec.clock[idx]
       spend(65)
       check(rec.clock[idx]===time+65,'clock index')
       move()
       check(cursor===i+1,'advance')
     }
     await settle()
     check(!/[一-龥]/.test($('.playInfo').innerText),'untranslated turn '+$('.playInfo').innerText)
     check($('.turn b').id==='c1','next clock')
     setPanel(true)
     check($('.mini .turn')&&!$('.mini').hidden,'folded')
     setPanel(false)
     undo(true)
     check(current().t===1&&cursor===3*n,'undo')
     openReview(1)
     check(replay&&current().t===seats[1],'review')
     backToPlay()
     check(!replay&&cursor===3*n,'resume')
     const saved=JSON.parse(localStorage.yj2data).books[0]
     if(n===2)delete saved.players
     const restored=await new Promise(resolve=>AIRunner.restore(saved,resolve))
     check(!restored.broken&&JSON.stringify(restored.states.at(-1).b)===JSON.stringify(current().b),'restore')
     records.push(saved)
     home(true)
     check($('.resumeRow'),'resume row')
     ok.push(n+' seats · move, clock, undo, replay, local save')
   }
   browse('star',2,true)
   for(const n of [2,3,4,6,0]){
     count(n)
     await settle()
     check(document.querySelectorAll('.library .line').length===(n?1:4),'history count '+n)
     if(n)check($('.library .line').innerText.includes(n+' players'),'history label')
   }
   browse('star',0,true)
   count(3)
   $('.modes button:first-child').click()
   const select=$('.options select')
   select.value='3';select.dispatchEvent(new Event('change'))
   $('.primary').click()
   await until(()=>cursor===2&&!bot())
   check(rec.user===3&&current().t===3,'selected human seat')
   move()
   await until(()=>cursor===5&&!bot())
   undo()
   check(cursor===2&&current().t===3,'undo AI round')
   settings();switchLanguage();modal.close();await settle()
   check($('.playInfo').innerText.includes('珊瑚方走棋'),'Chinese switch')
   settings();switchLanguage();modal.close();await settle()
   check($('.playInfo').innerText.includes('Coral to move'),'English switch')
   ok.push('history by seat count, AI round, selected color, language')
 }catch(e){errors.push(String(e)+' '+e.stack)}
 window.report=JSON.stringify({ok,errors})
})()
;void 0
