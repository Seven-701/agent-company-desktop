const {parseLink,normalizeEntry,categorize,curated,download}=require('./directory');

const names={company:'Agent Company',skills:'skills.sh',popular:'安装量',github:'GitHub 精选',library:'GitHub 技能库',registry:'MCP Registry',mp:'SkillsMP'};
const registry='https://registry.modelcontextprotocol.io/v0.1/servers';
const terms=['design','react','skills','office','writing','data','agent','python','test','marketing','video','automation'];
const valid=x=>typeof x==='string'&&/^[\w.-]+$/.test(x)&&!['.','..'].includes(x);
const plain=(s,n=500)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n):'';
const cn=/[\u4e00-\u9fff]{2}/;
const localized=new Map([
  ['vercel-labs/skills/find-skills',['技能查找器','效率','根据任务关键词查找可用技能，并给出安装建议。']],
  ['designed-by-ai/skills/design-mobile-apps',['移动应用设计','设计','在 Sleek 中设计手机界面，并将设计转为 React Native 或 HTML。']],
  ['vercel-labs/agent-browser/agent-browser',['浏览器自动化','效率','指导 Agent 用浏览器命令行浏览页面、填写表单或点击按钮。需要另装对应 CLI。']],
  ['heygen-com/hyperframes/hyperframes',['网页视频制作','设计','用 HyperFrames 创建、编辑动画，将 HTML 页面渲染成视频。']],
  ['heygen-com/hyperframes/media-use',['视频素材助手','设计','为 HyperFrames 视频准备图片、配音、音乐、特效和字幕等素材。']],
  ['mattpocock/skills/grill-me',['方案追问','效率','连续追问方案里的关键假设，帮你找出缺失的决策和设计细节。']],
  ['mattpocock/skills/grill-with-docs',['方案评审与记录','开发','通过追问完善设计，同时整理架构决策记录与术语表。']],
  ['mattpocock/skills/grilling',['决策推敲','效率','通过一系列问题检验想法、计划或决策的合理性。']],
  ['mattpocock/skills/tdd',['测试驱动开发','开发','先设计失败测试，再实现功能、修复缺陷并重构代码。']],
  ['mattpocock/skills/handoff',['对话交接','办公','将当前对话整理成一份交接文档，方便下一位 Agent 继续处理。']],
  ['mattpocock/skills/teach',['工作区教学','效率','结合当前工作区中的实例，讲解一项新技能或概念。']]
]);
const topics=[
  ['codebase|architecture|architect|domain modeling','开发','梳理代码结构、模块职责和架构设计'],
  ['browser|playwright|selenium|puppeteer','开发','自动操作浏览器或验证网页交互'],
  ['diagnos(e|ing|tics)|bugs?|debugging|troubleshooting','开发','排查故障、分析错误和定位缺陷'],
  ['tdd|unittest|pytest|jest|e2e','开发','设计测试用例或检查程序行为'],
  ['azure|cloud|gcp|terraform|kubernetes|devops','开发','配置云资源或处理部署运维任务'],
  ['architecture|spec|specification|requirements|planning|roadmap','办公','梳理需求与方案，并制定可执行的计划'],
  ['brainstorming|ideas|ideation|brainstorm','效率','发散创意并整理可选方案'],
  ['summarize|summary|digest','写作','提炼长文本的重点并撰写摘要'],
  ['reddit|twitter|facebook|instagram|tiktok|youtube|linkedin','效率','处理社交平台的内容发布、查询或管理任务'],
  ['weather|forecast|climate','数据','查询气象信息或天气趋势'],
  ['payment|billing|invoice|stripe|accounting','办公','处理支付、开票或财务记录'],
  ['address|places|location|maps|geocoding|routes','数据','查询地址、地理位置或路线信息'],
  ['crypto|defi|token|ethereum|blockchain|solana|wallet','数据','查询或处理区块链、代币和钱包相关信息'],
  ['tickets|linear|jira|issues|triage','办公','整理需求工单、问题优先级和跟踪状态'],
  ['products?|shop|ecommerce|commerce|shopify|amazon','数据','查询商品信息、订单或电商平台数据'],
  ['slack|telegram|discord|messaging|messages|chat','效率','处理即时消息和团队交流任务'],
  ['screenshot|capture|recording|screen','设计','截取屏幕内容或制作操作记录'],
  ['travel|hotels?|flights?|booking','效率','检索行程、住宿和预订信息'],
  ['convert|converter|format|formatter|parsing|parser','效率','解析或转换文件和数据格式'],
  ['monitoring|uptime|logs|metrics|observability','开发','查看服务状态、日志或性能指标'],
  ['news|rss|podcasts?|feeds?','写作','获取资讯订阅或汇总最新内容'],
  ['find skills|skill search','效率','查找、筛选适合当前任务的技能'],
  ['skill creator|create skill','效率','创建和编写新的 Agent 技能'],
  ['slides?|pptx?|powerpoint|presentation','办公','制作演示文稿并整理幻灯片内容'],
  ['xlsx?|excel|spreadsheet|sheets','办公','整理电子表格、处理工作表数据'],
  ['pdf','办公','提取、整理或生成 PDF 文档'],
  ['docx?|word document','办公','编写和处理办公文档'],
  ['meeting|minutes|calendar|scheduling','办公','安排日程或整理会议记录'],
  ['mail|inbox|outlook','办公','处理邮件和收件箱任务'],
  ['translate|translation|i18n|localization','写作','翻译内容、处理多语言本地化'],
  ['seo|keyword','写作','分析搜索关键词与网页内容优化方向'],
  ['copywriting|marketing|campaign|social media','写作','策划营销活动或社交媒体文案'],
  ['writing|write|writer|blog|article|newsletter|authoring|editorial','写作','起草、编辑或改进文章内容'],
  ['figma|ui|ux|web design|design system|frontend design','设计','设计界面布局、交互和视觉风格'],
  ['video|remotion|animation|motion','设计','处理视频、动画或动态视觉内容'],
  ['image|photo|logo|svg|illustration|canvas|art|poster|icon','设计','创作或编辑图像与视觉素材'],
  ['audio|speech|voice|music|podcast','设计','处理音频、语音或音乐素材'],
  ['design|brand|theme|typography|css|tailwind','设计','设计页面样式或品牌视觉规范'],
  ['code review|review code|refactor|debug|lint','开发','检查代码质量、定位问题或改进实现'],
  ['test|tests|testing|playwright|vitest|qa','开发','编写或执行测试并检查软件行为'],
  ['git|github|gitlab|commit|pull request|changelog','开发','管理代码仓库、版本或合并请求'],
  ['security|audit|vulnerability|compliance','开发','检查安全性、配置或合规风险'],
  ['deploy|docker|kubernetes|aws|cloudflare|vercel|ci cd','开发','配置部署、云服务或开发环境'],
  ['sql|postgres|postgresql|redis|database|supabase|mongodb','数据','查询、管理或分析数据库内容'],
  ['data|analytics|analysis|csv|chart|visualization|dashboard','数据','整理、分析或可视化数据'],
  ['react|nextjs|vue|angular|svelte|frontend|web app','开发','开发前端组件、页面或 Web 应用'],
  ['ios|android|swift|flutter|mobile','开发','开发和优化移动应用'],
  ['python|typescript|golang|javascript|java|rust|coding|code|sdk|api','开发','辅助编程、集成接口或使用开发工具'],
  ['llm|rag|embedding|prompt|agent|model|ai','开发','配置模型、提示词或智能体工作流'],
  ['docs|documentation|reference','开发','查询或编写技术文档'],
  ['search|research|retrieval|fetch|web|scrape','效率','搜索、提取或整理所需资料'],
  ['browser|automation|automate|workflow|tasks?','效率','自动处理重复任务和工作流程'],
  ['memory|knowledge|notion|obsidian|notes','效率','管理笔记、记忆或知识库'],
  ['finance|stock|trading|market|price','数据','查询或分析市场和财务数据']
].map(([s,category,zh])=>[new RegExp('(?:^| )(?:'+s+')(?: |$)','i'),category,zh]);
const words={best:'最佳',practices:'实践',guide:'指南',guidelines:'规范',tools:'工具',server:'服务',client:'客户端',skills:'技能',skill:'技能',agent:'智能体',manager:'管理',design:'设计',frontend:'前端',backend:'后端',web:'网页',review:'审查',mobile:'移动端',data:'数据',search:'搜索',create:'创建',generator:'生成器',creator:'创建器',code:'代码',writing:'写作',image:'图像',video:'视频',test:'测试',find:'查找',automation:'自动化',development:'开发',workflow:'工作流',research:'研究',analysis:'分析',project:'项目',database:'数据库',marketing:'营销',security:'安全',planning:'规划',brainstorming:'头脑风暴',content:'内容',builder:'构建器',document:'文档',docs:'文档',report:'报告',planner:'规划器',chat:'聊天',assistant:'助手',integration:'集成',sync:'同步',file:'文件',files:'文件',business:'业务',management:'管理',cloud:'云端',debugging:'调试'};
function describe(item){
  const custom=localized.get((item.source+'/'+item.slug).toLowerCase());
  if(custom&&!item.curated&&!cn.test(item.description)){
    const [zhName,category,zh]=custom;
    return {zhName,category,zh,inferred:false};
  }
  const title=item.name.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[._/-]+/g,' ').trim();
  const zhName=title.split(/\s+/).map(t=>Object.hasOwn(words,t.toLowerCase())?words[t.toLowerCase()]:t).join(' ').replace(/([\u4e00-\u9fff]) +(?=[\u4e00-\u9fff])/g,'$1');
  const match=topics.find(([r])=>r.test(title))||topics.find(([r])=>r.test(item.description.replace(/[^a-z0-9]+/ig,' ')));
  const original=cn.test(item.description);
  const zh=original?item.description:match?match[2]+'。':(item.type==='mcp'?'接入 ':'使用 ')+zhName+(item.type==='mcp'?' 提供的 MCP 服务。':' 的技能指令，具体用途请查看原文。');
  return {zh,zhName:cn.test(zhName)&&zhName!==item.name?zhName:'',inferred:!original,category:item.category||match?.[1]||categorize(title,'其他')};
}

