const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
if(!isMainThread){
  const {DatabaseSync}=require('node:sqlite');
  const {createIndex}=require('./indexer');
  const db=new DatabaseSync(workerData.filename);
  db.exec('PRAGMA busy_timeout=4000');
  const index=createIndex(db,undefined,500,workerData.publicOnly);
  // 中文词条更新后分批刷新旧缓存，保留收录日期与同步断点。
  const revision='1';
  if(db.prepare("SELECT value FROM config WHERE key='zhRevision'").get()?.value!==revision){
    let cursor=0;
    const rebuild=()=>{
      cursor=index.rebuildPage(cursor);
      if(cursor)setImmediate(rebuild);
      else db.prepare("INSERT OR REPLACE INTO config VALUES('zhRevision',?)").run(revision);
    };
    rebuild();
  }
  parentPort.on('message',async ({id,v})=>{
    try{parentPort.postMessage({id,value:await index.request(v)});}
    catch(e){parentPort.postMessage({id,error:e.message});}
  });
  index.sync();
  setInterval(()=>index.sync(),30000).unref();
}

function openDirectory(filename,publicOnly=false){
  const worker=new Worker(__filename,{workerData:{filename,publicOnly}});
  const waiting=new Map();
  let serial=0,dead;
  worker.on('message',({id,value,error})=>{
    const item=waiting.get(id);
    if(!item)return;
    waiting.delete(id);
    if(error)item.reject(Error(error));else item.resolve(value);
  });
  function fail(e){
    dead=e;
    for(const item of waiting.values())item.reject(e);
    waiting.clear();
  }
  worker.once('error',fail);
  worker.once('exit',()=>fail(Error('目录进程已停止')));
  const send=v=>new Promise((resolve,reject)=>{
    if(dead)return reject(dead);
    const id=++serial;
    waiting.set(id,{resolve,reject});
    worker.postMessage({id,v});
  });
  send.close=()=>worker.terminate();
  return send;
}
module.exports={openDirectory};
