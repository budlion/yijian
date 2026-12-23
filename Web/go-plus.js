// Extensions to Engine's Go rules. Engine.play remains authoritative for legality.
;(function(){
  'use strict'
  const game=window.Engine
  const move=to=>({from:-1,to})
  const cache=new Map()
  function layout(w){
    if(cache.has(w))return cache.get(w)
    const low=w===9?2:3,high=w-1-low,mid=(w-1)/2,at=(x,y)=>x+y*w
    const corners=[at(high,low),at(low,high),at(high,high),at(low,low)]
    const sides=[at(low,mid),at(high,mid),at(mid,low),at(mid,high)]
    const points=Array.from({length:w*w},(_,i)=>{
      const x=i%w,y=Math.floor(i/w),adj=[],diag=[],near=[]
      for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
        if(x+a<0||x+a>=w||y+b<0||y+b>=w)continue
        const d=a*a+b*b,p=at(x+a,y+b)
        if(d===1)adj.push(p)
        if(d===2)diag.push(p)
        if(d&&d<=16)near.push([p,d])
      }
      const u=Math.min(x,w-1-x),v=Math.min(y,w-1-y)
      return {adj,diag,near,edge:Math.min(u,v),corner:Math.abs(u-low)+Math.abs(v-low)}
    })
    const data={corners,sides,center:at(mid,mid),points,low}
    cache.set(w,data)
    return data
  }
  function init(size,handicap=0,komi){
    const w=Number(size)||19
    const s=game.init('go',w),n=Number(handicap)
    s.handicap=Number.isInteger(n)&&n>=2&&n<=9?n:0
    if(s.handicap){
      const {corners,sides,center}=layout(w)
      const setup=[...corners.slice(0,n),...sides.slice(0,n>=8?4:n>=6?2:0)]
      if(n>=5&&n%2)setup.push(center)
      for(const i of setup)s.b[i]=1
      s.t=-1
      s.komi=.5
      // Same key format as Engine's positional superko history.
      s.history=[s.b.map(v=>String.fromCharCode(65+v)).join('')]
    }
    if(Number.isFinite(komi))s.komi=komi
    return s
  }
  function analyse(b,points){
    const groups=new Array(b.length),all=[]
    for(let i=0;i<b.length;i++)if(!groups[i]){
      const g={color:b[i],cells:[i],libs:new Set(),border:0}
      all.push(g);groups[i]=g
      for(const j of g.cells)for(const k of points[j].adj){
        if(b[k]===g.color){
          if(!groups[k]){g.cells.push(k);groups[k]=g}
        }else if(!b[k])g.libs.add(k)
        else g.border|=b[k]===1?1:2
      }
      if(!g.color)g.owner=g.border===1?1:g.border===2?-1:0
    }
    return {groups,all}
  }
  function area(s,dead=[]){
    const b=s.b.slice(),{points}=layout(s.w)
    if(dead&&dead.length){
      const {groups}=analyse(b,points)
      for(const i of dead)if(b[i])for(const j of groups[i].cells)b[j]=0
    }
    const {groups}=analyse(b,points)
    const owner=b.map((p,i)=>p||groups[i].owner)
    let black=0,white=0,blackStones=0,whiteStones=0
    owner.forEach((p,i)=>{
      if(p===1)black++
      if(p===-1)white++
      if(b[i]===1)blackStones++
      if(b[i]===-1)whiteStones++
    })
    return {black,white,neutral:b.length-black-white,blackStones,whiteStones,owner}
  }
  function reason(s,i){
    if(s.result)return '本局已结束'
    if(s.counting)return '正在数子，请先选择继续对弈'
    if(i===-1)return ''
    if(!Number.isInteger(i)||i<0||i>=s.b.length)return '请落在棋盘交叉点上'
    if(s.b[i])return '交叉点已有棋子'
    if(game.play(s,move(i))!==s)return ''
    const fresh={...s,history:[]},after=game.play(fresh,move(i))
    if(fresh===after)return '禁入点 · 落子后整块无气，也不能提子，属于自杀'
    const history=s.history
    return !s.passes&&history.length>=2&&history[history.length-2]===after.history[0]
      ?'打劫 · 不能立即回提，请先在别处落子'
      :'全局同形 · 这手会重复先前的局面'
  }

  function eye(b,p,t){
    if(!p.adj.every(j=>b[j]===t))return false
    const vulnerable=p.diag.filter(j=>b[j]===-t).length
    return vulnerable<=(p.adj.length===4?1:0)
  }

  function candidates(s,level,l){
    const {b,t,w}=s,{points,low}=l
    const {groups,all}=analyse(b,points)
    const stones=b.reduce((n,v)=>n+(v!==0),0)
    const opening=stones<w*w*.15
    const choices=[]
    for(const empty of all)if(!empty.color){
      // A region controlled by only one color can still be the entire
      // unplayed board early in a game. Avoid spending turns inside a
      // settled home territory after both sides have established positions.
      const enclosed=empty.cells.length<=Math.min(12,w)
      const home=empty.owner===t&&(enclosed||stones>b.length*.34)
      for(const i of empty.cells){
        const p=points[i],friends=new Set(),enemies=new Set()
        const libs=new Set()
        for(const j of p.adj){
          if(!b[j])libs.add(j)
          else if(b[j]===t)friends.add(groups[j])
          else enemies.add(groups[j])
        }
        const captures=new Set(),saved=new Set()
        let pressure=0,size=1,risk=0
        for(const g of friends){
          size+=g.cells.length
          if(g.libs.size===1)saved.add(g)
          for(const j of g.libs)if(j!==i)libs.add(j)
        }
        for(const g of enemies){
          if(g.libs.size===1)for(const j of g.cells){
            captures.add(j)
            for(const k of points[j].adj)if(b[k]===t){
              if(groups[k].libs.size===1)saved.add(groups[k])
              if(friends.has(groups[k]))libs.add(j)
            }
            if(p.adj.includes(j))libs.add(j)
          }
          else if(g.libs.size===2)pressure+=Math.min(5,g.cells.length)
        }
        const takes=captures.size
        if(!libs.size)continue
        if(libs.size===1){
          if(!takes)continue
          // A snapback sacrifices the new chain. Preserve ordinary one-stone kos.
          if(size>takes&&level>0)continue
          risk=size>1?size*25:0
        }
        if(!takes&&eye(b,p,t)&&(!saved.size||friends.size===1))continue
        if(!takes&&!saved.size){
          if(home)continue
          if(empty.owner===-t&&empty.cells.length<=6)continue
        }
        let rescue=0
        for(const g of saved)rescue+=g.cells.length
        let ally=0,foe=0,closest=99
        for(const [j,d] of p.near)if(b[j]){
          closest=Math.min(closest,d)
          if(d<=9)b[j]===t?ally++:foe++
        }
        // Prefer corners first, then spacious third/fourth-line extensions.
        let shape=8-Math.abs(p.edge-low)*2
        if(!stones&&p.corner===0)shape+=80
        if(opening){
          if(closest>=(w===9?16:17)&&p.corner===0)shape+=48
          else if(closest>=9&&p.corner===1)shape+=20
          if(closest>9&&l.sides.includes(i))shape+=13
          if(closest>9&&p.edge>=2)shape+=10
          if(p.edge===0)shape-=16
        }
        if(foe&&ally)shape+=4
        if(!foe&&ally>2&&!enemies.size)shape-=ally*2.4
        if(foe>3&&!ally)shape-=foe*2
        if(friends.size>=2)shape+=7
        if(enemies.size>=2)shape+=5
        if(libs.size===2&&level===2)risk+=Math.min(18,size*3)
        if(!takes&&!rescue&&s.ply>b.length*1.7&&libs.size<3)continue
        const tactical=takes*85+rescue*58+Math.min(20,pressure*5)
        const value=tactical+shape+Math.min(libs.size,5)*1.8-risk
        if(!takes&&!rescue&&value<=(s.passes?6:0))continue
        choices.push({i,size,value:value+Math.random()*[38,6,.7][level]})
      }
    }
    return choices.sort((a,b)=>b.value-a.value)
  }

  // Read a small tactical shortlist. For each move, consider legal replies
  // which can take a chain, or force the newly played chain into atari.
  function replyCost(s,c,l){
    const {groups,all}=analyse(s.b,l.points)
    const threats=new Map()
    for(const g of all)if(g.color===-s.t&&g.libs.size===1){
      const j=g.libs.values().next().value
      threats.set(j,(threats.get(j)||0)+g.cells.length)
    }
    for(const [i,n] of [...threats].sort((a,b)=>b[1]-a[1])){
      if(game.play(s,move(i))!==s)return 65*n
    }
    const played=groups[c.i]
    if(played.libs.size===2){
      for(const i of played.libs){
        const after=game.play(s,move(i))
        if(after===s)continue
        const j=[...played.libs].find(k=>k!==i)
        const escape=game.play(after,move(j))
        if(escape===after||analyse(escape.b,l.points).groups[j].libs.size===1)return 35*c.size
      }
    }
    return 0
  }
  function ai(s,level=1){
    if(s.result||s.counting)return null
    level=Number(level)
    if(level!==0&&level!==2)level=1
    const l=layout(s.w),ranked=candidates(s,level,l)
    if(level===0&&ranked.length>1){
      const end=Math.min(ranked.length,Math.random()<.4?14:3)
      const j=Math.floor(Math.random()*end)
      ;[ranked[0],ranked[j]]=[ranked[j],ranked[0]]
    }
    const deadline=Date.now()+24
    let best=-Infinity,to=-1,tested=0
    for(const c of ranked){
      const next=game.play(s,move(c.i))
      if(next===s)continue
      if(level<2)return move(c.i)
      const value=c.value-replyCost(next,c,l)
      if(value>best){best=value;to=c.i}
      if(++tested>=10||Date.now()>=deadline)break
    }
    return move(to)
  }
  window.GoPlus={init,area,reason,ai}
})()
