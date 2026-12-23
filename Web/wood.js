// Turned hard maple and ebonized walnut. All dimensions are in board squares.
function createWoodSet(){
  function geometry(T,type,detail) {
    const pos=[],norm=[],idx=[], sides=detail?112:48, steps=detail?15:7;
    const vec=([x,y])=>new T.Vector2(x,y);
    function add(g,x=0,y=0,z=0) {
      const start=pos.length/3;
      g.translate(x,y,z);
      for(const v of g.attributes.position.array) pos.push(v);
      for(const v of g.attributes.normal.array) norm.push(v);
      if(g.index)for(const j of g.index.array)idx.push(j+start);
      else for(let j=0;j<g.attributes.position.count;j++)idx.push(start+j);
      g.dispose();
    }
    function turn(path,warp) {
      const pts=[];
      for(const p of path){
        if(p.length===2)pts.push(vec(p));
        else pts.push(...new T.CubicBezierCurve(pts.at(-1),vec(p),vec(p.slice(2)),vec(p.slice(4))).getPoints(steps).slice(1));
      }
      const g=new T.LatheGeometry(pts,sides);
      if(warp){
        const v=g.attributes.position;
        for(let i=0;i<v.count;i++)warp(v,i,v.getX(i),v.getY(i),v.getZ(i));
        g.computeVertexNormals();
        for(let i=0;i<pts.length;i++){
          const a=g.attributes.normal,j=i+sides*pts.length;
          const k=new T.Vector3().fromBufferAttribute(a,i).add(new T.Vector3().fromBufferAttribute(a,j)).normalize();
          a.setXYZ(i,k.x,k.y,k.z);a.setXYZ(j,k.x,k.y,k.z);
        }
      }
      add(g);
    }
    function ball(r,h,y){
      add(new T.SphereGeometry(1,sides,detail?52:24).scale(r,h,r),0,y);
    }
    function cutout(shape,half,bevel,taper){
      const g=new T.ExtrudeGeometry(shape,{depth:half*2,curveSegments:steps,bevelSize:bevel,bevelThickness:bevel,bevelSegments:detail?7:4}).translate(0,0,-half);
      if(taper){
        const a=g.attributes.position;
        for(let i=0;i<a.count;i++)a.setZ(i,a.getZ(i)*taper(a.getX(i),a.getY(i)));
        g.computeVertexNormals();
      }
      add(g);
    }
    // A narrow recessed shadow line under the eased outer lip.
    const base=[[0,0],[.298,0],[.326,.006],[.339,.018],[.339,.031],[.333,.037],
      [.320,.041],[.322,.046],[.363,.053],[.375,.061],[.376,.072],[.37,.079]];
    const neck={p:[.657,.168],r:[.83,.266],n:[.295,.24],b:[1.014,.159],q:[1.135,.189],k:[1.218,.233]}[type];
    const [height,r]=neck;
    const waist={p:.120,r:.151,n:.20,b:.101,q:.095,k:.10}[type],mid=.08+.54*(height-.08);
    turn([...base,
      [waist+.035,.079+(height-.079)*.19,waist,mid-.18*(height-.08),waist,mid],
      [waist,mid+.20*(height-.08),waist+.014,height-.072*(height-.08),r,height],
      [r+.009,height+.01],[r+.009,height+.023],[r,height+.030],[0,height+.030]]);
    if(type==='p')ball(.213,.219,.841);
    if(type==='k'){
      turn([[0,1.239],[.212,1.239],[.227,1.251],[.227,1.267],
       [.177,1.292,.125,1.312,.108,1.373],[.121,1.384],[.122,1.398],[.069,1.409],[0,1.415]]);
      const cross=new T.Shape();
      cross.moveTo(-.052,1.389);cross.lineTo(.052,1.389);
      cross.bezierCurveTo(.026,1.49,.023,1.515,.129,1.481);
      cross.lineTo(.129,1.578);cross.bezierCurveTo(.029,1.552,.020,1.565,.055,1.679);
      cross.lineTo(-.055,1.679);cross.bezierCurveTo(-.02,1.565,-.029,1.552,-.129,1.578);
      cross.lineTo(-.129,1.481);cross.bezierCurveTo(-.023,1.515,-.026,1.49,-.052,1.389);
      cross.closePath();cutout(cross,.039,.009);
    }
    if(type==='q'){
      // Eight shallow petals are turned up at the rim and hollowed inside.
      turn([[0,1.151],[.163,1.151],[.136,1.191],
        [.131,1.243,.187,1.343,.255,1.429],[.256,1.441],[.248,1.447],[.22,1.445],
        [.19,1.419,.152,1.319,.119,1.307],[0,1.305]],(v,i,x,y,z)=>{
        const wave=(1-Math.cos(8*Math.atan2(z,x)))*.5*Math.max(0,(y-1.28)/.17)**2;
        v.setXYZ(i,x*(1-.125*wave),y-.084*wave,z*(1-.125*wave));
      });
      ball(.148,.166,1.312);ball(.052,.054,1.503);
    }
    if(type==='r'){
      turn([[0,.84],[.242,.84],[.26,.87],[.268,.88],[.269,.981],[.265,.991],[.173,.991],[.164,.967],[0,.965]]);
      for(let j=0;j<6;j++){
        const start=j*Math.PI/3+.084,arc=Math.PI/3-.32;
        const profile=[[.174,.987],[.269,.987],[.269,1.138],[.26,1.146],[.185,1.146],[.174,1.138],[.174,.987]];
        add(new T.LatheGeometry(profile.map(vec),detail?16:7,start,arc));
        for(const a of [start,start+arc]){
          const s=new T.Shape(profile.map(vec));
          add(new T.ShapeGeometry(s).rotateY(a-Math.PI/2));
        }
      }
    }
    if(type==='b'){
      // Soft onion dome with an oblique, inset saw cut through one side.
      turn([[0,1.036],[.12,1.036],[.181,1.095,.206,1.155,.196,1.216],
        [.181,1.324,.048,1.368,.026,1.471],[.019,1.479],[0,1.481]]);
      ball(.044,.045,1.487);
    }
    if(type==='n'){
      // A single beveled hardwood blank, thicker at the chest than the muzzle.
      const h=new T.Shape();
      h.moveTo(-.162,.306);
      h.bezierCurveTo(-.264,.625,-.384,1.129,-.059,1.213);
      h.lineTo(.035,1.319);h.lineTo(.045,1.181);
      h.bezierCurveTo(.133,1.163,.157,1.099,.183,1.042);
      h.lineTo(.36,.878);h.lineTo(.33,.797);h.lineTo(.254,.784);
      h.bezierCurveTo(.151,.867,.129,.816,.038,.92);
      h.bezierCurveTo(.008,.732,.033,.483,.173,.306);
      h.closePath();
      cutout(h,.101,.027,(x,y)=>1.02+.45*Math.max(0,.88-y)-.89*Math.max(0,x)-.55*Math.max(0,y-1.04));
      const crest=new T.Shape();
      crest.moveTo(-.145,.444);crest.bezierCurveTo(-.317,.716,-.391,1.201,-.008,1.247);
      crest.bezierCurveTo(-.254,1.089,-.188,.702,-.145,.444);
      cutout(crest,.032,.012);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    g.setIndex(idx);g.computeBoundingBox();return g;
  }
  function material(T,light,type){
    return new T.ShaderMaterial({
      side:T.DoubleSide,
      defines:{MAPLE:light?1:0,MITRE:type==='b'?1:0,STEED:type==='n'?1:0},
      uniforms:{offset:{value:'pnbrqk'.indexOf(type)*.747}},
      vertexShader:`
        attribute vec3 pattern;
        varying vec3 localP,worldP,worldN;
        void main(){
          localP=pattern;
          worldP=(modelMatrix*vec4(position,1.)).xyz;
          worldN=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*vec4(worldP,1.);
        }`,
      fragmentShader:`
        varying vec3 localP,worldP,worldN;
        uniform float offset;
        float hash(vec2 p){
          vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
          a+=dot(a,a.yzx+33.33);
          return fract((a.x+a.y)*a.z);
        }
        float noise(vec2 p){
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
           mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
        }
        float sq(float x){return x*x;}
        void main(){
          vec3 p=localP;
          vec3 V=normalize(cameraPosition-worldP),N=normalize(worldN);
          if(dot(N,V)<0.)N=-N;
          vec3 L=normalize(vec3(-.79,1.12,.36));
          float nv=clamp(dot(N,V),0.,1.);
          float rim=pow(1.-nv,3.);
          float sky=N.y*.5+.5;
          float wrap=clamp((dot(N,L)+.35)/1.35,0.,1.);
          float sheen=pow(max(0.,dot(normalize(V+L),N)),17.);
          float back=pow(max(0.,dot(N,normalize(vec3(.43,.65,-1.)))),5.);
          // An off-center log. Annual growth and pores remain fixed to the carving.
          vec2 q=p.xz+vec2(.233,.065)+.025*vec2(sin(p.y*3.8+offset),cos(2.2*p.y+offset));
          q*=vec2(.86,1.14);
          float radius=length(q)+.025*noise(q*8.+p.y*.55)+.009*noise(q*17.+p.y*.92);
          float band=radius*30.+offset;
          float aa=1.-smoothstep(.18,.82,fwidth(band));
          float core=sin(6.28318*band)*.5+.5;
          float late=aa*(pow(core,4.)-.27);
          float broad=noise(vec2(radius*41.,p.y*2.1))-.5;
          float ray=dot(q,vec2(.77,.43))+.004*noise(vec2(q.y*29.,p.y*4.));
          float fiber=noise(vec2(ray*393.,p.y*15.))-.5;
          float fine=noise(vec2((radius+ray*.41)*720.,p.y*39.))-.5;
          float fleck=noise(vec2(ray*689.,p.y*561.))-.5;
          float pores=(.25+.75*aa)*(fiber*.27+fine*.24+fleck*.13);
          float occlusion=.46+.54*smoothstep(.0,.086,p.y);
          occlusion*=1.-.58*exp(-sq((p.y-.041)*180.));
          #if MITRE == 1
            float line=p.y-.94*p.x-1.213;
            float cut=smoothstep(-.045,.003,p.x)*exp(-sq(line*37.));
            occlusion*=1.-.95*cut;
            sheen*=1.-cut;
          #endif
          #if STEED == 1
            float eye=exp(-sq((p.x-.119)*49.)-sq((p.y-1.077)*66.));
            float nose=exp(-sq((p.x-.309)*76.)-sq((p.y-.869)*81.));
            occlusion*=1.-.88*eye-.69*nose;
          #endif
          #if MAPLE == 1
            vec3 wood=vec3(.905,.645,.382)*(1.+.24*broad-.16*late+pores);
            vec3 lightColor=vec3(.99,.90,.76);
            float gloss=.137;
          #else
            vec3 wood=vec3(.084,.033,.016)*(1.+.52*broad-.34*late+1.85*pores);
            vec3 lightColor=vec3(.96,.886,.80);
            float gloss=.069;
          #endif
          vec3 C=wood*(.105+.205*sky+.74*wrap+.19*back);
          C+=wood*vec3(.21,.115,.046)*(1.-sky);
          C+=lightColor*gloss*(sheen+.63*back+rim*(.32+1.36*sky))*(1.+pores*.85);
          C*=occlusion;
          gl_FragColor=vec4(C,1.);
          #include <colorspace_fragment>
        }`
    });
  }
  return {geometry,material};
}
window.WoodSet=createWoodSet()
