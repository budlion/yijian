const $=q=>document.querySelector(q),main=$('main'),modal=$('dialog')
const names={go:'围棋',five:'五子棋',xq:'中国象棋',chess:'国际象棋',star:'跳棋',rev:'黑白棋',kala:'播棋',draught:'西洋跳棋'},keys=Object.keys(names)
const rules={
 go:'分先黑先，固定让子局白先。交叉点落子，围住对方最后一口气即可提子。禁止自杀和全局同形。双方连续停一手后，点选死子，按中国数子法结算。默认 19 路黑贴 7.5 目，9、13 路分别贴 5.5、6.5 目。让子局默认贴 0.5 目，均可调整。双方活子与所围空点相加，公气不计。',
 five:'黑先。横、竖或斜向连成五子即胜。自由规则，无禁手，长连也算胜。',
 xq:'红先。马走日，相走田，炮隔子吃。将帅不可照面。将死或困毙获胜，单方长将判负，其他三次重复或连续 120 步无吃子判和。',
 chess:'白先。将死对方国王获胜。支持王车易位、吃过路兵和升变。逼和、子力不足、三次重复或五十回合规则自动判和。',
 star:'琥珀方先行，按顺时针轮流走棋。每人十颗棋珠，目标是正对面的营地。可相邻移动一步，或跳过任意颜色的相邻棋珠，连续跳时直接选终点。率先占满目标营地者获胜，对方留在原营地的棋珠计作已占位。',
 rev:'黑先。在空格放下一子，横竖斜线夹住的对手棋子都会翻面。必须翻子，无棋可下自动跳过，终局子多者胜。',
 kala:'下方先。选己方一穴，逆时针逐穴播种，跳过对方仓。最后一颗进己方仓可再走，落在己方空穴可收走对面非空穴和末子。任一边清空后收余子，比仓内总数。',
 draught:'深色方先行。沿深格向前斜走，跳过对方即可吃子。有吃必吃，连续跳吃请点最终落点。到达底线升王，王可向后走吃。对方无棋可走即胜。'}
