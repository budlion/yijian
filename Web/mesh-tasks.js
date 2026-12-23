// One processor per renderer. Never enqueue more than one carving in the
// worker: an explicit request can preempt any *queued* idle work.
function meshProcessor(build, fallback, accept) {
  let worker, url, failed=false, current, timer, high=[], low=[], sequence=0
  const jobs=new Map()
  function revoke(){
    if(url)URL.revokeObjectURL(url)
    url=null
  }
  function halt(){
    clearTimeout(timer)
    worker?.terminate()
    worker=null
    revoke()
  }
  function close(){
    halt()
    for(const task of jobs.values())task.resolve(false)
    jobs.clear()
    high=[];low=[];current=null
  }
  function finish(task,source){
    if(task!==current)return
    clearTimeout(timer)
    try{accept(task,source);task.resolve(true)}
    catch(error){task.reject(error)}
    jobs.delete(task.key)
    current=null
    pump()
  }
  function local(){
    const task=current
    // Restricted WebViews may reject Blob workers. Yield between carvings.
    timer=setTimeout(()=>{
      if(task!==current)return
      let result
      try{result=fallback(task)}
      catch(err){task.reject(err);jobs.delete(task.key);current=null;pump();return}
      finish(task,result)
    },0)
  }
  function fail(){
    halt();failed=true
    if(current)local()
  }
  function pump(){
    if(current)return
    current=high.shift()||low.shift()
    if(!current)return
    if(failed)return local()
    try{
      if(!worker){
        url=URL.createObjectURL(new Blob(build(),{type:'text/javascript'}))
        const instance=worker=new Worker(url)
        instance.onmessage=({data})=>{
          if(worker!==instance||current?.id!==data.id)return
          revoke()
          finish(current,data)
        }
        instance.onerror=instance.onmessageerror=e=>{
          if(worker===instance){e.preventDefault();fail()}
        }
      }
      const {id,variant,type,board}=current
      worker.postMessage({id,variant,type,board})
      timer=setTimeout(fail,6000)
    }catch{fail()}
  }
  function submit(key,variant,type,board,urgent){
    let task=jobs.get(key)
    if(!task){
      task={id:++sequence,key,variant,type,board}
      task.promise=new Promise((resolve,reject)=>Object.assign(task,{resolve,reject}))
      jobs.set(key,task)
      ;(urgent?high:low).push(task)
    }else if(urgent&&low.includes(task)){
      low.splice(low.indexOf(task),1);high.push(task)
    }
    pump()
    return task.promise
  }
  function clearQueue(){
    for(const task of [...high,...low]){jobs.delete(task.key);task.resolve(false)}
    high=[];low=[]
  }
  return {submit,close,clearQueue,get background(){return !!worker}}
}

// Runs in a dedicated worker. Pack both hit volumes and mesh attributes into
// transferable buffers. The WebGL context and materials stay on the UI thread.
function carveTask({data:{id,variant,type,board}}){
  const g=profile(THREE,crafts[variant],type,board)
  const {boundingBox:box,boundingSphere:sphere,userData,index}=g
  const arrays=Object.entries(g.attributes).map(([key,v])=>[key,v.array,v.itemSize])
  const transfer=[index.array.buffer,...arrays.map(([,a])=>a.buffer)]
  let bounds
  if(board){
    bounds=new Float32Array(userData.hitSpans.length*6)
    userData.hitSpans.forEach(({bounds:b},i)=>{
      b.min.toArray(bounds,i*6);b.max.toArray(bounds,i*6+3)
    })
    transfer.push(bounds.buffer)
  }
  postMessage({id,arrays,index:index.array,scale:userData.boardScale,bounds,
    min:box.min.toArray(),max:box.max.toArray(),center:sphere.center.toArray(),radius:sphere.radius},transfer)
}
function unpackCarving(T,data){
  const g=new T.BufferGeometry()
  for(const [key,array,size] of data.arrays)g.setAttribute(key,new T.BufferAttribute(array,size))
  g.setIndex(new T.BufferAttribute(data.index,1))
  const vec=(array,i=0)=>new T.Vector3().fromArray(array,i)
  g.boundingBox=new T.Box3(vec(data.min),vec(data.max))
  g.boundingSphere=new T.Sphere(vec(data.center),data.radius)
  g.userData.boardScale=data.scale
  if(data.bounds){
    const spans=g.userData.hitSpans=[]
    for(let i=0,first=0;i<data.bounds.length;i+=6,first+=192){
      spans.push({first,end:Math.min(first+192,data.index.length),
        bounds:new T.Box3(vec(data.bounds,i),vec(data.bounds,i+3))})
    }
  }
  return g
}
