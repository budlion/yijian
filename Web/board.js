const pieceName=(k,v)=>k==='xq'?(v>0?' 帅仕相马车炮兵':' 将士象馬車砲卒')[Math.abs(v)]:k==='chess'?' 兵马象车后王'[Math.abs(v)]:''
function token(k,v){
 if(k==='kala'){
   // Give small groups distinct silhouettes and keep each count readable.
   const seeds=Array.from({length:Math.min(v,20)},(_,i)=>{
     const angle=v<=6?i*2*Math.PI/v-.56:i*2.4
     const radius=v<=1?0:v<=6?Math.max(12,12/Math.sin(Math.PI/v)):Math.sqrt(i+.3)*8.1
     return '<i style="--i:'+i+';left:'+(50+Math.cos(angle)*radius)+'%;top:'+(50+Math.sin(angle)*radius)+'%"></i>'
   })
   return '<span class="seeds">'+seeds.join('')+'</span><b>'+v+'</b>'
 }
 if(!v)return ''
 const side=v>0?'plus':'minus'
 return '<span class="piece '+k+' '+side+'"'+(k==='star'?' data-marble="'+v+'"':'')+'>'+(k==='chess'?' ♟♞♝♜♛♚'[Math.abs(v)]:k==='draught'&&Math.abs(v)===2?'♛':pieceName(k,v))+'</span>'
}
// One observer and one set of hit targets per mounted board. The game and
// study views share this renderer, but provide their own current callbacks.
const flatBoards=new WeakMap()
function drawBoard(el,s,pick,sel=-1,targets=[],flip=false,dead=[],mark=-1){
 const {w,h,b,kind:k}=s, star=k==='star',sq=['chess','draught','rev'].includes(k),xq=k==='xq', ax=star?.5:1,ay=star?Math.sqrt(3)/2:1,
 W=(w-1)*ax+1.28,H=(h-1)*ay+1.28,dx=.64
 const key=[k,w,h,!!flip,s.players||2].join('/')
 const prev=flatBoards.get(el)
 if(prev?.key===key&&prev.surface.parentNode===el){
  prev.update(s,pick,sel,targets,dead,mark)
  return
 }
 prev?.dispose()
 const base=[],dots=[],nodes=[],flags=[],values=[]
 const stars=w===9?[2,6]:w===13?[3,9]:[3,9,15]
 const label=(i,v)=>(i%w+1)+'列'+(Math.floor(i/w)+1)+'行 '+(v?(star?Engine.starColors[v]+'方':v>0?'先手':'后手')+pieceName(k,v):'空位')
 const content=(i,v)=>token(k,v)+(dots[i]&&!v?'<small></small>':'')
 let lines='',cells=''
 const line=(x,y,X,Y)=>lines+='<path d="M'+(x+dx)+' '+(y+dx)+'L'+(X+dx)+' '+(Y+dx)+'"/>'
 if(!sq&&!star&&k!=='kala'){
  for(let j=0;j<h;j++)line(0,j,w-1,j)
  for(let j=0;j<w;j++)if(xq&&j&&j<w-1){line(j,0,j,4);line(j,5,j,9)}else line(j,0,j,h-1)
  if(xq)for(const j of [0,7]){line(3,j,5,j+2);line(5,j,3,j+2)}
 }
 if(xq){
  for(const y of [2,3,6,7])for(const x of y===2||y===7?[1,7]:[0,2,4,6,8]){
   for(const u of [-1,1])for(const v of [-1,1])if(x+u>=0&&x+u<w){
    line(x+u*.07,y+v*.18,x+u*.07,y+v*.07)
    line(x+u*.07,y+v*.07,x+u*.18,y+v*.07)
   }
  }
 }
 for(let i=0;i<b.length;i++){
   if(b[i]===null)continue
   const j=flip?b.length-1-i:i,x=j%w,y=Math.floor(j/w),v=b[i]
   const store=k==='kala'&&(i===0||i===15)
   dots[i]=k==='five'&&((x===3||x===w-4)&&(y===3||y===h-4)||x===y&&x===(w-1)/2)||k==='go'&&(stars.includes(x)&&stars.includes(y)||x===y&&x===(w-1)/2)
   base[i]='cell '+(sq?(x+y)%2?'dark':'light':xq?'':'well')+(store?' store':'')
   if(star&&s.players>2){
     const camp=Engine.starCamp(i)
     if(camp)base[i]+=' camp'+camp
   }
   flags[i]=0;values[i]=v
   cells+='<button data-pos="'+i+'" aria-label="'+label(i,v)+'" style="width:'+100/W+'%;left:'+100*(x*ax+dx)/W+'%;top:'+100*((store?.5:y)*ay+dx)/H+'%" class="'+base[i]+'">'+content(i,v)+'</button>'
 }
 el.innerHTML='<div class="surface '+k+'" style="--ratio:'+W/H+';--cols:'+W+'"><svg aria-hidden="true" viewBox="0 0 '+W+' '+H+'" stroke="currentColor" stroke-width="'+(w>=15?.024:.017)+'">'+lines+'</svg>'+(xq?'<div class="river">楚 河　　　 汉 界</div>':'')+cells+'</div>'
 const surface=el.firstElementChild
 for(const node of surface.querySelectorAll('.cell'))nodes[+node.dataset.pos]=node
 let down=null,delay,lens,hover,finger,carry,raf=0,point,state=s,choose=pick
 let raised=-1,gesture,returning
 function cancelTouch(){clear(true)}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const quiet=()=>db.still||reduced.matches
 function fit(){
  if(!surface.isConnected){obs.disconnect();return}
  const width=Math.min(el.clientWidth,el.clientHeight*W/H)+'px'
  if(width!==surface.style.width)surface.style.width=width
 }
 const obs=new ResizeObserver(fit)
 function update(next,callback,selected,hints,marked,hint){
  if(finger)clear(false)
  state=next;choose=callback
  if(star&&next.players>2)surface.dataset.turn=next.t
  const allowed=hints.length?new Set(hints):null,removed=marked.length?new Set(marked):null
  // motion() raises a moving piece temporarily. Do not carry the stacking
  // order or its animations into a subsequent turn or undo.
  if(raised>=0&&nodes[raised])nodes[raised].style.zIndex=''
  raised=next.last?.to??-1
  for(let i=0;i<nodes.length;i++){
   const node=nodes[i]
   if(!node)continue
   const v=next.b[i]
   if(v!==values[i]){
    const html=content(i,v)
    if(k==='go'){
     // Move numbers and territory markers belong to annotate().
     node.querySelector('.piece,small')?.remove()
     if(html)node.insertAdjacentHTML('afterbegin',html)
    }else node.innerHTML=html
    node.setAttribute('aria-label',label(i,v))
    values[i]=v
   }
   const mask=(i===selected?1:0)|(i===raised?2:0)|(removed?.has(i)?4:0)|(i===hint||allowed?.has(i)?8:0)
   if(flags[i]===mask)continue
   flags[i]=mask
   node.className=base[i]+(mask&1?' chosen':'')+(mask&2?' last':'')+(mask&4?' dead':'')+(mask&8?' target':'')
  }
 }
 function dispose(){clear(false);returning?.cancel();obs.disconnect()}
 flatBoards.set(el,{key,surface,update,dispose,fit,display:next=>update(next,choose,-1,[],[], -1)})
 update(s,pick,sel,targets,dead,mark)
 fit();obs.observe(el)

 // The lens shows a 60px source region. Only copy the cells actually
 // intersecting this region instead of cloning the full 19x19 board.
 function magnify(t){
  if(!t||!surface.isConnected||down==null)return
  const box=t.getBoundingClientRect(),frame=surface.getBoundingClientRect()
  const x=box.left+box.width/2,y=box.top+box.height/2
  if(!lens){
   lens=document.createElement('div');lens.className='lens';lens.setAttribute('aria-hidden','true')
   const clone=surface.cloneNode(false);clone.inert=true
   clone.append(surface.firstElementChild.cloneNode(true))
   lens.append(clone);el.append(lens)
  }
  const clone=lens.firstChild
  const j=flip?nodes.length-1-(+t.dataset.pos):+t.dataset.pos
  const cx=j%w,cy=Math.floor(j/w),r=Math.ceil(32/box.width)+1
  const area=document.createDocumentFragment()
  for(let row=Math.max(0,cy-r);row<=Math.min(h-1,cy+r);row++)
   for(let col=Math.max(0,cx-r);col<=Math.min(w-1,cx+r);col++){
    const n=row*w+col
    area.append(nodes[flip?nodes.length-1-n:n].cloneNode(true))
   }
  clone.replaceChildren(clone.firstElementChild,area)
  lens.style.left=Math.max(4,Math.min(innerWidth-124,x-60))+'px'
  lens.style.top=(y<150?y+40:y-148)+'px'
  clone.style.transform='translate('+(58-2*(x-frame.x))+'px,'+(58-2*(y-frame.y))+'px) scale(2)'
 }
 const hit=e=>{
  const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pos]')
  return t?.parentNode===surface?t:null
 }
 const movable=['chess','xq','star','draught'].includes(k)
 function follow(){
  raf=0
  if(!finger||!point||!surface.isConnected)return
  // Read the hit and any lens geometry before this frame's style writes.
  const t=hit(point)
  if(t!==hover){
   if(lens)magnify(t)
   hover?.classList.remove('hover');t?.classList.add('hover');hover=t
   if(carry){
    for(const i of carry.path)nodes[i].classList.remove('via')
    carry.path=carry.available.get(Number(t?.dataset.pos))?.path?.slice(1,-1)||[]
    for(const i of carry.path)nodes[i].classList.add('via')
   }
  }
  if(carry)carry.el.style.transform='translate3d('+carry.x+'px,'+carry.y+'px,0) scale(1.055)'
 }
 surface.onpointerdown=e=>{
  const t=e.target.closest('[data-pos]')
  if(down!=null){if(finger.id!==e.pointerId)clear(true);return}
  if(!t||e.button!==0||e.isPrimary===false&&e.pointerType==='touch')return
  gesture=new AbortController()
  window.addEventListener('blur',cancelTouch,{signal:gesture.signal})
  window.addEventListener('pointerdown',ev=>{if(finger&&ev.pointerId!==finger.id)clear(true)},{capture:true,signal:gesture.signal})
  if(returning?.playState==='running')returning.cancel()
  down=+t.dataset.pos;hover=t;finger={x:e.clientX,y:e.clientY,t,id:e.pointerId}
  if(k==='go'||k==='five')delay=setTimeout(()=>magnify(hover),e.pointerType==='touch'?125:260)
  t.setPointerCapture(e.pointerId)
 }
 surface.onpointermove=e=>{
  if(down===null||e.pointerId!==finger.id)return
  const x=e.clientX-finger.x,y=e.clientY-finger.y
  const canTake=screen==='game'?!replay&&!bot()&&!rec.result&&!moving&&(k==='star'?state.b[down]===state.t:state.b[down]*state.t>0):choose.canDrag?.(down)
  if(!carry&&movable&&canTake&&Math.hypot(x,y)>3){
    const el=finger.t.querySelector('.piece')
    const moves=screen==='game'?legalMoves(state):choose.routes||[]
    const available=new Map(moves.filter(m=>m.from===down).map(m=>[m.to,m]))
    if(el&&available.size){
     carry={el,x,y,available,path:[]};finger.t.classList.add('carrying')
     for(const i of available.keys())nodes[i].classList.add('available','target')
    }
  }
  if(carry){carry.x=x;carry.y=y}
  point=e
  if(!raf)raf=requestAnimationFrame(follow)
 }
 function clear(restore){
  gesture?.abort();gesture=null
  clearTimeout(delay);cancelAnimationFrame(raf);raf=0;lens?.remove();lens=null
  hover?.classList.remove('hover')
  if(carry){
   const {el}=carry
   const start=el.style.transform
   el.style.transform='';finger.t.classList.remove('carrying')
   if(restore&&start&&!quiet())returning=el.animate([{transform:start},{transform:'translate(0,0)'}],{duration:184,easing:'cubic-bezier(.17,.74,.27,1)'})
   for(const n of carry.available.keys()){
    nodes[n].classList.remove('available')
    if(!(flags[n]&8))nodes[n].classList.remove('target')
   }
   for(const n of carry.path)nodes[n].classList.remove('via')
  }
  down=carry=finger=point=hover=null
 }
 surface.onpointercancel=surface.onlostpointercapture=e=>{if(finger?.id===e.pointerId)clear(true)}
 surface.onpointerup=e=>{
   if(!finger||e.pointerId!==finger.id)return
   const t=hit(e),start=down,end=t?+t.dataset.pos:-1
   if(carry){
     if(!t||!carry.available.has(end)){clear(true);if(t&&start!==end)missAt(e);return}
     const a=finger.t.getBoundingClientRect(),b=t.getBoundingClientRect()
     const origin={from:start,to:end,dx:a.left-b.left+e.clientX-finger.x,dy:a.top-b.top+e.clientY-finger.y}
     clear(false);choose(end,start,origin);return
   }
   clear(false)
   if(t)choose(end,start!==end&&state.b[start]?start:null)
 }
 surface.onclick=e=>{const t=e.target.closest('[data-pos]');if(e.detail===0&&t)choose(+t.dataset.pos,null)}
 surface.onkeydown=e=>{
  const n=+e.target.dataset.pos
  let inc={ArrowUp:-w,ArrowDown:w,ArrowLeft:-1,ArrowRight:1}[e.key]
  if(!inc||screen==='game'&&replay)return
  e.preventDefault()
  inc*=flip?-1:1
  if(star&&Math.abs(inc)>1){
   const row=n+inc
   const next=[row-1,row+1].find(i=>Math.floor(i/w)===Math.floor(row/w)&&nodes[i])
   nodes[next]?.focus()
  }else{
   if(Math.abs(inc)===1){
    if(star)inc*=2
    if(Math.floor(n/w)!==Math.floor((n+inc)/w))return
   }
   nodes[n+inc]?.focus()
  }
 }
}
