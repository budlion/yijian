const Western=(()=>{
 const idx=s=>s.charCodeAt(0)-97+(8-Number(s[1]))*8, pieces=' pnbrqk', {Chess}=ChessLib
 function state(c,log,last=null){
  let result=c.isCheckmate()?(c.turn()==='w'?'黑':'白')+'方将死对手':c.isStalemate()?'逼和':c.isInsufficientMaterial()?'子力不足 · 和棋':c.isDrawByFiftyMoves()?'五十回合 · 和棋':''
  const fen=c.fen(), key=fen.split(' ').slice(0,4).join(' ')
  if(log.filter(x=>x===key).length>=2) result='三次重复 · 和棋'
  return {kind:'chess',w:8,h:8,b:c.board().flat().map(p=>p?pieces.indexOf(p.type)*(p.color==='w'?1:-1):0),fen,t:c.turn()==='w'?1:-1,log:[...log,key],result,last,check:c.inCheck()}
 }
 function move(m){return {from:idx(m.from),to:idx(m.to),promotion:m.promotion,san:m.san}}
 function ai(s,l){
  const c=new Chess(s.fen), all=c.moves({verbose:true})
  if(!l)return move(all[Math.floor(Math.random()*all.length)])
  let best=-Infinity,out
  const val={p:1,n:3.1,b:3.2,r:5,q:9,k:0}
  function value(m){return (val[m.captured]||0)+(val[m.promotion]||0)+(m.san.includes('#')?1e4:m.san.includes('+')?.4:0)}
  for(const m of all){
    let x=value(m)+Math.random()*.13+(m.to.match(/[de][45]/)?.3:0)+(m.san.startsWith('O')?.6:0)
    if(l===2){
      c.move(m.san)
      let replies=c.moves({verbose:true})
      x-=Math.max(0,...replies.map(value))*.95+replies.length*.005
      c.undo()
    }
    if(x>best){best=x;out=m}
  }
  return move(out)
 }
 return {init:()=>state(new Chess(),[]),moves:s=>new Chess(s.fen).moves({verbose:true}).map(move),play(s,m){const c=new Chess(s.fen);c.move(m.san);return state(c,s.log,m)},ai}
})()
