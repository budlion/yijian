document.addEventListener('keydown',e=>{if(e.key==='Tab')document.body.classList.add('keyboard')},true)
document.addEventListener('pointerdown',()=>document.body.classList.remove('keyboard'),true)
function defaultKomi(n,h){return h?.5:({9:5.5,13:6.5,19:7.5})[n]}
function goSetup(){
 const p=pref()
 const menu=(id,arr,value)=>`<select id="${id}">${arr.map(([v,t])=>`<option value="${v}" ${value===v?'selected':''}>${t}</option>`).join('')}</select>`
 show('围棋设置',`<div class="go-settings">
 <label>棋盘${menu('boardSize',[19,13,9].map(n=>[n,n+' 路']),p.size)}</label>
 <label>让子${menu('handicap',[0,2,3,4,5,6,7,8,9].map(n=>[n,n?'让 '+n+' 子 · 白先':'分先 · 黑先']),p.handicap||0)}</label>
 <label>黑贴目<input id="komi" type="number" min="-99" max="99" step="0.5" value="${p.komi??defaultKomi(p.size,p.handicap)}"></label>
 <label>每方用时${menu('minutes',[0,5,15,30,60,90].map(n=>[n,n?n+' 分钟':'不限时']),p.time)}</label>
 <label>读秒${menu('seconds',[[0,'不读秒'],[10,'3 次 × 10 秒'],[30,'3 次 × 30 秒'],[60,'3 次 × 60 秒']],p.seconds||0)}</label>
 <p class="meta">让子局由黑方预置棋子，白方先走。更改路数或让子会重置贴目。每次读秒内落子可保留该次读秒。</p>
 <button class="apply" onclick="applyGo()">保存设置</button></div>`)
 const reset=()=>$('#komi').value=defaultKomi(+$('#boardSize').value,+$('#handicap').value)
 $('#boardSize').onchange=$('#handicap').onchange=reset
 $('#minutes').onchange=()=>{if(+$('#minutes').value===0)$('#seconds').value=0}
 $('#seconds').onchange=()=>{if(+$('#seconds').value&&!+$('#minutes').value)$('#minutes').value=15}
}
function applyGo(){
 const n=$('#komi')
 if(!n.value||!n.reportValidity())return
 Object.assign(pref(),{size:+$('#boardSize').value,komi:+n.value,handicap:+$('#handicap').value,time:+$('#minutes').value,seconds:+$('#seconds').value})
 persist();modal.close();$('.options').innerHTML=goOptions(pref())
}
function goOptions(p){
 return `<button class="choice" onclick="goSetup()">${shelfIcon('grid')}<span>${p.size} 路 · ${p.handicap?'让'+p.handicap+'子':'分先'}</span>${shelfIcon('down')}</button>
 ${p.mode?'':optionField('side',[0,1,2],['执黑','执白','随机'])}
 <button class="choice" onclick="goSetup()">${shelfIcon('time')}<span>${p.time?p.time+' 分'+(p.seconds?' + '+p.seconds+' 秒':''):'不限时'}</span>${shelfIcon('down')}</button>`
}
function notation(i,w){return i<0?'停一手':'ABCDEFGHJKLMNOPQRST'[i%w]+(w-Math.floor(i/w))}
function goStats(s){
 const a=s.counting?GoPlus.area(s,dead):null
 return `<section class="go-stats"><div><b>${s.w} 路　${s.handicap?'让 '+s.handicap+' 子':'分先'}</b><b>黑贴 ${s.komi} 目</b></div>
 <div><span>黑提 ${s.captures[1]} 子</span><span>白提 ${s.captures[-1]} 子</span></div>
 ${a?`<div>黑　${a.blackStones} 子 + ${a.black-a.blackStones} 空</div><div>白　${a.whiteStones} 子 + ${a.white-a.whiteStones} 空</div><div>公气及未归属　${a.neutral}</div>`:
 `<div>${s.last?'上一手　'+notation(s.last.to,s.w):'按住可放大落点'}<span>${rec.seconds?'读秒 3 × '+rec.seconds+' 秒':''}</span></div>`}</section>`
}
const goLabels=new WeakMap()
function annotate(s,flip){
 const table=$('.surface')
 let cache=goLabels.get(table)
 if(!cache){
  cache={cells:table.querySelectorAll('.cell'),labels:new Map()}
  goLabels.set(table,cache)
 }
 const wanted=new Map()
 if(s.counting){
  GoPlus.area(s,dead).owner.forEach((v,i)=>{
   if(v&&(!s.b[i]||dead.includes(i)))wanted.set(i,v<0?'white':'black')
  })
 }else if(db.numbers){
  for(let i=cursor-1;i>=0;i--){
   const n=rec.moves[i].to
   if(n>=0&&s.b[n]&&!wanted.has(n))wanted.set(n,i+1)
  }
 }
 for(const [i,item] of cache.labels)if(wanted.get(i)!==item.value){
  item.node.remove();cache.labels.delete(i)
 }
 for(const [i,value] of wanted)if(!cache.labels.has(i)){
  const number=typeof value==='number',node=document.createElement(number?'b':'i')
  node.className=number?'moveNo':'ownership '+value
  if(number)node.textContent=value
  cache.cells[i].append(node)
  cache.labels.set(i,{value,node})
 }
 const coords=db.coords!==false
 if(cache.coords===coords)return
 cache.coords=coords
 if(!coords){table.querySelectorAll('.axis').forEach(v=>v.remove());return}
 let axes=''
 for(let i=0;i<s.w;i++){
  const j=flip?s.w-1-i:i,at=(i+.64)*100/(s.w+.28)+'%'
  axes+=`<span class="axis col" style="left:${at}">${'ABCDEFGHJKLMNOPQRST'[j]}</span><span class="axis rank" style="top:${at}">${s.w-j}</span>`
 }
 table.insertAdjacentHTML('beforeend',axes)
}
function confirmScore(){
 show(rec.mode?'双方确认结果':'确认终局',`<p>${Engine.score(current(),dead)}</p><p>已标记 ${dead.length} 枚死子，按子空合计计分，提子不另加分。对死活有争议时可继续落子。</p>`+line('同意并结束','finish(Engine.score(current(),dead))')+line('继续标记','')+line('恢复落子','resumeGo()'))
}
function goMenu(){
 return line(db.coords===false?'显示坐标':'隐藏坐标','db.coords=db.coords===false;persist();game()')+
 line(db.numbers?'隐藏手数':'显示手数','db.numbers=!db.numbers;persist();game()')+line('查看 SGF 棋谱','sgf()')
}
function sgf(){
 const base=states[0],abc='abcdefghijklmnopqrs'
 const pt=i=>'['+(i<0?'':abc[i%base.w]+abc[Math.floor(i/base.w)])+']'
 let text='(;GM[1]FF[4]CA[UTF-8]RU[Chinese]SZ['+base.w+']KM['+base.komi+']'
 if(base.handicap)text+='HA['+base.handicap+']AB'+base.b.map((v,i)=>v?pt(i):'').join('')+'PL[W]'
 rec.moves.forEach((m,i)=>text+=';'+(states[i].t===1?'B':'W')+pt(m.to))
 show('SGF 棋谱','<p>含开局设置和整局落子，可复制到棋谱软件。</p><textarea readonly aria-label="SGF"></textarea>'+line('复制棋谱','copyRecord()'))
 $('textarea').value=text+')'
}
function copyRecord(){
 modal.showModal();const area=$('textarea');area.focus();area.select()
 if(document.execCommand('copy')){modal.close();toast('已复制棋谱')}
}
function overtime(i){
 return kind==='go'&&rec.time>0&&rec.seconds>0&&rec.clock[i]>=rec.time*60000
}
function spend(dt){
 const i=clockIndex(current())
 rec.clock[i]+=dt
 if(!rec.time||rec.clock[i]<rec.time*60000)return
 if(overtime(i)){
 const per=rec.seconds*1000
 while(rec.clock[i]>=rec.time*60000+per){
 rec.clock[i]-=per;rec.periods[i]--
 if(!rec.periods[i])break
 }
 if(rec.periods[i]>0)return
 }
 finish(sideName(current().t)+'超时')
}

