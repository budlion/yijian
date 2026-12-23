// Use a disposable WKWebView with an empty, nonpersistent website data store.
;(async()=>{
 const ok=[],errors=[]
 const check=(v,why)=>{if(!v)throw Error(why)}
 const frame=()=>new Promise(requestAnimationFrame)
 const settle=async()=>{await frame();await document.fonts.ready;await frame()}
 window.addEventListener('error',e=>errors.push(e.message+' '+e.lineno))
 try{
   check(document.documentElement.dataset.face==='plain','fresh install')
   await settle()
   const embedded=()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)
   const shelfFonts=embedded()
   check(shelfFonts.every(name=>name==='Script'),'only the English wordmark should load a font on the shelf')
   db.lang='zh';applyLanguage()
   db.audio=false;db.still=true;db.crystalView=true;kind='chess'
   start({...pref(),mode:1,time:15})
   const stop=performance.now()+6000
   while(!$('#table canvas')||Model.waiting($('#table'))){
     check(performance.now()<stop,'3D view timeout');await frame()
   }
   for(const san of ['e4','e5','Nf3','Nc6','Bc4','Bc5','d4'])commit(legalMoves(current()).find(m=>m.san===san))
   const can=$('#table canvas'),pos=current()
   function verifyClock(){
     const parent=$('#c0').parentElement,el=document.createElement('b')
     el.style.cssText='position:fixed;width:max-content;visibility:hidden'
     parent.append(el)
     const widths=['11:11','00:00','14:59','08:38'].map(s=>{el.textContent=s;return el.getBoundingClientRect().width})
     el.remove()
     check(widths[0]>0&&Math.max(...widths)-Math.min(...widths)<.1,'clock '+widths)
     return widths[0]
   }
   await settle()
   check(embedded().every(name=>shelfFonts.includes(name)),'unexpected web font on fresh board')
   for(const node of document.querySelectorAll('#matchPanel h2,#matchPanel h3,#matchPanel b,#matchPanel button')){
     check(!/Script|Folio|Ink|Carving|Brush|Chisel/.test(getComputedStyle(node).fontFamily),'non-system default board font')
   }
   ok.push('default board uses installed fonts only')
   for(const lang of ['zh','en','zh']){
     if(db.lang!==lang){settings();switchLanguage();modal.close()}
     for(const face of ['carving','ink','plain','inscription']){
       settings();$('dialog [onclick*="typeMenu"]').click();await settle()
       check($('.typeMenu button[aria-pressed=true]').dataset.face===document.documentElement.dataset.face,'mark')
       $('.typeMenu button[data-face='+face+']').click()
       await settle()
       check(!modal.open&&document.documentElement.dataset.face===face&&db.faceStyle===face,face)
       const pane=$('#matchPanel')
       check(cursor===7&&current()===pos&&can===$('#table canvas'),'position or renderer changed')
       if(lang==='en')check(!/[一-龥]/.test(pane.innerText)&&/Italian Game/.test(pane.innerText)&&/Review/.test(pane.innerText),pane.innerText)
       else check(/意大利开局/.test(pane.innerText)&&/回看/.test(pane.innerText),pane.innerText)
       archive.flush()
       check(JSON.parse(localStorage.getItem('yj2data')).faceStyle===face,'saved '+face)
       const width=verifyClock()
       ok.push(lang+' '+face+' clock '+width)
     }
   }
   const fonts=[]
   document.fonts.forEach(f=>{if(f.status==='loaded')fonts.push(f.family)})
   for(const family of ['Carving','Ink','Folio','Script','Brush','Chisel'])check(fonts.includes(family),'unloaded '+family+' / '+fonts)
   ok.push('all 6 embedded fonts loaded')
   switchLanguage();modal.close();game();await settle()
   switchLanguage();modal.close();await settle()
   check(/意大利开局/.test($('#matchPanel').innerText)&&/回看/.test($('#matchPanel').innerText),'English-origin position')
   ok.push('English to Chinese after panel redraw')
   tab=2;home(true);await settle()
   const label=$('.library .line small')
   check(/\d{4}\.\d{2}\.\d{2} · 7 手/.test(label.textContent),'local date '+label.textContent)
   switchLanguage();modal.close();await settle()
   check(/7 moves/.test(label.textContent)&&!/[一-龥]/.test($('.library').innerText),'history '+label.textContent)
   ok.push('bilingual record date and move count')
 }catch(e){errors.push(String(e)+' '+e.stack)}
 window.report=JSON.stringify({ok,errors})
})()
;void 0