const icons={back:'M15 4l-8 8 8 8',more:'M4 6h16M4 12h16M4 18h16',undo:'M9 5l-6 6 6 6M3 11h11a6 6 0 0 1 0 12',hint:'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 21h4',pass:'M4 5l11 7-11 7zM19 5v14',setting:'M2 6h5m4 0h11M2 18h11m4 0h5M7 3v6h4V3zM13 15v6h4v-6z',view:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',close:'M5 5l14 14M19 5L5 19'}
Object.assign(icons,{first:'M5 5v14M19 5L9 12l10 7z',last:'M19 5v14M5 5l10 7-10 7z',forward:'M9 4l8 8-8 8',sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5'})
const ico=i=>`<svg viewBox="0 0 24 24"><path d="${icons[i]}"/></svg>`
let kind='chess',tab=0,screen='home',selected=-1,version=0,aiTimer,toastTimer,rec,states=[],cursor=0,replay=false,mark=-1,dead=[],three=false,sound
const mobile=matchMedia('(max-width:760px),(orientation:portrait)')
function load(key,def){try{return JSON.parse(localStorage.getItem('yj2'+key))??def}catch{return def}}
function save(key,v){try{localStorage.setItem('yj2'+key,JSON.stringify(v))}catch{toast('未能保存，请检查设备空间')}}
let db=load('data',{prefs:{},books:[],done:{},audio:true})
if(!['zh','en'].includes(db.lang))db.lang='en'
if(!db.goStandard){
 if(db.prefs.go)Object.assign(db.prefs.go,{size:19,handicap:0,komi:7.5,side:0})
 db.goStandard=true
 save('data',db)
}
const archive=archiveWriter(db,()=>toast('未能保存，请检查设备空间'))
const persist=()=>archive.save(rec)
if(!db.tallPanel){db.woodPanel=true;db.tallPanel=true;persist()}
function toast(msg){$('#toast').innerText=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').innerText='',2300)}
function tap(){
 if(!db.audio)return
 try{sound??=new AudioContext();sound.resume();let o=sound.createOscillator(),g=sound.createGain(),t=sound.currentTime;o.connect(g);g.connect(sound.destination);o.frequency.value=730;o.frequency.exponentialRampToValueAtTime(280,t+.06);g.gain.value=.075;g.gain.exponentialRampToValueAtTime(.0001,t+.12);o.start();o.stop(t+.13)}catch{}
}
function show(title,content){
 if(screen==='game'&&!replay&&!rec.result&&!current().counting){
   title+='<small class="paused">已暂停</small>'
 }
 modal.innerHTML=`<header><h2>${title}</h2><button class="dismiss" aria-label="关闭" onclick="modal.close()">${ico('close')}</button></header>${content}`
 if(!modal.open)modal.showModal()
}
function line(title,act,sub=''){return `<button class="line" onclick="modal.close();${act}"><span>${title}</span><small>${sub||'›'}</small></button>`}
// A type choice only changes text styles. In particular the WebGL view,
// current game, clocks and scroll positions must survive a switch.
// Store the key, not the menu index. Old explicit choices survive a change of default.
const faces=['plain','carving','ink','inscription']
const systemFace=/^(Mac|iPhone|iPad|iPod)/.test(navigator.platform)?'苹方':'系统'
function typeName(i){
 return [systemFace,'刻本','清楷','题签'][i]
}
function useType(i,save=true){
 const face=faces[i]||faces[0]
 document.documentElement.dataset.face=face
 if(save){db.faceStyle=face;persist();modal.close()}
}
function typeMenu(){
 const current=document.documentElement.dataset.face
 show('字体','<section class="typeMenu">'+faces.map((face,i)=>
   `<button data-face="${face}" aria-pressed="${current===face}" onclick="useType(${i})">
      <small>${typeName(i)}</small><span>${names[kind]}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 10-11"/></svg>
    </button>`).join('')+'</section>')
}
function settings(){show('偏好设置',line('语言 / Language','switchLanguage()',db.lang==='en'?'中文':'English')+line('字体','typeMenu()',typeName(faces.indexOf(document.documentElement.dataset.face)))+line('对局面板','panelFinish()',db.woodPanel?'浅木':'磨砂玻璃')+line('落子声音','toggleSound();settings()',db.audio?'开':'关')+(window.webkit?.messageHandlers?.impact?line('落子触感','db.haptic=db.haptic===false;persist();settings()',db.haptic===false?'关':'开'):'')+line('减少动态效果','db.still=!db.still;persist();document.body.classList.toggle(\'still\',db.still);settings()',db.still?'开':'关')+line('增强棋盘对比','db.bold=!db.bold;persist();document.body.classList.toggle(\'bold\',db.bold);settings()',db.bold?'开':'关'))}
function route(name,keepShelf=false){
 if($('.shelf .list'))shelfScroll=$('.shelf .list').scrollTop
 cancelMotion();flatBoards.get($('#table'))?.dispose();main.removeAttribute('aria-busy');delete main.dataset.kind;if(modal.open)modal.close();Model.stop();version++;clearTimeout(aiTimer);AIRunner.cancel();screen=name
 if(keepShelf)main.querySelector('.panel,.page')?.remove()
 else main.innerHTML=''
 main.scrollTop=0
}
function sample(k){
 let a=keys.indexOf(k)
 return `<div class="sample" style="--x:${a%2*100}%;--y:${Math.floor(a/2)*100/3}%"></div>`
}
function pref(){
 const p=db.prefs[kind]??={mode:0,level:1,face:0,size:19,side:0,time:0}
 if(kind==='star'){
   const seats=Engine.starOrder(p.players)
   p.players=seats.length
   if(!seats.includes(p.seat))p.seat=1
 }
 return p
}
const seatsOf=book=>Engine.starOrder(book.kind==='star'?book.players:2)
const clockIndex=s=>s.kind==='star'?Engine.starOrder(s.players).indexOf(s.t):s.t===1?0:1
let filterPlayers=0
function home(open=false){
 if(screen==='game')persist()
 const wide=!mobile.matches,hasShelf=wide||!open
 const keep=hasShelf&&screen==='home'&&!!$('.shelf')
 route('home',keep)
 const p=pref()
 const books=db.books.filter(b=>b.kind===kind&&(kind!=='star'||
   (tab===2?!filterPlayers||seatsOf(b).length===filterPlayers:seatsOf(b).length===p.players)))
 let back=wide?'':`<button aria-label="返回" onclick="home()">${ico('back')}</button>`
 const head=gameHeader(back,tab===0)
 let body
 if(tab===1){
   const list=lessons[kind],solved=list.filter((_,i)=>db.done[kind+i]).length
   const rows=list.map((l,i)=>line(`<b>${String(i+1).padStart(2,'0')}</b>${l.title}`,'study('+i+')',db.done[kind+i]?'已掌握':ico('forward')))
   body=`<div class="page">${head}<section class="syllabus"><h3>研习<small>${solved} / ${list.length}</small></h3>
    ${rows.join('')}<p class="meta">${rules[kind]}</p></section></div>`
 }else if(tab===2){
   const rows=books.map(r=>{
     const d=new Date(r.id)
     const day=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('.')
     return line(r.result||'继续对局','restore('+r.id+')',day+(kind==='star'?' · '+playerCount(seatsOf(r).length):'')+' · '+r.moves.length+' 手')
   })
   body=`<div class="page">${head}<section class="library"><h3>棋谱</h3>${kind==='star'?playerPicker(filterPlayers,true):''}${rows.join('')||line('还没有棋谱','newFromLibrary()','开始第一局')}</section></div>`
 }
 else {
 let unfinished=books.find(r=>!r.result&&r.moves.length)
 body=`<div class="panel"><div class="hero">${kind==='star'?starLobby(p):['chess','go','five'].includes(kind)?'<div class="art '+kind+'"></div>':sample(kind)}${head}</div>
 <div class="setup"><div class="wide-notes">${head}<p>${rules[kind]}</p></div>${unfinished?resumeRow(unfinished):''}
 <div class="controlDeck">
  <div class="fields"><div class="row modes" style="--mode:${p.mode}">${choices('mode',['人机对弈',kind==='star'?'同机对弈':'同机双人'],true)}</div>
    ${railButtons(p)}</div>
  <div class="options">${setupOptions(p)}</div>
  <button class="primary" data-length="${unfinished?3:2}" onclick="start()"><span>${unfinished?'新开局':'开局'}</span></button>
 </div></div></div>`
 }
 if(!keep&&hasShelf)main.insertAdjacentHTML('afterbegin',shelfHTML())
 if(open||wide)main.insertAdjacentHTML('beforeend',body)
 markShelf(!keep)
 attachBead()
 if(kind==='chess'&&$('.art.chess')){
   const art=$('.art.chess')
   art.insertAdjacentHTML('afterend',samples())
   try{art.classList.add('studio');Model.show(art,'studio',1)}
   catch{Model.stop();art.classList.remove('studio')}
 }
}
function newFromLibrary(){
 if(kind==='star'&&filterPlayers){pref().players=filterPlayers;persist()}
 tab=0;home(true)
}
function info(){show(names[kind],'<p>'+rules[kind]+'</p>')}
function choices(key,labels,text=false){return labels.map((name,i)=>`<button aria-pressed="${pref()[key]===i}" data-key="${key}" data-value="${i}" class="${text?'tab':'dial'} ${pref()[key]===i?'on':''}" onclick="change('${key}',${i})">${text?'':'<i></i>'}${name}</button>`).join('')}
function resumeRow(book){
 const side=book.turn??(book.kind==='go'&&book.handicap?-1:1)*(book.moves.length%2?-1:1)
 const next=book.turn||!['rev','kala'].includes(book.kind)?' · '+sideName(side)+'走棋':''
 return `<button class="resumeRow" onclick="restore(${book.id})"><span>继续上局<small>第 ${book.moves.length} 手${next}</small></span>${ico('forward')}</button>`
}
function change(k,v){
 const p=pref()
 if(p[k]===v)return
 p[k]=v;persist()
 const target=document.activeElement
 if(!$('.fields'))return home(true)
 const at=$('.panel').scrollTop
 if(k==='mode'){
  $('.options').innerHTML=setupOptions(p)
  $('.modes').style.setProperty('--mode',v)
  $('.rail').outerHTML=railButtons(p)
  attachBead()
  if(!motionOff())$('.rail').animate([{opacity:.3,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:165})
 }else if(k==='level'||k==='face')$('.rail').style.setProperty('--at',v)
 for(const el of document.querySelectorAll('.fields [data-key]')){
  const {key:name,value:index}=el.dataset
  el.setAttribute('aria-pressed',String(p[name]===+index))
  el.classList.toggle('on',p[name]===+index)
 }
 if(target?.isConnected)target.focus({preventScroll:true})
 $('.panel').scrollTop=at
}
const collections=['弦木','花窗彩瓷','墨冕','磨砂水晶']
const finishSides=[['白枫','黑胡桃'],['象牙釉','深靛釉'],['霜白','墨晶'],['霜白','烟黑']]
if(!db.frostEdition){
 db.chessFinish=3;db.frostEdition=true;db.crystalView=true
 if(db.pitch===44&&db.yaw===-14){db.pitch=54;db.yaw=-8}
 persist()
}
const chessFinish=()=>[0,1,2,3].includes(db.chessFinish)?db.chessFinish:3
function samples(){
 return '<div class="materials">'+[3,0,1,2].map(j=>`<button class="finish" data-finish="${j}" aria-pressed="${chessFinish()===j}" onclick="setFinish(${j})"><i></i>${collections[j]}</button>`).join('')+'</div>'
}
function setFinish(j){
 if(chessFinish()===j)return
 tap();db.chessFinish=j;persist()
 for(const button of document.querySelectorAll('[data-finish]')){
   button.setAttribute('aria-pressed',String(+button.dataset.finish===j))
 }
 if(screen==='gallery')return gallery(exhibitIndex,exhibitColor)
 // Changing the chess set must not restart the clock, AI or navigation.
 try{if(Model.swap())return}catch{Model.stop()}
 if(screen==='home')home(true)
 else game()
}
let exhibitIndex=6,exhibitColor=1
function gallery(i=6,t=1){
 const updating=screen==='gallery'&&!!$('#table canvas')
 if(!updating){
   route('gallery')
   main.innerHTML=`<div class="arena"><header><button onclick="home(true)">${ico('back')} 棋子鉴赏</button><h2></h2></header><div id="table"></div></div><div class="side exhibit">${samples()}<button class="allpieces tab" data-piece="6" onclick="gallery(6,exhibitColor)">全套赏析</button><p>拖动旋转 · 双指或滚轮缩放</p><div class="row">${Array.from('兵马象车后王',(n,j)=>`<button class="tab" data-piece="${j}" onclick="gallery(${j},exhibitColor)">${n}</button>`).join('')}</div><div class="row">${[1,-1].map(v=>`<button class="tab" data-color="${v}" onclick="gallery(exhibitIndex,${v})"></button>`).join('')}</div></div>`
 }
 exhibitIndex=i;exhibitColor=t
 $('.arena header h2').textContent=i===6?collections[chessFinish()]:'兵马象车后王'[i]
 for(const b of document.querySelectorAll('.exhibit [data-piece]'))b.classList.toggle('on',+b.dataset.piece===i)
 for(const b of document.querySelectorAll('.exhibit [data-color]')){
   b.classList.toggle('on',+b.dataset.color===t)
   b.textContent=finishSides[chessFinish()][+b.dataset.color===1?0:1]
 }
 const piece=i===6?'lineup':'pnbrqk'[i]
 try{
   if(!updating||!Model.swap(piece,t))Model.show($('#table'),piece,t)
 }catch{Model.stop();$('#table').innerText='当前设备无法打开 3D 视图'}
}
const engine=()=>kind==='chess'?Western:['rev','draught','kala'].includes(kind)?Extra:Engine
const sideName=t=>kind==='star'?Engine.starColors[t]+'方':({xq:['红','黑'],chess:['白','黑'],kala:['下','上']}[kind]||['黑','白'])[t===1?0:1]+'方'
let tick=0,animUntil=0,moving=null,demonstration=null
function cancelMotion(){
 stopSequence(moving);stopSequence(demonstration);demonstration=null
 moving=null;animUntil=0;tick=Date.now()
}
// State and autosave advance on release. The opponent's clock and pending
// selection start on visual landing. AI search can run during the flight.
function turnTitle(){
 const who=sideName(current().t)
 return !bot()?who+'走棋':current().players>2?who+'思考中':'对手思考中'
}
function land(task){
 if(!task||task!==moving||task.position!==current())return
 cancelMotion()
 if(task.chime)chime(0,.9)
 if(!replay&&db.haptic!==false)window.webkit?.messageHandlers?.impact?.postMessage('tap')
 if(rec.result||replay){if(rec.result&&kind==="five")game();return}
 const title=$('.playInfo h2')
 if(title)title.textContent=turnTitle()
 for(const [i,node] of document.querySelectorAll('.playInfo .clock').entries())
   node.classList.toggle('turn',clockIndex(current())===i)
 syncMini()
 if(task.choice>=0&&!modal.open&&!bot()&&legalMoves(current()).some(m=>m.from===task.choice)){
   selected=task.choice;mark=-1;game()
 }
}
function waitForMotion(task,duration,animation){
 animUntil=Date.now()+duration
 if(!task)return
 const finish=()=>land(task)
 // After a lost canvas or a cancelled platform animation, don't leave a
 // match blocked. The normal path completes on the actual rendered move.
 task.timer=setTimeout(finish,duration+400)
 if(animation)animation.finished.then(finish,finish)
}
function bookID(){
 let id=Date.now()
 while(db.books.some(book=>book.id===id))id++
 return id
}
function start(options=pref()){
 compactPanel=false
 tap();
 const seats=seatsOf({kind,players:options.players})
 const user=seats.length>2?(seats.includes(options.seat)?options.seat:1):
   options.side===2?(Math.random()<.5?-1:1):options.side?-1:1
 rec={id:bookID(),kind,...options,moves:[],result:'',periods:[3,3],clock:seats.map(()=>0),user}
 db.books.unshift(rec);persist();restore(rec.id)
}
function rematch(){
 const {mode,face,level,size,handicap,komi,seconds,time,side,players,seat}=rec
 start({mode,face,level,size,handicap,komi,seconds,time,side,players,seat})
}
function restore(id,review=false,at=null){
 const book=db.books.find(b=>b.id===id)
 if(!book)return
 // Keep the visible board intact until the new timeline is complete.
 // Navigation invalidates the entire job, including a delayed fallback.
 const token=++version
 clearTimeout(aiTimer)
 AIRunner.cancel()
 main.setAttribute('aria-busy','true')
 AIRunner.restore(book,({states:timeline,broken})=>{
   if(token!==version)return
   main.removeAttribute('aria-busy')
   rec=book;kind=book.kind;states=timeline;cursor=states.length-1
   replay=!!rec.result||review||broken
   if(broken)toast('棋谱中断，仅回看有效部分')
   if(rec.resume===cursor){current().counting=false;current().passes=0}
   if(replay&&at!==null)cursor=Math.max(0,Math.min(cursor,at))
   dead=cursor===states.length-1?rec.dead||[]:[];animUntil=0;three=kind==='chess'&&db.crystalView!==false
   selected=mark=-1;tick=Date.now();game()
 })
}
function current(){return states[cursor]}
const bot=()=>!rec.mode&&rec.user!==current().t
let dropping=false,shownSidebar
function toggle3D(){
 three=!three;db.crystalView=three;persist();game()
 if(db.still||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const table=$('#table')
 table.animate([{opacity:.4,transform:'scale(.969)'},{opacity:1,transform:'none'}],{duration:285,easing:'cubic-bezier(.19,.78,.24,1)'})
}
function cameraMenu(){
 show('棋盘视角',line('近看棋子',"Model.turnView('close')")+line('高位俯看',"Model.turnView('top')")+line('放大',"Model.turnView('plus')")+line('缩小',"Model.turnView('minus')")+line('复位',"Model.turnView('reset')")+'<p class="meta">拖动棋盘空处环绕或俯仰，双指捏合可缩放。按住 Shift 拖动可从任意位置旋转。</p>')
}
function game(m=null){
 if(screen!=='game'||!$('.matchDesk')||three!==(!!$('#table canvas')||Model.waiting($('#table')))||main.dataset.kind!==kind)route('game')
 else {main.removeAttribute('aria-busy');version++;clearTimeout(aiTimer);AIRunner.cancel()}
 let s=current(),count=s.counting&&!rec.result,flip=rec.user===-1&&!rec.mode&&!(s.players>2),who=turnTitle()
 if(demonstration||moving&&(m||moving.position!==s||rec.result||replay))cancelMotion()
 if(m?.to>=0&&!replay&&!db.still&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   moving={position:s,choice:-1,player:states[cursor-1]?.t,chime:three}
 }
 const task=moving
 if(task)who=sideName(task.player)+'落子'
 let title=replay?'复盘':rec.result||count&&'点选死子'||who
 if(task&&s.line)title=who
 setMatchUI(s,title,task,count)
 const targets=selected<0?(task?[]:s.line||[]):legalMoves(s).filter(m=>m.from===selected).map(m=>m.to)
 if(three)try{
   const playSquare=(i,from,dragged)=>{dropping=dragged;try{pick(i,from)}finally{dropping=false}}
   playSquare.landed=()=>land(task)
   playSquare.targets=from=>legalMoves(s).filter(m=>m.from===from).map(m=>m.to)
   playSquare.legal=(from,to)=>to>=0&&legalMoves(s).some(m=>m.from===from&&m.to===to)
   playSquare.canDrag=i=>!replay&&!rec.result&&!bot()&&!modal.open&&s.b[i]*s.t>0
   Model.show($('#table'),s.b,flip,playSquare,selected,mark>=0?[mark]:targets,db.still?null:m,s.last)}catch{three=false;toast('立体视图不可用，已切回俯视');return game()}
 if(!three)drawBoard($('#table'),s,pick,selected,targets,flip,dead,mark)
 if(kind==='go')annotate(s,flip)
 if(m){motion(m,task);if(!task&&!replay&&db.haptic!==false)window.webkit?.messageHandlers?.impact?.postMessage('tap')}
 if(!replay&&!rec.result&&!count&&bot())think()
}
function seek(i){if(i<0||i>=states.length)return;const m=i===cursor+1?rec.moves[cursor]:null;cursor=i;dead=i===states.length-1?rec.dead||[]:[];game(m)}
function branch(){
 if(current().result||current().counting)return toast('请先回到终局之前')
 let next={...rec,source:{id:rec.id,at:cursor},turn:current().t,moves:rec.moves.slice(0,cursor),periods:[3,3],clock:seatsOf(rec).map(()=>0),time:0,mode:0,seat:current().t,user:current().t,id:bookID(),result:'',dead:[]}
 db.books.unshift(next);persist();restore(next.id)
}
function menu(){
 openGear(false)
 show('对局选项',line('玩法说明','info()')+line('偏好设置','settings()')+(kind==='go'?goMenu():'')+(kind==='chess'?line(three?'切换俯视':'切换立体','toggle3D()'):'')+(!replay&&!rec.result?line('认输',"confirmLose()"):'')+line('返回棋桌','home(true)','已自动记录'))
}
function confirmLose(){show('确认认输？',line('认输并结束',"finish(sideName(rec.mode?current().t:rec.user)+'认输')")+line('继续对局',''))}
function finish(msg){if(replay)return;rec.result=msg;rec.dead=dead;persist();game()}
function resumeGo(){dead=[];rec.dead=[];current().counting=false;current().passes=0;rec.resume=cursor;persist();game()}
const legalCache=new WeakMap()
function legalMoves(s){
 if(!legalCache.has(s))legalCache.set(s,engine().moves(s))
 return legalCache.get(s)
}
let landing=null
function pick(i,from=null,dragOrigin=null){
 landing=dragOrigin
 if(replay||rec.result||modal.open)return
 let s=current(),v=s.b[i]
 if(moving){
   // Only preselect a friendly origin. Never auto-play a queued destination.
   if(!bot()&&from==null&&(kind==='star'?v===s.t:v*s.t>0)&&['chess','star','xq','draught'].includes(kind))
     moving.choice=moving.choice===i?-1:i
   return
 }
 if(s.counting){
 if(!v)return
 let group=Engine.group(s,i);dead=dead.includes(i)?dead.filter(x=>!group.includes(x)):[...dead,...group];rec.dead=dead;persist();game();return
 }
 if(bot())return
 if(kind==='go'){
 const why=GoPlus.reason(s,i)
 if(why)return toast(why)
 return commit({from:-1,to:i})
 }
 let all=legalMoves(s)
 if(from!=null)selected=from
 let legal=all.filter(m=>m.from===selected&&m.to===i)
 if(legal.length>1){landing=null;show(kind==='chess'?'选择升变':'选择路线',legal.map((m,j)=>line(m.promotion?({q:'后',r:'车',b:'象',n:'马'})[m.promotion]:m.path.map(x=>coord(x)).join(' → '),'choose('+i+','+j+')')).join(''));return}
 if(legal.length){try{return commit(legal[0])}finally{landing=null}}
 landing=null
 if(all.some(m=>m.from===i)){selected=selected===i?-1:i;mark=-1;game();return}
 if(i===selected){selected=mark=-1;game();return}
 toast(({go:v?'交叉点已有棋子':'这里无气或会形成重复局面',five:'交叉点已有棋子',rev:'这里无法夹住对方棋子',kala:'请点自己一侧有棋子的凹穴',draught:'请选择可走的棋子，有吃必吃'})[kind]||'请选择己方棋子，再点高亮落点')
}
function coord(i){if(kind==='go')return notation(i,current().w);return String.fromCharCode(65+i%current().w)+(current().h-Math.floor(i/current().w))}
function choose(i,j){commit(legalMoves(current()).filter(m=>m.from===selected&&m.to===i)[j])}
function commit(m,auto=false){
 if(!m||screen!=='game'||rec.result||replay||bot()!==auto||current().counting)return
 updateClock()
 if(rec.result)return
 let n=engine().play(current(),m);if(n===current())return
 const player=clockIndex(current())
 if(overtime(player))rec.clock[player]=rec.time*60000
 if(kind==='go'){delete rec.resume;rec.dead=[]}
 states.push(n);cursor++;rec.moves.push(m);rec.turn=n.t;rec.result=n.result||'';selected=mark=-1;dead=[];persist();game(m)
}
function undo(agree=false){
 if(!cursor)return toast('还没有可以撤回的手数')
 if(rec.mode&&!agree)return show('同意对方悔棋？',`<p class="takeback"><small>第 ${cursor} 手</small>${moveBy(cursor-1)}</p>`+line('同意','undo(true)')+line('保留原局',''))
 let i=cursor-1;while(i>=0&&!rec.mode&&states[i].t!==rec.user)i--
 if(i<0)return toast('请先走一步')
 states.length=i+1;rec.moves.length=i;delete rec.resume;rec.dead=[];cursor=i;rec.turn=current().t;selected=mark=-1;dead=[];persist();game()
}
// Search off the UI thread. An answer belongs only to the exact position
// requested, and must not advance the board while the player is in a menu.
function searchMove(hint){
 const id=version,position=current(),match=rec
 const valid=()=>id===version&&screen==='game'&&rec===match&&current()===position&&
   !rec.result&&!replay&&!position.counting&&bot()!==hint
 const earliest=hint?0:Math.max(Date.now()+490,animUntil+160)
 function apply(m){
  if(!valid())return
  if(document.hidden||modal.open||moving||Model.waiting($('#table'))||Date.now()<earliest){
   aiTimer=setTimeout(()=>apply(m),Math.max(80,earliest-Date.now()));return
  }
  if(!hint){commit(m,true);return}
  if(!m||m.to<0)return toast('建议停一手')
  selected=m.from;mark=m.to;game();toast('建议落点　'+coord(mark))
 }
 function run(){
  if(!valid())return
  if(document.hidden||modal.open){aiTimer=setTimeout(run,240);return}
  AIRunner.think(kind,position,hint?2:rec.level,apply)
 }
 if(hint)run()
 else aiTimer=setTimeout(run,AIRunner.background?25:Math.max(50,animUntil-Date.now()+30))
}
function hintMove(){if(!bot())searchMove(true)}
function think(){searchMove(false)}
function clocks(){
 if(screen!=='game'||!$('#c0'))return
 for(let i=0;i<rec.clock.length;i++){
 if(overtime(i)){
 const balance=rec.seconds*1000-(rec.clock[i]-rec.time*60000)
 const value=rec.periods[i]+' × '+Math.ceil(balance/1000)+'秒',node=$('#c'+i);if(node.dataset.tick!==value){node.dataset.tick=value;node.textContent=value}
 continue
 }
 let secs=Math.floor(rec.clock[i]/1000);if(rec.time)secs=Math.max(0,rec.time*60-secs)
 const label=String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');const node=$('#c'+i);if(node.dataset.tick)delete node.dataset.tick;if(node.textContent!==label)node.textContent=label
 }
 syncMini()
}
function updateClock(){
 const now=Date.now(),dt=Math.min(1000,Math.max(0,now-tick));tick=now
 if(screen!=='game'||moving||three&&Model.waiting($('#table'))||replay||rec.result||current().counting||document.hidden||modal.open)return
 spend(dt);clocks()
}
setInterval(updateClock,250)
main.addEventListener('modelready',()=>{if(screen==='game')tick=Date.now()})
document.addEventListener('visibilitychange',()=>{tick=Date.now();if(document.hidden)archive.flush()})
window.addEventListener('pagehide',archive.flush)
function chime(delay=0,pitch=1,volume=1){
 if(!db.audio||!sound)return
 let t=sound.currentTime+delay/1000
 for(const [hz,gain,duration] of [[335,.087,.066],[829,.048,.095],[1760,.021,.15],[2670,.008,.075]]){
 let o=sound.createOscillator(),g=sound.createGain()
 o.connect(g);g.connect(sound.destination);o.frequency.value=hz*pitch
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain*volume,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 o.start(t);o.stop(t+duration+.01)
 }}
document.addEventListener('pointerdown',()=>{if(db.audio){try{sound??=new AudioContext();sound.resume()}catch{}}},{capture:true})
function motion(m,task){
 if(m.to<0)return
 const reduced=motionOff()
 if(reduced||three){
   const time=reduced?0:dropping?148:Math.abs(current().b[m.to])===2?316:Math.min(320,215+Math.hypot(m.from%8-m.to%8,(m.from>>3)-(m.to>>3))*24)
   if(task)waitForMotion(task,time)
   else chime(time,.9)
   return
 }
 const seq=task||(demonstration={})
 const done=()=>{if(task)land(task);else if(seq===demonstration){stopSequence(seq);demonstration=null}}
 const span=presentFlat(m,states[cursor-1],current(),seq,landing,done)
 waitForMotion(task,span)
}

// Share one presentation timeline between the live board and worked examples.
// The engine commits once. Intermediate values are private to this animation.
function stopSequence(seq){
 if(!seq)return
 seq.stopped=true
 clearTimeout(seq.timer)
 seq.events?.forEach(clearTimeout)
 seq.animations?.forEach(a=>a.cancel())
 seq.remove?.forEach(el=>el.remove())
 seq.finish?.()
}
function presentFlat(m,before,after,seq,origin,done){
 const table=$('#table'),surface=table.querySelector('.surface')
 const cell=i=>surface.querySelector('[data-pos="'+i+'"]'),piece=i=>cell(i)?.querySelector('.piece')
 const alive=()=>!seq?.stopped&&surface.isConnected
 const later=(ms,fn)=>{
   const timer=setTimeout(()=>{if(alive())fn()},ms)
   if(seq)(seq.events??=[]).push(timer)
 }
 const tone=(ms,pitch,vol=1)=>later(ms,()=>chime(0,pitch,vol))
 function animate(el,frames,ms,delay=0,easing='ease-out'){
   if(!el)return
   const a=el.animate(frames,{duration:ms,delay,easing,fill:'backwards'})
   if(seq)(seq.animations??=[]).push(a)
   return a
 }
 function finish(ms,a){
   if(a)a.finished.then(()=>{if(alive())done()},()=>{})
   else later(ms,done)
   return ms
 }
 const k=after.kind
 if(seq&&before&&(k==='kala'||k==='rev')){
   const staged={...after,b:before.b.slice()}
   const update=(position)=>{
     const renderer=flatBoards.get(table)
     if(!renderer||!surface.isConnected)return
     renderer.display(position)
     if(screen==='game')for(const [i,n] of document.querySelectorAll('.clock span').entries())
       n.textContent=statusPair(position,i?-1:1)
   }
   seq.finish=()=>update(after)
   if(k==='kala'){
     const step=Math.min(116,1250/m.path.length)
     staged.b[m.to]=0
     update(staged)
     m.path.forEach((pos,j)=>later(30+j*step,()=>{
       staged.b[pos]++
       update(staged)
       animate(cell(pos).querySelector('.seeds i:last-child'),[
         {translate:'-28% -135%',opacity:.25},{translate:'0 6%',offset:.76},{translate:'0 0'}],142)
       tone(94,1.15+j%4*.08,.48)
     }))
     return finish(185+(m.path.length-1)*step)
   }
   staged.b[m.to]=after.b[m.to];update(staged)
   animate(piece(m.to),[{transform:'translateY(-20%) scale(1.1)',opacity:.1},{transform:'none'}],152)
   tone(116,1.04)
   let end=160
   const waves=new Map()
   for(const pos of m.flips){
     const d=Math.max(Math.abs(pos%8-m.to%8),Math.abs((pos>>3)-(m.to>>3)))
     if(!waves.has(d))waves.set(d,[])
     waves.get(d).push(pos)
   }
   for(const [d,positions] of waves){
     const t=90+76*(d-1)
     end=Math.max(end,t+226)
     for(const pos of positions)animate(piece(pos),[{transform:'none'},{transform:'rotateY(90deg)'}],106,t,'ease-in')
     later(t+105,()=>{
       for(const i of positions)staged.b[i]=after.b[i]
       update(staged)
       for(const i of positions)animate(piece(i),[{transform:'rotateY(-90deg)'},{transform:'none'}],112)
       tone(98,1.13,.36)
     })
   }
   return finish(end)
 }
 const actor=piece(m.to)
 if(m.from>=0&&actor){
   const path=m.path||[m.from,m.to],hops=path.length-1
   const direct=origin&&origin.from===m.from&&origin.to===m.to
   const duration=direct?148:Math.min(1140,244*hops),step=duration/hops
   const target=cell(m.to),end=target.getBoundingClientRect()
   const frames=[]
   if(direct){
     frames.push({transform:'translate('+origin.dx+'px,'+origin.dy+'px) scale(1.055)'},{transform:'none'})
   }else{
     const points=path.map(i=>cell(i).getBoundingClientRect())
     const transform=(x,y,scale)=>'translate('+(x-end.x)+'px,'+(y-end.y)+'px) scale('+scale+')'
     points.forEach((p,j)=>{
       if(j){
         const a=points[j-1]
         frames.push({transform:transform((p.x+a.x)/2,(p.y+a.y)/2-end.width*(k==='star'?.34:.16),1.075),offset:(j-.5)/hops,easing:'cubic-bezier(.3,0,.57,1)'})
       }
       frames.push({transform:transform(p.x,p.y,1),offset:j/hops,easing:'cubic-bezier(.34,.22,.65,1)'})
     })
   }
   target.style.zIndex='3'
   if(seq)seq.finish=()=>{target.style.zIndex=''}
   for(let j=1;j<=hops;j++){
     if(!direct||j===hops)tone(step*j-12,.89+.034*(j-1),.86)
     if(j<hops)animate(cell(path[j]),[{filter:'brightness(1)'},{filter:'brightness(1.28)'},{filter:'brightness(1)'}],140,Math.max(0,j*step-55))
   }
   if(before){
     const victims=m.captures?.length?m.captures:before.b[m.to]&&m.from!==m.to?[m.to]:[]
     victims.forEach((i,j)=>{
       const v=document.createElement('span')
       v.innerHTML=token(k,before.b[i]);const el=v.firstChild
       if(!el)return
       el.classList.add('leaving');cell(i).append(el)
       if(seq)(seq.remove??=[]).push(el)
       animate(el,[{opacity:1,transform:'none'},{opacity:0,transform:'scale(.72)'}],Math.min(120,step*.48),step*(j+.42)).finished.then(()=>el.remove(),()=>el.remove())
     })
     if(k==='draught'&&Math.abs(before.b[m.from])===1&&Math.abs(after.b[m.to])===2){
       actor.textContent=''
       later(duration-4,()=>{actor.textContent='♛'})
     }
   }
   return finish(duration,animate(actor,frames,duration,0,direct?'cubic-bezier(.18,.75,.27,1)':'linear'))
 }
 tone(122,after.t===1?1.05:.94)
 return finish(180,animate(actor,[{transform:'translateY(-24%) scale(1.14)',opacity:.2},{transform:'translateY(2%) scale(.975)',offset:.76},{transform:'scale(1)'}],180))
}
// All worked examples use the live board. No lesson writes a match record.
function lessonPosition(q,to){
 const before={...q,kind,t:1}
 const m={from:q.from,to}
 if(kind==='go'||kind==='five'){
   const s=kind==='go'?GoPlus.init(q.w):Engine.init('five')
   return [m,Engine.play({...s,b:q.b},m)]
 }
 if(['kala','rev','draught'].includes(kind)){
   const s={...Extra.init(kind),b:q.b}
   const route=Extra.moves(s).find(r=>r.from===m.from&&r.to===to)
   if(route)return [route,Extra.play(s,route)]
 }
 if(kind==='star'&&Math.abs(to%q.w-q.from%q.w)>4)m.path=[q.from,q.from+4,to]
 const b=q.b.slice()
 b[to]=b[q.from];b[q.from]=0
 return [m,{...before,b,last:m,t:-1}]
}
function study(i){
 route('study')
 const list=lessons[kind],q=list[i],total=list.length
 let sel=-1,help=0,solved=false,complete=false,model=kind==='chess'&&db.crystalView!==false
 let position={...q,kind,t:1},demoMove
 const atEnd=i===total-1
 const next=()=>{if(atEnd){kind=keys[(keys.indexOf(kind)+1)%keys.length];study(0)}else study(i+1)}
 main.innerHTML=`<div class="arena"><header><button onclick="tab=1;home(true)">${ico('back')} 研习</button><h2>${names[kind]}</h2></header><div id="table"></div></div>
 <aside class="side lessonDesk"><div class="lessonNo"><b>${String(i+1).padStart(2,'0')}</b><small> / ${String(total).padStart(2,'0')}</small>
 <div>${list.map((l,j)=>`<button aria-label="${l.title}" aria-current="${j===i}" class="${db.done[kind+j]?'checked':''}" onclick="study(${j})"><i></i></button>`).join('')}</div></div>
 <h2>${q.title}</h2><div class="teach" aria-live="polite"><p>${q.intro}</p><p class="clue" hidden></p></div>
 <div class="lessonActions"><button class="tip">${ico('hint')} 查看提示</button><button class="advance">换一题 ${ico('forward')}</button></div></aside>`
 const table=$('#table'),tip=$('.lessonActions .tip'),clue=$('.clue')
 $('.advance').onclick=next
 function explain(){
   if(complete||!table.isConnected)return
   complete=true
   stopSequence(demonstration);demonstration=null
   const content=$('.teach')
   content.innerHTML=`<strong>解答正确</strong><p>${q.explain}</p>`
   $('.lessonNo [aria-current=true]').classList.add('checked')
   const actions=$('.lessonActions')
   const label=atEnd?'接着练 · '+names[keys[(keys.indexOf(kind)+1)%keys.length]]:'下一题'
   actions.innerHTML=`<button class="again">${ico('undo')} 再练一次</button><button class="advance">${label} ${ico('forward')}</button>`
   actions.querySelector('.advance').onclick=next
   actions.querySelector('.again').onclick=()=>study(i)
   if(!motionOff())content.animate([{opacity:.3,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:210,easing:'ease-out'})
 }
 function showClue(text){
   clue.hidden=false;clue.textContent=text
   if(!motionOff())clue.animate([{opacity:.3},{opacity:1}],{duration:150})
 }
 function answer(to,from,origin){
   if(solved||!table.isConnected)return
   if(from!=null)sel=from
   if(q.from>=0&&to===q.from){sel=to;render();return}
   if(sel!==q.from||!q.answers.includes(to)){
     showClue(q.from>=0&&sel!==q.from?'先点选要移动的棋子':q.hint);return
   }
   const before=position
   ;[demoMove,position]=lessonPosition(q,to)
   solved=true;db.done[kind+i]=true;persist();sel=-1
   tip.disabled=true;$('.advance').disabled=true
   const seq=demonstration={}
   render()
   if(motionOff()){chime();explain()}
   else if(model)seq.timer=setTimeout(explain,890)
   else presentFlat(demoMove,before,position,seq,origin,explain)
 }
 answer.landed=()=>{if(table.isConnected&&!complete){chime(0,.9);explain()}}
 answer.canDrag=from=>!solved&&from===q.from
 answer.legal=(from,to)=>answer.canDrag(from)&&q.answers.includes(to)
 answer.targets=from=>answer.canDrag(from)?q.answers:[]
 answer.routes=q.answers.map(to=>({from:q.from,to}))
 tip.onclick=()=>{
   if(solved)return
   help++
   showClue(q.hint)
   if(help===1)tip.innerHTML=ico('hint')+' 显示落点'
   else{sel=q.from;tip.disabled=true;render()}
 }
 function render(){
   const targets=help>=2&&!solved?q.answers:[]
   if(model){
     table.onFlat=()=>{model=false;render();if(solved)explain()}
     try{Model.show(table,position.b,false,answer,sel,targets,motionOff()?null:demoMove,position.last);return}
     catch{model=false;Model.stop()}
   }
   drawBoard(table,position,answer,sel,targets)
 }
 if(model)Model.view(54,-8,1)
 render()
}
mobile.addEventListener('change',()=>{if(screen==='home')home(!!$('.panel,.page'))})
document.onkeydown=e=>{
 if(modal.open||screen!=='game')return
 if(e.key==='Escape'){
   if($('.orbit:not([hidden])'))return openGear(false)
   if(replay&&!rec.result&&states.length===rec.moves.length+1)return backToPlay()
   if(selected>=0){selected=mark=-1;game()}else menu()
 }else if(replay&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
   e.preventDefault()
   seek(({ArrowLeft:cursor-1,ArrowRight:cursor+1,Home:0,End:states.length-1})[e.key])
 }
}
modal.addEventListener('close',()=>{tick=Date.now()})
main.addEventListener('modelerror',({target})=>{
 if(!target.isConnected)return
 if(screen==='home')target.classList.remove('studio')
 else if(screen==='game'){three=false;toast('立体视图不可用，已切回俯视');game()}
 else if(screen==='study'&&target.onFlat)target.onFlat()
 else target.innerText='当前设备无法打开 3D 视图'
})
document.body.classList.toggle('still',!!db.still);document.body.classList.toggle('bold',!!db.bold)
useType(faces.indexOf(db.faceStyle),false)
home()
