// Preserve the single, atomic yj2data snapshot used by previous builds.
// The worker caches immutable records as JSON. On subsequent moves only
// preferences, the order of the books and dirty records cross the boundary.
function archiveWorker(){
  const books=new Map()
  self.onmessage=({data:{revision,seed,meta,order,changes}})=>{
    if(seed)for(const book of JSON.parse(seed).books)books.set(book.id,JSON.stringify(book))
    for(const book of changes)books.set(book.id,JSON.stringify(book))
    const rows=order.map(id=>{if(!books.has(id))throw Error('Unknown record');return books.get(id)})
    const json=JSON.stringify(meta)
    const text=json.slice(0,-1)+(json.length===2?'':',')+'"books":['+rows.join(',')+']}'
    self.postMessage({revision,text})
  }
}
function archiveWriter(db,failed){
  const key='yj2data',dirty=new Set(),known=new WeakSet(db.books)
  let revision=0,worker,url,queued,timer,inFlight=false,disabled=false
  function write(text){
    try{localStorage.setItem(key,text)}
    catch{failed()}
  }
  function stop(){
    clearTimeout(timer);clearTimeout(queued)
    worker?.terminate();worker=null
    if(url)URL.revokeObjectURL(url)
    url=null;inFlight=false;queued=null
  }
  function flush(){
    ++revision
    stop()
    dirty.clear()
    write(JSON.stringify(db))
  }
  function fallback(){
    disabled=true
    flush()
  }
  function send(){
    queued=null
    if(inFlight)return
    try{
      let seed
      if(!worker){
        seed=localStorage.getItem(key)
        url=URL.createObjectURL(new Blob(['(',archiveWorker.toString(),')()'],{type:'text/javascript'}))
        const instance=worker=new Worker(url)
        instance.onerror=instance.onmessageerror=e=>{
          if(instance===worker){e.preventDefault();fallback()}
        }
        instance.onmessage=({data})=>{
          if(instance!==worker)return
          clearTimeout(timer);inFlight=false
          if(url){URL.revokeObjectURL(url);url=null}
          if(revision===data.revision)write(data.text)
          else send()
        }
      }
      const {books,...meta}=db
      const order=books.map(b=>{
        if(!known.has(b)||seed===null){dirty.add(b);known.add(b)}
        return b.id
      })
      // Legacy entries could share a millisecond ID. Never merge those.
      if(new Set(order).size!==order.length)return fallback()
      worker.postMessage({revision,seed,meta,order,changes:[...dirty]})
      dirty.clear()
      inFlight=true
      timer=setTimeout(fallback,4000)
    }catch{fallback()}
  }
  function save(book){
    // Small records are cheaper and more durable to commit immediately.
    if(disabled||(!worker&&!queued&&db.books.length<12&&db.books.every(b=>b.moves.length<128))){
      write(JSON.stringify(db));return
    }
    if(book)dirty.add(book)
    revision++
    if(!inFlight&&!queued)queued=setTimeout(send,0)
  }
  return {save,flush,get background(){return !!worker}}
}
