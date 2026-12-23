// Run with node Tests/go-test.cjs [absolute-path-to-go-plus.js]
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const web=path.join(__dirname,'../Web')
global.window=global
require(path.join(web,'engine.js'))
require(process.argv[2]?path.resolve(process.argv[2]):path.join(web,'go-plus.js'))
require(path.join(web,'lesson.js'))
const {init,ai,area,reason}=window.GoPlus
let seed=7269
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const put=to=>({from:-1,to})
const hash=b=>b.map(v=>String.fromCharCode(65+v)).join('')
function play(s,i){
  assert.equal(reason(s,i),'')
  const next=Engine.play(s,put(i))
  assert.notEqual(next,s)
  return next
}
for(const n of [9,13,19]){
  const a=n===9?2:3,b=n-1-a,c=(n-1)/2
  const fixed=[a*n+b,b*n+a,b*n+b,a*n+a,c*n+a,c*n+b,a*n+c,b*n+c]
  for(let h=0;h<=9;h++){
    const state=init(n,h,0)
    const expected=h<2?[]:fixed.slice(0,h===3?3:h-h%2)
    if(h>=5&&h%2)expected.push(c*n+c)
    assert.deepEqual(state.b.flatMap((v,i)=>v===1?[i]:[]),expected.sort((x,y)=>x-y))
    assert.equal(state.t,h<2?1:-1)
    assert.equal(state.komi,0)
    assert.equal(state.ply,0)
    assert.deepEqual(state.history,[hash(state.b)])
    assert.equal(play(state,0).history.length,2)
    assert.equal(init(n,h,-.5).komi,-.5)
  }
  const empty=area(init(n))
  assert.equal(empty.neutral,n*n)
  assert.equal(empty.black+empty.white,0)
}
console.log('PASS handicap, turn, komi, initial superko keys, 9/13/19')
let s=init(9)
for(const i of [30,31,22,23,40,33,0,41])s=play(s,i)
const ko=play(s,32)
assert.equal(ko.captures[1],1)
assert.match(reason(ko,31),/打劫/)
assert.match(reason({...ko,history:[...ko.history,hash(Array(81).fill(0))]},31),/同形/)
assert.match(reason(ko,32),/已有棋子/)
assert.match(reason(ko,81),/交叉点/)
s=init(9)
for(const i of [2,1,18,9,10])s=play(s,i)
assert.match(reason(s,0),/自杀/)
const count=play(play(s,-1),-1)
assert(count.counting)
assert.match(reason(count,5),/数子/)
assert.equal(ai(count,2),null)
assert.equal(ai({...s,result:'终局'},1),null)
console.log('PASS suicide, capture, ko, superko, occupied, bounds, double pass')
s=init(9)
for(let i=0;i<9;i++){
  s.b[i*9+3]=1
  s.b[i*9+5]=-1
}
s.b[18]=s.b[19]=-1
const old=JSON.stringify(s),detail=area(s,[18])
assert.deepEqual([detail.black,detail.white,detail.neutral,detail.blackStones,detail.whiteStones],[36,36,9,9,9])
assert.deepEqual(detail,area(s,[18,19]))
assert.equal(detail.owner[18],1)
assert.equal(detail.owner[4],0)
assert.equal(detail.owner[6],-1)
assert.match(Engine.score(s,[19]),/黑 36，白 36/)
assert.equal(JSON.stringify(s),old)
console.log('PASS connected dead stones, full ownership map, neutral points, Engine.score parity')
for(const l of lessons.go.slice(0,3)){
  s=init(9)
  s.b=l.b.slice();s.history=[hash(s.b)]
  assert(l.answers.includes(ai(s,2).to),l.title)
}
s=init(9)
s.b.fill(1)
s.b[0]=s.b[40]=0
s.history=[hash(s.b)]
assert.equal(reason(s,40),'')
for(let level=0;level<3;level++)assert.equal(ai(s,level).to,-1)
assert.equal(ai(play(s,-1),2).to,-1)
s=init(19)
const corners=new Set([60,72,288,300])
for(let turn=0;turn<4;turn++){
  const m=ai(s,2)
  assert(corners.delete(m.to))
  s=play(s,m.to)
}
console.log('PASS sample tactics, eye preservation, pass and 19-line opening')
for(const n of [9,13,19])for(const level of [0,1,2]){
  s=init(n,level===1?2:0)
  const times=[]
  while(!s.counting&&s.ply<n*n*3){
    const snapshot=JSON.stringify(s)
    const start=performance.now(),m=ai(s,level)
    times.push(performance.now()-start)
    assert.equal(JSON.stringify(s),snapshot)
    assert.equal(m.from,-1)
    s=play(s,m.to)
  }
  assert(s.counting,'AI did not reach counting for '+n+' level '+level)
  const {black,white,neutral}=area(s)
  assert.equal(black+white+neutral,n*n)
  times.sort((a,b)=>a-b)
  console.log('PASS AI',n,'level',level,'plies',s.ply,'p95 ms',times[Math.floor(times.length*.95)].toFixed(2),'max ms',times.at(-1).toFixed(2))
}
