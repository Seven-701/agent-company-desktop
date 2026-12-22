// Global commands are local. Only an explicit user action opens a dialog or sends data.
async function saveLocal(kind){
  if(!idle())return;
  try{
    if(await api.request(kind,{cid:S.cid})){
      toast(kind==='backup'?pickText('已保存本机数据库备份','Local database backed up'):pickText('已导出当前对话','Conversation exported'));
    }
  }catch(e){toast(e);}
}
async function workspaceSettings(){
  if(!idle())return;
  const t=pickText,info=await api.request('appInfo');
  const directory=await api.request('directory',{op:'status'}).catch(()=>null);
  if(busy)return;
  popup(t('数据与隐私','Data & privacy'),`
    <div class="aboutApp"><img src="logo.svg" alt=""><div><b>Agent Company</b>
    <small>v${esc(info.version)} · ${info.packaged?t('安装版','Installed'):t('源码版','Development')} · Apache-2.0</small></div></div>
    ${info.packaged?`<div class="dataRow"><label class="check"><input type="checkbox" id="autoRelease" ${info.auto?'checked':''}>${t('每天检查软件更新','Daily software check')}</label><button type="button" class="take" id="checkRelease"></button></div><small id="releaseHint" role="status"></small>`:''}
    <div class="dataRow"><b>Agent Company · Beta</b><button type="button" id="showGuide" class="take">${t('新手引导与风险说明','Getting started & risks')}</button></div>
    <div class="dataRow"><b>${t('当前对话','Current conversation')}</b>
      <button type="button" id="exportCurrent" class="take">${icon('save')}${t('导出 Markdown','Export Markdown')}</button></div>
    <small>${t('仅导出对话正文与决策，不包含内部执行日志。导出前请检查敏感内容。','Exports messages and decisions without internal logs. Check for sensitive content.')}</small>
    <div class="dataRow"><b>${t('本机数据库','Local database')}</b><button type="button" id="backupNow" class="take">${t('创建备份','Back up')}</button></div>
    <small>${t('包括所有公司、聊天、配置和已加密的密钥。聊天和日志为明文，请妥善保管。项目文件、CLI 和市场缓存需另行保留。','Includes all companies, chats, settings and encrypted credentials. Protect this file. Chats and logs are plain text. Project files, CLIs and catalog cache are separate.')}</small>
    <button class="dataPath" type="button" id="dataFolder">${icon('folder')}${esc(info.data)}</button>
    <div class="dataRow"><label class="check"><input type="checkbox" id="autoCatalog" ${directory?.auto?'checked':''} ${!directory?'disabled':''}>
    ${t('自动同步在线插件目录','Sync online catalog automatically')}</label></div>
    <small>${directory?t('同步仅下载插件信息。已安装插件的更新策略在技能市场单独管理。模型请求由你选择的服务处理。','Sync downloads metadata only. Installed plugins have separate update settings. Requests go to your chosen model provider.'):t('目录暂不可用，可继续使用本机备份。','Catalog unavailable. Backups are still available.')}</small>
    <details class="dataNotice"><summary>${t('联网与第三方工具','Network and external tools')}</summary><small>${t('模型可收到历史、任务和授权的工具结果。联网检索会发送关键词。远程 MCP 服务可收到参数与令牌，本地程序使用当前账户权限。请先查看来源与权限。卸载后保留数据。','Models receive context and authorized tool results. Online searches send keywords. Remote MCP can receive arguments and tokens. Local programs run as your account. Review permissions. Data remains after uninstall.')}</small></details>
    <small>${t('快捷操作','Quick actions')} · Ctrl K　${t('新建对话','New chat')} · Ctrl N</small>`);
  $('showGuide').onclick=()=>{modal.close();introGuide();};
  if(info.packaged){
    updateLabels(info.release);
    $('autoRelease').onchange=async e=>{
      try{updateLabels(await api.request('release',{op:'auto',enabled:e.target.checked}));}
      catch(err){e.target.checked=!e.target.checked;toast(err);}
    };
  }
  $('exportCurrent').onclick=()=>saveLocal('exportChat');
  $('backupNow').onclick=()=>saveLocal('backup');
  $('dataFolder').onclick=()=>api.request('dataFolder');
  $('autoCatalog').onchange=async e=>{
    const box=e.target;
    box.disabled=true;
    try{box.checked=(await api.request('directory',{op:'auto',value:box.checked})).auto;}
    catch(error){box.checked=!box.checked;toast(error);}
    finally{box.disabled=false;}
  };
}
$('privacy').onclick=workspaceSettings;
$('privacy').querySelector('span').textContent=pickText('数据与隐私','Data & privacy');
$('privacy').title=$('privacy').textContent.trim();
$('quick').title=pickText('快速操作','Quick actions')+' · Ctrl K';
$('quick').setAttribute('aria-label',$('quick').title);
$('quick').onclick=quickActions;
function quickActions(){
  if(!S||!idle()||document.querySelector('dialog[open]'))return;
  const t=pickText;
  const choices=[
    ['compose',t('新建对话','New chat'),()=>createChat()],
    ['folderPlus',t('打开项目','Open project'),()=>$('open').click()],
    ['building',t('切换公司','Switch company'),companyList],
    ['store',t('公司模板市场','Company templates'),gallery],
    ['channels',t('调度设置','Dispatch controls'),projectControls],
    ['bars',t('待处理任务','Needs attention'),()=>taskCenter(true)],
    ['bars',t('任务中心','Task center'),()=>taskCenter()],
    ['store',t('技能市场','Plugin market'),()=>$('market').click()],
    ['channels',t('模型渠道','Connections'),()=>$('channels').click()],
    ['settings',t('总管设置','Manager settings'),()=>$('settings').click()],
    ['save',t('导出当前对话','Export chat'),()=>saveLocal('exportChat')],
    ['hive',t('新手引导与风险说明','Getting started & risks'),introGuide],
    ['shield',t('数据与隐私','Data & privacy'),workspaceSettings]
  ];
  const projects=new Map(S.projects.map(p=>[p.id,p.name]));
  for(const c of S.chats)choices.push(['chat',c.title,()=>change('load',{cid:c.id}),projects.get(c.pid)]);
  popup(t('快速操作','Quick actions'),`<label class="search">${icon('search')}<input id="quickQuery" autocomplete="off" placeholder="${t('搜索操作、项目或对话','Find an action, project or chat')}"></label>
    <div id="quickList"></div>`);
  const input=$('quickQuery'),list=$('quickList');
  let matches=[],index=0;
  function highlight(){
    for(const [i,b] of Array.from(list.querySelectorAll('button')).entries())b.setAttribute('aria-pressed',String(index===i));
    list.children[index]?.scrollIntoView({block:'nearest'});
  }
  function draw(){
    const q=input.value.trim().toLowerCase();
    matches=choices.filter(([,label,,group])=>(label+' '+(group||'')).toLowerCase().includes(q)).slice(0,60);
    list.innerHTML=matches.map(([glyph,label,,group],i)=>`<button type="button" data-index="${i}">${icon(glyph)}<span>${esc(label)}</span><small>${esc(group||'')}</small></button>`).join('')||`<small>${t('没有匹配项','No results')}</small>`;
    index=0;highlight();
  }
  function choose(i){
    if(!matches[i])return;
    modal.close();
    matches[i][2]();
  }
  input.oninput=draw;
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();choose(index);}
    if(matches.length&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      index=(index+(e.key==='ArrowUp'?-1:1)+matches.length)%matches.length;
      highlight();
    }
  };
  list.onclick=e=>choose(Number(e.target.closest('button')?.dataset.index));
  input.focus();draw();
}
document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.key.toLowerCase()==='k'){e.preventDefault();quickActions();}
});
