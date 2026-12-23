// Onyx Crown. Rolled plinths, deeply fluted stems and individually arched coronets.
function createCrystalSet(){
 function geometry(T,type,detail,carving){
  const positions=[],normals=[],alloys=[],indices=[];
  const n=detail?96:48,tau=2*Math.PI;
  function add(g,alloy=0,from=-Infinity){
   const p=g.attributes.position, normal=g.attributes.normal, map=new Map();
   const id=i=>g.index?g.index.array[i]:i;
   for(let i=0;i<(g.index?.count??p.count);i+=3){
    if(from!==-Infinity&&Math.min(p.getY(id(i)),p.getY(id(i+1)),p.getY(id(i+2)))<from)continue;
    for(let j=i;j<i+3;j++){
     const k=id(j);
     if(!map.has(k)){
      map.set(k,positions.length/3);
      positions.push(p.getX(k),p.getY(k),p.getZ(k));
      normals.push(normal.getX(k),normal.getY(k),normal.getZ(k));
      alloys.push(alloy);
     }
     indices.push(map.get(k));
    }
   }
   g.dispose();
  }
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const turn=(points,m=0,count=n)=>add(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),count),m);
  function ring(r,y,t,m=1){
   add(new T.TorusGeometry(r,t,detail?10:6,n).rotateX(Math.PI/2).translate(0,y,0),m);
  }
  function orb(x,y,z,r,m=0,h=r,w=r){
   const s=r<.047?(detail?14:8):(detail?48:24);
   add(new T.SphereGeometry(1,s,s/2).scale(r,h,w).translate(x,y,z),m);
  }
  function beadCircle(count,r,y,size){
   for(let i=0;i<count;i++)orb(r*Math.cos(i*tau/count),y,r*Math.sin(i*tau/count),size,1);
  }
  function wire(path,r,metal=1){
   const c=new T.CatmullRomCurve3(path.map(a=>v(...a)));
   add(new T.TubeGeometry(c,detail?36:16,r,detail?10:6,false),metal);
  }
  // Continuous parametric rings with a welded seam.
  function relief(points,count,adjust){
   const p=[],ix=[];
   points.forEach(([r,y,k],j)=>{
    for(let i=0;i<count;i++){
     const a=i*tau/count,[rr,yy]=adjust(r,y,k,a);
     p.push(rr*Math.cos(a),yy,rr*Math.sin(a));
     if(j){
      const h=j*count+i,l=j*count+(i+1)%count;
      ix.push(h-count,h,l,l,l-count,h-count);
     }
    }
   });
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setIndex(ix);g.computeVertexNormals();add(g);
  }
  turn([[0,0],[.324,0],[.348,.006],[.366,.016],[.376,.032],[.378,.063],[.373,.077],
   [.365,.086],[.348,.092],[.335,.095],[.33,.105],[.33,.115],[.347,.127],[.35,.144],
   [.342,.16],[.318,.181],[.296,.188],[.268,.194],[.258,.204],[.261,.215],[.279,.226],
   [.284,.247],[.28,.266],[.267,.278],[.247,.286],[0,.286]]);
  ring(.331,.105,.0068);
  const h={k:1.066,q:1.009,b:.949,p:.642}[type];
  if(h){
   const lift=h-.28;
   const profile=[[.243,0,0],[.239,.046,.2],[.223,.091,.8],[.2,.15,1],[.177,.232,1],
    [.151,.35,1],[.136,.5,1],[.132,.65,1],[.136,.766,1],[.147,.82,.97],
    [.166,.868,.8],[.185,.902,.2],[.187,.94,0]];
   relief(profile.map(([r,y,k])=>[r,.277+lift*y,k]),detail?144:72,
    (r,y,k,a)=>[r-k*.014*(.5+.5*Math.cos(12*a))**1.75,y]);
   turn([[0,h-.078],[.167,h-.078],[.18,h-.062],[.218,h-.037],[.24,h-.018],
    [.243,h-.006],[.237,h+.005],[.191,h+.025],[.154,h+.037],
    [.144,h+.048],[.143,h+.065],[.161,h+.077],[.171,h+.09],[.164,h+.103],[0,h+.103]]);
   ring(.146,h+.058,.009);
  }
  if(type==='p')orb(0,.922,0,.222);
  if(type==='b'){
   add(carving(T,type,detail),0,1.039);
   ring(.127,1.072,.009);
   orb(0,1.476,0,.058,1,.055,.058);
  }
  if(type==='r'){
   add(carving(T,type,detail),0,.265);
   ring(.258,.94,.011);
   ring(.2,.817,.0065);
   for(let i=0;i<6;i++){
    const a=i*tau/6+.345;
    orb(.283*Math.sin(a),1.078,.283*Math.cos(a),.013,1,.021);
   }
  }
  if(type==='n'){
   add(carving(T,type,detail),0,.261);
   ring(.254,.285,.013);
   for(const side of [-1,1]){
    orb(.131,1.062,side*.122,.014,1,.008,.008);
    wire([[-.055,1.228,.047*side],[-.17,1.202,.069*side],[-.277,1.101,.091*side],
     [-.342,.92,.106*side],[-.335,.752,.127*side],[-.255,.56,.137*side]],.0064);
    wire([[-.075,1.22,.021*side],[-.204,1.186,.027*side],[-.321,1.071,.041*side],
     [-.382,.888,.044*side],[-.367,.747,.044*side],[-.29,.559,.055*side]],.005);
   }
  }
  if(type==='q'){
   // Eight drawn petals and a central pearl.
   const profile=[[.147,1.1,0],[.153,1.14,0],[.166,1.197,.05],[.189,1.23,.22],
    [.219,1.253,.5],[.244,1.268,.79],[.255,1.275,.98],[.251,1.288,1],
    [.234,1.288,.88],[.212,1.274,.58],[.178,1.245,.22],[.141,1.218,0],[.001,1.205,0]];
   relief(profile,detail?160:80,(r,y,k,a)=>{
    const flower=(.5+.5*Math.cos(8*a))**1.45;
    return [r+k*(.028*flower-.006),y+.113*k*flower];
   });
   orb(0,1.254,0,.18,0,.128);
   ring(.153,1.138,.012);
   beadCircle(8,.274,1.404,.026);
   orb(0,1.418,0,.064,1,.078);
   ring(.057,1.402,.009);
  }
  if(type==='k'){
   turn([[0,1.15],[.157,1.151],[.178,1.18],[.187,1.227],[.189,1.254],[0,1.265]]);
   ring(.18,1.197,.012);
   ring(.194,1.24,.013);
   beadCircle(24,.19,1.267,.011);
   const shape=[[.173,1.247,0],[.193,1.275,.4],[.22,1.307,.8],[.239,1.354,1],
    [.242,1.397,1],[.231,1.432,1],[.207,1.461,.89],[.162,1.478,.74],[.114,1.482,.52],[.061,1.477,.2],[.001,1.477,0]];
   relief(shape,detail?128:64,(r,y,k,a)=>[r+.022*k*(.5-.5*Math.cos(8*a)),y]);
   for(let i=0;i<8;i++){
    const a=i*tau/8;
    const points=shape.slice(1,-1).map(([r,y])=>[(r+.002)*Math.cos(a),y,(r+.002)*Math.sin(a)]);
    wire(points,.009);
    for(const j of [1,3,5,7])orb(...points[j],.014,1);
   }
   orb(0,1.492,0,.066,1,.044);
   const crown=new T.Shape();
   const silhouette=[[-.025,1.512],[.025,1.512],[.018,1.586],[.093,1.572],[.093,1.635],[.018,1.62],
    [.035,1.69],[-.035,1.69],[-.018,1.62],[-.093,1.635],[-.093,1.572],[-.018,1.586]];
   silhouette.forEach(([x,y],i)=>i?crown.lineTo(x,y):crown.moveTo(x,y));crown.closePath();
   add(new T.ExtrudeGeometry(crown,{depth:.034,bevelThickness:.008,bevelSize:.008,bevelSegments:3}).translate(0,0,-.017),1);
   orb(0,1.604,0,.031,0,.031,.034);
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  result.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  result.setAttribute('alloy',new T.Float32BufferAttribute(alloys,1));
  result.setIndex(indices);result.computeBoundingBox();return result;
 }
 function material(T,light,type){
  return new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
   defines:{FROST:light?1:0,KNIGHT:type==='n'?1:0},
   vertexShader:`
        attribute vec3 pattern;
    attribute float alloy;
    varying float gold;
    varying vec3 localP,worldP,worldN;
    void main(){
     vec4 p=modelMatrix*vec4(position,1.);
     localP=pattern;worldP=p.xyz;worldN=normalize(mat3(modelMatrix)*normal);
     gold=alloy;
     gl_Position=projectionMatrix*viewMatrix*p;
    }`,
   fragmentShader:`
    varying float gold;
    varying vec3 localP,worldP,worldN;
    float bell(float x){return exp(-x*x);}
    float grain(vec3 p){
     p=fract(floor(p)*vec3(.113,.109,.094));
     p+=dot(p,p.yzx+35.79);
     return fract((p.x+p.y)*p.z)-.5;
    }
    void main(){
     vec3 V=normalize(cameraPosition-worldP),N=normalize(worldN);
     if(dot(V,N)<0.)N=-N;
     vec3 R=reflect(-V,N);
     float nv=clamp(dot(V,N),0.,1.);
     float rim=pow(1.-nv,2.7);
     vec3 L=normalize(vec3(-.87,1.12,-.45));
     float wrap=clamp((dot(N,L)+.41)/1.41,0.,1.);
     float sky=.5+.5*N.y;
     float back=pow(max(0.,dot(N,normalize(vec3(.51,.47,-.8)))),5.);
     float height=localP.y;
     float base=smoothstep(.0,.054,height);
     float occlusion=(.49+.51*base)*(1.-.28*bell((height-.109)*73.)-.25*bell((height-.202)*85.));
     float dust=grain(localP*550.)+.53*grain(localP*270.);
     // Broad diffused windows, a cool strip light and warm tabletop bounce.
     float key=pow(max(dot(R,L),0.),4.);
     float strip=pow(max(dot(R,normalize(vec3(.76,.38,-.5))),0.),9.);
     float bounce=pow(max(dot(N,normalize(vec3(.97,-.35,.28))),0.),3.);
     float soft=bell((nv-.24)*4.4);
     float foot=bell((height-.043)*37.)*(.34+.38*bounce);
     vec3 C;float t;
     if(gold>.5){
      float beam=bell((R.y-.37)*7.)+.64*bell((R.y+.58)*11.);
      float flare=pow(max(dot(R,L),0.),17.)+pow(max(dot(R,normalize(vec3(.86,.51,-.2))),0.),29.);
      C=vec3(.87,.587,.248)*(.125+.21*wrap+.23*sky+.71*beam+.17*rim+.13*dust);
      C+=vec3(1.,.88,.6)*(1.25*flare+.38*strip+.3*rim);
      t=0.;
     }else{
      #if FROST == 1
       C=vec3(.962,.954,.945)*(.175+.415*wrap+.212*sky+.064*back);
       C+=vec3(.93,.82,.66)*(.098*bounce+.143*foot);
       C+=vec3(.84,.93,1.)*(.21*key+.19*strip+.135*soft+.29*rim);
       C*=1.+.084*dust;
       t=(.21+.1*foot+.055*bounce)*smoothstep(.04,.64,nv);
      #else
       C=vec3(.0032,.0037,.0056)*(.37+.99*wrap+.68*sky);
       C+=vec3(.72,.82,1.)*(.057*key+.071*strip+.025*back+.043*rim+.009*soft);
       C+=vec3(.85,.67,.48)*(.009*bounce+.011*foot);
       C*=1.+.164*dust;
       t=(.034+.066*foot+.04*soft)*smoothstep(.01,.34,nv);
      #endif
      #if KNIGHT == 1
       C*=1.-.53*bell(length((abs(localP)-vec3(.321,.883,.082))*vec3(36.,46.,39.)));
      #endif
      C*=occlusion;
     }
     C=min(C,vec3(.84))+.16*(1.-exp(-max(C-.84,vec3(0.))/.16));
     gl_FragColor=vec4(C,1.-t);
     #include <colorspace_fragment>
    }`
  });
 }
 return {geometry,material};
}
window.CrystalSet=createCrystalSet()
