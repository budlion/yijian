// Browser-only rules and offline opponents. Squares are row-major, viewed by player +1.
(function () {
  'use strict'
  const abs = Math.abs, floor = Math.floor
  const pick = xs => xs[floor(Math.random()*xs.length)]
  const put = to => ({from:-1,to})
  const key = b => b.map(p => String.fromCharCode(65+p)).join('')
  const position = (b,t) => key(b)+t
  const deltas = [-2,2,-26,-24,24,26]
  const starCells = [1,2,3,4,13,12,11,10,9,10,11,12,13,4,3,2,1]
  // Each opposite pair shares one of the three axes of the triangular grid.
  // Positive distance points home. The four outer rows form a camp of ten.
  const starOrders={2:[1,-1],3:[1,2,3],4:[1,2,-1,-2],6:[1,-3,2,-1,3,-2]}
  const starColors={1:'琥珀','-1':'雾蓝',2:'青碧','-2':'紫藤',3:'珊瑚','-3':'靛青'}
  const starOrder=n=>starOrders[Number(n)]||starOrders[2]
  function depth(i,t){
    const x=i%25-12,y=floor(i/25)-8
    return Math.sign(t)*(abs(t)===1?y:abs(t)===2?-(x+y)/2:(x-y)/2)
  }
  const starCamp=i=>starOrders[6].find(t=>depth(i,t)>4)
  const goal=(i,t)=>depth(i,t)<-4
  function init(kind,n,players=2) {
    const w = kind==='star' ? 25 : kind==='xq' ? 9 : kind==='five' ? 15 : Number(n)||19
    const h = kind==='star' ? 17 : kind==='xq' ? 10 : w
    const b = Array(w*h).fill(0)
    const s={kind,w,h,b,t:1,last:null,result:'',ply:0}
    if(kind==='go'){
      s.komi=w===9?5.5:w===13?6.5:7.5
      s.counting=false
      s.passes=0
      s.history=[key(b)]
      s.captures={'1':0,'-1':0}
    } else if(kind==='star'){
      const seats=starOrder(players)
      s.players=seats.length
      b.fill(null)
      starCells.forEach((size,y)=>{
        for(let x=13-size;x<=11+size;x+=2){
          const i=25*y+x,owner=starCamp(i)
          b[i]=seats.includes(owner)?owner:0
        }
      })
      s.history=[position(b,1)]
    } else if(kind==='xq'){
      for(const t of [1,-1]){
        const back=t===1?81:0
        ;[5,4,3,2,1,2,3,4,5].forEach((p,x)=>b[back+x]=t*p)
        for(const x of [1,7])b[back-18*t+x]=6*t
        for(let x=0;x<9;x+=2)b[back-27*t+x]=7*t
      }
      s.history=[position(b,1)]
      s.checks=[0]
      s.check=false
      s.quiet=0
    }
    return s
  }

  // Go. Reuse the chain table for all candidate moves in a position.
  const grids=new Map()
  function grid(w){
    if(!grids.has(w)) grids.set(w,Array.from({length:w*w},(_,i)=>{
      const a=[]
      if(i>=w)a.push(i-w)
      if(i<w*w-w)a.push(i+w)
      if(i%w)a.push(i-1)
      if(i%w!==w-1)a.push(i+1)
      return a
    }))
    return grids.get(w)
  }
  function chains(b,g) {
    const at=new Array(b.length)
    for(let i=0;i<b.length;i++) if(b[i]&&!at[i]){
      const stones=[i], libs=new Set()
      const c=at[i]={stones,libs,t:b[i]}
      for(const j of stones) for(const k of g[j]){
        if(!b[k]) libs.add(k)
        else if(b[k]===b[i]&&!at[k]){at[k]=c;stones.push(k)}
      }
    }
    return at
  }
  function goBoard(b,t,i,g,at,seen) {
    if(b[i]!==0)return null
    let free=false
    const gone=new Set()
    for(const j of g[i]){
      if(!b[j] || b[j]===t && at[j].libs.size>1) free=true
      if(b[j]===-t&&at[j].libs.size===1)gone.add(at[j])
    }
    if(!free&&!gone.size)return null
    const board=b.slice()
    board[i]=t
    let takes=0
    for(const c of gone)for(const j of c.stones){board[j]=0;takes++}
    if(seen.has(key(board)))return null
    return {board,takes}
  }
  function goMoves(s,fn){
    const {b,t,w}=s,g=grid(w),at=chains(b,g),seen=new Set(s.history)
    const out=[]
    for(let i=0;i<b.length;i++)if(!b[i]){
      const change=goBoard(b,t,i,g,at,seen)
      if(change){out.push(put(i));if(fn)fn(i,change,g,at)}
    }
    out.push(put(-1))
    return out
  }
  function score(s,dead=[]){
    const b=s.b.slice(), g=grid(s.w), at=chains(b,g)
    for(const i of dead)if(at[i])for(const p of at[i].stones)b[p]=0
    const seen=new Set()
    let black=0,white=0
    for(let i=0;i<b.length;i++){
      if(b[i]===1)black++
      else if(b[i]===-1)white++
      else if(!seen.has(i)){
        const area=[i]
        seen.add(i)
        let sides=0
        for(const p of area)for(const j of g[p]){
          if(b[j])sides |= b[j]===1?1:2
          else if(!seen.has(j)){seen.add(j); area.push(j)}
        }
        if(sides===1)black+=area.length
        if(sides===2)white+=area.length
      }
    }
    const komi=s.komi??7.5,diff=black-white-komi
    return (diff===0?'和棋':(diff>0?'黑胜 ':'白胜 ')+abs(diff)+' 目')+' · 黑 '+black+'，白 '+white+' ＋ 贴目 '+komi
  }
  function group(s,i){
    if(s.kind!=='go'||!s.b[i])return []
    return chains(s.b,grid(s.w))[i].stones
  }
  function goAI(s,level){
    const {b,w,t}=s
    const choices=[]
    goMoves(s,(i,{board,takes},g,at)=>{
      const adj=new Set(g[i].map(p=>at[p]).filter(Boolean))
      const friends=[...adj].filter(c=>c.t===t), enemies=[...adj].filter(c=>c.t===-t)
      const libs=new Set(g[i].filter(p=>!board[p]))
      let save=0,pressure=0,mass=1
      for(const c of friends){
        mass+=c.stones.length
        if(c.libs.size===1)save+=c.stones.length
        for(const j of c.libs)if(j!==i)libs.add(j)
      }
      for(const c of enemies)if(c.libs.size===2)pressure+=Math.min(4,c.stones.length)
      if(!takes&&libs.size<=1&&level>0)return
      if(!enemies.length&&g[i].every(k=>b[k]===t)&&friends.length===1)return
      const x=i%w,y=floor(i/w),edge=Math.min(x,y,w-1-x,w-1-y)
      let near=0,foe=0,ally=0
      for(let u=Math.max(0,x-3);u<=Math.min(w-1,x+3);u++)
        for(let v=Math.max(0,y-3);v<=Math.min(w-1,y+3);v++){
          const q=b[v*w+u],d=(u-x)**2+(v-y)**2
          if(q&&d<=9){near++;if(q===t)ally++;else foe++}
        }
      if(!takes&&!save&&!foe&&ally>=3&&edge<2)return
      if(!takes&&!save&&!foe&&ally>=6)return
      let value=takes*75+save*52+pressure*6+friends.length*3+enemies.length*2
      value+=Math.min(6,libs.size)*1.5-abs(edge-(w>=13?3:2))*2.7
      if(!near)value+=12
      if(foe&&ally)value+=6
      if(edge===0)value-=8
      if(!takes&&libs.size===1)value-=mass*65
      if(level===2&&libs.size===2&&!takes)value-=mass*6
      if(level===2&&takes===1&&libs.size===1&&mass>1){
        const next=chains(board,g)[i]
        if(next.libs.size===1)value-=mass*70
      }
      choices.push({to:i,value:value+Math.random()*[25,6,1][level],urgent:takes||save||pressure})
    })
    choices.sort((a,b)=>b.value-a.value)
    if(!choices.length || (s.passes&&!choices[0].urgent&&s.ply>w*w*.55))return put(-1)
    return put((level===0&&Math.random()<.48?pick(choices):choices[0]).to)
  }

  // Freestyle gomoku, including overlines.
  const axes=[[1,0],[0,1],[1,1],[1,-1]]
  function fiveLine(b,w,i,t){
    const x=i%w,y=floor(i/w)
    for(const [dx,dy] of axes){
      const line=[i]
      for(const sign of [-1,1]){
        let u=x+sign*dx,v=y+sign*dy
        while(u>=0&&v>=0&&u<w&&v<w&&b[v*w+u]===t){
          if(sign===1)line.push(v*w+u);else line.unshift(v*w+u)
          u+=sign*dx;v+=sign*dy
        }
      }
      if(line.length>=5)return line
    }
    return null
  }
  function pattern(b,w,i,t){
    let value=0,threat=0,four=0
    for(const [dx,dy] of axes){
      let row=''
      for(let d=-4;d<=4;d++){
        const x=i%w+dx*d,y=floor(i/w)+dy*d
        row+=d===0?'X':x<0||x>=w||y<0||y>=w||b[y*w+x]===-t?'#':b[y*w+x]===t?'X':'.'
      }
      if(row.includes('XXXXX'))return 1e7
      const wins=new Set()
      let three=false,v=0
      for(let j=0;j<=4;j++){
        const r=row.slice(j,j+5)
        if(r.includes('#'))continue
        const count=r.split('X').length-1
        if(count===4)wins.add(j+r.indexOf('.'))
        v+=[0,1,9,55,0][count]
      }
      if(wins.size>=2)value+=80000
      else if(wins.size){value+=3500;four++}
      else if(/\.XXX\.|\.XX\.X\.|\.X\.XX\./.test(row)){
        three=true;threat++
      }
      value+=v+(three?530:0)
    }
    return value+(four>=2?70000:four&&threat?30000:threat>=2?15000:0)
  }
  function fiveRank(b,w,t){
    const list=[]
    for(let i=0;i<b.length;i++)if(!b[i]){
      const x=i%w,y=floor(i/w)
      let near=false
      for(let u=Math.max(0,x-2);u<=Math.min(w-1,x+2)&&!near;u++)
        for(let v=Math.max(0,y-2);v<=Math.min(w-1,y+2);v++)if(b[v*w+u]){near=true;break}
      if(!near)continue
      const own=pattern(b,w,i,t),opp=pattern(b,w,i,-t)
      list.push({i,own,v:own+opp*.84-.1*(abs(x-w/2+.5)+abs(y-w/2+.5))})
    }
    return list.sort((a,b)=>b.v-a.v)
  }
  function fiveAI({b,w,t},level){
    const list=fiveRank(b,w,t)
    if(!list.length)return put(floor(b.length/2))
    if(list[0].v>=1e6||level===1)return put(list[0].i)
    if(level===0)return put(pick(list.slice(0,7)).i)
    let best=-Infinity,move
    for(const a of list.slice(0,10)){
      b[a.i]=t
      const answer=fiveRank(b,w,-t)
      b[a.i]=0
      const value=a.v-.72*(answer[0]?.own||0)
      if(value>best){best=value;move=a.i}
    }
    return put(move)
  }

  // The star occupies 121 holes. Horizontal neighbors differ by two columns.
  function starMoves(b,t){
    const out=[]
    for(let from=0;from<b.length;from++)if(b[from]===t){
      const seen=new Set([from]),routes=[[from]]
      for(const d of deltas)if(b[from+d]===0 && abs(from%25-(from+d)%25)<=2)
        out.push({from,to:from+d,path:[from,from+d]})
      for(const path of routes){
        const last=path[path.length-1]
        for(const d of deltas){
          const mid=last+d,to=mid+d
          if(mid===from||!b[mid]||b[to]!==0||seen.has(to))continue
          if(abs(last%25-mid%25)>2||abs(mid%25-to%25)>2)continue
          seen.add(to)
          const next=path.concat(to)
          routes.push(next);out.push({from,to,path:next})
        }
      }
    }
    return out
  }
  function starWin(b,t){
    let inside=0
    for(let i=0;i<b.length;i++)if(b[i]!==null&&goal(i,t)){
      if(b[i]===t)inside++
      else if(b[i]!==-t)return false
    }
    return inside>0
  }
  function nextStar(b,t,players){
    const seats=starOrder(players),idx=seats.indexOf(t)
    for(let step=1;step<seats.length;step++){
      const next=seats[(idx+step)%seats.length]
      if(starMoves(b,next).length)return next
    }
    return null
  }
  function starAI(s,level){
    const {b,t}=s,list=starMoves(b,t)
    let best=-Infinity,move
    // Rotate the same scoring function into each player's frame.
    const lateral=i=>{
      const x=i%25-12,y=floor(i/25)-8
      return abs(abs(t)===1?x:abs(t)===2?(x-3*y)/2:(x+3*y)/2)
    }
    const cost=i=>Math.max(lateral(i),8+depth(i,t))
    const advance=(m,seat)=>depth(m.from,seat)-depth(m.to,seat)
    const order=starOrder(s.players),replySeat=order[(order.indexOf(t)+1)%order.length]
    for(const m of list){
      const {from,to}=m
      const next=shifted(b,m)
      if(goal(to,t)&&starWin(next,t))return m
      let v=advance(m,t)*5+(lateral(from)-lateral(to))*.8
      v+=Math.random()*[19,5,1][level]
      if(level>0)v+=(cost(from)**2-cost(to)**2)*.16
      if(level===2){
        let danger=0
        for(const r of starMoves(next,replySeat)){
          if(goal(r.to,replySeat)&&starWin(shifted(next,r),replySeat)){danger=999;break}
          danger=Math.max(danger,advance(r,replySeat))
        }
        v-=danger*2
        let forward=0
        for(const r of starMoves(next,t))forward=Math.max(forward,advance(r,t))
        v+=forward*2
      }
      if(s.history.includes(position(next,replySeat)))v-=100
      if(v>best){best=v;move=m}
    }
    return move
  }

  // Xiangqi. Generate pseudo-legal destinations, test the exposed king on
  // the candidate board, including cannon screens and facing generals.
  const orth=[[1,0],[-1,0],[0,1],[0,-1]]
  const diag=[[1,1],[-1,1],[1,-1],[-1,-1]]
  const horses=[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[-1,2],[1,-2],[-1,-2]]
  const valid=(x,y)=>x>=0&&x<9&&y>=0&&y<10
  const river=(y,t)=>t===1?y<5:y>4
  function check(b,t){
    const k=b.indexOf(t)
    if(k<0)return true
    const x=k%9,y=floor(k/9)
    for(const [dx,dy] of orth){
      let screen=false
      for(let d=1;valid(x+dx*d,y+dy*d);d++){
        const p=b[k+d*(dx+dy*9)]
        if(!p)continue
        if(screen){
          if(p===-6*t)return true
          break
        }
        if(p===-5*t||p===-t&&(dx===0||d===1))return true
        if(p===-7*t&&d===1&&(dy===-t||dy===0&&river(y,-t)))return true
        screen=true
      }
    }
    for(const [dx,dy] of horses){
      if(valid(x+dx,y+dy)&&b[k+dx+9*dy]===-4*t&&!b[k+Math.sign(dx)+9*Math.sign(dy)])return true
    }
    // An advisor or elephant can never reach an opposing palace.
    return false
  }
  function xMoves(b,t){
    const list=[]
    for(let from=0;from<90;from++){
      const p=b[from]*t
      if(p<=0)continue
      const x=from%9,y=floor(from/9)
      function add(u,v){
        if(!valid(u,v))return
        const to=u+9*v,q=b[to]
        if(q*t>0||q===-t)return
        b[from]=0;b[to]=p*t
        if(!check(b,t))list.push({from,to})
        b[from]=p*t;b[to]=q
      }
      if(p<=2){
        for(const [dx,dy] of p===1?orth:diag){
          const u=x+dx,v=y+dy
          if(u>=3&&u<=5&&(t===1?v>=7:v<=2))add(u,v)
        }
      } else if(p===3){
        for(const [dx,dy] of diag)if(!river(y+2*dy,t)&&!b[from+dx+9*dy])add(x+dx*2,y+dy*2)
      } else if(p===4){
        for(const [dx,dy] of horses)if(!b[from+Math.trunc(dx/2)+9*Math.trunc(dy/2)])add(x+dx,y+dy)
      } else if(p===5||p===6){
        for(const [dx,dy] of orth){
          let screen=false
          for(let u=x+dx,v=y+dy;valid(u,v);u+=dx,v+=dy){
            if(b[u+v*9]){
              if(p===5||screen){add(u,v);break}
              screen=true
            } else if(!screen)add(u,v)
          }
        }
      } else {
        add(x,y-t)
        if(river(y,t)){add(x+1,y);add(x-1,y)}
      }
    }
    return list
  }
  const values=[0,20000,200,200,410,900,455,100]
  function xValue(b,t){
    let total=0
    for(let i=0;i<90;i++)if(b[i]){
      const color=Math.sign(b[i]),p=abs(b[i]),y=floor(i/9),mid=4-abs(i%9-4)
      let v=values[p]
      if(p===7)v+=river(y,color)?72+8*mid:0
      if(p===4||p===5||p===6)v+=mid*4+(y===0||y===9?0:9)
      total+=v*color
    }
    return total*t
  }
  function ordered(b,moves){
    const reward=m=>values[abs(b[m.to])]*12-values[abs(b[m.from])]
    return moves.sort((a,c)=>reward(c)-reward(a))
  }
  function search(b,t,depth,alpha,beta,extend){
    if(depth===0&&!extend)return xValue(b,t)
    const list=xMoves(b,t)
    if(!list.length)return -50000-depth*100
    if(depth===0){
      // Look beyond an apparent gain if an immediate recapture is available.
      const forced=check(b,t)
      let best=forced?-Infinity:xValue(b,t)
      for(const m of list)if(forced||b[m.to]){
        best=Math.max(best,xValue(shifted(b,m),t))
        if(best>=beta)break
      }
      return best
    }
    let value=-Infinity
    for(const m of ordered(b,list)){
      const v=-search(shifted(b,m),-t,depth-1,-beta,-alpha,extend)
      value=Math.max(v,value)
      alpha=Math.max(alpha,v)
      if(alpha>=beta)break
    }
    return value
  }
  function xAI({b,t,history},level){
    const list=ordered(b,xMoves(b,t))
    let move,best=-Infinity
    for(const m of list){
      const board=shifted(b,m)
      if(level>0&&check(board,-t)&&!xMoves(board,-t).length)return m
      let bias=Math.random()*[350,30,5][level]
      if(check(board,-t))bias+=27
      if(history.includes(position(board,-t)))bias-=70
      const v=bias-search(board,-t,level,-Infinity,bias-best,level===2)
      if(v>best){best=v;move=m}
    }
    return move
  }
  function shifted(b,{from,to}){
    const next=b.slice()
    next[to]=next[from];next[from]=0
    return next
  }
  function repeated(s){
    const k=s.history[s.history.length-1]
    let count=0
    for(let i=s.history.length-1;i>=0;i--)if(s.history[i]===k&&++count===3){
      if(s.kind==='xq'){
        const seq=s.checks.slice(i+1)
        const constant=t=>seq.every((v,j)=>j%2===(t===s.t?0:1)?v===t:true)
        if(constant(1)!==constant(-1))return constant(1)?'黑胜 · 红方长将':'红胜 · 黑方长将'
      }
      return '和棋 · 三次重复'
    }
    return ''
  }
  function moves(s){
    if(s.result||s.counting)return []
    if(s.kind==='go')return goMoves(s)
    if(s.kind==='star')return starMoves(s.b,s.t)
    if(s.kind==='xq')return xMoves(s.b,s.t)
    const out=[]
    s.b.forEach((p,i)=>{if(!p)out.push(put(i))})
    return out
  }
  function play(s,m){
    if(!m||s.result||s.counting)return s
    const {b,t,w,kind}=s,{to,from}=m
    const next={...s,t:-t,ply:s.ply+1,last:{from,to}}
    if(kind==='go'){
      if(from!==-1)return s
      if(to===-1){
        next.passes=s.passes+1
        next.counting=next.passes>=2
      } else {
        const g=grid(w),change=goBoard(b,t,to,g,chains(b,g),new Set(s.history))
        if(!change)return s
        next.b=change.board
        next.passes=0
        next.history=s.history.concat(key(next.b))
        next.captures={...s.captures,[t]:s.captures[t]+change.takes}
      }
    } else if(kind==='five'){
      if(from!==-1||b[to]!==0)return s
      next.b=b.slice()
      next.b[to]=t
      next.line=fiveLine(next.b,w,to,t)
      if(next.line)next.result=t===1?'黑胜 · 五子连珠':'白胜 · 五子连珠'
      else if(!next.b.includes(0))next.result='和棋 · 棋盘已满'
    } else {
      const legal=moves(s).find(p=>p.to===to&&p.from===from)
      if(!legal)return s
      next.last=legal
      next.b=shifted(b,m)
      const following=kind==='star'?nextStar(next.b,t,s.players):-t
      next.t=following??t
      next.history=s.history.concat(position(next.b,next.t))
      if(kind==='xq'){
        next.check=check(next.b,-t)
        next.checks=s.checks.concat(next.check?t:0)
        next.quiet=b[to]?0:s.quiet+1
        if(!xMoves(next.b,-t).length)next.result=(t===1?'红胜':'黑胜')+(next.check?' · 将死':' · 困毙')
        else next.result=repeated(next)||(next.quiet>=120?'和棋 · 六十回合无吃子':'')
      } else {
        const winner=starColors[t]+'方胜'
        if(starWin(next.b,t))next.result=winner+' · 入营'
        else if(!following)next.result=winner+' · 对方无路可走'
        else next.result=repeated(next)
      }
    }
    return next
  }
  function ai(s,level=1){
    if(s.result||s.counting)return null
    return ({five:fiveAI,go:goAI,star:starAI,xq:xAI})[s.kind](s,level)
  }
  window.Engine={init,moves,play,ai,score,group,starOrder,starCamp,starColors}
})()
