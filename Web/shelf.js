// The shelf stays mounted during browsing, including while the preview changes.
const shelfIcons={
 play:'M2.5 9a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0ZM9 16a6.4 6.4 0 1 0 7-7M5.7 8.5Q6 6 9 5.8',
 learn:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 0v14',
 history:'M5 5q0-2 2-2h12q2 0 2 2v11M5 5v13M8 8h9M8 12h6M2 16h15v2.5a2 2 0 0 0 4 0V16m-2 4.5H5a3 3 0 0 1-3-3Z',
 stone:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 3v18',
 time:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18ZM12 7v5l3.5 2',
 down:'M6 9l6 6 6-6',
 grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
 study:'M3 19l2-6 11-10a3 3 0 0 1 4 4L9 18l-6 1zm3-6 3 4m4 3h8'
}
function shelfIcon(id){
 return `<svg class="etched ${id}" viewBox="0 0 24 24" aria-hidden="true">${id==='stone'?'<path fill="currentColor" stroke="none" d="M12 3a9 9 0 0 0 0 18Z"/>':''}<path d="${shelfIcons[id]}"/></svg>`
}
let shelfScroll=0
function shelfHTML(){
 return `<section class="shelf"><header><h1 class="wordmark"><span>弈间</span><i aria-hidden="true"></i></h1><button aria-label="设置" onclick="settings()">${ico('setting')}</button></header>
 <div class="list">${keys.map(k=>`<button data-length="${names[k].length}" class="entry" data-game="${k}" onclick="browse('${k}',tab,true)"><span>${names[k]}</span>${sample(k)}</button>`).join('')}</div>
 <nav>${['对弈','研习','棋谱'].map((n,i)=>`<button class="tab" onclick="browse(kind,${i},false)">${shelfIcon(['play','learn','history'][i])}${n}</button>`).join('')}</nav></section>`
}
function markShelf(restored){
 const shelf=$('.shelf')
 if(!shelf)return
 const list=shelf.querySelector('.list')
 if(restored)list.scrollTop=shelfScroll
 shelf.style.setProperty('--index',keys.indexOf(kind))
 shelf.style.setProperty('--page',tab)
 function mark(btn,on){
   btn.classList.toggle('on',on)
   btn.setAttribute('aria-pressed',String(on))
 }
 for(const btn of list.children){
   if(mobile.matches){btn.classList.remove('on');btn.removeAttribute('aria-pressed')}
   else mark(btn,btn.dataset.game===kind)
 }
 Array.from(shelf.querySelector('nav').children).forEach((btn,i)=>mark(btn,i===tab))
 if(!mobile.matches)list.querySelector('.on')?.scrollIntoView({block:'nearest'})
}
function browse(next,section,open){
 const same=next===kind&&section===tab
 if(same&&(!open||!mobile.matches))return
 const dir=open?Math.sign(keys.indexOf(next)-keys.indexOf(kind)):Math.sign(section-tab)
 kind=next;tab=section
 home(open)
 if(motionOff())return
 const el=mobile.matches&&open?$('.panel,.page'):$('.hero,.page')
 if(el){
   const side=mobile.matches?(keys.indexOf(kind)%2?1:-1):0
   el.animate([{opacity:.4,translate:(side*9)+'px '+(side?3:dir*8)+'px'},{opacity:1,translate:'0 0'}],{duration:212,easing:'cubic-bezier(.2,.75,.22,1)'})
 }
}
function gameHeader(back,withTools){
 const see=kind==='chess'?'<button onclick="gallery()">'+ico('view')+'棋子鉴赏</button>':
    kind!=='go'?'<button onclick="browse(kind,1,true)">'+shelfIcon('study')+'研习</button>':''
 return `<header>${back}<h2 data-length="${names[kind].length}">${names[kind]}</h2><div class="manual">${withTools?see:''}<button onclick="info()">${shelfIcon('learn')}规则</button></div></header>`
}
const playerCount=n=>n+' 人'
function playerPicker(value,library=false){
 const options=library?[0,2,3,4,6]:[2,3,4,6]
 return `<div class="playerPicker" role="group" aria-label="对局人数">
   ${library?'':'<span>人数</span>'}
   <div class="seatTrack">${options.map(n=>`<button type="button" data-players="${n}" aria-label="${n?playerCount(n):'全部'}" aria-pressed="${value===n}" onclick="choosePlayers(${n},${library})">${n||'全部'}</button>`).join('')}</div>
 </div>`
}
function choosePlayers(n,library){
 if(library)filterPlayers=n
 else{
   if(pref().players===n)return
   const p=pref()
   p.players=n
   if(!Engine.starOrder(n).includes(p.seat))p.seat=1
   persist()
 }
 home(true)
 const picked=$('.playerPicker [aria-pressed=true]')
 picked?.focus({preventScroll:true})
 if(!library&&!motionOff())document.querySelectorAll('.previewBeads i').forEach((node,i)=>
   node.animate([{opacity:.3,transform:'translateY(-12%) scale(.88)'},{opacity:1,transform:'none'}],
   {duration:245,delay:i*32,easing:'cubic-bezier(.22,.76,.25,1)',fill:'backwards'}))
}
function starLobby(p){
 const order=Engine.starOrder(p.players)
 return `<div class="previewBeads" data-count="${order.length}" aria-hidden="true">${order.map(t=>`<i data-marble="${t}"></i>`).join('')}</div>${playerPicker(p.players)}`
}
function railButtons(p){
 if(kind==='star'&&p.mode&&p.players>2)return `<div class="rail orderLine"><span>顺时针</span>${Engine.starOrder(p.players).map(t=>`<i data-marble="${t}" aria-label="${sideName(t)}"></i>`).join('')}</div>`
 const key=p.mode?'face':'level',labels=p.mode?['并肩','对坐']:['入门','常规','挑战']
 return `<div class="row rail" data-pref="${key}" style="--stops:${labels.length};--at:${p[key]}">${choices(key,labels)}<i class="peg" aria-hidden="true"></i></div>`
}
function attachBead(){
 const row=$('.rail')
 if(!row?.dataset.pref)return
 const key=row.dataset.pref,buttons=Array.from(row.querySelectorAll('button')),stops=buttons.length
 let press
 function release(){
   press=null
   row.classList.remove('dragging')
   row.style.setProperty('--at',pref()[key])
   buttons.forEach((button,i)=>button.classList.toggle('on',i===pref()[key]))
 }
 row.onpointerdown=e=>{
   if(press||!e.isPrimary||e.button!==0)return
   press={id:e.pointerId,x:e.clientX,rect:row.getBoundingClientRect()}
 }
 row.onpointermove=e=>{
   if(press?.id!==e.pointerId||(!press.drag&&Math.abs(e.clientX-press.x)<4))return
   if(!press.drag){
     row.setPointerCapture(e.pointerId)
     press.drag=true
     row.classList.add('dragging')
   }
   press.at=Math.min(stops-1,Math.max(0,(e.clientX-press.rect.left)*stops/press.rect.width-.5))
   row.style.setProperty('--at',press.at)
   if(!motionOff()){
     const nearest=Math.round(press.at)
     buttons.forEach((button,i)=>button.classList.toggle('on',i===nearest))
   }
 }
 row.onpointerup=e=>{
   if(press?.id!==e.pointerId)return
   if(press.drag&&Math.abs(e.clientY-(press.rect.top+press.rect.height/2))<press.rect.height){
     const v=Math.round(press.at)
     if(v!==pref()[key])change(key,v)
   }
   release()
 }
 row.onpointercancel=e=>{if(press?.id===e.pointerId)release()}
 // On touch, transferring capture from the original button also bubbles a loss.
 row.onlostpointercapture=e=>{if(e.target===row&&press?.id===e.pointerId)release()}
 row.onpointerleave=()=>{if(press&&!press.drag)release()}
 row.onkeydown=e=>{
   const step={ArrowLeft:-1,ArrowRight:1}[e.key]
   if(!step)return
   e.preventDefault()
   const i=Math.min(stops-1,Math.max(0,buttons.indexOf(e.target)+step))
   buttons[i].focus({preventScroll:true});buttons[i].click()
 }
}
function optionField(id,values,labels){
 const title=id==='time'?'时限':id==='seat'?'我的颜色':'执方',value=pref()[id]
 const indicator=id==='time'?'time':'stone'
 return `<label class="choice">${shelfIcon(indicator)}<span aria-hidden="true">${labels[values.indexOf(value)]}</span>${shelfIcon('down')}
 <select aria-label="${title}" onchange="this.parentElement.querySelector('span').textContent=this.selectedOptions[0].dataset.label;change('${id}',+this.value)">${values.map((v,i)=>`<option data-label="${labels[i]}" value="${v}" ${value===v?'selected':''}>${labels[i]}</option>`).join('')}</select></label>`
}
function setupOptions(p){
 if(kind==='go')return goOptions(p)
 const seats=kind==='star'&&p.players>2?Engine.starOrder(p.players):null
 const side=p.mode?'':seats?optionField('seat',seats,seats.map(t=>Engine.starColors[t])):optionField('side',[0,1,2],['执先','执后','随机'])
 return side+optionField('time',[0,5,15,30],['不限时','5 分钟','15 分钟','30 分钟'])
}
