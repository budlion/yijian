// Board-local marks. Keep the light stationary and leave the centre clear
// for the model's actual contact shadow. Textures are generated once per set.
function inlayTexture(T,style,state,dark){
 const c=document.createElement('canvas')
 c.width=c.height=192
 const ctx=c.getContext('2d'),origin=state==='origin',active=state==='aim'||state==='key',take=state==='take'
 const bright=dark?'#ffdf9d':'#914318'
 ctx.lineJoin='round';ctx.lineCap='round'
 function light(alpha){
   const falloff=ctx.createRadialGradient(96,96,0,96,96,96)
   falloff.addColorStop(0,'rgba(255,238,181,'+alpha+')')
   falloff.addColorStop(.62,'rgba(251,190,95,'+(alpha*.74)+')')
   falloff.addColorStop(1,'rgba(239,168,70,0)')
   ctx.fillStyle=falloff;ctx.fillRect(0,0,192,192)
 }
 function stud(x,y,r){
   const cut=ctx.createLinearGradient(x-r,y-r,x+r,y+r)
   cut.addColorStop(0,'#592b19');cut.addColorStop(.5,dark?'#d0914b':'#8e441e')
   cut.addColorStop(1,'#f8d89b')
   ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI)
   ctx.fillStyle=cut;ctx.fill();ctx.strokeStyle='#fff0cd';ctx.lineWidth=2;ctx.stroke()
   ctx.fillStyle='#fff4dbd4';ctx.beginPath();ctx.arc(x+r*.24,y+r*.3,r*.25,0,7);ctx.fill();ctx.restore()
 }
 function corners(size,length,line){
   for(let j=0;j<4;j++){
     ctx.save();ctx.translate(96,96);ctx.rotate(j*Math.PI/2)
     ctx.beginPath();ctx.moveTo(-size,-size+length);ctx.lineTo(-size,-size+6)
     ctx.quadraticCurveTo(-size,-size,-size+6,-size);ctx.lineTo(-size+length,-size)
     ctx.strokeStyle=dark?'#52250eab':'#fff5d5de';ctx.lineWidth=line+3;ctx.stroke()
     ctx.strokeStyle=take?'#ad451f':bright;ctx.lineWidth=line;ctx.stroke()
     ctx.restore()
   }
 }
 if(state==='possible'){
   stud(96,96,14)
 }else if(state==='take'){
   corners(79,32,5);corners(67,17,3)
 }else if(active||state==='picked'){
   light(active?.53:.2)
   corners(82,active?44:30,active?6:4)
 }else if(style==='pin'){
   stud(155,155,origin?7:11)
 }else if(style==='wash'){
   const tint=ctx.createLinearGradient(0,0,192,192)
   tint.addColorStop(0,dark?'#ffc478':'#b96f26')
   tint.addColorStop(1,dark?'#fddba4':'#eb9a29')
   ctx.globalAlpha=origin?.24:.42;ctx.fillStyle=tint;ctx.fillRect(1,1,190,190)
 }else{
   ctx.globalAlpha=origin?.72:1
   corners(80,origin?18:27,origin?3:4.5)
 }
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace
 return tex
}
function inlayChoices(){
 const labels=['角镶','点漆','浅染']
 return `<div class="inlayPick"><small>${'上一手'}</small>${labels.map((label,i)=>`<button data-trace="${i}" aria-pressed="${(db.trace||0)===i}" onclick="chooseInlay(${i})"><i></i>${label}</button>`).join('')}</div>`
}
function chooseInlay(i){
 db.trace=i;persist()
 for(const b of document.querySelectorAll('[data-trace]'))b.setAttribute('aria-pressed',String(+b.dataset.trace===i))
 Model.remark()
}
