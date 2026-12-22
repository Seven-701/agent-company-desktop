const path = require('node:path');
const {validateProgram}=require('./engine');
const {digest}=require('./directory');

function connection(v) {
  if(v.transport==='stdio'){
    if(!/^[a-z]:[\\/]/i.test(v.exe)&&process.platform==='win32')throw Error('请选择本地磁盘上的程序');
    const args=validateProgram(v);
    return {transport:'stdio',exe:v.exe,args};
  }
  const u=new URL(v.url);
  const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  if(!(u.protocol==='https:'||local&&u.protocol==='http:')||u.username||u.password||u.search||u.hash)
    throw Error('请填写 HTTPS 或本机 HTTP 端点，不能包含凭据、查询参数或锚点');
  return {transport:'http',url:u.href};
}

async function session(server,token,signal,run) {
  signal.throwIfAborted();
  const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
  const client=new Client({name:'agent-company',version:require('./package.json').version});
  let transport;
  if(server.transport==='stdio'){
    const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
    transport=new StdioClientTransport({command:server.exe,args:server.args,stderr:'ignore',
      cwd:path.dirname(server.exe),maxBufferSize:4194304});
  } else {
    const {StreamableHTTPClientTransport}=require('@modelcontextprotocol/sdk/client/streamableHttp.js');
    transport=new StreamableHTTPClientTransport(new URL(server.url),{
      requestInit:{headers:token?{Authorization:'Bearer '+token}:{}},
      fetch:(url,init={})=>{
        if(new URL(url).origin!==new URL(server.url).origin)throw Error('拒绝跨域认证');
        const signals=[signal,AbortSignal.timeout(60000),init.signal].filter(Boolean);
        return fetch(url,{...init,redirect:'error',signal:AbortSignal.any(signals)});
      }
    });
  }
  const options={signal,timeout:25000};
  try {
    await client.connect(transport,options);
    return await run(client,options);
  } catch(e){
    if(signal.aborted)throw Error('MCP 请求已取消或超时');
    if(token)throw Error('MCP 请求失败，请检查端点、令牌和服务状态');
    throw Error('MCP 请求失败 · '+e.message.slice(0,400));
  } finally {
    if(transport.sessionId&&!signal.aborted){
      await Promise.race([transport.terminateSession().catch(()=>{}),new Promise(r=>setTimeout(r,1500).unref())]);
    }
    await client.close().catch(()=>{});
  }
}

async function list(client,options) {
  const tools=[];
  let cursor;
  for(let page=0;page<12;page++){
    const res=await client.listTools(cursor?{cursor}:{},options);
    for(const tool of res.tools){
      if(!tool.name||tool.name.length>128||tools.some(t=>t.name===tool.name))throw Error('工具名称无效或重复');
      const t={name:tool.name,description:(tool.description||tool.title||tool.name).slice(0,1000),inputSchema:tool.inputSchema};
      if(JSON.stringify(t).length>32000||tools.length>=300)throw Error('MCP 工具清单过大');
      tools.push({...t,revision:digest(JSON.stringify(t))});
    }
    cursor=res.nextCursor;
    if(!cursor)return tools;
  }
  throw Error('MCP 清单分页过多');
}
function discover(server,token,signal) {
  return session(server,token,AbortSignal.any([signal,AbortSignal.timeout(45000)].filter(Boolean)),list);
}
function argumentsFor(tool,input) {
  let args=input;
  if(typeof input==='string'){
    try{args=JSON.parse(input);}catch{throw Error('MCP 参数必须为 JSON 对象');}
  }
  if(!args||typeof args!=='object'||Array.isArray(args))throw Error('MCP 参数必须为 JSON 对象');
  const Ajv=require('ajv/dist/2020');
  const schema={...tool.inputSchema};
  delete schema.$schema;
  const validator=new Ajv({strict:false,validateFormats:false,ownProperties:true}).compile(schema);
  if(validator.$async||!validator(args))throw Error('参数不符合 MCP 工具要求 · '+JSON.stringify(validator.errors?.[0]||{}).slice(0,300));
  return args;
}
function call(tool,input,token,signal) {
  return session(tool.server,token,AbortSignal.any([signal,AbortSignal.timeout(75000)]),async(client,options)=>{
    const live=(await list(client,options)).find(t=>t.name===tool.name);
    if(live?.revision!==tool.revision)throw Error('工具定义已变化，请在已安装中检查更新');
    const result=await client.callTool({name:tool.name,arguments:input},undefined,{...options,timeout:50000});
    if(result.isError)throw Error('服务端返回工具执行失败');
    const lines=result.content.map(c=>c.type==='text'?c.text:c.type==='resource'&&c.resource.text?c.resource.text:'['+c.type+' 内容未加载]');
    if(result.structuredContent)lines.push(JSON.stringify(result.structuredContent));
    return lines.join('\n').slice(0,16000)||'调用成功，无文本结果';
  });
}
module.exports={connection,discover,argumentsFor,call};