function skill(url,name,description){
  const {repo,ref,file}=parseLink(url);
  if(!file)return;
  const slug=file.split('/').at(-2)||repo.split('/')[1];
  const canonical='https://github.com/'+repo+'/blob/'+ref+'/'+file.split('/').map(encodeURIComponent).join('/');
  return {type:'skill',url:canonical,source:repo,slug,name:plain(name,100)||slug,description:plain(description)};
}
function fromSlug(source,slug,name,installs){
  if(typeof source!=='string'||source.split('/').length!==2||!source.split('/').every(valid)||!valid(slug))return;
  return {source,slug,url:'https://github.com/'+source,type:'skill',name:plain(name,100)||slug,description:'',
    installs:Number.isSafeInteger(installs)&&installs>=0?installs:undefined};
}
function mcpEntry({server:s,_meta}){
  const meta=_meta?.['io.modelcontextprotocol.registry/official'];
  if(!s?.name||meta?.isLatest===false||meta?.status&&meta.status!=='active')return;
  const entry={name:plain(s.title||s.name,100),description:plain(s.description),type:'mcp',source:plain(s.name,160),url:''};
  for(const remote of s.remotes||[]){
    if(remote.type!=='streamable-http'||/[{}]/.test(remote.url))continue;
    try{
      const info=normalizeEntry({...entry,category:'其他',name:entry.name.slice(0,80),description:entry.description.slice(0,300)||entry.name,url:remote.url});
      entry.url=info.url;break;
    }catch{}
  }
  if(!entry.url){
    entry.reference=true;
    entry.packages=(s.packages||[]).map(p=>plain(p.identifier,120)).filter(Boolean).join(' · ').slice(0,400);
  }
  return entry;
}
function locations(xml){
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(m=>m[1]);
}
function parseMap(xml){
  return locations(xml).map(link=>{
    const m=link.match(/^https:\/\/(?:www\.)?skills\.sh\/([\w.-]+\/[\w.-]+)\/([\w.-]+)\/?$/);
    return m&&fromSlug(m[1],m[2],m[2]);
  }).filter(Boolean);
}
function parseGithub(md){
  const items=[];
  for(const [,name,url,summary] of md.matchAll(/\[([^\]\n]+)\]\((https:\/\/github\.com\/[^)\s]+)\)\**[ \t]*[-–—:]?[ \t]*([^\n]*)/g)){
    if(!/\/(tree|blob)\//.test(url))continue;
    try{items.push(skill(url,name.split('/').at(-1),summary));}catch{}
  }
  return items.filter(Boolean);
}
async function lookup(feed,q,page,get=download,since=0){
  if(feed==='popular'){
    const r=JSON.parse(await get('https://skills.sh/api/search?'+new URLSearchParams({q,limit:500})));
    return {items:r.skills.map(s=>fromSlug(s.source,s.skillId||s.name,s.name,s.installs)).filter(Boolean)};
  }
  if(feed==='mp'){
    const u='https://skillsmp.com/api/v1/skills/search?'+new URLSearchParams({q,language:'zh',page:page||1,limit:50});
    const {data}=JSON.parse(await get(u));
    const items=[];
    for(const s of data.skills){
      try{items.push(skill(s.githubUrl,s.name,s.description));}catch{}
    }
    return {items:items.filter(Boolean),next:data.pagination?.hasNext?Number(page||1)+1:null};
  }
  const params=new URLSearchParams({version:'latest',limit:100});
  if(since)params.set('updated_since',new Date(since).toISOString());
  if(page)params.set('cursor',page);
  if(q)params.set('search',q);
  const r=JSON.parse(await get(registry+'?'+params));
  return {items:r.servers.map(mcpEntry).filter(Boolean),next:r.metadata?.nextCursor,
    changed:r.servers.map(row=>plain(row.server?.name,160)).filter(Boolean)};
}
async function fetchPage(feed,cursor,get=download,since=0){
  if(feed==='company'){
    const entries=await curated();
    return {items:entries.map(e=>e.type==='skill'?{...skill(e.url,e.name,e.description),category:e.category,curated:true}:e)};
  }
  if(feed==='registry')return lookup(feed,'',cursor,get,since);
  if(feed==='skills'){
    const paths=cursor||locations(await get('https://www.skills.sh/sitemap.xml')).filter(s=>/^https:\/\/(www\.)?skills\.sh\/sitemap-skills-\d+\.xml$/.test(s));
    if(!paths.length)throw Error('未发现技能索引');
    const items=parseMap(await get(paths[0],16000000));
    if(!items.length)throw Error('技能索引为空');
    return {items,next:paths.length>1?paths.slice(1):null};
  }
  if(feed==='popular'){
    const i=cursor||0;
    return {...await lookup(feed,terms[i],null,get),next:i+1<terms.length?i+1:null};
  }
  if(feed==='github')return {items:parseGithub(await get('https://raw.githubusercontent.com/VoltAgent/claude-code-skills/main/README.md'))};
  if(feed==='library'){
    const prefix='https://github.com/sickn33/agentic-awesome-skills/tree/main/';
    const entries=JSON.parse(await get('https://raw.githubusercontent.com/sickn33/agentic-awesome-skills/main/skills_index.json',16000000));
    const items=[];
    for(const row of entries){
      try{if(row.path?.startsWith('skills/'))items.push(skill(prefix+row.path,row.name,row.description));}catch{}
    }
    return {items:items.filter(Boolean)};
  }
  throw Error('未知来源');
}
module.exports={names,fetchPage,lookup,describe,parseMap,parseGithub,mcpEntry,skill,fromSlug};
