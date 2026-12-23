// Three board games with the same immutable turn interface as Engine.
(function(){
  'use strict'
  const row=i=>i>>3, col=i=>i&7, inside=(x,y)=>x>=0&&x<8&&y>=0&&y<8
  const position=(b,t)=>b.map(p=>String.fromCharCode(p+67)).join('')+t
  const pick=a=>a[Math.floor(Math.random()*a.length)]
  function init(kind){
    const b=Array(kind==='kala'?16:64).fill(0)
    const s={kind,w:8,h:b.length/8,b,t:1,last:null,result:'',ply:0}
    if(kind==='rev'){
      b[27]=b[36]=-1
      b[28]=b[35]=1
      s.passed=0
    }else if(kind==='kala'){
      b[7]=b[8]=null
      for(let i=1;i<=6;i++)b[i]=b[i+8]=4
      s.again=false
    }else if(kind==='draught'){
      for(let i=0;i<64;i++)if((row(i)+col(i))%2)b[i]=row(i)<3?-1:row(i)>=5?1:0
      s.history=[position(b,1)]
      s.quiet=0
    }else throw new Error('Unknown game')
    return s
  }
  function result(a,b,first,second){
    return (a===b?'和棋':(a>b?first:second)+'胜')+' · '+first+' '+a+'，'+second+' '+b
  }

  // Reversi. A legal move flips at least one uninterrupted line.
  function mobility(b,t,onlyOne=false){
    let count=0
    scan:for(let i=0;i<64;i++)if(!b[i]){
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(dx||dy){
        let x=col(i)+dx,y=row(i)+dy
        if(!inside(x,y)||b[8*y+x]!==-t)continue
        do{x+=dx;y+=dy}while(inside(x,y)&&b[8*y+x]===-t)
        if(inside(x,y)&&b[8*y+x]===t){
          if(onlyOne)return 1
          count++
          continue scan
        }
      }
    }
    return count
  }
  function revMoves(b,t){
    const out=[]
    for(let i=0;i<64;i++)if(!b[i]){
      const flips=[]
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(dx||dy){
        let x=col(i)+dx,y=row(i)+dy
        const start=flips.length
        while(inside(x,y)&&b[y*8+x]===-t){
          flips.push(y*8+x)
          x+=dx;y+=dy
        }
        if(!inside(x,y)||b[y*8+x]!==t)flips.length=start
      }
      if(flips.length)out.push({from:-1,to:i,flips})
    }
    return out
  }
  function revNext(s,m){
    const b=s.b.slice(),t=s.t
    b[m.to]=t
    for(const i of m.flips)b[i]=t
    const p={...s,b,last:m,t:-t,passed:0,ply:s.ply+1}
    if(!mobility(b,-t,true)){
      if(mobility(b,t,true)){p.t=t;p.passed=-t}
      else p.result=result(b.filter(v=>v===1).length,b.filter(v=>v===-1).length,'黑','白')
    }
    return p
  }

  // Kalah. The lower row moves right, upper row moves left.
  const ring=[9,10,11,12,13,14,15,6,5,4,3,2,1,0]
  const pits=t=>t===1?[9,10,11,12,13,14]:[1,2,3,4,5,6]
  const store=t=>t===1?15:0
  function kalaMoves(b,t){
    const out=[]
    for(const i of pits(t))if(b[i]){
      let k=ring.indexOf(i)
      const path=[]
      while(path.length<b[i]){
        k=(k+1)%14
        if(ring[k]!==store(-t))path.push(ring[k])
      }
      out.push({from:-1,to:i,path})
    }
    return out
  }
  function kalaNext(s,m){
    const b=s.b.slice(),t=s.t,home=store(t)
    b[m.to]=0
    for(const i of m.path)b[i]++
    const last=m.path[m.path.length-1]
    const opposite=t===1?last-8:last+8
    let captured=0
    if(pits(t).includes(last)&&b[last]===1&&b[opposite]>0){
      captured=1+b[opposite]
      b[home]+=captured
      b[last]=b[opposite]=0
    }
    const again=last===home
    const p={...s,b,last:{...m,captured},t:again?t:-t,again,ply:s.ply+1}
    if([1,-1].some(side=>pits(side).every(i=>!b[i]))){
      for(const side of [1,-1])for(const i of pits(side)){
        b[store(side)]+=b[i];b[i]=0
      }
      p.again=false
      p.result=result(b[15],b[0],'下方','上方')
    }
    return p
  }

  // English draughts. All complete captures are eligible, regardless of
  // length. A man promoted in a jump must stop on the king row.
  const crown=(i,t)=>row(i)===(t===1?0:7)
  const directions=p=>Math.abs(p)===2?[-1,1]:[-p]
  function draughtCanMove(b,t){
    for(let i=0;i<64;i++)if(b[i]*t>0){
      for(const dy of directions(b[i]))for(const dx of [-1,1]){
        const x=col(i)+dx,y=row(i)+dy
        if(!inside(x,y))continue
        if(!b[8*y+x])return true
        if(b[8*y+x]*t<0&&inside(x+dx,y+dy)&&!b[8*(y+dy)+x+dx])return true
      }
    }
    return false
  }
  function draughtMoves(b,t){
    const jumps=[],walks=[]
    function extend(board,p,path,captures){
      const at=path[path.length-1]
      let further=false
      if(!(Math.abs(p)===1&&crown(at,t)))
        for(const dy of directions(p))for(const dx of [-1,1]){
          const x=col(at)+2*dx,y=row(at)+2*dy
          if(!inside(x,y))continue
          const mid=at+dy*8+dx,to=y*8+x
          if(board[mid]*t>=0||board[to])continue
          const next=board.slice()
          next[at]=next[mid]=0
          next[to]=p
          further=true
          extend(next,p,path.concat(to),captures.concat(mid))
        }
      if(captures.length&&!further)jumps.push({from:path[0],to:at,path,captures})
    }
    for(let from=0;from<64;from++)if(b[from]*t>0){
      extend(b,b[from],[from],[])
      if(jumps.length)continue
      for(const dy of directions(b[from]))for(const dx of [-1,1]){
        const x=col(from)+dx,y=row(from)+dy,to=y*8+x
        if(inside(x,y)&&!b[to])walks.push({from,to,path:[from,to],captures:[]})
      }
    }
    return jumps.length?jumps:walks
  }
  function draughtNext(s,m){
    const b=s.b.slice(),t=s.t,piece=b[m.from]
    b[m.from]=0
    for(const i of m.captures)b[i]=0
    b[m.to]=crown(m.to,t)?2*t:piece
    const quiet=Math.abs(piece)===2&&!m.captures.length?s.quiet+1:0
    const k=position(b,-t),history=quiet?s.history.concat(k):[k]
    const p={...s,b,last:m,t:-t,quiet,history,ply:s.ply+1}
    if(!draughtCanMove(b,-t))p.result=(t===1?'下方':'上方')+'胜 · '+(b.some(v=>v*t<0)?'对方无路可走':'吃尽对方棋子')
    else if(history.filter(v=>v===k).length>=3)p.result='和棋 · 三次重复'
    else if(quiet>=80)p.result='和棋 · 四十回合无吃子或兵的移动'
    return p
  }
  const generate={rev:revMoves,kala:kalaMoves,draught:draughtMoves}
  const step={rev:revNext,kala:kalaNext,draught:draughtNext}
  function moves(s){return s.result?[]:generate[s.kind](s.b,s.t)}
  function play(s,m){
    if(!m)return s
    const legal=moves(s).find(a=>a.from===m.from&&a.to===m.to&&
      (!m.path||!a.path||a.path.length===m.path.length&&a.path.every((v,j)=>m.path[j]===v)))
    return legal?step[s.kind](s,legal):s
  }

  // Evaluations are always from the first player's perspective. In Kalah
  // and Reversi a child may still belong to the same player.
  const weights=[
    110,-22,12,6,6,12,-22,110,
    -22,-42,-3,-3,-3,-3,-42,-22,
    12,-3,7,3,3,7,-3,12,
    6,-3,3,1,1,3,-3,6,
    6,-3,3,1,1,3,-3,6,
    12,-3,7,3,3,7,-3,12,
    -22,-42,-3,-3,-3,-3,-42,-22,
    110,-22,12,6,6,12,-22,110
  ]
  function value(s){
    const {kind,b}=s
    if(s.result){
      let margin
      if(kind==='kala')margin=b[15]-b[0]
      else if(kind==='rev')margin=b.reduce((a,p)=>a+p,0)
      else margin=s.result.startsWith('和棋')?0:-s.t
      return Math.sign(margin)*100000+margin
    }
    if(kind==='rev'){
      let v=0
      for(let i=0;i<64;i++)v+=b[i]*weights[i]
      return v+(mobility(b,1)-mobility(b,-1))*6
    }
    if(kind==='kala'){
      const held=t=>pits(t).reduce((a,i)=>a+b[i],0)
      return (b[15]-b[0])*12+held(1)-held(-1)+s.t*(s.again?14:2)
    }
    let v=0
    for(let i=0;i<64;i++)if(b[i]){
      const t=Math.sign(b[i]),advance=t>0?7-row(i):row(i)
      const center=col(i)>1&&col(i)<6&&row(i)>1&&row(i)<6
      v+=t*((Math.abs(b[i])===2?182:100+advance*4)+(center?6:0))
    }
    return v
  }
  function ai(s,level=1){
    const list=moves(s)
    if(!list.length)return null
    if(level===0||list.length===1)return pick(list)
    const depth=level===1?2:({rev:3,kala:6,draught:5})[s.kind]
    const make=step[s.kind]
    function search(state,left,alpha,beta){
      if(state.result||!left)return value(state)
      const max=state.t===1
      let best=max?-Infinity:Infinity
      const candidates=moves(state)
      if(state.kind==='rev')candidates.sort((a,b)=>weights[b.to]-weights[a.to])
      for(const m of candidates){
        const v=search(make(state,m),left-1,alpha,beta)
        if(max){best=Math.max(best,v);alpha=Math.max(alpha,best)}
        else{best=Math.min(best,v);beta=Math.min(beta,best)}
        if(beta<=alpha)break
      }
      return best
    }
    let best=-Infinity,move
    if(s.kind==='rev')list.sort((a,b)=>weights[b.to]-weights[a.to])
    for(const m of list){
      const v=s.t*search(make(s,m),depth-1,s.t===1?best:-Infinity,s.t===1?Infinity:-best)
      if(v>best){best=v;move=m}
    }
    return move
  }
  window.Extra={init,moves,play,ai}
})()
