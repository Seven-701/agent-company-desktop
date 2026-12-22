const { parse } = require('yaml');
const { createHash } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const fs = require('node:fs');
const repo='Seven-701/agent-company-desktop';
const categories=['效率','办公','写作','开发','设计','数据','其他'];
const digest=s=>createHash('sha256').update(s).digest('hex');
const part=s=>/^[a-zA-Z0-9_.-]+$/.test(s)&&s!=='.'&&s!=='..';
const clean=s=>typeof s==='string'?s.trim():'';
const encodePath=s=>s.split('/').map(encodeURIComponent).join('/');
const networkHosts=['api.github.com','raw.githubusercontent.com','skills.sh','www.skills.sh','registry.modelcontextprotocol.io','skillsmp.com','www.skillsmp.com'];
async function download(url,limit=2000000,fetcher=fetch,external){
  let u=new URL(url);
  const signal=AbortSignal.any([external,AbortSignal.timeout(18000)].filter(Boolean));
  for(let i=0;i<3;i++){
    if(u.protocol!=='https:'||!networkHosts.includes(u.host)||u.username||u.password)throw Error('不支持该下载来源');
    const r=await fetcher(u,{signal,redirect:'manual',cache:'no-cache',headers:{'User-Agent':'Agent-Company-Market/2.2'}});
    if(r.status>=300&&r.status<400&&r.headers.get('location')){
      await r.body?.cancel();
      u=new URL(r.headers.get('location'),u);
      continue;
    }
    if(!r.ok){
      const err=Error('请求失败（HTTP '+r.status+'），请检查链接或稍后重试');
      err.retryAfter=Math.max(0,Number(r.headers.get('retry-after'))||0);
      err.status=r.status;
      throw err;
    }
    const chunks=[];let length=0;
    for await(const b of r.body){
      length+=b.length;
      if(length>limit)throw Error('下载内容超出大小限制');
      chunks.push(b);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw Error('重定向过多');
}
function parseLink(value){
  const raw=clean(value);
  if(raw.length>1024||/\\|%2f|%5c|(?:^|\/)\.{1,2}(?:\/|$)/i.test(raw))throw Error('无效 GitHub 路径');
  const u=new URL(raw);
  if(!['github.com','raw.githubusercontent.com'].includes(u.host)||u.protocol!=='https:'||u.username||u.password||u.search)throw Error('仅支持不含令牌的公开 GitHub HTTPS 链接');
  const parts=u.pathname.replace(/\/+$/,'').slice(1).split('/').map(decodeURIComponent);
  const owner=parts.shift(),name=parts.shift()?.replace(/\.git$/,'');
  if(!owner||!name||!part(owner)||!part(name))throw Error('请填写 GitHub 仓库地址');
  let ref='HEAD',file='';
  if(parts.length){
    const mode=u.host==='github.com'?parts.shift():'blob';
    ref=parts.shift();
    if(!ref||!part(ref)||!['tree','blob'].includes(mode)||parts.some(x=>!x||/[/\\\x00-\x1f]/.test(x)||x==='.'||x==='..'))throw Error('需要仓库、目录或 SKILL.md 链接');
    if(mode==='tree')parts.push('SKILL.md');
    file=parts.join('/');
    if(!/(^|\/)SKILL\.md$/i.test(file))throw Error('只接受名为 SKILL.md 的技能文件');
  }
  return {repo:owner+'/'+name,ref,file};
}
function normalizeEntry(e){
  if(!categories.includes(e.category)||!['skill','mcp'].includes(e.type)||!clean(e.name)||e.name.length>80||!clean(e.description)||e.description.length>300)throw Error('插件名称、类型、分类或简介无效');
  if(e.type==='skill') {
    const {repo,ref,file}=parseLink(e.url);
    if(!file)throw Error('投稿请提供具体 SKILL.md 或技能目录的地址');
    e={...e,url:'https://github.com/'+repo+'/blob/'+ref+'/'+encodePath(file)};
  } else {
    const u=new URL(e.url);
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||/^(localhost|127\.|0\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/i.test(u.hostname))throw Error('投稿仅接受不含凭据的公开 HTTPS MCP 地址');
  }
  return {name:e.name.trim(),type:e.type,category:e.category,description:e.description.trim(),url:e.url.trim()};
}
function submission(v){
  const entry=normalizeEntry(v);
  if(!clean(v.author)||!clean(v.permission))throw Error('请说明作者、许可证和权限需求');
  const body='## 插件信息\n\n'+JSON.stringify(entry,null,2)+'\n\n## 作者与许可证\n'+v.author.trim()+'\n\n## 权限、费用与验证步骤\n'+v.permission.trim();
  if(body.length>1800)throw Error('投稿内容过长，请精简说明');
  return 'https://github.com/'+repo+'/issues/new?'+new URLSearchParams({title:'[投稿] '+entry.name,body});
}

async function curated(){
  const repo=process.env.AGENT_COMPANY_CATALOG_REPO||'';
  if(!/^[\w-]+\/[\w.-]+$/.test(repo))throw Error('Set AGENT_COMPANY_CATALOG_REPO to owner/repository');
  // 使用系统的 GitHub CLI 读取指定仓库。GitHub 凭据不进入渲染进程。
  const gh=path.join(process.env.ProgramFiles||'C:\\Program Files','GitHub CLI','gh.exe');
  let result;
  if(fs.existsSync(gh)){
    try{
      result=(await promisify(execFile)(gh,['api','--hostname','github.com','repos/'+repo+'/contents/catalog.json?ref=main','-H','Accept: application/vnd.github.raw+json'],
        {windowsHide:true,timeout:16000,maxBuffer:2000000,env:{...process.env,GH_PROMPT_DISABLED:'1'}})).stdout;
    }catch{}
  }
  if(!result) result=await download('https://raw.githubusercontent.com/'+repo+'/main/catalog.json');
  const items=JSON.parse(result);
  if(!Array.isArray(items)||!items.length)throw Error('市场目录格式不正确');
  return items.map(e=>({...normalizeEntry(e),source:'Agent Company',curated:true}));
}
function categorize(name,other){
  for(const [regex,value] of [[/design|figma|ui-ux|visual|illustrat/,'设计'],[/writer|writing|copywrit|content|blog/,'写作'],[/excel|ppt|xlsx|docx|pdf|meeting|office/,'办公'],[/data|sql|analysis|analytics/,'数据'],[/code|react|developer|vue|python|test|debug|api|github|backend/,'开发']])if(regex.test(name.toLowerCase()))return value;
  return other;
}
const treeCache=new Map();
async function skillPaths(repo,ref,get){
  const key=repo+'@'+ref;
  const saved=treeCache.get(key);
  if(get===download&&saved?.expires>Date.now())return saved;
  const tree=JSON.parse(await get('https://api.github.com/repos/'+repo+'/git/trees/'+encodeURIComponent(ref)+'?recursive=1',16000000));
  const paths=tree.tree.filter(e=>e.type==='blob'&&e.mode!=='120000'&&/(^|\/)SKILL\.md$/i.test(e.path)).map(e=>e.path);
  const row={paths,truncated:!!tree.truncated,expires:Date.now()+600000};
  if(get===download){
    if(treeCache.size>=20)treeCache.delete(treeCache.keys().next().value);
    treeCache.set(key,row);
  }
  return row;
}
async function previewSkill({url,slug,category},get=download,signal){
  const source=parseLink(url);
  const {repo,ref}=source;
  let file=source.file;
  if(!file){
    const {paths,truncated}=await skillPaths(repo,ref,get);
    if(!paths.length)throw Error('该仓库没有找到 SKILL.md，请检查链接或提供具体文件地址');
    const matches=slug?paths.filter(path=>path.split('/').at(-2)?.toLowerCase()===slug.toLowerCase()):paths;
    if(matches.length===1)file=matches[0];
    else if(!slug&&paths.includes('SKILL.md'))file='SKILL.md';
    else return {slug,truncated,choices:(matches.length?matches:paths).map(path=>({path,url:'https://github.com/'+repo+'/blob/'+ref+'/'+encodePath(path)}))};
  }
  const canonical='https://github.com/'+repo+'/blob/'+ref+'/'+encodePath(file);
  parseLink(canonical);
  const raw=(await get('https://raw.githubusercontent.com/'+repo+'/'+ref+'/'+encodePath(file),131072,undefined,signal)).replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
  if(raw.includes('\0')||raw.includes('\ufffd'))throw Error('需要 UTF-8 文本文件');
  const fm=raw.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  const meta=fm?parse(fm[1],{maxAliasCount:0})||{}:{};
  const content=raw.slice(fm?.[0].length||0).trim();
  if(!content||content.length>64000)throw Error('技能正文必须包含 1 至 64000 个字符');
  const name=(clean(meta.name)||file.split('/').at(-2)||repo.split('/')[1]).slice(0,80);
  return {id:'gh-'+digest(canonical),origin:'github',kind:'instruction',name,description:(clean(meta.description)||content.slice(0,110)).slice(0,500),
    category:categories.includes(category)?category:categorize(name,'其他'),url:canonical,content,revision:digest(raw),source:repo};
}

module.exports={download,curated,categorize,previewSkill,submission,parseLink,normalizeEntry,digest,repo};
