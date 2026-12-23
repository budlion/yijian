// Reusable, demand-rendered chess set. Coordinates are measured in board squares.
window.Model = (() => {
  let remark, active, renderer, idle, refreshBoard, changeSet;
  let elevation=38,azimuth=-21,magnification=1,redraw=null,saveView=null,transition=null;
  function view(pitch,yaw,scale=1,remember=null){
    saveView=remember;
    transition=null;
    elevation=Math.min(84,Math.max(19,Number(pitch)||44));
    azimuth=Number(yaw)||0;
    magnification=Math.min(2.5,Math.max(.72,scale));
    if(redraw)redraw();
  }
  const presets={reset:[54,-8,1],middle:[49,-12,1],classic:[41,-22,1]};
  function turnView(mode){
    let [p,y,z]=transition?.b||[elevation,azimuth,magnification];
    if(mode==='flip')y+=180;
    if(Object.hasOwn(presets,mode))[p,y,z]=presets[mode];
    if(mode==='close'){p=30;y=-26;z=1.26;}
    if(mode==='top'){p=78;y=0;z=1;}
    if(mode==='plus'||mode==='minus')z=Math.max(.72,Math.min(2.5,z*(mode==='plus'?1.14:1/1.14)));
    y=azimuth+((y-azimuth)%360+540)%360-180;
    transition={a:[elevation,azimuth,magnification],b:[p,y,z],duration:mode==='flip'?620:320};
    if(redraw)redraw();
  }
  function rememberView(){
    azimuth=(azimuth%360+540)%360-180;
    if(saveView)saveView(elevation,azimuth,magnification);
  }
  const cache=new Map(), retained=new Set();
  function reusable(name, factory) {
    if(!cache.has(name)){
      const item=factory();cache.set(name,item);retained.add(item);
    }
    return cache.get(name);
  }
  const types = ' pnbrqk';
  function stop(keepCanvas=false) {
    if(pending){pending.host.removeAttribute('aria-busy');pending=null}
    meshes.clearQueue();
    remark=null;changeSet=null;refreshBoard=null;redraw=null;transition=null;
    if (active) { active(keepCanvas); active = null; }
    clearTimeout(idle);
    idle = setTimeout(() => {
      meshes.close();
      for(const resource of retained)resource.dispose();
      cache.clear();retained.clear();
      if(renderer){renderer.dispose(); renderer.forceContextLoss(); renderer = null;}
    }, 8000);
  }

  // Turned glass and carved parts are combined into a single indexed mesh per piece.
  function carving(T, kind, detail) {
    const vertices = [], normals = [], indices = [];
    const V = (x,y,z) => new T.Vector3(x,y,z);
    const n = detail ? 112 : 48;
    function add(g, x=0,y=0,z=0, rz=0,ry=0) {
      g.rotateZ(rz).rotateY(ry).translate(x,y,z);
      const offset = vertices.length/3;
      for (const v of g.attributes.position.array) vertices.push(v);
      for (const v of g.attributes.normal.array) normals.push(v);
      if (g.index) { for (const i of g.index.array) indices.push(offset+i); }
      else for (let i=0;i<g.attributes.position.count;i++) indices.push(offset+i);
      g.dispose();
    }
    function orb(x,y,z,a,b=a,c=a,r=0) {
      add(new T.SphereGeometry(1,n/2,n/4).scale(a,b,c),x,y,z,r);
    }
    function turn(points) {
      add(new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),n));
    }
    function strand(pts,r) {
      const curve = new T.CatmullRomCurve3(pts.map(p=>V(...p)));
      add(new T.TubeGeometry(curve,detail?28:12,r,detail?10:6,false));
    }
    // Base with rolled foot, cove and torus.
    turn([[0,0],[.321,0],[.35,.008],[.37,.024],[.375,.045],[.373,.071],
      [.361,.084],[.33,.103],[.328,.116],[.341,.13],[.342,.15],[.332,.166],
      [.294,.194],[.27,.224],[.267,.238],[.283,.249],[.283,.269],[.27,.281],[0,.281]]);
    const height = {p:.65,b:.95,q:1.05,k:1.10}[kind];
    if(height) {
      turn([[0,.27],[.25,.27],[.223,.30],[.19,.35],[.163,.415],[.135,.5],
        [.118,height*.89],[.135,height-.05],[.177,height-.029],[.222,height-.014],
        [.235,height],[.233,height+.018],[.217,height+.032],[.164,height+.048],
        [.153,height+.068],[.17,height+.08],[.175,height+.095],[.162,height+.108],[0,height+.11]]);
    }
    if(kind==='p') orb(0,.924,0,.222);
    if(kind==='r') {
      turn([[0,.268],[.248,.268],[.211,.336],[.188,.68],[.198,.819],[.221,.856],
        [.268,.89],[.27,.92],[.255,.94],[.279,.96],[.284,1.01],[.282,1.03],[.179,1.03],[.17,1.01],[0,1.01]]);
      for(let i=0;i<6;i++) {
        const sector = new T.LatheGeometry([[.172,1],[.285,1],[.284,1.136],[.274,1.15],
          [.181,1.15],[.171,1.14],[.172,1]].map(p=>new T.Vector2(...p)),8,0,.69);
        const angle = i*Math.PI/3;
        add(sector,0,0,0,0,angle);
        for(const end of [0,.69]){
          const a=angle+end;
          add(new T.BoxGeometry(.005,.134,.107),.228*Math.sin(a),1.07,.228*Math.cos(a),0,a);
        }
      }
    }
    if(kind==='b'){
      // Cut the diagonal mitre opening out of a revolved surface using a half-plane clip.
      const profile = [[0,1.045],[.11,1.045],[.165,1.083],[.192,1.13],[.2,1.186],
        [.191,1.233],[.167,1.284],[.123,1.345],[.073,1.393],[.034,1.44],[0,1.45]];
      const geom=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n).toNonIndexed();
      const pos=geom.attributes.position, norm=geom.attributes.normal;
      const interp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
      function clip(poly, plane) {
        const result=[];
        for(let j=0;j<poly.length;j++){
          const a=poly[j],b=poly[(j+1)%poly.length],da=plane(a),db=plane(b);
          if(da>=0)result.push(a);
          if((da>=0)!==(db>=0))result.push(interp(a,b,da/(da-db)));
        }
        return result;
      }
      function tri(poly){
        for(let i=1;i<poly.length-1;i++)for(const v of [poly[0],poly[i],poly[i+1]]){
          indices.push(vertices.length/3); vertices.push(...v.slice(0,3)); normals.push(...v.slice(3));
        }
      }
      for(let i=0;i<pos.count;i+=3){
        const face=[i,i+1,i+2].map(j=>[pos.getX(j),pos.getY(j),pos.getZ(j),norm.getX(j),norm.getY(j),norm.getZ(j)]);
        const cut=v=>v[1]-.94*v[0]-1.204;
        for(const sign of [-1,1]){
          const plane=v=>sign*cut(v)-.028;
          const half=clip(face,plane);
          tri(half);
          const line=half.filter(v=>Math.abs(plane(v))<1e-7);
          if(line.length===2){
            const normal=[sign*.685,-sign*.728,0];
            const cap=[[-.024,1.204-.024*.94+sign*.028,0,...normal],
              ...line.map(v=>[...v.slice(0,3),...normal])];
            const [a,b,c]=cap;
            if(((b[0]-a[0])*c[2]-(c[0]-a[0])*b[2])*sign<0)cap.reverse();
            tri(clip(cap,v=>v[0]+.024));
          }
        }
        tri(clip(clip(clip(face,v=>.028-cut(v)),v=>cut(v)+.028),v=>-.024-v[0]));
      }
      add(new T.BoxGeometry(.006,.056,.37),-.027,1.204-.024*.94,0);
      geom.dispose();
      orb(0,1.466,0,.059);
    }
    // Pierced ogive gallery with a continuous inner rim, individually
    // swept ribs and seats for the finials. Both views share the silhouette.
    function rolled(r,y,width){
      add(new T.TorusGeometry(r,width,8,detail?96:48).rotateX(Math.PI/2),0,y);
    }
    function jewel(x,y,z,r,h=r){
      add(new T.SphereGeometry(1,detail?16:10,detail?10:6).scale(r,h,r),x,y,z);
    }
    if(kind==='r'){
      rolled(.27,.906,.012);rolled(.263,.958,.011)
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6
        jewel(.267*Math.sin(a),.927,.267*Math.cos(a),.011,.016)
      }
    }
    if(kind==='b'){
      rolled(.16,1.091,.011);rolled(.131,1.065,.009)
      turn([[0,1.502],[.042,1.503],[.045,1.523],[.023,1.539],[0,1.57]])
    }
    if(kind==='q'||kind==='k'){
      const king=kind==='k',count=king?8:10,root=king?1.208:1.158
      turn([[0,root-.016],[.144,root-.016],[.182,root+.026],[.196,root+.044],
        [.191,root+.062],[.165,root+.079],[.136,root+.1],[0,root+.1]])
      rolled(.18,root+.026,.012);rolled(.19,root+.061,.009)
      for(let i=0;i<count;i++){
        const a=i*2*Math.PI/count
        const pt=(r,h,delta=0)=>[r*Math.sin(a+delta),root+h,r*Math.cos(a+delta)]
        const high=king?.233:i%2?.286:.349
        const top=pt(king?.247:.289,high)
        for(const d of [-1,1]){
          const step=d*Math.PI/count
          strand([pt(.177,.06,step),pt(.225,.119,step*.92),pt(.259,high*.71,step*.51),top],king?.018:.016)
        }
        jewel(...top,king?.027:.032)
        jewel(...pt(.213,.109,Math.PI/count),.022,.034)
        if(king)strand([top,pt(.216,.31),pt(.143,.338),pt(.062,.334)],.019)
        for(let j=0;j<3;j++)jewel(...pt(.193,.044,j*Math.PI*2/(3*count)),.009)
      }
      if(king){
        orb(0,1.392,0,.179,.131,.179)
        turn([[0,1.477],[.064,1.49],[.095,1.524],[.09,1.55],[.052,1.568],[0,1.58]])
        rolled(.084,1.544,.012)
        const c=new T.Shape()
        c.moveTo(-.046,1.55)
        c.quadraticCurveTo(0,1.69,-.141,1.619)
        c.lineTo(-.127,1.67);c.lineTo(-.141,1.727)
        c.quadraticCurveTo(.006,1.646,-.057,1.796)
        c.lineTo(0,1.779);c.lineTo(.057,1.796)
        c.quadraticCurveTo(-.006,1.646,.141,1.727)
        c.lineTo(.127,1.67);c.lineTo(.141,1.619)
        c.quadraticCurveTo(0,1.69,.046,1.55);c.closePath()
        add(new T.ExtrudeGeometry(c,{depth:.046,bevelSize:.009,bevelThickness:.008,bevelSegments:3}),0,0,-.023)
        for(const d of [-1,1])jewel(0,1.673,.037*d,.038)
      }else{
        turn([[0,1.235],[.129,1.243],[.141,1.299],[.124,1.339],[.073,1.382],[.045,1.421],[0,1.438]])
        rolled(.065,1.405,.012);orb(0,1.469,0,.066,.08,.066)
      }
    }
    if(kind==='n'){
      // Swept elliptical stations follow the arched neck, poll, bridge and muzzle.
      const stations=[
        [0,.264,.242,.206,0],[-.014,.34,.226,.182,0],[-.061,.46,.216,.154,0],
        [-.112,.608,.197,.136,-.04],[-.14,.776,.172,.126,-.15],
        [-.125,.922,.166,.131,-.36],[-.065,1.041,.168,.138,-.80],
        [.018,1.074,.167,.146,-1.49],[.10,1.055,.146,.123,-1.99],
        [.164,1.015,.118,.103,-2.23],[.232,.94,.098,.093,-2.23],
        [.296,.877,.097,.092,-2.31],[.339,.848,.078,.085,-2.29],
        [.357,.824,.048,.069,-2.28],[.364,.812,.003,.003,-2.28]];
      const sections=detail?118:54, rings=detail?64:28;
      const lines=stations[0].map((_,i)=>new T.CatmullRomCurve3(stations.map((s,j)=>V(j,s[i],0)),false,'catmullrom',.43));
      const surface=[],faces=[];
      for(let i=0;i<=sections;i++){
        const [x,y,a,b,t]=lines.map(l=>l.getPoint(i/sections).y);
        for(let j=0;j<rings;j++){
          const phi=2*Math.PI*j/rings;
          const px=x+a*Math.cos(phi)*Math.cos(t),py=y+a*Math.cos(phi)*Math.sin(t);
          const cheek=Math.exp(-((px-.01)**2/.009+(py-.991)**2/.011));
          const eye=Math.exp(-((px-.13)**2/.001+(py-1.063)**2/.00052));
          const nostril=Math.exp(-((px-.321)**2/.00056+(py-.881)**2/.00023));
          const jaw=Math.exp(-((px-.297)**2/.0015+(py-.827)**2/.00007));
          surface.push(px,py,(b+.022*cheek-.013*eye-.018*nostril-.009*jaw)*Math.sin(phi));
          const l=i*rings+j,m=i*rings+(j+1)%rings;
          if(i<sections)faces.push(l,l+rings,m,m,l+rings,m+rings);
        }
      }
      const horse=new T.BufferGeometry();
      horse.setAttribute('position',new T.Float32BufferAttribute(surface,3));
      horse.setIndex(faces);horse.computeVertexNormals();add(horse);
      for(const sign of [-1,1]){
        const ear=new T.LatheGeometry([[.009,0],[.05,.035],[.047,.09],[.032,.147],[.017,.189],[.012,.195],[0,.199]].map(u=>new T.Vector2(...u)),32);
        ear.scale(1,1,.67);ear.rotateX(.18*sign);
        add(ear,-.033,1.157,.066*sign,-.17);
        
        orb(.122,1.085,.114*sign,.043,.013,.012,-.35);
        orb(.128,1.062,.111*sign,.019,.010,.012);
        
        orb(.313,.826,sign*.045,.047,.013,.024,-.57);
      }
      // Overlapping cheek planes and tapered waves above the withers.
      for(const d of [-1,1]){
        strand([[.094,1.079,.124*d],[.134,1.089,.12*d],[.165,1.064,.111*d]],.009)
        strand([[.046,1.184,.073*d],[.108,1.169,.064*d],[.183,1.103,.033*d]],.014)
        for(let j=0;j<6;j++){
          const y=1.17-j*.093,x=-.145-.163*Math.sin((j+.35)*.46)
          const curve=new T.CatmullRomCurve3([V(x,y,.088*d),V(x-.047,y-.058,.124*d),V(x+.009,y-.159,.135*d),V(x+.108,y-.22,.135*d)])
          const count=detail?30:15,g=new T.TubeGeometry(curve,count,.038,8,false),p=g.attributes.position
          for(let i=0;i<=count;i++){
            const u=i/count,c=curve.getPointAt(u),w=.025+.98*Math.sin(Math.PI*u)**.78
            for(let k=9*i;k<9*i+9;k++)p.setXYZ(k,c.x+(p.getX(k)-c.x)*w,c.y+(p.getY(k)-c.y)*w,c.z+(p.getZ(k)-c.z)*w*.61)
          }
          g.computeVertexNormals();add(g)
        }
      }
      // Swept, tapering locks follow the poll into the shoulder.
      for(const [off,width,end] of [[0,.049,.375],[.053,.036,.46],[.086,.024,.56]]){
        for(const sign of off?[1,-1]:[1]){
          const u=off*sign;
          const spine=new T.CatmullRomCurve3([
            V(-.04,1.209,u*.52),V(-.158,1.196-off*.39,u*.86),
            V(-.29+off*.45,1.086,u),V(-.354+off*.49,.9,u*1.07),
            V(-.344+off*.53,.735,u*1.24),V(-.29+off*.72,end+.09,u*1.36),
            V(-.205+off*.75,end,u*1.5)]);
          const count=detail?52:24,ring=detail?16:10;
          const geo=new T.TubeGeometry(spine,count,width,ring,false);
          const pos=geo.attributes.position;
          for(let i=0;i<=count;i++){
            const t=i/count,pt=spine.getPointAt(t);
            const f=.018+.982*Math.pow(Math.sin(t*Math.PI),.56);
            for(let j=0;j<=ring;j++){
              const k=i*(ring+1)+j;
              pos.setXYZ(k,pt.x+(pos.getX(k)-pt.x)*f,pt.y+(pos.getY(k)-pt.y)*f,pt.z+(pos.getZ(k)-pt.z)*f);
            }
          }
          geo.computeVertexNormals();add(geo);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setIndex(indices);g.computeBoundingBox();return g;
  }

  // Etched glass. Use local coordinates for fixed micrograin and softened
  // multiple scattering, retaining a dense rim around the translucent core.
  function satin(T,light,horse) {
    return new T.ShaderMaterial({
      side:T.DoubleSide, transparent:true, depthWrite:false, forceSinglePass:true,
      defines:{OPAL:light?1:0,HORSE:horse?1:0},
      vertexShader:`
        attribute vec3 pattern;
        varying vec3 worldP, worldN, localP;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          worldP=p.xyz;
          worldN=normalize(mat3(modelMatrix)*normal);
          localP=pattern;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        varying vec3 worldP, worldN, localP;
        float bell(float x){return exp(-x*x);}
        float noise3(vec3 p){
          p=fract(p*vec3(.1031,.1030,.0973));
          p+=dot(p,p.yzx+33.33);
          return fract((p.x+p.y)*p.z);
        }
        void main(){
          vec3 V=normalize(cameraPosition-worldP),N=normalize(worldN);
          if(dot(N,V)<0.)N=-N;
          float nv=clamp(dot(V,N),0.,1.);
          vec3 L=normalize(vec3(-.89,1.05,-.48));
          float wrap=clamp((dot(N,L)+.43)/1.43,0.,1.);
          float sky=N.y*.5+.5;
          float falloff=smoothstep(.03,.85,localP.y);
          float facing=pow(max(0.,1.-nv),2.2);
          float shoulder=pow(max(0.,dot(N,normalize(vec3(.3,.72,-.79)))),3.);
          float broad=pow(max(0.,dot(N,normalize(L+V))),9.);
          float bounce=pow(max(0.,dot(N,normalize(vec3(.96,-.36,.45)))),3.);
          float foot=bell((localP.y-.052)*25.);
          float cove=bell((localP.y-.108)*58.);
          float collar=bell((localP.y-.249)*57.);
          float scatter=(.28+.72*wrap)*facing+.24*shoulder;
          float grain=noise3(floor(localP*620.))-.5;
          float etch=noise3(floor(localP*275.))-.5;
          #if OPAL == 1
            vec3 core=vec3(.99,.867,.753)*(.185+.395*wrap+.19*sky+.086*falloff);
            vec3 C=core+vec3(.15,.102,.062)*bounce;
            C+=vec3(.87,.89,.9)*(.24*broad+.66*scatter);
            C+=vec3(.20,.12,.056)*(1.-sky)*(.36+facing);
            C+=vec3(.16,.106,.058)*foot;
            C*=1.-.19*cove-.09*collar;
            C*=1.+.070*grain+.032*etch;
          #else
            vec3 C=vec3(.012,.011,.013)*(.47+.90*wrap+.47*sky+.10*falloff);
            C+=vec3(.067,.058,.053)*bounce*.42;
            C+=vec3(.096,.094,.093)*broad;
            C+=vec3(.23,.214,.201)*scatter;
            C+=vec3(.158,.087,.039)*foot;
            C+=vec3(.034,.018,.01)*(1.-sky)*facing;
            C*=1.-.33*cove-.23*collar;
            C*=1.+.138*grain+.060*etch;
          #endif
          // Soft recesses behind the knight's brow and nostrils.
          
          #if HORSE == 1
          float ao=.32*bell(length((abs(localP)-vec3(.129,1.066,.128))*vec3(33.,45.,51.)));
          ao+=.42*bell(length((abs(localP)-vec3(.326,.885,.08))*vec3(38.,52.,50.)));
          C*=1.-ao;
          #endif
          float edge=bell((nv-.17)*4.1);
          float cut=bell((localP.y-.091)*120.);
          #if OPAL == 1
          C+=vec3(.18,.151,.123)*edge+vec3(.195,.133,.08)*cut;
          #else
          C+=vec3(.038,.030,.028)*edge+vec3(.064,.039,.022)*cut;
          #endif
          float thin=pow(1.-nv,1.35);
          float under=pow(max(0.,-N.y),2.);
          float haze=(.065+.31*thin+.06*under)*(.27+.73*bounce);
          #if HORSE == 1
          haze+=.16*smoothstep(1.2,1.37,localP.y)+.066*thin;
          #endif
          vec3 honey=vec3(.92,.56,.295);
          #if OPAL == 1
          C=mix(C,honey,.14*foot+.24*thin)+haze*honey;
          #else
          C+=honey*(.47*haze+.068*under*thin+.045*bell((localP.y-1.32)*19.));
          #endif
          C*=.66+.34*smoothstep(.0,.041,localP.y);
          vec3 excess=max(C-.86,vec3(0.));
          C=min(C,vec3(.86))+.14*(1.-exp(-excess/.14));
          float transmission=(.19+.10*foot+.045*falloff)*smoothstep(.035,.64,nv);
          transmission*=1.-.55*cove-.38*collar;
          #if OPAL == 0
            transmission*=.44;
          #endif
          gl_FragColor=vec4(clamp(C,vec3(0.),vec3(1.)),1.-transmission);
          #include <colorspace_fragment>
        }`
    });
  }

  const FrostSet={
    geometry:(T,type,detail)=>carving(T,type,detail),
    material:(T,light,type)=>satin(T,light,type==='n')
  }
  // Lengthen only the stem. Preserve spherical finials, collars, hoof and bases.
  function profile(T,craft,type,board){
    const g=craft.geometry(T,type,!board,carving)
    const pos=g.attributes.position,n=g.attributes.normal,raw=pos.clone()
    g.setAttribute('pattern',raw)
    const [bottom,top]=({p:[.19,.5],n:[.27,.78],b:[.23,.83],
      r:[.25,.72],q:[.24,.9],k:[.24,.94]})[type]
    // King : pawn = phi. Scale each rank uniformly, then distribute only
    // the residual height along the waist. Preserve round ornaments.
    const phi=(1+Math.sqrt(5))/2
    const target={p:1,r:1.16,n:1.28,b:1.36,q:1.49,k:phi}[type]
    const width={p:.805,r:.941,n:.954,b:.907,q:.931,k:.974}[type]
    const rawHeight=g.boundingBox.max.y
    const extra=target/width-rawHeight;g.userData.boardScale=width
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i),t=Math.max(0,Math.min(1,(y-bottom)/(top-bottom)))
      pos.setY(i,y+extra*t*t*(3-2*t))
      const dy=n.getY(i)/(1+6*extra*t*(1-t)/(top-bottom)),dx=n.getX(i),dz=n.getZ(i)
      const len=Math.hypot(dx,dy,dz)||1
      n.setXYZ(i,dx/len,dy/len,dz/len)
    }
    g.computeBoundingBox();g.computeBoundingSphere();
    if(board)g.userData.hitSpans=buildHitSpans(T,g);
    return g
  }

  // The carved parts are contiguous in each index buffer. Reject whole spans
  // by their local bounds before running precise ray/triangle tests, keeping
  // open crowns and gaps between pieces selectable exactly as drawn.
  function buildHitSpans(T,g){
    const v=g.attributes.position,idx=g.index.array,spans=[],point=new T.Vector3();
    for(let first=0;first<idx.length;first+=192){
      const end=Math.min(first+192,idx.length),bounds=new T.Box3();
      for(let i=first;i<end;i++)bounds.expandByPoint(point.fromBufferAttribute(v,idx[i]));
      spans.push({first,end,bounds});
    }
    return spans;
  }
  function picker(T){
    const inverse=new T.Matrix4(),local=new T.Ray(),hit=new T.Vector3();
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    return (ray,pieces)=>{
      let best=Infinity,nearest=null;
      for(const piece of pieces){
        const g=piece.geometry;
        local.copy(ray).applyMatrix4(inverse.copy(piece.matrixWorld).invert());
        if(!local.intersectsBox(g.boundingBox))continue;
        const idx=g.index.array,v=g.attributes.position;
        for(const {first,end,bounds} of g.userData.hitSpans){
          if(!local.intersectsBox(bounds))continue;
          for(let i=first;i<end;i+=3){
            a.fromBufferAttribute(v,idx[i]);
            b.fromBufferAttribute(v,idx[i+1]);
            c.fromBufferAttribute(v,idx[i+2]);
            if(!local.intersectTriangle(a,b,c,false,hit))continue;
            const dist=hit.applyMatrix4(piece.matrixWorld).distanceToSquared(ray.origin);
            if(dist<best){best=dist;nearest=piece}
          }
        }
      }
      return nearest;
    }
  }

  // Soft contact occlusion and a diffuse secondary lobe away from the window.
  function footprint(T,geometry,angle,light){
    const c=document.createElement('canvas');c.width=c.height=256;
    const ctx=c.getContext('2d');
    function wash(x,y,w,h,a) {
      ctx.save();ctx.translate(x,y);ctx.rotate(.6435);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(53,24,11,'+a+')');
      g.addColorStop(.5,'rgba(59,30,14,'+(a*.63)+')');
      g.addColorStop(1,'rgba(64,32,9,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    // Cache the projected silhouette once per carving. Penumbra widens
    // with distance above the board. x/z offsets follow the key light.
    const bins=new Map(),v=geometry.attributes.position;
    const co=Math.cos(angle),si=Math.sin(angle);
    for(let i=0;i<v.count;i++){
      const y=v.getY(i),k=Math.round(y*22);
      const x=v.getX(i)*co+v.getZ(i)*si,z=v.getZ(i)*co-v.getX(i)*si;
      if(!bins.has(k))bins.set(k,[x,x,z,z]);
      const q=bins.get(k);
      q[0]=Math.min(x,q[0]);q[1]=Math.max(x,q[1]);
      q[2]=Math.min(z,q[2]);q[3]=Math.max(z,q[3]);
    }
    for(const [k,[l,r,t,b]] of bins){
      const h=k/22, cx=128+103*((l+r)*.5+h*.5),cy=128+103*((t+b)*.5+h*.375);
      const spread=7+h*14;
      wash(cx,cy,Math.max(5,52*(r-l))+spread,Math.max(5,52*(b-t))+spread,light?.022:.032);
    }
    wash(132,131,64,56,.4);wash(128,128,48,48,.92);
    if(light){
      ctx.save();ctx.translate(151,145);ctx.rotate(.65);ctx.scale(.51,1);
      const g=ctx.createRadialGradient(0,0,0,0,0,30);
      g.addColorStop(0,'rgba(255,221,149,.04)');g.addColorStop(.55,'rgba(255,219,150,.08)');
      g.addColorStop(.72,'rgba(255,233,173,.07)');g.addColorStop(1,'rgba(255,235,186,0)');
      ctx.fillStyle=g;ctx.fillRect(-6,-31,38,62);ctx.restore();
    }
    const fade=ctx.createRadialGradient(128,128,74,128,128,127);
    fade.addColorStop(0,'#fff');fade.addColorStop(1,'rgba(255,255,255,0)');
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,256,256);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
  }
  function texture(T, shadow) {
    const c=document.createElement('canvas');c.width=c.height=shadow?128:512;
    const ctx=c.getContext('2d');
    if(shadow){
      const grad=ctx.createRadialGradient(64,64,0,64,64,64);
      for(const [p,a] of [[0,.62],[.4,.42],[.51,.19],[.73,.055],[1,0]])
        grad.addColorStop(p,'rgba(49,24,12,'+a+')');
      ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
    } else {
      ctx.fillStyle='#fffcf3';ctx.fillRect(0,0,512,512);
      let seed=72681;
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      for(let i=0;i<1550;i++){
        const y=rand()*580-32;
        ctx.beginPath();
        ctx.moveTo(0,y);
        for(let x=0;x<=512;x+=8){
          ctx.lineTo(x,y+8*Math.sin(y*.014+x*.009)+3*Math.cos(x*.022+y*.035)+rand()*.6);
        }
        ctx.strokeStyle='rgba(125,64,26,'+(.01+rand()*.075)+')';
        ctx.lineWidth=.2+rand()*1.3;ctx.stroke();
      }
    }
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
  }

  const trims=[
    [8.53,-.288,.093,.023],
    [8.58,-.25,.028,.01],
    [8.58,-.038,.163,.042],
    [8.47,-.022,.015,.008],
    [8.19,-.016,.012,.005],
    [8.125,-.009,.01,.004],
    [8.058,-.004,.005,.003],
  ];
  function frameGeometry(T,rimIndex){
    const [size,,depth,bevel]=trims[rimIndex];
    return reusable("frame:"+rimIndex,()=>{
      const r=.092,k=size/2-r,S=new T.Shape();
      S.moveTo(-k,-k-r);S.lineTo(k,-k-r);S.absarc(k,-k,r,-Math.PI/2,0,false);
      S.lineTo(k+r,k);S.absarc(k,k,r,0,Math.PI/2,false);
      S.lineTo(-k,k+r);S.absarc(-k,k,r,Math.PI/2,Math.PI,false);
      S.lineTo(-k-r,-k);S.absarc(-k,-k,r,Math.PI,1.5*Math.PI,false);
      // The playing surface hides the inner area of all seven inlays.
      // Leave one solid back, but never shade seven whole boards behind it.
      if(rimIndex>0){
        const opening=new T.Path();
        opening.moveTo(-3.91,-3.91);opening.lineTo(-3.91,3.91);
        opening.lineTo(3.91,3.91);opening.lineTo(3.91,-3.91);opening.closePath();
        S.holes.push(opening);
      }
      const geo=new T.ExtrudeGeometry(S,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4,curveSegments:5});
      geo.rotateX(-Math.PI/2);
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/9,.5+uv.getY(i)/9);
      return geo;
    });
  }
  const craftFor=index=>[window.WoodSet,window.MosaicSet,window.CrystalSet,FrostSet][index];
  const geometryKey=(theme,type,board)=>theme+(board?"board":"piece")+type;
  const pieceMaterial=(T,theme,type,color)=>reusable('finish'+theme+type+color,
    ()=>craftFor(theme).material(T,color>0,type));

  // Reuse the exact same geometry functions on both sides of the worker
  // boundary, including all four sets and both levels of detail. No network.
  const meshes=meshProcessor(
    ()=>[installThree.toString(),'\ninstallThree();\n',
      ...[createWoodSet,createMosaicSet,createCrystalSet,carving,profile,buildHitSpans,carveTask]
        .map(fn=>fn.toString()+'\n'),
      'const crafts=[createWoodSet(),createMosaicSet(),createCrystalSet(),{geometry:carving}];self.onmessage=carveTask;'],
    ({variant,type,board})=>profile(THREE,craftFor(variant),type,board),
    ({key},data)=>reusable(key,()=>data.isBufferGeometry?data:unpackCarving(THREE,data))
  );
  let pending=null;
  const required=subject=>typeof subject!=='string'||subject==='lineup'?'pnbrqk':
    subject==='studio'?'qkn':subject;
  function loadMeshes(subject,variant,urgent=true,prepare){
    const board=typeof subject!=='string',tasks=[];
    for(const type of required(subject)){
      const key=geometryKey(variant,type,board);
      if(!cache.has(key)){
        const job=meshes.submit(key,variant,type,board,urgent);
        tasks.push(prepare?job.then(done=>{if(done)prepare(type);return done}):job);
      }
    }
    return tasks;
  }
  function errorView(host){
    stop();
    host.dispatchEvent(new CustomEvent('modelerror',{bubbles:true}));
  }
  function show(host,subject,...args){
    if(typeof subject!=='string'&&refreshBoard)return showNow(host,subject,...args);
    const variant=chessFinish();
    if(pending?.host===host&&pending.variant===variant&&pending.subject===subject){
      pending.args=args;
      return;
    }
    stop();
    clearTimeout(idle);
    const tasks=loadMeshes(subject,variant);
    if(!tasks.length)return showNow(host,subject,...args);
    const ticket=pending={host,subject,args,variant};
    host.setAttribute('aria-busy','true');
    Promise.all(tasks).then(results=>{
      if(ticket!==pending||!host.isConnected||results.includes(false))return;
      pending=null;host.removeAttribute('aria-busy');
      try{showNow(host,subject,...ticket.args)}catch{errorView(host);return}
      host.dispatchEvent(new CustomEvent('modelready',{bubbles:true}));
    }).catch(()=>{if(ticket===pending)errorView(host)});
  }
  // Blend the old premultiplied framebuffer into the live 3D view. No image
  // readback, second WebGL context or duplicate set of meshes is required.
  function dissolve(T,r,texture){
    const layer=new T.Scene(),geometry=reusable("screenQuad",()=>new T.PlaneGeometry(2,2));
    const material=reusable("crossfade",()=>new T.ShaderMaterial({
      uniforms:{previous:{value:null}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 vUv;uniform sampler2D previous;void main(){gl_FragColor=texture2D(previous,vUv);}',
      transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,
      blendSrc:T.ConstantAlphaFactor,blendDst:T.OneMinusConstantAlphaFactor
    }));
    material.uniforms.previous.value=texture;
    const quad=new T.Mesh(geometry,material);
    quad.frustumCulled=false;
    layer.add(quad);
    return {
      paint(camera,amount){
        material.blendAlpha=amount;
        const clear=r.autoClear;
        r.autoClear=false;
        try{r.render(layer,camera)}finally{r.autoClear=clear}
      },
      dispose(){material.uniforms.previous.value=null;texture.dispose()}
    };
  }

  function showNow(host, subject, side, onSquare, selected=-1, targets=[], last=null, trail=null, swap=null) {
    // Retain the camera, position, shadow buffer and GL programs between moves.
    if (!swap && typeof subject!=='string' && refreshBoard) {
      refreshBoard(host,subject,side,onSquare,selected,targets,last,trail);
      return;
    }
    const cameraMove=transition;
    stop(!!swap);clearTimeout(idle);
    if(swap)transition=cameraMove;
    const T=window.THREE;
    const theme=chessFinish();
    const studio=subject==='studio',lineup=subject==='lineup';
    const board=typeof subject !== 'string';
    if (!renderer) renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    const r=renderer,canvas=r.domElement;
    r.shadowMap.enabled=false;r.shadowMap.type=T.PCFSoftShadowMap;
    r.setClearColor(0,0);

    canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:'+(board?'pointer':'grab');
    canvas.setAttribute('aria-label',board?'国际象棋立体棋盘':'拖动旋转，双指或滚轮缩放');
    if(canvas.parentNode!==host)host.appendChild(canvas);
    const scene=new T.Scene(), cam=new T.PerspectiveCamera(board?19:28,1,.1,95);
    const disposables=new Set(), own=v=>{disposables.add(v);return v};
    const mesh=(g,m,x=0,y=0,z=0)=>{
      const v=new T.Mesh(own(g),own(m));v.position.set(x,y,z);scene.add(v);return v;
    };
    const hemi=new T.HemisphereLight(0xfffaf3,0xe9c59e,1.58);scene.add(hemi);
    const key=new T.DirectionalLight(0xfff2e0,1.65);
    key.position.set(-4,8,-3);key.castShadow=false;
    scene.add(key);
    const edge=new T.DirectionalLight(0xfffdf9,1.0);edge.position.set(2,3,-5);scene.add(edge);
    const fill=new T.DirectionalLight(0xfffbf4,1.0);fill.position.set(3,1,2);scene.add(fill);
    // Write only the nearest surface before blending overlapping carved parts.
    const shell=theme>=2&&reusable("depthOnly",()=>new T.ShaderMaterial({vertexShader:'void main(){vec4 p=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:'void main(){gl_FragColor=vec4(0.);}',transparent:true,
      colorWrite:false,side:T.DoubleSide,forceSinglePass:true}));
    const flightMat=own(new T.MeshBasicMaterial({transparent:true,depthWrite:false}));
    const shadowGeo=reusable("contactPlane",()=>new T.PlaneGeometry(2.48,2.48));
    const set={}, pieces=[];
    const facing=(type,color,isBoard=board)=>isBoard?(type==='n'?color*.39:type==='b'?.34:0):type==='n'?.38:-.24;
    const contact=(variant,type,color,g,isBoard=board)=>reusable('contact'+variant+type+color+isBoard,
      ()=>footprint(T,g,facing(type,color,isBoard),color>0));
    function place(type,color,x,z,index) {
      if(!set[type])set[type]=cache.get(geometryKey(theme,type,board));
      const finish=pieceMaterial(T,theme,type,color);
      const model=mesh(set[type],finish,x,.006,z);
      if(finish.transparent){const depth=new T.Mesh(set[type],shell);
      depth.renderOrder=2;model.renderOrder=3;model.add(depth)}
      model.castShadow=false;model.receiveShadow=false;
      model.userData={index,type,color};pieces.push(model);
      const scale=board||lineup||studio?set[type].userData.boardScale:1;
      model.scale.setScalar(scale);
      model.rotation.y=facing(type,color);
      const shade=contact(theme,type,color,set[type]);
      const mat=reusable('shade'+theme+type+color+board,()=>new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
      const patch=mesh(shadowGeo,mat,x,.004,z);
      patch.resting=mat;
      patch.rotation.x=-Math.PI/2;patch.scale.setScalar(scale);
      model.patch=patch;
      return model;
    }
    let flip=board&&side?-1:1;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let flight=null,positionKey=null,drag=null,released=null;
    let markBoard,keyboard=-1,markEnd=0,aimed=-1;
    function discardTaken(){
      if(flight?.taken)for(const victim of flight.taken)scene.remove(victim,victim.patch);
    }
    function fly(time){
      const f=flight;
      if(f.start==null)f.start=time;
      const t=reduced.matches?1:Math.min(1,Math.max(0,(time-f.start)/f.duration));
      const u=f.startHeight?1-(1-t)**3:t*t*t*(10+t*(-15+6*t));
      const lift=f.startHeight*(1-u)+f.height*Math.sin(Math.PI*u)**2;
      const x=f.x+(f.tx-f.x)*u,z=f.z+(f.tz-f.z)*u;
      f.piece.position.set(x,.006+lift,z);
      const patch=f.piece.patch;
      patch.position.set(x+.44*lift,.004,z+.33*lift);
      patch.scale.setScalar(f.piece.scale.x*(1+.52*lift));
      flightMat.opacity=1/(1+2.7*lift);
      if(f.rook){
        f.rook.position.x=f.rookStart+(f.rookEnd-f.rookStart)*u;
        f.rook.patch.position.x=f.rook.position.x;
      }
      if(f.taken){
        const left=1-Math.min(1,Math.max(0,(t-.35)/.48))**2;
        for(const victim of f.taken){
          victim.scale.setScalar(victim.geometry.userData.boardScale*left);
          victim.patch.scale.copy(victim.scale);
          victim.visible=victim.patch.visible=left>0;
        }
      }
      if(t===1){
        discardTaken();
        patch.material=patch.resting;
        flight=null;
        markBoard?.(true)
        if(f.landed)queueMicrotask(f.landed);
      } else request();
    }
    const file=i=>flip*((i%8)-3.5),rank=i=>flip*((i>>3)-3.5);
    let centerY=.25,unit=1,display;
    if(board){
      const wood=reusable("maple",()=>texture(T,false));
      const plank=color=>reusable("plank:"+color,()=>new T.MeshStandardMaterial({color,map:wood,roughness:.66}));
      // Real rounded walnut edge, maple filet and recessed bronze reveal.
      function rim(top,depth,bevel){
        const geo=frameGeometry(T,rimIndex);
        const trim=[
          [0x422414,0xb99261,0x68452b,0x835333,0x33190c,0xd6b583,0x3f2413],
          [0x35231a,0xb29561,0x654334,0x765544,0x25383c,0xdaba78,0x3b3022],
          [0x19171b,0xa78957,0x24222a,0x302c30,0x121014,0xc6a866,0x131317],
          [0x633518,0xcf9461,0x955b33,0xb37c4c,0x542b14,0xeac081,0x57311c]
        ][theme][rimIndex++]
        const border=mesh(geo,plank(trim),0,top-depth-bevel,0);
        border.renderOrder=10-rimIndex;
        border.updateMatrix();border.matrixAutoUpdate=false;
      }
      let rimIndex=0;
      for(const [,top,depth,bevel] of trims)rim(top,depth,bevel);
      const ground=mesh(new T.PlaneGeometry(10.3,10.3),new T.MeshBasicMaterial({map:reusable("table-shadow",()=>{
        const c=document.createElement('canvas');c.width=c.height=256;
        const g=c.getContext('2d');g.shadowColor='#602c116e';g.shadowBlur=10;
        g.fillStyle='#613112';g.fillRect(21,21,214,214);
        return new T.CanvasTexture(c);
      }),transparent:true,depthWrite:false}),.09,-.43,.07);
      ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
      const square=reusable("tile",()=>new T.PlaneGeometry(1.001,1.001));
      const light=plank([0xd9b381,0xe2d4b9,0xdfd9ce,0xe5c193][theme]),dark=plank([0x74442c,0x776157,0x554f50,0x734229][theme]);

      // Only two draw calls for the 64 maple and walnut squares.
      for(let parity=0;parity<2;parity++){
        const tiles=own(new T.InstancedMesh(own(square),own(parity?dark:light),32));
        tiles.receiveShadow=true;tiles.matrixAutoUpdate=false;
        const transform=new T.Matrix4().makeRotationX(-Math.PI/2);
        let tile=0;
        for(let i=0;i<64;i++)if(((i+(i>>3))&1)===parity){
          tiles.setMatrixAt(tile++,transform.setPosition(file(i),0,rank(i)));
        }
        scene.add(tiles);
      }
      const inset=reusable('inset',()=>new T.PlaneGeometry(1,1))
      const marks=[]
      let used=0
      // Reuse the high-water count of overlays across drag and selection events.
      function paint(index,state){
        if(index==null||index<0||index>63)return
        const dark=((index%8+(index>>3))%2)===1
        const type=['corners','pin','wash'][db.trace]||'corners'
        const style=state==='origin'||state==='destination'?type:'corners'
        const key='inlay:'+style+state+dark
        const mat=reusable(key,()=>new T.MeshBasicMaterial({
          map:reusable(key+':map',()=>inlayTexture(T,style,state,dark)),
          transparent:true,depthWrite:false
        }))
        let m=marks[used++]
        if(!m){
          m=new T.Mesh(inset,mat)
          scene.add(m);marks.push(m)
        }
        m.visible=true;m.material=mat;m.scale.setScalar(1)
        m.position.set(file(index),.011,rank(index));m.rotation.x=-Math.PI/2
        m.renderOrder=1;m.name='inlay:'+state+':'+index
        m.userData.focus=state==='aim'||state==='destination'
      }
      markBoard=(animate=false)=>{
        used=0
        const options=drag?.options||targets,source=drag?.index??selected
        if(trail&&!flight?.landed&&source<0&&!options.length){
          paint(trail.from,'origin');paint(trail.to,'destination')
        }
        if(source>=0)paint(source,'picked')
        for(const i of options)paint(i,i===aimed?'aim':subject[i]?'take':'possible')
        if(keyboard>=0)paint(keyboard,'key')
        for(let i=used;i<marks.length;i++)marks[i].visible=false
        markEnd=animate&&!quiet()?performance.now()+115:0
        request()
      }
      remark=markBoard
      function pulse(time){
        if(!markEnd)return
        const rest=clamp((markEnd-time)/115,0,1)
        for(const m of marks)if(m.userData.focus)m.scale.setScalar(1-.18*rest**2)
        if(rest)request();else markEnd=0
      }
      display=pulse
      flightMat.map=reusable("flightTexture",()=>texture(T,true));
      mesh(shadowGeo,flightMat,0,-.24,0).rotation.x=-Math.PI/2;
      refreshBoard=(nextHost,state,reverse,callback,choice,options,move,previous)=>{
        subject=state;side=reverse;selected=choice;trail=previous;
        onSquare=callback;targets=options;
        if(host!==nextHost||canvas.parentNode!==nextHost){
          observer.disconnect();
          host=nextHost;host.appendChild(canvas);observer.observe(host);
          pointers.clear();
          resize();
        }
        const id=(reverse?'-':'+')+state.join(',');
        if(id!==positionKey){
          if(drag)releaseDrag(false)
          discardTaken()
          aimed=-1
          if(positionKey!==null)pointers.clear()
          positionKey=id;
          flight=null;
          flip=reverse?-1:1;
          const old=new Map(pieces.map(p=>[p.userData.index,p]));
          const castle=move&&Math.abs(state[move.to])===6&&Math.abs(move.to-move.from)===2;
          const rookTo=castle?(move.to+move.from)/2:-1;
          const rookFrom=castle?(move.to>move.from?move.from+3:move.from-4):-1;
          pieces.length=0;
          for(let i=0;i<64;i++){
            const value=state[i];
            if(!value)continue;
            const kind=types[Math.abs(value)];
            const source=move&&i===move.to?move.from:i===rookTo?rookFrom:i;
            let piece=old.get(source);
            if(piece&&piece.userData.type===kind&&piece.userData.color===Math.sign(value)){
              old.delete(source);pieces.push(piece);
              piece.userData.index=i;piece.position.set(file(i),.006,rank(i));
              piece.patch.position.set(file(i),.004,rank(i));
              piece.patch.material=piece.patch.resting;piece.patch.scale.setScalar(piece.scale.x);
            }else piece=place(kind,Math.sign(value),file(i),rank(i),i);
            if(move&&i===move.to&&Number.isInteger(move.from)&&move.from>=0&&move.from<64&&
                move.from!==i&&!state[move.from]&&!reduced.matches){
              const drop=released&&released.index===move.from;
              const x=drop?released.x:file(move.from),z=drop?released.z:rank(move.from),tx=file(i),tz=rank(i);
              const distance=Math.hypot(x-tx,z-tz);
              flightMat.map=piece.patch.resting.map;piece.patch.material=flightMat;
              flight={piece,x,z,tx,tz,landed:callback?.landed,startHeight:drop?released.lift:0,height:drop?0:kind==='n'?.66:.09+Math.min(distance,5)*.019,
                duration:drop?148:kind==='n'?316:Math.min(320,215+distance*24)};
            }
          }
          for(const p of old.values()){
            if(flight&&p.userData.color!==flight.piece.userData.color){
              (flight.taken??=[]).push(p)
            }else scene.remove(p,p.patch)
          }
          if(flight&&castle){
            flight.rook=pieces.find(p=>p.userData.index===rookTo);
            flight.rookStart=file(rookFrom);flight.rookEnd=file(rookTo);
            flight.height=.54;
          }
        }
        markBoard()
      };
    }else{
      if(studio||lineup){
        const group=studio?[['q',1,-.72,-.16],['k',-1,.68,-.22],['n',theme===2?-1:1,-.04,.42]]:
          Array.from('rnbkqp',(type,i)=>[type,side,(i-2.5)*.87,0]);
        for(const [type,color,x,z] of group)place(type,color,x,z,-1)
        display=pieces.find(v=>v.userData.type==="k")
      }else display=place(subject,side,0,0,-1);
      unit=display.geometry.boundingBox.max.y*display.scale.y;
      centerY=unit*.485;
      
    }
    let zoom=swap?.zoom??1,tilt=swap?.tilt??(studio?.135:lineup?.10:.19),w=0,h=0,frame=0;
    let yaw=swap?.yaw??0;
    if(!board)for(const piece of pieces)piece.rotation.y+=yaw;
    let blend=swap?.texture?dissolve(T,r,swap.texture):null,blendLast,elapsedBlend=0;
    function endBlend(){
      if(blend){blend.dispose();blend=null}
    }
    const corner=new T.Vector3();
    let camPitch,camYaw,camZoom,camAspect;
    function draw(time) {
      frame=0;
      if(!w||!h)return;
      if(flight)fly(time);
      if(board)display(time);
      if(drag){
        const d=drag,elapsed=Math.max(0,time-d.start)
        const q=quiet()?1:Math.min(1,elapsed/84)
        d.lift=quiet()?0:.16+((d.startLift||0)-.16)*(1-q)**3
        d.piece.position.set(d.x,.006+d.lift,d.z)
        const patch=d.piece.patch
        patch.position.set(d.x+.44*d.lift,.004,d.z+.33*d.lift)
        patch.scale.setScalar(d.piece.scale.x*(1+.52*d.lift))
        flightMat.opacity=1/(1+2.7*d.lift)
        if(q<1)request()
      }
      if(board&&transition){
        const q=transition;
        if(!q.start)q.start=time;
        const t=reduced.matches||document.body.classList.contains('still')?1:Math.min(1,(time-q.start)/q.duration);
        const f=t*t*t*(10+t*(-15+6*t));
        [elevation,azimuth,magnification]=q.a.map((v,i)=>v+(q.b[i]-v)*f);
        if(t<1)request();else {transition=null;rememberView()}
      }
      // Contact, movement and highlight changes leave the projection untouched.
      if(!board||camPitch!==elevation||camYaw!==azimuth||camZoom!==magnification||camAspect!==cam.aspect)
        updateCamera();
      if(!blend){r.render(scene,cam);return}
      // A slow first shader compilation must not consume the entire animation.
      if(blendLast!=null)elapsedBlend+=clamp(time-blendLast,0,40);
      blendLast=time;
      const t=quiet()?1:Math.min(1,elapsedBlend/(board?315:425));
      const u=Math.min(1,t*(board?1:1.28));
      const opacity=1-u*u*(3-2*u);
      // A small turn catches the edge light. Never rotate a live board or
      // disturb the player's chosen inspection angle.
      const turn=board?0:-.20*(1-t)**3;
      if(turn)for(const piece of pieces)piece.rotation.y+=turn;
      r.render(scene,cam);
      if(turn)for(const piece of pieces)piece.rotation.y-=turn;
      if(opacity>0)blend.paint(cam,opacity);
      if(t<1)request();else endBlend();
    }
    function updateCamera(){
      camPitch=elevation;camYaw=azimuth;camZoom=magnification;camAspect=cam.aspect;
      const halfTan=Math.tan(cam.fov*Math.PI/360);
      if(board) {
        // Project the board envelope onto camera axes, including the back rank.
        const rad=Math.PI/180,a=elevation*rad,yaw=azimuth*rad;
        const sa=Math.sin(a),ca=Math.cos(a),sy=Math.sin(yaw),cy=Math.cos(yaw);
        const margin=1.005;
        let d=0;
        centerY=.56;
        for(const y of [-.43,1.64]){
          const half=y>0?3.72:4.33;
          for(const x of [-half,half])for(const z of [-half,half]){
            const front=x*sy+z*cy,side=x*cy-z*sy,up=y-centerY;
            const depth=front*ca+up*sa;
            const span=Math.max(Math.abs(side)/cam.aspect,Math.abs(up*ca-front*sa));
            d=Math.max(d,depth+margin*span/halfTan);
          }
        }
        d/=magnification;
        cam.position.set(d*ca*sy,centerY+d*sa,d*ca*cy);
      } else {
        const stacked=lineup&&cam.aspect<1.17;
        if(lineup){
          centerY=unit*(stacked?1.06:.485);
          pieces.forEach((v,i)=>{
            const x=stacked?((i%3)-1)*.94:(i-2.5)*.87
            const y=stacked&&i<3?unit*1.15:0
            v.position.set(x,y+.006,0);v.patch.position.set(x,y+.004,0)
          })
        }
        const d=stacked?Math.max(1.28*unit,1.58/cam.aspect)/(halfTan*zoom):Math.max(unit*(studio?.66:.62),(studio?1.33:lineup?2.86:.55)/cam.aspect)/(halfTan*zoom);
        cam.position.set(0,centerY+d*Math.sin(tilt),d*Math.cos(tilt));
      }
      cam.lookAt(0,centerY,0);cam.updateProjectionMatrix();
      if(board){
        // Center the projected envelope including the taller crown, not the table origin.
        cam.updateMatrixWorld()
        let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
        const v=corner
        for(const y of [-.43,0,1.64]){
          const half=y>0?3.72:4.33
          for(const x of [-half,half])for(const z of [-half,half]){
            v.set(x,y,z).project(cam)
            left=Math.min(left,v.x);right=Math.max(right,v.x)
            bottom=Math.min(bottom,v.y);top=Math.max(top,v.y)
          }
        }
        const k=1.956*magnification/Math.max(right-left,top-bottom)
        const mat=cam.projectionMatrix.elements
        mat[0]*=k;mat[5]*=k;mat[8]=k*(left+right)/2;mat[9]=k*(top+bottom)/2
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
      }
    }
    const request=()=>{if(!frame)frame=requestAnimationFrame(draw)};
    if(board)redraw=request;
    canvas.setAttribute('aria-label',board?'拖动空白位置旋转和倾斜，滚轮或双指缩放，拖动己方棋子走棋':'拖动旋转，滚轮或双指缩放');
    function resize(entries){
      const scale=Math.min(window.devicePixelRatio||1,board?2:2.5)
      const rect=entries?.[0]?.contentRect;
      const width=rect?Math.round(rect.width):host.clientWidth;
      const height=rect?Math.round(rect.height):host.clientHeight;
      if(w===width&&h===height&&r.getPixelRatio()===scale)return;
      w=width;h=height;if(!w||!h)return;
      cam.aspect=w/h;
      // Changing DPR and size separately reallocates the multisample buffer twice.
      if(r.getPixelRatio()!==scale||canvas.width!==Math.floor(w*scale)||canvas.height!==Math.floor(h*scale))
        r.setDrawingBufferSize(w,h,scale);
      request();
    }
    // Let layout settle before requesting dimensions. Reading clientWidth
    // after constructing the entire board forces a synchronous reflow.
    const observer=new ResizeObserver(resize);observer.observe(host);
    if(swap)resize();
    window.addEventListener("resize",resize);
    const pickPiece=board&&picker(T),ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0);
    const quiet=()=>reduced.matches||document.body.classList.contains('still')
    const uv=new T.Vector2(),planePoint=new T.Vector3();
    function floorPoint(e,rect,out=planePoint){
      ray.setFromCamera(uv.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height),cam)
      return ray.ray.intersectPlane(floor,out)
    }
    function indexOfPoint(point){
      const x=Math.floor(4+point.x*flip),z=Math.floor(4+point.z*flip)
      return x>=0&&x<8&&z>=0&&z<8?x+z*8:-1
    }
    function squareAt(e,groundOnly=false,rect=canvas.getBoundingClientRect()) {
      const point=floorPoint(e,rect);
      if(!point)return -1;
      const ground=indexOfPoint(point);
      if(groundOnly||targets.includes(ground))return ground;
      const hit=pickPiece(ray.ray,pieces);
      return hit?hit.userData.index:ground;
    }
    const pointers=new Map(), clamp=T.MathUtils.clamp;
    function releaseDrag(animate=true){
      if(!drag)return;
      const {piece,index}=drag;
      aimed=-1
      if(animate&&!quiet()){
        flight={piece,x:drag.x,z:drag.z,tx:file(index),tz:rank(index),startHeight:drag.lift,height:.025,duration:188,returning:true}
        drag=null;canvas.style.cursor='pointer';markBoard();return
      }
      piece.patch.scale.setScalar(piece.scale.x)
      piece.position.set(file(index),.006,rank(index));
      piece.patch.position.set(file(index),.004,rank(index));
      piece.patch.material=piece.patch.resting;
      drag=null;canvas.style.cursor='pointer';markBoard();
    }
    function distance(){
      const [a,b]=pointers.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
    }
    let multi=false,wheelTimer;
    function orbit(dx,dy){
      transition=null;
      azimuth-=dx*270/Math.max(400,w);
      elevation=clamp(elevation+dy*125/Math.max(400,h),19,84);
      request();
    }
    function cancelGrab(){
      pointers.clear();multi=false;releaseDrag();aimed=-1
      if(board){canvas.style.cursor='pointer';markBoard()}
    }
    function aimAt(point){
      const d=drag
      const to=indexOfPoint(point)
      if(to<0)return -1
      const x=Math.floor(4+flip*d.x),z=Math.floor(4+flip*d.z)
      const base=x>=0&&x<8&&z>=0&&z<8?x+8*z:-1
      return d.options.includes(to)?to:d.options.includes(base)?base:-1
    }
    function grab(p){
      const piece=pieces.find(piece=>piece.userData.index===p.index)
      if(!piece)return
      const options=onSquare.targets?.(p.index)||[]
      if(!options.length)return
      if(flight){
        if(!flight.returning)return
        if(flight.piece!==piece){
          const f=flight
          f.piece.position.set(f.tx,.006,f.tz)
          f.piece.patch.position.set(f.tx,.004,f.tz)
          f.piece.patch.material=f.piece.patch.resting
          f.piece.patch.scale.copy(f.piece.scale)
        }
        flight=null
      }
      const lift=piece.position.y-.006
      drag={piece,index:p.index,start:performance.now(),startLift:lift,lift,
        x:piece.position.x,z:piece.position.z,options,moved:false}
      p.ox=drag.x;p.oz=drag.z
      canvas.style.cursor='grabbing'
      flightMat.map=piece.patch.resting.map;piece.patch.material=flightMat;flightMat.opacity=1
      markBoard()
    }
    function updateGrab(e,p){
      if(!drag)return
      const point=floorPoint(e,p.box)
      if(!point)return
      drag.moved=true
      drag.x=clamp(p.ox+point.x-p.anchor.x,-4.24,4.24)
      drag.z=clamp(p.oz+point.z-p.anchor.z,-4.24,4.24)
      const to=aimAt(point)
      if(to!==aimed){aimed=to;markBoard(true)}
      request()
    }
    if(board){
      canvas.tabIndex=0
      window.addEventListener('blur',cancelGrab)
    }else canvas.removeAttribute('tabindex')
    const events={
      keydown(e){
        if(!board||!onSquare||screen==='game'&&replay)return
        if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();cancelGrab();return}
        const step={ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.key]
        if(!step&&!['Enter',' '].includes(e.key))return
        e.preventDefault()
        if(keyboard<0)keyboard=selected>=0?selected:flip===1?52:12
        else if(step){
          const next=keyboard+flip*step
          if(next>=0&&next<64&&(Math.abs(step)===8||next>>3===keyboard>>3))keyboard=next
        }
        if(!step)onSquare(keyboard,null,false)
        const square=String.fromCharCode(97+keyboard%8)+(8-(keyboard>>3))
        canvas.setAttribute('aria-label',square+' '+pieceName('chess',subject[keyboard]))
        markBoard()
      },
      blur(){if(board){keyboard=-1;markBoard()}},

      contextmenu(e){if(board)e.preventDefault()},
      pointerdown(e){
        if(e.button!==0&&!(board&&e.button===2))return;
        const rotating=board&&(e.button===2||e.shiftKey)
        const box=board?canvas.getBoundingClientRect():null
        const index=board&&!rotating&&!pointers.size?squareAt(e,false,box):null;
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,index,orbit:rotating,positionKey});
        keyboard=-1
        if(board&&pointers.size===1&&Number.isInteger(index)&&index>=0&&onSquare?.canDrag?.(index)){
          const p=pointers.get(e.pointerId)
          p.box=box;p.anchor=planePoint.clone();grab(p)
        }
        canvas.setPointerCapture(e.pointerId);
        if(board&&pointers.size>1){releaseDrag();multi=true}
        if(board)transition=null;
        if(!board)canvas.style.cursor='grabbing';
      },
      pointermove(e){
        const prev=pointers.get(e.pointerId);
        if(!prev)return;
        if(board){
          const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
          if(multi){
            if(pointers.size===2){
              const d=distance();prev.x=e.clientX;prev.y=e.clientY;
              magnification=clamp(magnification*distance()/d,.72,2.5);
              orbit(dx*.5,dy*.5);
            }
            return;
          }
          if(!prev.orbit&&!onSquare?.canDrag?.(prev.index)&&Math.hypot(dx,dy)>=6)prev.orbit=true;
          if(prev.orbit){
            canvas.style.cursor='grabbing';prev.x=e.clientX;prev.y=e.clientY;
            orbit(dx,dy);return;
          }
          if(flight||!prev.anchor||!onSquare?.canDrag?.(prev.index))return;
          if(!drag&&Math.hypot(e.clientX-prev.x,e.clientY-prev.y)<3)return;
          if(!drag)grab(prev)
          if(drag&&Math.hypot(dx,dy)>3)updateGrab(e,prev)
          return
        }
        const before=pointers.size===2?distance():0;
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(before)zoom=clamp(zoom*distance()/before,.62,2.5);
        else {
          const angle=(e.clientX-prev.x)*.014;
          yaw+=angle;
          for(const piece of pieces)piece.rotation.y+=angle;
          tilt=clamp(tilt+(e.clientY-prev.y)*.01,.025,1.33);
        }
        request();
      },
      pointerup(e){
        const p=pointers.get(e.pointerId);
        pointers.delete(e.pointerId);
        if(!board)canvas.style.cursor='grab';
        if(board&&(multi||p?.orbit)){
          if(!pointers.size){multi=false;canvas.style.cursor='grab';rememberView()}
          return;
        }
        if(board&&p&&onSquare){
          if(p.positionKey!==positionKey){releaseDrag(false);return}
          const far=Math.hypot(e.clientX-p.x,e.clientY-p.y)>=6
          if(drag&&(drag.moved||far)){p.box=canvas.getBoundingClientRect();updateGrab(e,p)}
          if(drag?.moved){
            const from=drag.index,target=aimed
            if(target>=0&&onSquare.legal?.(from,target)){
              released=drag;drag=null;aimed=-1;canvas.style.cursor='pointer'
              onSquare(target,from,true)
              if(!flight&&released?.piece.userData.index===from){drag=released;releaseDrag()}
            }else {
              releaseDrag()
              const missed=squareAt(e,true)
              if(missed>=0&&missed!==p.index)missAt(e)
            }
          }else{
            if(drag)releaseDrag(false)
            if(!far&&p.index>=0)onSquare(p.index,null,false)
          }
          released=null;
        }
      },
      lostpointercapture(e){if(pointers.has(e.pointerId))cancelGrab()},
      pointercancel(){cancelGrab()},
      wheel(e){
        e.preventDefault();
        if(!board)zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.62,2.5);
        else {
          transition=null;
          if(Math.abs(e.deltaX)>Math.abs(e.deltaY))orbit(-e.deltaX,0);
          else magnification=clamp(magnification*Math.exp(-e.deltaY*(e.ctrlKey?.009:.0015)),.72,2.5);
          clearTimeout(wheelTimer);wheelTimer=setTimeout(rememberView,180);
        }
        request();
      }
    };
    if(board)refreshBoard(host,subject,side,onSquare,selected,targets,last,trail);
    for(const name in events)canvas.addEventListener(name,events[name],{passive:false});
    // Speculation is bounded to a single job. Warm the chosen board while
    // viewing the studio, then prepare other materials during idle periods.
    let timer,idleJob,loading,revision=0;
    const busy=()=>pointers.size||transition||flight||blend||frame||document.hidden;
    function prime(variant,type,isBoard){
      const g=cache.get(geometryKey(variant,type,isBoard));
      if(!g)return;
      const sample=new T.Group();
      for(const color of [1,-1]){
        r.initTexture(contact(variant,type,color,g,isBoard));
        sample.add(new T.Mesh(g,pieceMaterial(T,variant,type,color)));
      }
      r.compileAsync(sample,cam,scene).catch(()=>{});
    }
    // Precompute the compact board meshes while the showroom is blending.
    // This is CPU-only work on the worker and never runs on the fallback.
    if(!board&&blend&&meshes.background)
      Promise.all(loadMeshes([],theme,false)).catch(()=>{});
    const warmup=[];
    if(!board&&!cache.has('maple'))warmup.push([theme,'maple',true]);
    if(!board)trims.forEach((_,i)=>{
      if(!cache.has('frame:'+i))warmup.push([theme,i,true]);
    });
    if(!board)for(const type of 'pnbrqk')warmup.push([theme,type,true]);
    if(studio||board&&host.closest('.matchDesk')){
      for(const variant of [3,0,1,2])if(variant!==theme){
        for(const type of required(subject))warmup.push([variant,type,board]);
      }
    }
    function schedule(){
      if(!warmup.length||revision)return;
      if(window.requestIdleCallback)idleJob=requestIdleCallback(prepare);
      else prepare();
    }
    async function prepare(){
      if(revision)return;
      if(busy()){timer=setTimeout(schedule,blend?65:250);return}
      const [variant,type,isBoard]=warmup.shift();
      if(type==='maple'||typeof type==='number'){
        if(type==='maple')r.initTexture(reusable('maple',()=>texture(T,false)));
        else frameGeometry(T,type);
        timer=setTimeout(schedule,12);return;
      }
      const key=geometryKey(variant,type,isBoard);
      if(!cache.has(key)){
        try{await meshes.submit(key,variant,type,isBoard,false)}catch{return}
      }
      if(revision)return;
      if(!busy())prime(variant,type,isBoard);
      if(warmup.length)timer=setTimeout(schedule,variant===theme?12:55);
    }
    function cancelPreparation(){
      revision++;
      clearTimeout(timer);
      if(idleJob!=null)cancelIdleCallback(idleJob);
      cancelAnimationFrame(loading);
      meshes.clearQueue();
    }
    if(warmup.length)timer=setTimeout(schedule,board?480:80);
    function exchange(next=subject,color=side){
      let texture=null;
      if(!quiet()&&w&&h&&Math.max(canvas.width,canvas.height)<=r.capabilities.maxTextureSize){
        // Render once here because WebGL may discard its drawing buffer
        // between frames. A second click starts at the current blend.
        cancelAnimationFrame(frame);
        draw(performance.now());
        texture=new T.FramebufferTexture(canvas.width,canvas.height);
        r.copyFramebufferToTexture(new T.Vector2(),texture);
      }
      const sameView=subject===next;
      showNow(host,next,color,onSquare,selected,targets,null,trail,
           {texture,yaw,zoom:sameView?zoom:1,tilt:sameView?tilt:undefined});
    }
    changeSet=(...args)=>{
      cancelPreparation();
      const variant=chessFinish(),id=revision,next=args[0]??subject;
      // As soon as one worker buffer arrives, prepare its two materials.
      // Buffer transfer, compilation and the next carving can overlap.
      const queue=loadMeshes(next,variant,true,type=>{
        if(id===revision&&!pointers.size&&!flight)prime(variant,type,board);
      });
      // Keep the previous scene fully interactive until the replacement is
      // resident. Never install a stale position, piece or camera snapshot.
      const handoff=()=>{
        if(id!==revision)return;
        if(pointers.size||drag||flight){loading=requestAnimationFrame(handoff);return}
        try{exchange(...args)}catch{errorView(host)}
      };
      if(!queue.length){loading=requestAnimationFrame(handoff);return}
      Promise.all(queue).then(results=>{
        if(id!==revision||results.includes(false))return;
        loading=requestAnimationFrame(handoff);
      }).catch(()=>{if(id===revision)errorView(host)});
    };
    active=keepCanvas=>{
      endBlend();
      cancelPreparation();
      clearTimeout(wheelTimer);
      window.removeEventListener("blur",cancelGrab);window.removeEventListener("resize",resize);cancelAnimationFrame(frame);observer.disconnect();
      for(const name in events)canvas.removeEventListener(name,events[name]);
      for(const d of disposables)if(!retained.has(d))d.dispose();
      key.shadow.dispose();r.renderLists.dispose();
      if(!keepCanvas)canvas.remove();
    };
  }
  function swap(...args){
    if(!changeSet)return false;
    changeSet(...args);
    return true;
  }
  return {show,stop,view,presets,turnView,swap,remark:()=>remark?.(),
    waiting:host=>!!host&&pending?.host===host,
    get background(){return meshes.background}
  };
})();
