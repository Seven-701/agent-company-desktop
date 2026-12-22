const test=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {createIndex}=require('./indexer');
const {fromSlug,parseMap,parseGithub,mcpEntry,describe,lookup,skill}=require('./feeds');
const {openDirectory}=require('./catalog-worker');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const demo=n=>fromSlug('test/repo','demo-'+n,'design '+n,n);
function fixture(t,api){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  return createIndex(db,api,0);
}
test('公开索引跳过伪造域名和异常路径，GitHub 转换为正式文件地址',()=>{
  const items=parseMap('<loc>https://www.skills.sh/team/repo/a</loc><loc>https://skills.sh.evil.example/x/y/z</loc><loc>https://skills.sh/x/../b</loc>');
  assert.equal(items.length,1);
  assert.equal(items[0].slug,'a');
  const [item]=parseGithub('- **[x/test](https://github.com/team/repo/tree/main/skills/test)** - 开发工具');
  assert.equal(item.url,'https://github.com/team/repo/blob/main/skills/test/SKILL.md');
  assert.equal(describe(item).zh,'开发工具');
  assert.equal(describe(demo(1)).inferred,true);
});
test('目录跨页无总数截断、来源去重、中文搜索、作者榜和安装排名',t=>{
  const index=fixture(t);
  const items=Array.from({length:1137},(_,i)=>demo(i));
  index.ingest('popular',items,10);
  index.ingest('company',[{...skill('https://github.com/test/repo/tree/main/demo-12','示例','原创描述'),curated:true}],11);
  assert.equal(index.status().count,1137);
  assert.equal(index.page({tab:'rank'}).items[0].installs,1136);
  assert.equal(index.page({tab:'authors'}).items[0].n,1137);
  assert.equal(index.page({q:'原创'}).items[0].installs,12);
  assert.equal(index.page({provider:'company'}).total,1);
  assert.equal(index.page({category:'设计'}).total,1136);
  const found=new Set();
  for(let offset=0;offset<1137;offset+=36)for(const item of index.page({offset}).items)found.add(item.slug);
  assert.equal(found.size,1137);
  index.ingest('company',[{...demo(13),curated:true}],12,true);
  assert.equal(index.page({q:'原创'}).total,0);
  assert.equal(index.page({tab:'rank'}).total,1137);
});
test('MCP 标记本地包、模板和受限端点，跳过撤下版本',()=>{
  for(const url of ['http://test.test','https://127.0.0.1/mcp','https://service.test/{tenant}/mcp','https://user:pw@example.org']){
    assert.equal(mcpEntry({server:{name:'test/a',remotes:[{type:'streamable-http',url}]}}).reference,true);
  }
  const server={name:'example/a',remotes:[{type:'streamable-http',url:'https://host.example/mcp'}]};
  assert.equal(mcpEntry({server}).url,'https://host.example/mcp');
  assert.equal(mcpEntry({server,_meta:{'io.modelcontextprotocol.registry/official':{status:'deleted'}}}),undefined);
});
test('完整同步按服务端游标继续，失败保留缓存，禁用自动刷新',async t=>{
  const cursors=[];
  const index=fixture(t,{async fetchPage(feed,cursor){
    cursors.push(cursor);
    if(cursor==='bad')throw Error('offline');
    return {items:[demo(cursors.length)],next:cursor?'bad':'page-2'};
  }});
  await index.request({op:'auto',value:false});
  index.sync();
  assert.equal(index.status().running,false);
  await index.refresh('registry');
  assert.deepEqual(cursors,[null,'page-2','bad']);
  assert.equal(index.status().count,2);
  assert.match(index.status().providers.find(i=>i.id==='registry').error,/offline/);
});
test('联合搜索分页合并跨语言命中，单一来源出错不会清除本地数据',async t=>{
  const index=fixture(t,{async lookup(id,q,cursor){
    if(id==='registry')throw Error('测试离线');
    return {items:[demo(cursor?2:1)],next:id==='mp'&&!cursor?2:null};
  }});
  const result=await index.request({op:'lookup',q:'外文检索'});
  assert.equal(result.more,true);
  assert.equal(result.errors.length,1);
  assert.equal(index.page({q:'外文检索'}).total,1);
  await index.request({op:'lookup',q:'外文检索',more:true});
  assert.equal(index.page({q:'外文检索'}).total,2);
});
test('SkillsMP 分页保留中文作者描述，MCP 使用 API 游标',async()=>{
  const data={skills:[{githubUrl:'https://github.com/test/one/tree/main/a',name:'A',description:'预览测试'}],pagination:{hasNext:true}};
  const r=await lookup('mp','示例',3,async url=>{
    assert.equal(new URL(url).searchParams.get('language'),'zh');
    return JSON.stringify({data});
  });
  assert.equal(r.next,4);
  assert.equal(r.items[0].description,'预览测试');
  const result=await lookup('registry','test','A/1',async url=>{
    assert.equal(new URL(url).searchParams.get('cursor'),'A/1');
    return '{"servers":[],"metadata":{"nextCursor":"B/2"}}';
  });
  assert.equal(result.next,'B/2');
});
test('后台线程可离线重启，沿用同步开关和目录缓存',async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'ac-index-'));
  const file=path.join(dir,'catalog.sqlite');
  const db=new DatabaseSync(file);
  const index=createIndex(db);
  await index.request({op:'auto',value:false});
  index.ingest('skills',[demo(5)],10);
  db.close();
  const send=openDirectory(file);
  try{
    const r=await send({});
    assert.equal(r.state.auto,false);
    assert.equal(r.total,1);
  }finally{await send.close();rmSync(dir,{recursive:true,force:true});}
});
test('格式筛选区分明确端点、手动配置和中文介绍',t=>{
  const index=fixture(t);
  const server={name:'dev.tool/service',description:'应用文档搜索'};
  index.ingest('registry',[mcpEntry({server}),mcpEntry({server:{...server,name:'com.api/service',remotes:[{type:'streamable-http',url:'https://host.example/mcp'}]}})],1);
  index.ingest('skills',[demo(8)],1);
  assert.equal(index.page({kind:'setup'}).total,1);
  assert.equal(index.page({kind:'endpoint'}).total,1);
  assert.equal(index.page({kind:'skill'}).total,1);
  assert.equal(index.page({kind:'chinese'}).total,2);
});
test('跨次启动从 MCP 上次已提交的游标接续，不重复请求第一页',async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'ac-resume-'));
  const file=path.join(dir,'index.sqlite');
  let db=new DatabaseSync(file);
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  const index=createIndex(db,{async fetchPage(){throw Error('不应读取网络');}});
  index.ingest('registry',[demo(1)],1,false,false,{cursor:'resume',epoch:1,count:1,pages:1});
  db.close();
  db=new DatabaseSync(file);
  const received=[];
  const resumed=createIndex(db,{async fetchPage(id,cursor){received.push(cursor);return {items:[demo(2)]};}});
  await resumed.refresh('registry');
  assert.deepEqual(received,['resume']);
  assert.equal(resumed.page().total,2);
});
test('MCP 增量同步只替换变更服务、保留未变项目并清理撤下端点',async t=>{
  const index=fixture(t);
  const item=n=>({name:n,type:'mcp',source:n,description:'server',url:'https://example.org/'+n});
  index.ingest('registry',[item('a'),item('b'),item('c')],100,true);
  index.ingest('registry',[{...item('b'),url:'https://example.org/new'}],200,false,false,undefined,['b','c']);
  const all=index.page().items;
  assert.equal(all.length,2);assert(all.some(i=>i.name==='a'));assert(all.some(i=>i.url.endsWith('/new')));
  await lookup('registry','',null,async url=>{
    assert.equal(new URL(url).searchParams.get('updated_since'),new Date(200).toISOString());
    return '{"servers":[]}';
  },200);
});

test('目录状态轮询复用统计，写入、去重和移除后刷新',t=>{
  const index=fixture(t);
  const count=()=>index.status().providers.find(p=>p.id==='popular').count;
  assert.equal(count(),0);
  index.ingest('popular',[demo(1),demo(2)],1);
  index.ingest('skills',[demo(2)],2);
  assert.equal(count(),2);
  assert.equal(index.page().total,2);
  index.ingest('popular',[],3,true);
  assert.equal(count(),0);
  assert.equal(index.status().count,1);
  assert.equal(index.page().items[0].slug,'demo-2');
});
