;(async()=>{
try{
 const wait=t=>new Promise(r=>setTimeout(r,t)),frame=()=>new Promise(requestAnimationFrame)
 const out={}
 const stats=x=>{x.sort((a,b)=>a-b);return [x[x.length>>1],x[Math.ceil(x.length*.95)-1],x.at(-1),x.filter(t=>t>25).length]}
 db.audio=false
 for(const k of ['go','xq','chess']){
 kind=k;db.still=false;db.numbers=true;start({...pref(),mode:1})
 await wait(480)
 const sync=[],gap=[],sequence={go:[60,300,72,288,180,181,199,161,100,260,200,220,120,177,102,88,127,244,67,235],chess:[[52,36],[12,28],[62,45],[1,18],[61,34],[6,21],[60,62]],xq:[]}
 let n=k==='go'?20:k==='xq'?16:7
 for(let j=0;j<n;j++){
  const pair=k==='xq'?legalMoves(current())[0]:null
  const m=k==='go'?{from:-1,to:sequence.go[j]}:k==='xq'?pair:legalMoves(current()).find(m=>m.from===sequence.chess[j][0]&&m.to===sequence.chess[j][1])
  const t=await frame(),begin=performance.now()
  commit(m)
  sync.push(performance.now()-begin)
  let last=t
  do{const now=await frame();gap.push(now-last);last=now}while(last-t<(k==='chess'?420:k==='go'?80:100))
 }
 out[k]={sync:stats(sync),gap:stats(gap),cursor}
 await wait(450)
 }
 for(const k of ['go','xq','chess','five','rev','draught','star','kala']){
 kind=k;start({...pref(),mode:1});await wait(230)
 const t=await frame(),b=performance.now()
 hintMove()
 const cost=performance.now()-b
 let last=t,max=0
 for(let i=0;i<120&&mark<0||i<3;i++){const now=await frame();max=Math.max(max,now-last);last=now}
 out['hint'+k]=[cost,max,mark>=0]
 }
 out.worker=window.AIRunner?.background||'n/a'
 window.report=JSON.stringify(out)
}catch(e){window.report=String(e)+e.stack}
})()
void 0
