const path = require('node:path');
const fs = require('node:fs');
const { promises: files } = fs;
const { createHash, randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const { stripVTControlCharacters } = require('node:util');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');

// 来源为 Google Windows 安装器 https://antigravity.google/cli/install.ps1
const RELEASE='https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/';
let localBin=path.join(__dirname,'data','tools','agy.exe');
const flags='--input-format stream-json --output-format stream-json --mode plan --sandbox --disable-slash-commands --settings "%AGENT_COMPANY_POLICY%"';

function firstFile(candidates) {
  return candidates.find(file=>{
    if(!file||!path.isAbsolute(file)||file.includes('"'))return false;
    try{return fs.statSync(file).isFile();}catch{return false;}
  });
}

function paths(env=process.env) {
  const local=env.LOCALAPPDATA;
  const folder=(base,...parts)=>base && path.join(base,...parts);
  const cli=firstFile([
    localBin,folder(local,'agy','bin','agy.exe'),folder(env.USERPROFILE,'.local','bin','agy.exe'),
    ...(env.PATH||env.Path||'').split(';').map(dir=>folder(dir.trim().replace(/^"|"$/g,''),'agy.exe'))
  ]);
  const desktop=firstFile([folder(local,'Programs'),env.ProgramFiles,env['ProgramFiles(x86)']]
    .flatMap(root=>['Antigravity','Google Antigravity'].map(name=>folder(root,name,'Antigravity.exe'))));
  return {cli,desktop};
}

function executable() {
  const file=paths().cli;
  if(!file)throw Error('尚未检测到 agy.exe。请在「模型渠道 → Antigravity」安装 CLI。');
  return file;
}

async function install({fetcher=fetch,destination=localBin,arch=process.arch,progress=()=>{}}={}) {
  const platform={x64:'windows_amd64',arm64:'windows_arm64'}[arch];
  if(!platform)throw Error('仅支持 Windows x64 和 ARM64。');
  if(fs.existsSync(destination))throw Error('此位置已安装 agy，请刷新检测。');
  const get=async (url,timeout)=>{
    const res=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(timeout)});
    if(!res.ok)throw Error('下载失败，HTTP '+res.status);
    return res;
  };
  const manifest=await (await get(RELEASE+platform+'.json',30000)).json();
  const {url,sha512}=manifest;
  if(!/^https:\/\/storage\.googleapis\.com\/antigravity-public\/antigravity-cli\/[A-Za-z0-9_./-]+\.exe$/.test(url)
    ||url.includes('..')||!/^[a-f\d]{128}$/i.test(sha512))throw Error('Google 发布清单格式或地址异常，已停止安装。');
  const partial=destination+'.'+randomUUID()+'.part';
  await files.mkdir(path.dirname(destination),{recursive:true});
  try {
    const response=await get(url,300000);
    const hash=createHash('sha512');
    const total=Number(response.headers.get('content-length'))||0;
    let bytes=0,last=0;
    const check=new Transform({transform(chunk,encoding,cb){
      bytes+=chunk.length;
      if(bytes>600*1024*1024)return cb(Error('安装文件超出大小限制。'));
      hash.update(chunk);
      if(Date.now()-last>250){progress({bytes,total});last=Date.now();}
      cb(null,chunk);
    }});
    await pipeline(response.body,check,fs.createWriteStream(partial,{flags:'wx'}));
    if(hash.digest('hex')!==sha512.toLowerCase())throw Error('SHA-512 校验不符，已取消安装。');
    await files.copyFile(partial,destination,fs.constants.COPYFILE_EXCL);
    return manifest.version;
  } finally {
    await files.unlink(partial).catch(()=>{});
  }
}

function run(file,args,timeout=15000) {
  return new Promise((resolve,reject)=>{
    const child=execFile(file,args,{cwd:path.dirname(file),windowsHide:true,timeout,maxBuffer:1024*1024,
      env:{...process.env,NO_COLOR:'1'}},(err,stdout,stderr)=>{
      const clean=value=>stripVTControlCharacters(value||'').trim();
      if(err&&(err.killed||typeof err.code!=='number')){
        reject(Error(err.killed?'Antigravity 操作超时，请检查网络后重试。':'无法启动 agy.exe，请检查程序权限。'));return;
      }
      resolve({code:err?.code||0,text:clean(stdout),error:clean(stderr)});
    });
    child.stdin.end();
  });
}
async function inspect() {
  const {cli,desktop}=paths();
  const info={cli,desktop,login:'unknown'};
  if(!cli)return info;
  try {
    const version=await run(cli,['--version']);
    if(!version.code)info.version=(version.text||version.error).match(/\d+\.\d+\.\d+/)?.[0];
    const status=await run(cli,['login','--status']);
    if(status.code===0)info.login='yes';
    else if(status.code===1&&!/unknown flag|unknown command|not defined|unsupported|unrecognized|network|timeout/i.test(status.error+' '+status.text))info.login='no';
    else info.issue='无法确认登录状态，请检查 CLI 版本或网络。';
  } catch(e) {info.issue=e.message;}
  return info;
}

