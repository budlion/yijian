// Inlaid porcelain. Local 3D cells stay registered across the carved relief,
// including the ears and muzzle of the knight, with no cylindrical UV seam.
function createMosaicSet(){
  const neck={p:.65,b:.95,q:1.05,k:1.10,r:.89,n:.285}
  const palette={
    p:[0xffae28,0xb23219,0x14948c],
    n:[0x1140aa,0xe85126,0x008d8e],
    b:[0x039487,0x147bb0,0xf5ac21],
    r:[0xe34722,0xf09315,0x195485],
    q:[0xb90e37,0xf66440,0x08636b],
    k:[0x143895,0xffb610,0xbe2426]
  }
  function geometry(T,type,detail,carving){
    const source=carving(T,type,detail), p=source.attributes.position, n=source.attributes.normal
    const vertices=[], normals=[], index=Array.from(source.index.array), accent=[]
    const neckY=neck[type], tau=2*Math.PI
    const smooth=x=>{const u=Math.min(1,Math.max(0,x));return u*u*(3-2*u)}
    // Flared shoulders, an octagonal stem with shallow twisting lobes,
    // a low porcelain plinth, and a broader fan at the top of the royal pair.
    function carve(x,y,z){
      const r=Math.hypot(x,z),a=Math.atan2(x,z)
      let f=1
      if(type!=='n'){
        const u=(y-.28)/(neckY-.28)
        if(u>0&&u<1){
          const lobe=Math.cos(8*a-1.25*u)
          f+=Math.sin(u*Math.PI)*((type==='r'?.08:-.11)+.05*lobe)
        }
        if(type==='r')f+=.105*smooth((y-.64)/.5)
        if(type==='q')f+=smooth((y-1.16)/.24)*(.16+.04*Math.cos(a*10))
        if(type==='k')f+=smooth((y-1.22)/.16)*(.16+.046*Math.cos(a*8))
        if(type==='p')f+=smooth((y-.76)/.21)*.072
      }
      if(y<.28)f-=.07*Math.sin(Math.PI*y/.28)
      const h=y*.87+.13*Math.max(0,y-.28)+.035*smooth((y-.28)/.38)
      return [x*f,h,z*f]
    }
    const v=new T.Vector3(), t=new T.Vector3(), b=new T.Vector3(), a=new T.Vector3(), c=new T.Vector3()
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),center=carve(x,y,z)
      vertices.push(...center)
      v.fromBufferAttribute(n,i).normalize()
      if(Math.abs(v.y)>.9)t.set(1,0,0);else t.set(0,1,0)
      t.cross(v).normalize().multiplyScalar(.0001)
      b.crossVectors(v,t)
      a.set(...center)
      c.set(...carve(x+t.x,y+t.y,z+t.z)).sub(a)
      b.set(...carve(x+b.x,y+b.y,z+b.z)).sub(a)
      c.cross(b).normalize()
      normals.push(...(c.lengthSq()>.1?c:v).toArray())
      const pearl=type==='q'&&y>1.42&&Math.hypot(x,z)>.232
      const mane=type==='n'&&x<-.15&&y>.395&&y<1.22&&Math.hypot(x+.035,(y-.78)*.63)>.31
      const eye=type==='n'&&((x-.128)**2+(y-1.062)**2+(Math.abs(z)-.111)**2)<.00036
      accent.push(eye?3:pearl?1:mane?2:0)
    }
    source.dispose()
    function join(g,tag){
      const start=vertices.length/3
      for(const x of g.attributes.position.array) vertices.push(x)
      for(const x of g.attributes.normal.array) normals.push(x)
      for(const x of g.index.array) index.push(start+x)
      for(let k=0;k<g.attributes.position.count;k++) accent.push(tag)
      g.dispose()
    }
    function wire(radius,y,w,tag=1){
      join(new T.TorusGeometry(radius,w,detail?10:6,detail?96:48).rotateX(Math.PI/2).translate(0,y,0),tag)
    }
    wire(.353,.072,.0075)
    wire(.316,.132,.006)
    wire(.277,.225,.008)
    if(!['n','r'].includes(type)){
      wire(.231,neckY+.006,.009)
      wire(.171,neckY+.092,.0065)
    }
    if(type==='r')wire(.29,.905,.009)
    if(type==='k'||type==='q'){
      // Arch-shaped cloisonné ribs rising out of the collar.
      const count=type==='q'?10:8
      for(let i=0;i<count;i++){
        const phi=i*tau/count
        const profile=type==='q'?[[.15,1.18],[.192,1.26],[.235,1.318],[.319,1.435]]:
          [[.159,1.205],[.216,1.268],[.269,1.33],[.241,1.39],[.084,1.432]]
        const curve=new T.CatmullRomCurve3(profile.map(([r,y])=>new T.Vector3(r*Math.cos(phi),y,r*Math.sin(phi))))
        join(new T.TubeGeometry(curve,detail?24:12,.0065,6,false),1)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    g.setAttribute('inlay',new T.Float32BufferAttribute(accent,1))
    g.setIndex(index);g.computeBoundingBox()
    return g
  }
  function material(T,light,type){
    const colors=palette[type]
    return new T.ShaderMaterial({
      side:T.DoubleSide, extensions:{derivatives:true},
      uniforms:{
        pale:{value:light?1:0}, shoulder:{value:neck[type]},
        salt:{value:'pnbrqk'.indexOf(type)+.2},
        hueA:{value:new T.Color(colors[0])},hueB:{value:new T.Color(colors[1])},
        hueC:{value:new T.Color(colors[2])}
      },
      vertexShader:`
        attribute vec3 pattern;
        attribute float inlay;
        varying vec3 P,W,N;
        varying float detail;
        void main(){
          P=pattern; detail=inlay;
          W=(modelMatrix*vec4(position,1.)).xyz;
          N=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
        }`,
      fragmentShader:`
        varying vec3 P,W,N;
        varying float detail;
        uniform float pale,shoulder,salt;
        uniform vec3 hueA,hueB,hueC;
        vec3 rnd(vec3 q){
          q=fract(q*vec3(.1031,.1030,.0973));
          q+=dot(q,q.yxz+33.33);
          return fract((q.xxy+q.yxx)*q.zyx);
        }
        float band(float x,float r){return 1.-smoothstep(r,r+.004,abs(x));}
        void main(){
          vec3 v=normalize(cameraPosition-W),n=normalize(N);
          if(dot(n,v)<0.)n=-n;
          vec3 q=P*vec3(8.65,7.8,8.65)+vec3(salt,1.71,-salt);
          vec3 grid=floor(q),f=fract(q),id=vec3(0.);
          float first=10.,second=10.;
          // F2-F1, anti-aliased to subpixel size at board distance.
          for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++)for(int l=-1;l<=1;l++){
            vec3 off=vec3(float(j),float(k),float(l));
            vec3 r=rnd(grid+off);
            vec3 d=off+.12+.76*r-f;
            float dist=dot(d,d);
            if(dist<first){second=first;first=dist;id=r;}
            else second=min(second,dist);
          }
          float gap=(second-first)*.54;
          float aa=clamp(length(fwidth(q))*.23,.001,.18);
          float joint=1.-smoothstep(.008-aa,.008+aa,gap);
          float bevel=1.-smoothstep(.012,.038+aa,gap);
          float spark=clamp(.5+(dFdx(gap)-dFdy(gap))/(.007+fwidth(gap)),0.,1.);
          vec3 cream=vec3(.99,.846,.625),indigo=vec3(.007,.015,.044);
          vec3 base=mix(indigo,cream,pale);
          vec3 color=hueA;
          float field=id.y*.73+.27*(.5+.5*sin(9.*P.y+P.x*11.+salt));
          if(field<.26)color=hueB;
          if(field<.16)color=hueC;
          if(field<.08)color=vec3(.97,.52,.032);
          if(field>.68)color=base;
          if(field>.91)color=mix(cream,indigo,pale);
          if(detail>1.5)color=mix(hueB,hueC,step(.65,id.z));
          color*=mix(.65,1.04,pale)*(.83+.31*id.x);
          color=mix(color,cream,.09*pale);
          float solid=max(1.-smoothstep(.139,.147,P.y),band(P.y-.221,.016));
          if(salt!=1.2)solid=max(solid,band(P.y-shoulder-.008,.017));
          if(salt>5.&&P.y>1.448)solid=1.;
          if(detail>2.75){solid=1.;base=indigo;}
          color=mix(color,base,solid);
          vec3 l=normalize(vec3(-.83,1.06,.66));
          vec3 nv=normalize(n+(id-.5)*.082*(1.-solid));
          vec3 refl=reflect(-v,nv);
          float diffuse=.23+.63*max(0.,dot(nv,l))+.21*(nv.y*.5+.5);
          float rim=pow(1.-clamp(dot(v,nv),0.,1.),3.);
          float windowLight=pow(max(0.,dot(refl,l)),32.);
          float bounce=pow(max(0.,dot(refl,normalize(vec3(.91,.44,-.39)))),12.);
          float soft=pow(max(0.,dot(refl,normalize(vec3(-.6,.45,-.62)))),5.);
          vec3 glazed=color*diffuse;
          glazed+=vec3(.99,.95,.86)*(.42*windowLight+.128*bounce+.11*soft+.16*rim);
          glazed+=vec3(.06,.028,.009)*max(0.,-nv.y);
          vec3 bronze=vec3(.88,.45,.125)*(.18+.45*diffuse+.65*windowLight+.8*bounce+.42*rim);
          bronze+=vec3(.62,.54,.37)*pow(max(0.,refl.y),9.);
          vec3 edge=mix(vec3(.042,.015,.007),bronze,spark);
          glazed=mix(glazed,glazed*(.56+spark*.53),bevel*(1.-solid));
          glazed=mix(glazed,edge,joint*(1.-solid));
          if(detail>.79&&detail<1.23)glazed=bronze;
          glazed*=.58+.42*smoothstep(.001,.035,P.y);
          glazed*=1.-.31*band(P.y-.093,.005)-.19*band(P.y-.205,.006);
          gl_FragColor=vec4(glazed,1.);
          #include <colorspace_fragment>
        }`
    })
  }
  return {geometry,material}
}
window.MosaicSet=createMosaicSet()
