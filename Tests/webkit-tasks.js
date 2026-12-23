// Execute in an isolated, nonpersistent WebKit view loaded from Web/index.html.
// This test creates synthetic records and exercises the storage lifecycle.
;(async()=>{
 const errors=[],ok=[]
 const wait=t=>new Promise(r=>setTimeout(r,t))
 const check=(x,msg)=>{if(!x)throw Error(msg)}
 const until=async(predicate,timeout=3600)=>{
   const end=performance.now()+timeout
   while(!predicate()){if(performance.now()>end)throw Error('timeout '+predicate);await wait(15)}
 }
 window.addEventListener('error',e=>errors.push(e.message))
 window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
 try{
  db.audio=false;db.still=false;kind='chess'
  start({...pref(),mode:1,time:5})
  await until(()=>$('#table canvas')&&!Model.waiting($('#table')))
  await wait(220)
  check(Model.background,'geometry worker')
  setFinish(2);setFinish(1);setFinish(0)
  pick(52);pick(36)
  const next=legalMoves(current())[0].from
  // Sample the live move before yielding. With a software GPU a fixed sleep
  // can resume after landing. Advance the clock input, never the animation.
  check(moving&&cursor===1,'missing flight after e4')
  tick-=70
  updateClock()
  pick(next)
  check(moving.choice===next,'early selection was not queued')
  check(rec.clock[1]===0,'opponent charged during flight: '+rec.clock[1])
  await until(()=>!moving)
  check(selected===next&&cursor===1,'preselect must not play')
  await until(()=>rec.clock[1]>0)
  await wait(670)
  check(three&&chessFinish()===0&&selected===next&&cursor===1&&rec.clock[1]>0,'late swap clobbered board')
  ok.push('swap + move + preselect')
  Model.turnView('reset');await wait(430)
  Model.turnView('flip');await wait(164);Model.turnView('flip')
  // The starting yaw is already -8. Wait for the final save, not that stale value.
  db.yaw=null
  await until(()=>db.yaw!==null&&Math.abs(db.yaw+8)<.05,6500)
  ok.push('camera')
  kind='star';start({...pref(),mode:1,time:10});db.still=true
  let jump
  for(let i=0;i<30;i++){
    const m=legalMoves(current()).slice().sort((a,b)=>b.path.length-a.path.length)[0]
    if(m.path.length>=4){jump=m;break}
    commit(m)
  }
  check(jump,'no jumps')
  db.still=false
  pick(jump.from);pick(jump.to)
  const turn=current().t===1?0:1,before=rec.clock[turn],candidate=legalMoves(current())[0].from
  check(moving,'missing jump animation')
  tick-=380
  updateClock()
  pick(candidate)
  check(moving.choice===candidate&&rec.clock[turn]===before,'selection or clock during jump')
  await until(()=>!moving)
  check(selected===candidate,'lost next player selection')
  ok.push('triple jump')
  home(true);db.crystalView=false
  const records=[]
  for(const k of keys){
    kind=k
    let state=k==='go'?GoPlus.init(19,4,.5):engine().init(k,19)
    const moves=[],expected=[state]
    let seed=309
    for(let j=0;j<(k==='go'?100:36)&&!state.result;j++){
      let choices=engine().moves(state)
      const move=k==='go'&&[12,13].includes(j)?{from:-1,to:-1}:choices[(seed=Math.imul(seed,1664525)+1013904223>>>0)%choices.length]
      moves.push(move);state=engine().play(state,move);expected.push(state)
      if(state.counting)state={...state,counting:false,passes:0}
    }
    const book={kind:k,id:200+records.length,mode:1,user:1,size:19,level:1,handicap:4,komi:.5,periods:[3,3],clock:[0,0],moves,result:''}
    db.books.push(book);records.push(book)
    const got=await new Promise(r=>AIRunner.restore(book,r))
    check(!got.broken&&moves.length>=12,'failed '+k)
    check(JSON.stringify(got.states)===JSON.stringify(expected),'wrong state '+k)
    ok.push(k+' '+moves.length)
  }
  check(AIRunner.background,'engine worker')
  const bad={...records[0],moves:[...records[0].moves,{from:-1,to:10000}]}
  const broken=await new Promise(r=>AIRunner.restore(bad,r))
  check(broken.broken&&broken.states.length===bad.moves.length,'bad record not truncated')
  restore(records[0].id);restore(records[1].id);home(true);await wait(240)
  check(screen==='home'&&!main.hasAttribute('aria-busy'),'stale history')
  restore(records[0].id);await until(()=>screen==='game'&&cursor===records[0].moves.length)
  check(kind==='go'&&current().history.length>1,'lost history')
  ok.push('history cancellation, invalid move, resume')
  kind='five';start({...pref(),mode:1});db.still=true
  for(let j=0;j<20;j++)db.books.push({...records[0],id:900+j})
  for(let i=0;i<9;i++)commit({from:-1,to:i})
  persist();await wait(1)
  undo(true);undo(true);persist()
  await until(()=>JSON.parse(localStorage.yj2data).books[0].moves.length===7)
  check(archive.background,'no archive worker')
  const previous=rec
  kind='rev';start({...pref(),mode:1})
  commit(legalMoves(current())[0])
  await wait(1)
  window.dispatchEvent(new Event('pagehide'))
  await wait(130)
  const saved=JSON.parse(localStorage.yj2data)
  check(saved.books.length===db.books.length&&saved.books[0].moves.length===1&&
    saved.books[1].id===previous.id&&saved.books[1].moves.length===7,'stale save')
  ok.push('autosave, undo, flush')
  for(const k of keys){
    kind=k;start({...pref(),mode:0,level:2,side:1})
    await until(()=>cursor>0)
    check(cursor===1&&current().last,k+' AI')
  }
  ok.push('AI x 8')
  // Simulate a restricted embedded browser without Blob workers.
  const RealWorker=Worker
  window.Worker=class{constructor(){throw Error('worker unavailable')}}
  archive.flush();persist();await wait(80)
  check(!archive.background&&JSON.parse(localStorage.yj2data).books[0].id===rec.id,'save fallback')
  AIRunner.think('chess',Western.init(),2,()=>errors.push('stale AI'))
  AIRunner.cancel()
  const result=await new Promise(r=>AIRunner.restore(records[0],r))
  check(!AIRunner.background&&result.states.length===101,'replay fallback')
  window.Worker=RealWorker
  ok.push('restricted mode')
 }catch(e){errors.push(e.message+' '+e.stack)}
 window.report=JSON.stringify({ok,errors})
})()
void 0
