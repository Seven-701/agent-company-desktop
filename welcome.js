// Passive detection checks paths only. No CLI is executed until the user opens a connection.
async function checkSetup(){
  const area=$('connectionHint');
  area.hidden=!!S.team.manager.provider;
  if(area.hidden)return;
  const t=pickText;
  try{
    const info=await api.request('setupInfo');
    if(S.team.manager.provider)return;
    const labels=info.found.map(x=>({codex:'Codex',claude:'Claude',gemini:'Gemini'})[x]||x).join(' · ');
    area.textContent=labels?t('检测到程序（未验证登录） · ','Detected programs (login unverified) · ')+labels:t('未发现 CLI，可连接 API 或本地模型。','No CLI detected. Connect an API or local model.');
    const manage=document.createElement('button');
    manage.type='button';
    manage.textContent=info.desktop&&!info.agy?t('反重力缺少 CLI · 去安装','Antigravity CLI missing · Set up'):t('检测与管理渠道','Manage connections');
    manage.onclick=()=>openChannels((initial,initialModel)=>{
      if(initial)agentForm({manager:true,initial,initialModel});
    });
    area.append(manage);
  }catch{area.textContent='';}
}
function updateLabels(s){
  const t=pickText;
  const labels={
    idle:t('检查更新','Check for updates'),checking:t('检查中…','Checking…'),
    available:t('下载新版','Download update'),downloading:t('下载中…','Downloading…'),
    ready:s.signed?t('重启更新','Restart to update'):t('查看安装包','Show installer'),
    current:t('已是最新版 · 重查','Up to date · Check again'),unavailable:t('重新检查','Retry')
  };
  const mark=['ready','available'].includes(s.status);
  $('privacy').classList.toggle('hasUpdate',mark);
  if(!$('checkRelease'))return;
  const b=$('checkRelease');
  b.disabled=['checking','downloading'].includes(s.status);
  b.textContent=labels[s.status]+(s.version?' · '+s.version:'');
  $('releaseHint').textContent=s.status==='unavailable'?t('未能获取公开版本。仓库私有、尚未发布或网络不可用时请稍后再试。','Public release unavailable. Check network or release visibility.'):
    s.status==='ready'&&!s.signed?t('当前构建未配置签名验证，请核对发布来源后手动安装。','No publisher configured. Verify the source before manual installation.'):
    t('此测试版检查公开 Beta 和稳定版。下载与安装均需确认。','This beta checks public beta and stable releases. Confirm downloads and installation separately.');
  b.onclick=async()=>{
    const op=s.status==='ready'?'install':s.status==='available'?'download':'check';
    if(op==='install'&&s.signed&&!confirm(t('将退出并更新。请先保存草稿。','Save drafts before restarting. Continue?')))return;
    b.disabled=true;
    try{updateLabels(await api.request('release',{op}));}catch(e){toast(e);b.disabled=false;}
  };
}
api.onProgress(m=>{if(m.type==='release')updateLabels(m.state);});

