const vm = require('node:vm')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const ctx = vm.createContext({})
ctx.window = ctx
for (const file of ['engine', 'extra', 'chess.min', 'international', 'lesson', 'more', 'go-study']) {
  vm.runInContext(fs.readFileSync(__dirname+'/../Web/'+file+'.js','utf8'),ctx)
}
const {Engine, Extra, lessons} = ctx
const Chess = vm.runInContext('Western',ctx)
const opening = {go:82,five:225,star:14,xq:44,chess:20,rev:4,draught:7,kala:6}
for (const [kind,n] of Object.entries(opening)) {
  const api = kind==='chess'?Chess:['rev','draught','kala'].includes(kind)?Extra:Engine
  const first = api.init(kind,9)
  const legal = api.moves(first)
  assert.equal(legal.length,n,kind)
  assert.equal(lessons[kind].length,kind==='go'?12:3)
  for (const problem of lessons[kind]) {
    assert.equal(problem.b.length,problem.w*problem.h)
    for(const end of problem.answers) assert.ok(problem.b[end]!=null)
  }
  for(let level=0;level<3;level++) {
    const before=JSON.stringify(first)
    const move=api.ai(first,level)
    assert.ok(legal.some(m=>m.from===move.from&&m.to===move.to))
    const next=api.play(first,move)
    assert.equal(JSON.stringify(first),before)
    assert.notDeepEqual(next.b,first.b)
  }
  console.log('OK',kind,'opening, levels, board size')
}
let game=Chess.init()
for(const san of ['f3','e5','g4','Qh4#'])game=Chess.play(game,Chess.moves(game).find(m=>m.san===san))
assert.match(game.result,/黑方将死/)
game=Engine.init('five')
for(const to of [0,15,1,16,2,17,3,18,4]) game=Engine.play(game,{from:-1,to})
assert.match(game.result,/黑胜/)
game=Engine.init('go',9)
for(const to of [1,0,9,-1,-1]) game=Engine.play(game,{from:-1,to})
assert.equal(game.b[0],0)
assert.ok(game.counting)
console.log('OK endings')

// An old record has no player count and must keep the original +1/-1 camps.
assert.equal(Engine.init('star',19).players,2)
const orders=[[1,-1],[1,2,3],[1,2,-1,-2],[1,-3,2,-1,3,-2]]
for(const order of orders){
  const count=order.length
  let s=Engine.init('star',19,count)
  assert.equal(s.b.filter(v=>v!==null).length,121)
  assert.equal(s.b.filter(Boolean).length,10*count)
  for(const t of order)assert.equal(s.b.filter(v=>v===t).length,10)
  for(let n=0;n<3*count;n++){
    assert.equal(s.t,order[n%count])
    const other=Engine.moves({...s,t:order[(n+1)%count]})[0]
    assert.strictEqual(Engine.play(s,other),s,'foreign marble')
    const m=Engine.ai(s,Math.floor(n/count))
    assert.equal(s.b[m.from],s.t)
    const next=Engine.play(s,m)
    assert.equal(next.ply,s.ply+1)
    assert.equal(next.b[m.to],s.t)
    assert.equal(next.b.filter(Boolean).length,count*10)
    s=next
  }
  // Move the tenth marble into the opposite point for every supported color.
  for(const t of order){
    const win=Engine.init('star',19,count)
    win.t=t
    win.b=win.b.map((v,i)=>v===null?null:Engine.starCamp(i)===-t?t:0)
    const exit=Engine.moves(win).find(m=>Engine.starCamp(m.to)!==-t)
    win.b[exit.from]=0
    win.b[exit.to]=t
    const last={from:exit.to,to:exit.from}
    const end=Engine.play(win,last)
    assert.equal(end.result,Engine.starColors[t]+'方胜 · 入营')
    assert.equal(Engine.ai(end),null)
    assert.equal(Engine.moves(end).length,0)
  }
  console.log('OK Chinese Checkers',count,'players, turns, opponents and finish')
}
