let compactPanel=false
const bottomSheet=matchMedia('(orientation:portrait),(max-width:760px)')
function updatePanelButtons(){
 const panel=$('#matchPanel')
 panel.inert=compactPanel
 panel.setAttribute('aria-hidden',String(compactPanel))
 main.querySelectorAll('[aria-controls="matchPanel"]').forEach(b=>b.setAttribute('aria-expanded',String(!compactPanel)))
}
function setPanel(fold){
 const desk=$('.matchDesk')
 if(!desk||compactPanel===fold)return
 const box=$('#table'),panel=$('#matchPanel')
 openGear(false)
 const live=box.getBoundingClientRect()
 const oldTransform=getComputedStyle(panel).transform,oldOpacity=getComputedStyle(panel).opacity
 const anchor=box.querySelector('.surface')?.getBoundingClientRect()||live
 for(const el of [box,panel])el.getAnimations().forEach(a=>a.cancel())
 panel.style.transform=""
 compactPanel=fold
 desk.classList.toggle('folded',fold)
 updatePanelButtons()
 syncMini()
 flatBoards.get(box)?.fit()
 if(motionOff())return
 const next=box.getBoundingClientRect()
 const target=box.querySelector('.surface')?.getBoundingClientRect()||next
 const scale=Math.min(anchor.width/target.width,anchor.height/target.height)
 const dx=anchor.left+anchor.width/2-target.left-target.width/2
 const dy=anchor.top+anchor.height/2-target.top-target.height/2
 const easing='cubic-bezier(.2,.74,.28,1)'
 box.animate([{transform:`translate(${dx}px,${dy}px) scale(${scale})`},{transform:'none'}],{duration:260,easing})
 const after=getComputedStyle(panel)
 panel.animate([{transform:oldTransform,opacity:oldOpacity,visibility:'visible'},
    {transform:after.transform,opacity:after.opacity,visibility:'visible'}],{duration:fold?220:265,easing})
}
function panelFinish(){
 db.woodPanel=!db.woodPanel
 persist()
 $('.matchDesk')?.classList.toggle('timber',db.woodPanel)
 settings()
}
function grip(){
 const handle=$('.grip'),panel=handle.parentElement
 let drag,suppress=false,spring
 handle.onpointerdown=e=>{
   if(drag||!e.isPrimary||e.button!==0)return
   spring?.cancel()
   suppress=false
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,bottom:bottomSheet.matches}
   handle.setPointerCapture(e.pointerId)
 }
 function track(e){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)>6)suppress=true
   const axis=drag.bottom?dy:dx,cross=drag.bottom?dx:dy
   if(!drag.locked&&suppress)drag.locked=Math.abs(axis)>Math.abs(cross)?'on':'off'
   return drag.locked==='on'?axis:0
 }
 handle.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return
   const distance=track(e)
   if(motionOff()||!distance)return
   const n=distance>0?88*(1-Math.exp(-distance/104)):Math.max(-12,distance*.25)
   panel.style.transform='translate'+(drag.bottom?'Y':'X')+'('+n+'px)'
 }
 function finish(e){
   if(drag?.id!==e.pointerId)return
   const fold=e.type==='pointerup'&&track(e)>28&&drag.bottom===bottomSheet.matches
   const from=panel.style.transform
   drag=null
   if(fold)setPanel(true)
   else if(from&&!motionOff())spring=panel.animate([{transform:from},{transform:'none'}],{duration:165,easing:'cubic-bezier(.18,.81,.26,1)'})
   panel.style.transform=''
 }
 handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=finish
 handle.onclick=e=>{if(!e.detail||!suppress)setPanel(true)}
}
function statusPair(s,t){
 const value=kind==='kala'?s.b[t>0?15:0]:['rev','draught'].includes(kind)?s.b.filter(p=>p*t>0).length:null
 return sideName(t)+(value===null?'':' · '+value)
}

// Bridge only visible toolbar changes. No timer or pointer traffic when open.
if(window.webkit?.messageHandlers?.matchToolbar){
 const host=document.querySelector('main'),sheet=document.querySelector('dialog'),root=document.documentElement
 const bridge=window.webkit.messageHandlers.matchToolbar
 let previous=''
 function syncBar(){
   const bar=host.querySelector('.matchBar'),folded=!!host.querySelector('.matchDesk.folded')
   const pair=bar?.querySelector('.mini:not([hidden])')
   const state={name:bar?.querySelector('h2').textContent||'',english:root.lang==='en',face:root.dataset.face,modal:sheet.open,folded,
     turn:folded?host.querySelector('.playInfo h2')?.textContent:'',
     times:folded&&pair?[...pair.children].map(n=>n.textContent):[],
     sides:pair?[...pair.children].map(n=>root.lang==='en'?translateText(n.dataset.name?.split(' ')[0]||''):n.dataset.name?.split(' ')[0]||''):[],
     active:pair?.firstElementChild.classList.contains('turn')?0:1,
     lens:bar?.querySelector('.lensKey span')?.textContent||'',
     sound:bar?.querySelector('.soundKey')?.getAttribute('aria-pressed')==='true'}
   const key=JSON.stringify(state)
   if(key!==previous){previous=key;bridge.postMessage(state)}
 }
 const changes=new MutationObserver(syncBar)
 new MutationObserver(()=>{
   changes.disconnect()
   const desk=host.querySelector('.matchDesk')
   if(desk){
     changes.observe(desk,{attributes:true,attributeFilter:['class']})
     changes.observe(host.querySelector('.matchBar'),{subtree:true,childList:true,attributes:true,attributeFilter:['class','aria-pressed','hidden']})
     changes.observe(desk.querySelector('.playInfo'),{childList:true})
     changes.observe(sheet,{attributes:true,attributeFilter:['open']})
   }
   syncBar()
 }).observe(host,{childList:true})
 new MutationObserver(syncBar).observe(root,{attributes:true,attributeFilter:['lang','data-face']})
 root.classList.add('native-bar')
}
