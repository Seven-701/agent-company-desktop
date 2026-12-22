const feeds=require('./feeds');
const {names,describe}=feeds;
const {setTimeout:pause}=require('node:timers/promises');
const interval=24*3600000;
const order={company:7,mp:6,github:5,library:4,registry:3,popular:2,skills:1};
function identity(i){
  if(i.type==='skill')return ('gh:'+i.source+'/'+i.slug).toLowerCase();
  if(!i.url)return 'registry:'+i.source;
  const u=new URL(i.url);
  return 'mcp:'+u.origin+u.pathname.replace(/\/$/,'');
}
function createIndex(db,api=feeds,delay=500,publicOnly=false){
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS raw(key TEXT,feed TEXT,epoch INTEGER,item TEXT,PRIMARY KEY(key,feed));
    CREATE INDEX IF NOT EXISTS raw_feed ON raw(feed,epoch);
    CREATE INDEX IF NOT EXISTS registry_name ON raw(json_extract(item,'$.source')) WHERE feed='registry';
    CREATE TABLE IF NOT EXISTS entries(key TEXT PRIMARY KEY,category TEXT,type TEXT,owner TEXT,installs INTEGER,
      firstSeen INTEGER,priority INTEGER,words TEXT,item TEXT);
    CREATE INDEX IF NOT EXISTS popular ON entries(installs DESC);
    CREATE INDEX IF NOT EXISTS owner ON entries(owner);
    CREATE INDEX IF NOT EXISTS newest ON entries(firstSeen DESC);
    CREATE INDEX IF NOT EXISTS browse ON entries(priority DESC,installs DESC,key);
    CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY,value TEXT);
    CREATE TEMP TABLE matches(key TEXT PRIMARY KEY);`);
  const get=k=>JSON.parse(db.prepare('SELECT value FROM config WHERE key=?').get(k)?.value||'null');
  const set=(k,v)=>db.prepare('INSERT OR REPLACE INTO config VALUES(?,?)').run(k,JSON.stringify(v));
  if(publicOnly&&get('auto')===null)set('auto',false);
  const raw=db.prepare('INSERT OR REPLACE INTO raw VALUES(?,?,?,?)');
  const all=db.prepare('SELECT feed,item FROM raw WHERE key=?');
  const remove=db.prepare('DELETE FROM entries WHERE key=?');
  const merge=db.prepare(`INSERT INTO entries VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET
    category=excluded.category,type=excluded.type,owner=excluded.owner,installs=excluded.installs,
    priority=excluded.priority,words=excluded.words,item=excluded.item`);
  const match=db.prepare('INSERT OR IGNORE INTO matches VALUES(?)');
  const active=new Set(),syncFeeds=Object.keys(names).filter(k=>k!=='mp'&&(!publicOnly||k!=='company'));
  let version=0,search=null,busy=false,runId=0;
  function rebuild(key,now){
    const rows=all.all(key).sort((a,b)=>order[b.feed]-order[a.feed]);
    if(!rows.length)return remove.run(key);
    const item=JSON.parse(rows[0].item);
    const source=rows.map(r=>r.feed);
    const stats=rows.find(r=>r.feed==='popular');
    if(stats)item.installs=JSON.parse(stats.item).installs;
    const registry=rows.find(r=>r.feed==='registry');
    const owner=registry?JSON.parse(registry.item).source.split('/')[0]:
      item.type==='mcp'?new URL(item.url).hostname:item.source.split('/')[0];
    const data={...item,...describe(item),providers:source,owner};
    const words=[item.name,item.description,item.source,item.slug,owner,data.zhName,data.zh,data.category,...source.map(s=>names[s])].join(' ').toLowerCase();
    merge.run(key,data.category,item.type,owner,item.installs??null,now,item.curated?3:item.installs?2:item.reference?0:1,words,JSON.stringify(data));
  }
  function ingest(feed,items,epoch,finished=false,remote=false,checkpoint,changed=[]){
    const touched=new Set();
    db.exec('BEGIN');
    try{
      if(feed==='registry'&&changed.length){
        const previous=db.prepare("SELECT key FROM raw WHERE feed='registry' AND json_extract(item,'$.source')=?");
        const forget=db.prepare("DELETE FROM raw WHERE feed='registry' AND key=?");
        for(const name of changed)for(const {key} of previous.all(name)){forget.run(key);touched.add(key);}
      }
      for(const item of items){
        const key=identity(item);
        if(remote)match.run(key);
        raw.run(key,feed,epoch,JSON.stringify(item));
        touched.add(key);
      }
      if(finished){
        for(const r of db.prepare('SELECT key FROM raw WHERE feed=? AND epoch<?').all(feed,epoch))touched.add(r.key);
        db.prepare('DELETE FROM raw WHERE feed=? AND epoch<?').run(feed,epoch);
      }
      for(const key of touched)rebuild(key,epoch);
      if(checkpoint)set(feed,checkpoint);
      db.exec('COMMIT');totals=undefined;version++;
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  // Only committed item changes invalidate counts. Polling still reads live sync state.
  let totals;
  function counts(){
    if(!totals){
      const perFeed=new Map(db.prepare("SELECT feed,count(*) n FROM raw GROUP BY feed").all().map(r=>[r.feed,r.n]));
      totals={perFeed,count:db.prepare("SELECT count(*) n FROM entries").get().n};
    }
    return totals;
  }
  function status(){
    const providers=Object.entries(names).filter(([id])=>!publicOnly||id!=='company').map(([id,label])=>{
      const state=get(id)||{};
      return {id,label,count:counts().perFeed.get(id)||0,
        updated:state.incremental||state.updated,error:state.error,active:active.has(id),pages:state.pages||0};
    });
    return {version,auto:get('auto')!==false,running:!!active.size,providers,
      count:counts().count,
      query:search?.q,more:!!search?.next.length,errors:search?.errors||[],busy};
  }
  function page(v={}){
    const where=[],params=[];
    const q=String(v.q||'').toLowerCase().trim().slice(0,100);
    if(q){
      where.push(search?.q.toLowerCase()===q?'(instr(words,?)>0 OR key IN (SELECT key FROM matches))':'instr(words,?)>0');
      params.push(q);
    }
    if(v.category==='MCP')where.push("type='mcp'");
    else if(v.category&&v.category!=='全部'){where.push('category=?');params.push(v.category);}
    if(v.kind==='skill')where.push("type='skill'");
    if(v.kind==='endpoint')where.push("type='mcp' AND priority>0");
    if(v.kind==='setup')where.push("type='mcp' AND priority=0");
    if(v.kind==='chinese')where.push("json_extract(item,'$.inferred')=0");
    if(v.provider){where.push('key IN (SELECT key FROM raw WHERE feed=?)');params.push(v.provider);}
    if(v.owner){where.push('owner=?');params.push(v.owner);}
    if(v.tab==='rank')where.push('installs IS NOT NULL');
    const authors=v.tab==='authors';
    const sql=' FROM entries '+(where.length?'WHERE '+where.join(' AND '):'');
    const sort=v.tab==='rank'?'installs DESC':v.tab==='newest'?'firstSeen DESC':'priority DESC,installs DESC';
    const count=!where.length&&!authors?counts().count:db.prepare('SELECT '+(authors?'count(DISTINCT owner)':'count(*)')+' n'+sql).get(...params).n;
    const offset=Math.max(0,Math.trunc(Number(v.offset)||0));
    if(!count||offset>=count)return {total:count,items:[],state:status()};
    const rows=authors?db.prepare('SELECT owner,count(*) n'+sql+' GROUP BY owner ORDER BY n DESC,owner LIMIT 36 OFFSET ?').all(...params,offset):
      db.prepare('SELECT item,firstSeen'+sql+' ORDER BY '+sort+',key LIMIT 36 OFFSET ?').all(...params,offset);
    return {total:count,items:authors?rows:rows.map(r=>({...JSON.parse(r.item),firstSeen:r.firstSeen})),state:status()};
  }
  async function refresh(feed,run=runId,incremental=false){
    if(active.has(feed))return;
    active.add(feed);version++;
    const old=get(feed)||{};
    const resume=old.cursor&&(feed==='registry'||Date.now()-old.epoch<interval);
    let cursor=resume?old.cursor:null,pages=resume?old.pages:0,count=resume?old.count:0;
    const epoch=resume?old.epoch:Date.now();
    const since=resume?old.since:incremental?Math.max(0,(old.incremental||old.epoch||old.updated)-120000):0;
    const seen=new Set();
    try{
      if(old.after>Date.now())return;
      do{
        if(run!==runId)return;
        const marker=JSON.stringify(cursor);
        if(seen.has(marker))throw Error('来源重复返回同一页');
        seen.add(marker);
        const {items,next,changed}=await api.fetchPage(feed,cursor,undefined,since);
        if(!next&&!count&&!items.length&&!since)throw Error('目录为空，保留上次结果');
        const checkpoint={epoch,cursor:next||null,pages:pages+1,count:count+items.length,since,
          updated:next||since?old.updated:Date.now(),incremental:next?old.incremental:epoch};
        ingest(feed,items,epoch,!next&&!since,false,checkpoint,since?changed:[]);
        count+=items.length;cursor=next;pages++;
        if(cursor)await pause(delay);
      }while(cursor);
    }catch(e){
      if([400,422].includes(e.status))cursor=null;
      set(feed,{epoch,cursor,pages,count,since,updated:old.updated,incremental:old.incremental,error:String(e.message).slice(0,160),
        after:Date.now()+Math.max(300000,(e.retryAfter||0)*1000)});
    }finally{active.delete(feed);version++;}
  }
  function sync(force=false){
    if(!force&&get('auto')===false)return;
    for(const feed of syncFeeds){
      const s=get(feed);
      if(s?.after>Date.now())continue;
      const full=!s?.updated||Date.now()-s.updated>=interval;
      const due=feed==='company'||feed==='registry'?300000:feed==='skills'||feed==='github'||feed==='library'?3600000:interval;
      if(force||full||s.error||s.cursor||Date.now()-(s.incremental||s.updated)>=due)void refresh(feed,runId,feed==='registry'&&!full);
    }
  }
  async function lookup(q,more=false){
    if(busy)throw Error('联网检索正在进行');
    q=String(q||'').trim().slice(0,100);
    if(!q)throw Error('请先输入要检索的关键词');
    if(!more||search?.q!==q){
      db.exec('DELETE FROM matches');
      search={q,next:['mp','popular','registry'].map(id=>({id})),errors:[]};
    }
    const current=search.next;
    search.next=[];search.errors=[];
    busy=true;
    try{
      await Promise.all(current.map(async({id,cursor})=>{
        try{
          if(get('wait-'+id)>Date.now())throw Error('达到请求频率限制，请稍后再试');
          const {items,next}=await api.lookup(id,q,cursor);
          ingest(id,items,Date.now(),false,true);
          if(next&&next!==cursor)search.next.push({id,cursor:next});
          if(id==='mp')set(id,{updated:Date.now()});
        }catch(e){
          if(e.status===429)set('wait-'+id,Date.now()+Math.max(60000,(e.retryAfter||0)*1000));
          search.errors.push(names[id]+' · '+e.message);
        }
      }));
    }finally{busy=false;version++;}
  }
  async function request(v){
    switch(v.op){
      case 'status':return status();
      case 'sync':sync(true);return status();
      case 'auto':set('auto',!!v.value);if(v.value)sync();else runId++;return status();
      case 'lookup':await lookup(v.q,v.more);return status();
      default:return page(v);
    }
  }
  function rebuildPage(after=0){
    const keys=db.prepare('SELECT rowid,key,firstSeen FROM entries WHERE rowid>? ORDER BY rowid LIMIT 500').all(after);
    if(!keys.length){version++;return 0;}
    db.exec('BEGIN IMMEDIATE');
    try{
      for(const row of keys)rebuild(row.key,row.firstSeen);
      db.exec('COMMIT');totals=undefined;
    }catch(e){db.exec('ROLLBACK');throw e;}
    return keys.at(-1).rowid;
  }
  return {page,status,sync,refresh,ingest,request,rebuildPage};
}
module.exports={createIndex,identity};