function modelList(text) {
  const models=new Map();
  for(const line of text.split(/\r?\n/)){
    const row=line.trim().replace(/^[*•✓]\s*/,'').split(/\s+/);
    const id=row.shift();
    if(!/^[a-z0-9][a-z0-9._:/-]*$/.test(id)||/^(model|slug|id|name|available|default)$/i.test(id))continue;
    if(!id.includes('-')&&!id.includes('/')&&row.length)continue;
    models.set(id,{id,name:row.join(' ')||id});
  }
  return [...models.values()];
}

async function account(action) {
  const file=executable();
  if(action==='login'){
    const status=await run(file,['login'],180000);
    if(status.code)throw Error('登录未完成。请重试，或在终端使用 agy login，然后刷新状态。');
    return inspect();
  }
  if(action!=='models'&&action!=='usage')throw Error('未知操作');
  const result=await run(file,[action],30000);
  if(result.code)throw Error(action==='usage'?'无法查询额度，请确认已登录且 CLI 版本至少为 1.5.22。':'无法读取模型，请确认登录状态和网络。');
  if(action==='usage')return result.text||'CLI 未返回额度详情。';
  const models=modelList(result.text);
  if(!models.length)throw Error('未读到可用模型，可留空使用 CLI 默认模型。');
  return models;
}

function prompt(input) {
  return JSON.stringify({event:'user',message:{content:input}});
}

function answer(output,code=0,stderr='',english=false) {
  let result,problem='',tool=false;
  for(const line of stripVTControlCharacters(output).split(/\r?\n/)){
    let item;
    try {item=JSON.parse(line);}catch{continue;}
    if(item?.event==='result')result=item.result||item;
    else if(item?.status&&!item.event)result=item;
    if(item?.event==='error')problem=JSON.stringify(item.error||item.message||'');
    if(/^(tool_call|tool_use|tool_start|permission_request)$/.test(item?.event))tool=true;
  }
  const text=typeof result?.response==='string'?result.response.trim():'';
  if(code===0&&result?.status==='SUCCESS'&&text)return text;
  // Do not persist raw CLI diagnostics, tool arguments, prompts or tokens in chat history.
  const detail=[problem,JSON.stringify(result?.error),result?.message,stripVTControlCharacters(stderr)].join(' ');
  const status=/^(SUCCESS|ERROR|FAILED|CANCELLED|CANCELED|TIMEOUT|BLOCKED)$/.test(result?.status)?result.status:'NO_RESULT';
  const reason=[
    [/user location is not supported|unsupported region/i,'当前网络地区不支持此模型的 API。','The API does not support this network location.'],
    [/unauthenticated|sign in|not logged|login required|401\b/i,'请在模型渠道重新登录 Antigravity CLI。','Sign in to Antigravity CLI again in Connections.'],
    [/quota|429\b|resource.exhausted|rate.limit/i,'请求限流或可用额度不足，请在模型渠道查询额度。','Check rate limits and usage in Connections.'],
    [/invalid model|model.*(?:not found|unavailable|not supported)|unknown model/i,'当前模型不可用，请刷新列表并重新选择。','Model unavailable. Refresh the list and choose a model.'],
    [/unknown flag|settings.*(?:invalid|parse)|flag provided/i,'CLI 不支持当前参数或策略，请检查 agy 版本。','Check the agy version and session settings.'],
    [/timeout|deadline exceeded|network|connectivity|connection refused/i,'连接超时或网络不可用。','Network unavailable or request timed out.'],
    [/soft.den|tool.*(?:approv|confirm|denied|allow)|bash|permission request|requires? approval/i,'CLI 请求执行工具，纯文本会话无法确认。请通过员工挂载所需技能。','CLI tool confirmation unavailable in text chat. Attach the required skill to a worker.']
  ].find(([pattern])=>pattern.test(detail))?.[english?2:1];
  const fallback=tool||status.startsWith('CANCEL')?
    (english?'The CLI stopped before a final answer. Check for a tool request.':'CLI 未完成回复，可能有工具请求需要确认。'):
    (english?'No final response. Test this model in agent settings.':'未收到最终回复，请在 Agent 设置中测试当前模型。');
  const hint=detail.match(/(?:FAILED_PRECONDITION|PERMISSION_DENIED|UNAVAILABLE|HTTP [45]\d\d|invalid model)\b/i)?.[0];
  throw Error('Antigravity · '+status+' · exit '+code+(hint?' · '+hint:'')+'\n'+(reason||fallback));
}

module.exports={flags,executable,paths,inspect,install,account,modelList,prompt,answer};

module.exports.setLocalBin=file=>{localBin=file;};
