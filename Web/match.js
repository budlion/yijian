// Commands shared by the native toolbar, touch controls and keyboard.
const motionOff=()=>db.still||matchMedia('(prefers-reduced-motion: reduce)').matches
const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function moveName(i){
 const m=rec.moves[i],s=states[i]
 if(!m||!s)return ''
 if(kind==='go')return notation(m.to,s.w)
 if(kind==='chess')return safe(m.san)
 if(kind==='kala')return String(m.to>8?m.to-8:7-m.to)
 return (m.from>=0?coord(m.from)+'–':'')+coord(m.to)
}
function moveBy(i){return sideName(states[i].t)+'　'+moveName(i)}
function openReview(at=Math.max(0,cursor-1)){
 if(at<0||at>=states.length)return
 if(!replay){updateClock();replay=true;selected=mark=-1}
 if(compactPanel)setPanel(false)
 seek(at)
}
function backToPlay(){
 if(rec.result||states.length!==rec.moves.length+1)return
 replay=false;cursor=states.length-1;dead=rec.dead||[];selected=mark=-1;tick=Date.now()
 game()
}
function returnSource(){
 const {id,at}=rec.source
 restore(id,true,at)
}
function matchHeader(){
 const audio=`<button class="soundKey" onclick="toggleSound()" aria-label="落子声音"></button>`
 const lens=kind==='chess'?`<button class="lensKey" aria-expanded="false" onclick="openGear()" aria-label="棋具与视角">${ico('view')}<span></span></button>`:''
 return `<header class="matchBar"><button aria-label="返回" onclick="home(true)">${ico('back')}</button>
 <h2>${names[kind]}</h2><section class="mini" aria-live="off"><span></span><span></span></section>
 <div>${audio}${lens}<button aria-label="对局面板" aria-controls="matchPanel" onclick="setPanel(!compactPanel)"><svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="4"/><path d="M14 4v16M17 9h2M17 12h2"/></svg></button><button aria-label="对局选项" onclick="menu()">${ico('more')}</button></div></header>`
}
function soundUI(){
 const key=$('.soundKey')
 if(!key||key.getAttribute('aria-pressed')===String(db.audio))return
 key.setAttribute('aria-pressed',String(db.audio))
 key.innerHTML=ico(db.audio?'sound':'mute')
}
function toggleSound(){db.audio=!db.audio;persist();soundUI();if(db.audio)chime()}
function lensUI(){
 const key=$('.lensKey span')
 if(key)key.textContent=three?Math.round(db.pitch??54)+'°':'2D'
 for(const b of main.querySelectorAll('.presets button')){
   const [p,y,z]=Model.presets[b.dataset.pose]
   const selected=Math.abs((db.pitch??54)-p)<.01&&Math.abs((db.yaw??-8)-y)<.01&&Math.abs((db.zoom??1)-z)<.001
   b.setAttribute('aria-pressed',String(selected))
 }
}
function openGear(open=$('.orbit')?.hidden){
 const box=$('.orbit')
 if(!box)return
 box.hidden=!open
 $('.lensKey').setAttribute('aria-expanded',String(open))
 if(open){
   if(!motionOff())box.animate([{opacity:0,transform:'scale(.965) translateY(-6px)'},{opacity:1,transform:'none'}],{duration:175,easing:'ease-out'})
   box.querySelector('button')?.focus({preventScroll:true})
 }
}
document.addEventListener('pointerdown',event=>{
 if($('.orbit:not([hidden])')&&!event.target.closest('.orbit,.lensKey'))openGear(false)
},true)
function cameraControls(){
 if(kind!=='chess')return ''
 Model.view(db.pitch??54,db.yaw??-8,db.zoom??1,(pitch,yaw,zoom)=>{
   Object.assign(db,{pitch,yaw,zoom});persist();lensUI()
 })
 return `<section class="orbit" hidden aria-label="棋具与视角"><div class="row"><h3>棋具与视角</h3>
 <button class="dismiss" aria-label="关闭" onclick="openGear(false)">${ico('close')}</button></div>
 ${three?samples()+inlayChoices()+`<div class="presets">${Object.entries(Model.presets).map(([mode,[pitch]])=>`<button data-pose="${mode}" onclick="Model.turnView('${mode}')">${pitch}°</button>`).join('')}</div>
 <div class="row"><button onclick="Model.turnView('flip')">换边</button><button onclick="Model.turnView('reset')">回正</button><button onclick="openGear(false);cameraMenu()">视角　⌄</button></div>
 <small>拖动空处旋转　·　双指或滚轮缩放</small>`:''}
 <button class="flatKey" onclick="toggle3D()">${ico('view')}　${three?'切换俯视':'切换立体'}</button></section>`
}
function syncMini(){
 if(screen!=='game')return
 const pair=$('.mini')
 if(!pair)return
 if(!compactPanel||replay||rec.result||current().counting){pair.hidden=true;return}
 pair.hidden=false
 const seats=seatsOf(rec),turn=seats.indexOf(moving?.player??current().t)
 for(const [slot,node] of [...pair.children].entries()){
   const i=seats.length>2?(turn+slot)%seats.length:slot
   if(seats.length>2&&node.dataset.marble!==String(seats[i]))node.dataset.marble=seats[i]
   const text=$('#c'+i)?.textContent||''
   const active=$('#c'+i)?.parentNode.classList.contains('turn')
   if(node.textContent!==text)node.textContent=text
   if(node.classList.contains('turn')!==active)node.classList.toggle('turn',active)
   const name=sideName(seats[i])+' '+text
   if(node.getAttribute('data-name')!==name){
     node.dataset.name=name;node.setAttribute('aria-label',name)
   }
 }
}
function firstHint(){
 if(kind==='go'||kind==='five')return '轻点落子，长按查看交叉点'
 if(kind==='rev')return '落在能夹住对手棋子的位置'
 if(kind==='kala')return '选一穴棋珠，沿逆时针播种'
 if(kind==='star')return '可跳过棋珠，直接选择终点'
 return '点选或拖动己方棋子'
}
function notationPanel(){
 const total=states.length-1, end=replay?total:cursor
 let rows=''
 const pair=kind==='chess'
 const first=Math.max(0,Math.floor((cursor-28)/(pair?2:1))*(pair?2:1))
 const limit=Math.min(end,Math.max(cursor+12,32))
 const btn=i=>`<button data-ply="${i+1}" onclick="openReview(${i+1})" aria-current="${i+1===cursor}">${pair?'':`<small>${sideName(states[i].t)}</small>`}${moveName(i)}</button>`
 for(let i=first;i<limit;i+=pair?2:1)rows+=`<li><small>${pair?i/2+1:i+1}</small>${btn(i)}${pair&&i+1<limit?btn(i+1):''}</li>`
 const opening=pair&&end>=6&&rec.moves.slice(0,6).map(m=>m.san).join(' ')==='e4 e5 Nf3 Nc6 Bc4 Bc5'
 return `<section class="scorebook"><h3>棋谱<small>${replay?cursor+' / '+total:opening?'意大利开局':''}</small></h3>
 ${rows?`<ol class="${pair?'paired':''}">${rows}</ol>`:`<div class="opening">${sample(kind)}<p>${firstHint()}</p></div>`}</section>`
}
function matchContents(s,title,task,count){
 const seats=seatsOf(rec),multi=seats.length>2
 const points=seats.map((t,i)=>{
   const turn=(task?.player??s.t)===t
   const seat=multi?`data-marble="${t}"`:''
   const flip=!multi&&rec.mode&&rec.face&&i
   return `<span class="clock ${turn?'turn':''}" ${seat} style="${flip?'transform:rotate(180deg)':''}"><span>${multi&&!rec.mode&&t===rec.user?'我方':statusPair(s,t)}</span><b id="c${i}"></b></span>`
 }).join('')
 const sub=s.check?'将军':s.passed?'对方无子可落':s.again?'再播一次':s.passes===1?'停一手':''
 const mode=multi?playerCount(seats.length)+' · '+(rec.mode?'同机':'人机'):rec.mode?'同机双人':'人机对弈 · '+['入门','常规','挑战'][rec.level]
 const pre=rec.source&&db.books.some(r=>r.id===rec.source.id)?`<button class="parentGame" onclick="returnSource()">${ico('back')}返回原谱 · ${rec.source.at}</button>`:''
 const meta=`<div class="meta"><span>${pre||mode}</span><span>${sub?sub+' · ':''}第 ${cursor} 手</span></div>`
 const b=(icon,name,action,disabled=false)=>`<button onclick="${action}" ${disabled?'disabled':''}><i>${ico(icon)}</i>${name}</button>`
 let tools
 if(replay){
   const end=states.length-1
   tools=`<div class="strip">
   ${[['first','首手',0],['back','上一步',cursor-1],['forward','下一步',cursor+1],['last','末手',end]].map(([icon,label,to])=>`<button aria-label="${label}" onclick="seek(${to})" ${to<0||to>end||to===cursor?'disabled':''}>${ico(icon)}</button>`).join('')}</div>
   <div class="reviewActions">${!rec.result&&rec.moves.length===end?`<button onclick="backToPlay()">回到实战</button>`:''}<button onclick="branch()" ${s.result||s.counting?'disabled':''}>从此处练习</button></div>`
 }else if(task&&s.line)tools=''
 else if(rec.result)tools=`<div class="reviewActions"><button onclick="openReview(cursor)">复盘</button><button onclick="rematch()">再来一局</button></div>`
 else if(count)tools=`<div class="reviewActions"><button onclick="confirmScore()">确认数子</button><button onclick="resumeGo()">继续对弈</button></div>`
 else tools=`<div class="tools">${b('undo','悔棋','undo()',!cursor||(!rec.mode&&cursor===1&&states[0].t!==rec.user))}${b('hint','提示','hintMove()',bot())}${kind==='go'?b('pass','停一手','passTurn()',bot()):''}${b('first','回看','openReview()',!cursor)}</div>`
 return `${meta}<h2 aria-live="polite">${title}</h2><div class="row${multi?' roster':''}" data-count="${seats.length}">${points}</div>
 ${kind==='go'?goStats(s):''}${count?`<p class="estimate">${Engine.score(s,dead)}</p>`:notationPanel()}
 <footer>${tools}</footer>`
}
function passTurn(){if(!moving&&!bot())commit({from:-1,to:-1})}
function scrollMove(){
 const list=$('.scorebook ol'),item=list?.querySelector('[aria-current=true]')
 if(!item)return
 const rect=item.getBoundingClientRect(),view=list.getBoundingClientRect()
 if(rect.top<view.top||rect.bottom>view.bottom)list.scrollTop+=rect.top-view.top-(list.clientHeight-rect.height)/2
}
function setMatchUI(s,title,task,count){
 const key=[rec.id,cursor,s.t,rec.result,replay,count,dead.join(),db.lang,!!rec.source,!!(task&&s.line),db.audio].join('/')
 const old=$('.matchDesk')
 if(!old){
   main.dataset.kind=kind
   main.innerHTML=matchHeader()+`<div class="matchDesk ${db.woodPanel?'timber':''} ${compactPanel?'folded':''}">
   <div class="arena"><div id="table"></div></div><aside id="matchPanel" class="side">
   <button class="grip" aria-controls="matchPanel" aria-label="展开或收起"></button><div class="playInfo"></div></aside>
   ${cameraControls()}</div>`
   grip();updatePanelButtons();soundUI();lensUI()
 }
 if(!old||key!==shownSidebar){
   // Preserve the notation scroller on selection, turns and panel changes.
   const list=$('.scorebook ol'),scroll=list?.scrollTop,focused=document.activeElement?.dataset.ply
   $('.playInfo').innerHTML=matchContents(s,title,task,count)
   if(scroll!=null&&$('.scorebook ol'))$('.scorebook ol').scrollTop=scroll
   if(focused)document.querySelector('.scorebook [data-ply="'+cursor+'"]')?.focus({preventScroll:true})
   const elem=$('.scorebook')
   if(elem)requestAnimationFrame(()=>{if(elem.isConnected)scrollMove()})
   shownSidebar=key
 }
 if(compactPanel&&(rec.result||replay||count))setPanel(false)
 clocks()
}
function missAt(event){
 document.querySelector('.missTag')?.remove()
 const note=document.createElement('div')
 note.setAttribute('role','status');note.className='missTag'
 note.textContent='这里不能落子'
 note.style.left=Math.max(78,Math.min(innerWidth-78,event.clientX))+'px'
 note.style.top=Math.max(48,event.clientY-64)+'px'
 document.body.append(note)
 setTimeout(()=>note.remove(),880)
}
