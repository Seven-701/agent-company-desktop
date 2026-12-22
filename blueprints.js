const {randomUUID}=require('node:crypto');
const {catalog}=require('./market');
// Only non-executable built-ins that need no filesystem or external access are portable.
const safe=new Map(catalog.filter(s=>['instruction','time','clean','stats','json'].includes(s.kind)).map(s=>[s.id,s]));
const bad=()=>{throw Error('模板格式或长度不符合要求 / Invalid company template');};
function clean(value,max,required=false){
  if(typeof value!=='string'||value.length>max||(required&&!value.trim()))bad();
  return value.trim();
}
function normalize(b){
  if(b?.format!=='agent-company/1'||!Array.isArray(b.roles)||b.roles.length>60)bad();
  const roles=b.roles.map(r=>{
    if(!Array.isArray(r?.skills)||r.skills.length>safe.size)bad();
    const seen=new Set();
    const skills=r.skills.map(s=>{
      if(!safe.has(s?.id)||seen.has(s.id))bad();
      seen.add(s.id);
      return {id:s.id,always:s.always===true,enabled:s.enabled===true};
    });
    return {name:clean(r.name,80,true),prompt:clean(r.prompt,6000),skills};
  });
  const item={format:b.format,name:clean(b.name,60,true),goal:clean(b.goal,1600),rules:clean(b.rules,6000),
    criteria:clean(b.criteria||'',2000),roles};
  if(Buffer.byteLength(JSON.stringify(item,null,2))>256*1024)bad();
  return item;
}
function portable(team,name,goal){
  return normalize({format:'agent-company/1',name,goal,rules:team.manager.rules||'',criteria:team.manager.criteria||'',
    roles:team.workers.map(w=>({name:w.name,prompt:w.prompt||'',skills:w.skills.filter(s=>!s.managed&&safe.has(s.marketId))
      .map(s=>({id:s.marketId,enabled:s.enabled,always:s.always}))}))});
}
function build(b){
  return {manager:{id:'manager',name:'Manager',rules:b.rules,criteria:b.criteria},
    workers:b.roles.map((r,slot)=>({id:randomUUID(),name:r.name,prompt:r.prompt,slot,provider:'inherit',
      skills:r.skills.map(s=>({...safe.get(s.id),marketId:s.id,id:randomUUID(),always:s.always,enabled:s.enabled}))})),
    view:{x:0,y:0,zoom:1}};
}
function store(db){
  db.exec('CREATE TABLE IF NOT EXISTS blueprints(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
  function read(id){
    const row=db.prepare('SELECT body FROM blueprints WHERE id=?').get(id);
    if(!row)bad();
    return normalize(JSON.parse(row.body));
  }
  return {
    read,
    list:()=>db.prepare('SELECT * FROM blueprints ORDER BY rowid DESC').all().map(row=>({id:row.id,custom:true,blueprint:normalize(JSON.parse(row.body))})),
    add(b){
      const id=randomUUID();
      db.prepare('INSERT INTO blueprints VALUES(?,?)').run(id,JSON.stringify(normalize(b)));
      return id;
    },
    remove(id){
      if(db.prepare('SELECT 1 FROM companies WHERE template=?').get(id))throw Error('已有公司使用此模板 / Template is in use');
      db.prepare('DELETE FROM blueprints WHERE id=?').run(id);
    }
  };
}
module.exports={normalize,portable,build,store};