function introGuide(step=0){
  if(!idle())return;
  const t=pickText, box=$('intro'), stored=S.team.manager.provider;
  const paths=[
    ['cli',t('本机 CLI','Installed CLI'),t('已登录 Codex、Claude Code、Gemini 或 Antigravity？在模型渠道中检查登录并选用。','Choose a signed-in Codex, Claude Code, Gemini or Antigravity CLI in Connections.')],
    ['api',t('云端 API','Cloud API'),t('准备兼容 OpenAI 的完整接口地址、模型名和密钥。只在密钥栏中填写。','Have your Chat Completions URL and model ID ready. Use the key field for credentials.')],
    ['local',t('本地模型','Local model'),t('先启动本机模型服务，再确认接口地址和模型名。可使用 Ollama 的兼容接口。','Start your local server and check its URL and model ID. Ollama supports a compatible endpoint.')],
    ['team',t('先选一支团队','Explore templates'),t('预览 8 种团队的岗位和分工。创建后再为总管选择模型。','Preview eight teams and their roles. Connect a manager after creating a team.')]
  ];
  const previous=sessionStorage.getItem('introChoice');
  sessionStorage.removeItem('introChoice');
  let choice=paths.some(x=>x[0]===previous)?previous:stored?'team':'cli';
  const sample=t('帮我规划一次周末读书会。先列出要确认的三个问题，再给我一份 60 分钟的活动流程。','Plan a weekend book club. Ask three clarifying questions, then propose a 60-minute agenda.');
  const titles=[t('从一个目标开始','Start with a goal'),t('选择起点','Choose a starting point'),t('发送前，先了解这些','Before your first message')];
  function finish(){
    localStorage.introSeen='1';
    box.close();
  }
  function draw(){
    const row=(num,title,body)=>'<div class="introPoint"><strong>'+num+'</strong><div><b>'+title+'</b><p>'+body+'</p></div></div>';
    const first=row('1',t('和总管对话','Talk to your manager'),t('先配置模型。没有员工时，总管会直接回答。只想交流时选「仅讨论」。','Connect a model. Your manager replies directly without staff. Choose Discuss to pause delegation.'))+
      row('2',t('用蜂窝组建团队','Build your hive'),t('点空位 + 添加员工，再点外侧槽位挂载技能。也可以直接选公司模板。','Use + to add staff, then attach skills in the outer slots. Or start with a team template.'))+
      row('3',t('决定何时开工','Stay in control'),t('在「调度设置」中开启派活确认、限制每轮调用次数。到任务中心检查成果。','Review assignments and cap calls in Dispatch settings. Check deliveries in Tasks.'));
    const risks=row('!',t('数据与费用','Data and cost'),t('模型可能收到聊天历史、记忆、简报和工具结果，并按调用收费。不要输入密码或私人资料。','Providers can receive history, memory, briefs and tool output. Requests may cost money. Keep secrets out of prompts.'))+
      row('!',t('插件与文件','Tools and files'),t('本机 CLI 和 MCP 可使用你的系统权限。只接入可信工具，先备份项目。停止无法撤销已执行的操作。','CLIs and MCP servers can act as you. Back up projects and use trusted tools. Stop cannot undo completed work.'))+
      row('!',t('测试版与本机数据','Beta and storage'),t('安装包未签名，请核对来源和 SHA-256。聊天、草稿和日志以明文保留，卸载后仍在本机。','Unsigned beta. Verify its source and SHA-256. Plaintext chat, drafts and logs remain after uninstall.'));
    const options='<div class="introOptions">'+paths.map(([id,label,desc])=>'<label><input type="radio" name="start" value="'+id+'" '+(choice===id?'checked':'')+'><span><b>'+label+'</b><p>'+desc+'</p></span></label>').join('')+'</div>';
    const example=choice!=='team'&&!$('input').value?'<label class="introExample"><input type="checkbox" id="introSample"><span>'+t('将练习放入输入框，由我手动发送','Add a practice draft for me to send manually')+'<p>'+sample+'</p></span></label>':'';
    const cta=choice==='team'?t('预览公司模板','Preview teams'):stored?t('查看总管设置','Review manager'):choice==='cli'?t('查看模型渠道','Open connections'):t('配置总管','Set up manager');
    box.innerHTML='<div class="introBody"><div class="introBrand"><img src="logo.svg" width="35" alt="">Agent Company <small>Beta</small><button id="introLang">'+t('English','简体中文')+'</button></div>'+
      '<div class="introProgress" aria-label="'+(step+1)+' / 3">'+titles.map((_,i)=>'<i class="'+(i<=step?'reached':'')+'"></i>').join('')+'</div>'+
      '<h2 id="introTitle" tabindex="-1">'+titles[step]+'</h2>'+(step===0?first:step===1?options:risks+example)+
      '<small>'+t('可从「数据与隐私」重新打开引导。','Reopen this guide from Data & privacy.')+'</small></div>'+
      '<footer><button id="introSkip">'+t('稍后再说','Not now')+'</button><span></span>'+(step?'<button id="introBack">'+t('上一步','Back')+'</button>':'')+
      '<button class="accent" id="introNext">'+(step===2?cta:t('下一步','Next'))+'</button></footer>';
    $('introSkip').onclick=finish;
    $('introLang').onclick=()=>{sessionStorage.introStep=String(step);sessionStorage.introChoice=choice;$('language').click();};
    box.querySelectorAll('[name=start]').forEach(el=>el.onchange=()=>{choice=el.value;});
    if(step)$('introBack').onclick=()=>{step--;draw();};
    $('introNext').onclick=()=>{
      if(step<2){step++;draw();return;}
      if($('introSample')?.checked&&!$('input').value){
        $('input').value=sample;$('input').oninput();
      }
      finish();
      if(choice==='team')return gallery();
      if(stored)return agentForm({manager:true});
      if(choice==='cli')return openChannels((initial,initialModel)=>{
        if(initial)agentForm({manager:true,initial,initialModel});
      });
      agentForm({manager:true,initial:'api'});
      if(choice==='local')modal.querySelector('[name=url]').value='http://127.0.0.1:11434/v1/chat/completions';
    };
    if(!box.open)box.showModal();
    box.scrollTop=0;
    $('introTitle').focus({preventScroll:true});
  }
  box.oncancel=e=>{e.preventDefault();finish();};
  draw();
}
