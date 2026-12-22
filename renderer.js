const $=id=>document.getElementById(id);
const api=window.company;
const icons={
  shield:'M12 2 3.5 5v6c0 5 3 8 8.5 11 5.5-3 8.5-6 8.5-11V5zM8 12l3 3 5-6',
  save:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon:'M21 13.2a9 9 0 1 1-10.2-10.2A7.2 7.2 0 0 0 21 13.2Z',
  building:'M2 21h20M4 21V3h10v18m0-12h6v12M8 7h2m-2 4h2m-2 4h2m7-2h.2m-.2 4h.2',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-5 4-5 16 0 20 5-4 5-16 0-20Z',
  store:'M4 11v10h16V11M3 8l2-5h14l2 5v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM9 21v-6h6v6',
  channels:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M7 4h4v4H7zM13 10h4v4h-4zM9 16h4v4H9z',
  check:'M4 12l5 5L20 6',clock:'M21 12A9 9 0 1 1 3 12 9 9 0 1 1 21 12M12 7v5l3 2',
  code:'M7 6l-5 6 5 6m10-12 5 6-5 6M14 4l-4 16',
  bars:'M5 19v-6m7 6V4m7 15V8',bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
  panel:'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M9 4v16',
  compose:'M13 4H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-8M18 3l3 3-11 11-4 1 1-4z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  folder:'M2 7V5a1 1 0 0 1 1-1h6l3 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z',
  folderPlus:'M2 7V5a1 1 0 0 1 1-1h6l3 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1zM9 13h6m-3-3v6',
  chat:'M21 11.5a9 8.5 0 0 1-9 8.5 10 10 0 0 1-4-.8L3 21l1.5-5A9 8.5 0 1 1 21 11.5Z',
  tree:'M4 4v13q0 2 2 2h4M4 8h6m3-3h7v6h-7zM13 16h7v6h-7z',
  file:'M5 3h9l5 5v13H5zM13 3v6h6',
  settings:'M10 3h4l.7 2.4 2.2 1.3 2.4-.5 2 3.5-1.7 1.9v2.2l1.7 1.6-2 3.5-2.5-.5-2.1 1.1L14 22h-4l-.7-2.6-2.1-1.1-2.5.5-2-3.5 1.7-1.7v-2.3L2.7 9.6l2-3.5 2.4.5 2.2-1.2zM15 12.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  right:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  hive:'M12 2 21 7v10l-9 5-9-5V7zM12 7l4.5 2.5v5L12 17l-4.5-2.5v-5z',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',close:'M6 6l12 12M18 6 6 18',
  focus:'M8 3H3v5m13-5h5v5m0 8v5h-5M8 21H3v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  up:'M12 20V4m-7 7 7-7 7 7',stop:'M6 6h12v12H6z',more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
  copy:'M8 8h12v13H8zM4 16V3h12'
};
const icon=name=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}" stroke-width="${name==='more'?3:1.7}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let S, busy=false, trace=[], toastTimer;
const modal=$('modal'), collapsed=new Set();
function toast(msg) {
  if(!$('toast').matches(':popover-open')){
    $('toast').popover='manual';
    $('toast').hidden=false;
    $('toast').showPopover();
  }
  $('toast').textContent=diagnostic(String(msg.message||msg).replace(/^Error invoking remote method 'app': (Error: )?/,''));
  $('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidePopover(),4500);
}
window.onunhandledrejection=e=>toast(e.reason);
function idle() { if(busy){toast(ui('请先停止当前任务'));return false;}return true; }
const current=()=>S.projects.find(p=>p.id===S.pid);
const teamCopy=()=>structuredClone(S.team);
function buttons() {
  const a=S.team.manager;
  $('model').innerHTML=icon('hive')+'<span>'+esc(modelSummary(a))+'</span>'+icon('down');
  $('model').title=modelSummary(a);
  $('send').innerHTML=icon(busy?'stop':'up');
  $('send').classList.toggle('stop',busy);
  $('send').title=busy?ui('停止任务'):ui('发送消息');
  $('send').setAttribute('aria-label',$('send').title);
}
const hive=createHive({
  select(info){
    if(!idle())return;
    if(info.peer)return companyConnection(info.peer);
    if(Object.hasOwn(info,'skill')) info.skill?skillForm(info.worker,info.skill):openMarket(info.worker.id);
    else agentForm(info);
  },
  move(id,slot) {
    if(!idle())return;
    const team=teamCopy(),a=team.workers.find(w=>w.id===id), b=team.workers.find(w=>w.slot===slot);
    if(b)b.slot=a.slot; a.slot=slot;
    change('team',{team});
  },
  persist(){
    api.request('view',{pid:S.pid,view:S.team.view});
  }
});
const conversation=$('conversation'),historyPage=40;
let firstMessage=0;
function nearEnd(){
  return conversation.scrollHeight-conversation.scrollTop-conversation.clientHeight<80;
}
function updateLatest(){
  $('latest').hidden=nearEnd()||!$('decision').hidden;
}
function scrollEnd(){
  conversation.scrollTop=conversation.scrollHeight;
  updateLatest();
}
$('latest').querySelector('span').textContent=pickText('回到最新消息','Jump to latest');
$('latest').onclick=scrollEnd;
conversation.onscroll=updateLatest;
new ResizeObserver(updateLatest).observe(conversation);
function olderLabel(){
  $('older').hidden=!firstMessage;
  $('older').textContent=pickText('加载更早消息','Load earlier messages')+' · '+firstMessage;
}
function loadPage(){
  const end=firstMessage;
  firstMessage=Math.max(0,end-historyPage);
  const batch=document.createDocumentFragment();
  for(let i=firstMessage;i<end;i++)batch.append(message(S.messages[i],false));
  $('messages').prepend(batch);
  olderLabel();
}
$('older').onclick=()=>{
  const anchor=$('messages').firstElementChild;
  const top=anchor.getBoundingClientRect().top;
  loadPage();
  conversation.scrollTop+=anchor.getBoundingClientRect().top-top;
};
function render(s,events=[]) {
  const append=!!s.appended;
  if(append&&s.cid!==S.cid)throw Error(pickText('对话已切换，请重新打开原对话查看结果。','Reopen the previous conversation to see its result.'));
  const follow=!append||nearEnd();
  if(append){
    s.messages=S.messages.concat(s.appended);
    delete s.appended;
  }
  if(S&&S.org!==s.org){$('search').value='';collapsed.clear();}
  if(!S||s.cid!==S.cid){
    $('input').value=s.draft||'';
    resizeDraft();
  }
  S=s;trace=[];
  S.catalog=localCatalog(S.catalog);
  S.chats=S.chats.map(c=>c.title==='新对话'?{...c,title:ui(c.title)}:c);
  $('crumb').textContent=current().name;
  $('title').textContent=S.chats.find(c=>c.id===S.cid).title;
  const a=S.team.manager;
  $('welcome').querySelector('h1').textContent=a.provider?ui('有什么可以帮你？'):ui('你好，我是 Agent 1');
  $('welcome').querySelector('p').textContent=a.provider?ui('直接和我对话，我会根据团队配置安排任务。'):ui('我是你的总管，配置模型后就可以开始对话。');
  $('setup').hidden=!!a.provider;
  $('welcomeTeams').hidden=!!a.provider;
  if(!append)checkSetup();
  $('welcome').hidden=!!S.messages.length;
  if(append){
    const final=message(S.messages.at(-1),false);
    final.querySelector('.trace').open=running.querySelector('.trace').open;
    running.replaceWith(final);
    // Bound the DOM for all-day chats, except while someone is reading earlier messages.
    while(follow&&S.messages.length-firstMessage>historyPage*2){
      for(let i=0;i<historyPage;i++)$('messages').firstElementChild.remove();
      firstMessage+=historyPage;
      olderLabel();
    }
  }else{
    $('messages').replaceChildren();
    firstMessage=S.messages.length;
    loadPage();
  }
  sidebar();buttons();showLimits();hive.draw(S.team);hive.lights(events,false);companyControls();if(typeof syncBadge==='function')syncBadge();
  if(follow)scrollEnd();else updateLatest();
}
async function change(action,data={}) {
  if(!idle())return;
  const result=await api.request(action,{pid:S?.pid,cid:S?.cid,org:S?.org,...data});
  if(!result)return;
  render(result);modal.close();
}
function sidebar() {
  const q=$('search').value.trim().toLowerCase();
  $('projects').innerHTML=S.projects.map(p=>{
    const chats=S.chats.filter(c=>c.pid===p.id&&c.title.toLowerCase().includes(q));
    if(q&&!chats.length)return '';
    const open=!collapsed.has(p.id)||q;
    return `<div class="project"><div class="treeRow">
      <button data-toggle="${p.id}" title="${esc(p.path)}">${icon(open?'down':'right')}${icon('folder')}<span>${esc(p.name)}</span></button>
      <button data-add="${p.id}" title="${ui("新建对话")}">${icon('plus')}</button><button data-edit="${p.id}" title="${ui("管理项目")}">${icon('more')}</button></div>
      ${open?chats.map(c=>`<div class="treeRow thread ${c.id===S.cid?'selected':''}"><button data-chat="${c.id}" title="${esc(c.title)}">${icon('chat')}<span>${esc(c.title)}</span></button><button data-edit="${c.id}" title="${ui("管理对话")}">${icon('more')}</button></div>`).join(''):''}
    </div>`;
  }).join('')||ui('<p class="muted">未找到对话</p>');
}
$('search').oninput=sidebar;
$('projects').onclick=e=>{
  const d=e.target.closest('button')?.dataset;
  if(!d)return;
  if(d.toggle){
    if(d.toggle!==S.pid && !e.target.closest('svg')) {
      collapsed.delete(d.toggle);
      change('load',{cid:S.chats.find(c=>c.pid===d.toggle).id});
    } else {
      collapsed.has(d.toggle)?collapsed.delete(d.toggle):collapsed.add(d.toggle);sidebar();
    }
  }
  if(d.chat)change('load',{cid:d.chat});
  if(d.add)createChat(d.add);
  if(d.edit&&idle())editItem(d.edit);
};
function createChat(pid=S.pid) {
  collapsed.delete(pid); $('search').value='';change('new',{pid});
}
$('new').onclick=$('another').onclick=()=>createChat();
$('open').onclick=()=>{ $('search').value='';collapsed.clear();change('open'); };
$('setup').onclick=$('settings').onclick=$('model').onclick=()=>{if(idle())agentForm({manager:true});};

function popup(title,body,submit,remove,submitText=ui('保存')) {
  modal.innerHTML=`<form><header><b>${esc(title)}</b><button type="button" id="cancel" title="${ui("关闭")}">${icon('close')}</button></header>
    <div class="fields">${body}</div>
    ${submit?`<footer>${remove?ui('<button type="button" id="remove">删除</button>'):''}<span></span>
    <button type="button" id="back">${ui("取消")}</button><button class="accent">${submitText}</button></footer>`:''}</form>`;
  $('cancel').onclick=()=>modal.close();
  if(submit)$('back').onclick=()=>modal.close();
  if(remove)$('remove').onclick=()=>{if(confirm(ui('确定删除？相关记录或配置会被移除，本地项目文件不受影响。')))remove();};
  const form=modal.querySelector('form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const btn=form.querySelector('.accent');
    if(!btn||btn.disabled)return;
    btn.disabled=true;
    try{await submit(Object.fromEntries(new FormData(form)));}finally{btn.disabled=false;}
  };
  if(!modal.open)modal.showModal();
  return form;
}
modal.onclick=e=>{if(e.target===modal)modal.close();};
function field(name,label,value='',placeholder='',kind='text') {
  const attrs=`name="${name}" placeholder="${esc(placeholder)}" autocomplete="off"`;
  return `<label>${label}${kind==='area'?`<textarea rows="3" ${attrs}>${esc(value)}</textarea>`:`<input type="${kind}" ${attrs} value="${esc(value)}">`}</label>`;
}
function options(name,label,values,value) {
  return `<label>${label}<select name="${name}">${Object.entries(values).map(([k,v])=>`<option value="${k}" ${value===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
}
const check=(key,title,on)=>`<label class="check"><input type="checkbox" name="${key}" ${on?'checked':''}>${title}</label>`;
function editItem(id) {
  const p=S.projects.find(x=>x.id===id);
  popup(p?ui('管理项目'):ui('管理对话'),field('name',ui('名称'),p?.name||S.chats.find(c=>c.id===id).title)+(p?`<small>${esc(p.path)}<br>${ui("删除项目会移除本地聊天记录和团队配置。")}</small>`:''),
    v=>change('rename',{...v,id,project:!!p}),()=>change('delete',{id,project:!!p}));
}
$('showFiles').onclick=async()=>{
  popup(ui('项目文件'),`<small>${esc(current().path)}</small><div id="files"></div>`);
  async function list(root,dir) {
    const files=await api.request('files',{pid:S.pid,dir});
    if(!files.length)root.textContent=ui('空目录');
    for(const f of files) {
      const row=document.createElement(f.dir?'button':'div');
      row.className='file';
      row.innerHTML=icon(f.dir?'folder':'file')+esc(f.name);
      root.append(row);
      if(f.dir){
        row.type='button';
        const sub=document.createElement('div');sub.className='sub';sub.hidden=true;root.append(sub);
        row.onclick=()=>{sub.hidden=!sub.hidden;if(!sub.hasChildNodes())list(sub,dir?dir+'/'+f.name:f.name);};
      }
    }
  }
  await list($('files'),'');
};
function programFields(a) {
  return `<div id="program">${field('exe',ui('可执行文件'),a.exe,ui('选择可信的 .exe 文件'))}<button type="button" id="browse">${ui("浏览文件")}</button>
    ${field('args',ui('启动参数 · JSON 数组'),a.args||'[]','["run","qwen3"]')}
    <small>${ui("程序须支持 UTF-8 标准输入和输出，并在完成后退出。仅使用可信程序，它会以当前用户权限运行。")}</small></div>`;
}
function browse(form) {
  $('browse').onclick=async()=>{
    const file=await api.request('pick');
    if(file)form.elements.exe.value=file;
  };
}
function providerOptions(worker=false) {
  const values={codex:ui('Codex CLI · 本机登录'),agy:ui('Antigravity · 反重力 CLI'),claude:ui('Claude Code · 本机登录'),gemini:ui('Gemini CLI · 本机登录')};
  for(const c of S.channels) values['shared:'+c.id]='API · '+esc(c.name)+' · '+esc(c.model);
  return {...values,...(worker?{inherit:pickText('沿用主管渠道和推理强度','Use manager connection and effort')}:{}),api:ui('单独配置 API · OpenAI 兼容'),cli:ui('自定义本地 CLI')};
}
function agentForm({manager,worker,slot,initial,initialModel}) {
  const t=teamCopy();
  let number=1;
  while(t.workers.some(w=>w.name===ui('员工 ')+number))number++;
  const a=manager?t.manager:worker||{name:ui('员工 ')+number,id:crypto.randomUUID(),slot,skills:[]};
  if(manager&&initial&&!a.provider){
    if(initial.startsWith('shared:')){a.provider='channel';a.channelId=initial.slice(7);}
    else a.provider=initial;
    a.model=initialModel||'';
  }
  if(manager&&english&&a.rules==='选择最适合的员工执行任务，必要时拆给多人，最后由总管汇总。')a.rules=ui(a.rules);
  const form=popup(manager?ui('1 · 配置总管'):worker?ui('2 · 配置员工'):ui('2 · 添加员工'),
    '<div class="agentLayout"><section class="agentDetails">'+field('name',ui('名称'),a.name)+options('provider',ui('接入方式'),providerOptions(!manager),a.channelId?'shared:'+a.channelId:a.provider)+
    ui('<button type="button" class="manage" id="manageChannels">管理渠道 · 添加 API</button>')+
    `<div id="endpoint">${field('url',ui('Chat Completions 完整地址'),a.url||'https://api.openai.com/v1/chat/completions')}
    ${field('key',ui('API 密钥'), '',a.hasKey?ui('留空保留，修改地址会清除'):ui('本地服务可留空'),'password')}
    ${check('noStream',pickText('兼容模式 · 关闭流式回复','Compatibility · disable streaming'),a.noStream)}
    ${a.hasKey?check('clearKey',ui('清除旧密钥'),false):''}<small>${ui("本地示例 http://127.0.0.1:11434/v1/chat/completions")}</small></div>`+
    programFields(a)+(a.assignment?'<small>'+pickText('主管分工 · ','Assigned role · ')+esc(a.assignment)+'</small>':'')+
    field('prompt',manager?ui('系统提示词'):pickText('擅长领域 · 主管按需分工','Capabilities · manager assigns work'),a.prompt,manager?ui('说明沟通风格和工作目标'):ui('说明擅长的任务和交付要求'),'area')+
    '<details class="agentNotes"><summary>'+pickText('长期记忆与费用','Memory and cost')+'</summary>'+
      field('memory',pickText('本项目长期记忆 · 仅此 Agent','Project memory · this agent'),a.memory,pickText('记录偏好、事实或经验，清空即可删除','Preferences, facts and lessons. Clear to forget.'),'area')+
      '<small>'+pickText('跨对话保留，每次随该成员的请求发送。不填密钥。','Sent with this agent’s requests across chats. Avoid secrets.')+'</small>'+
      field('rate',pickText('综合单价 · 元 / 百万 Token','Blended CNY per million tokens'),a.rate,pickText('可选，用于估算','Optional estimate'),'number')+'</details>'+
    (manager?field('rules',ui('派活规则'),a.rules,'','area')+
      field('criteria',pickText('验收标准 · 留空关闭','Acceptance criteria · blank disables review'),a.criteria,pickText('例如必须列出交付物、依据与风险','List deliverables, evidence and risks'),'area')+
      '<small>'+pickText('每份员工报告额外验收一次，不合格最多返工并复核一次。只修改文字，不重复调用插件。','One extra review per staff report. At most one text revision and recheck. Tools never rerun.')+'</small>'+
      options('maxParallel',pickText('同时工作的员工上限','Concurrent workers'),{
        1:pickText('1 · 按顺序执行','1 · Sequential'),2:'2',3:pickText('3 · 默认','3 · Default'),4:'4',6:'6'
      },String(a.maxParallel||3))+
      '<small>'+pickText('独立任务可同时开始。有依赖的任务会等待前序报告。遇到限流可降低上限。','Independent tasks run together. Dependent tasks wait for reports. Reduce this limit if rate-limited.')+'</small>'
      :ui('<small>保存后点击员工外侧的 3 + 槽位挂载技能。</small>'))+'</section>'+pickerMarkup(a)+'</div>',
    v=>{
      const item={...a,...v,name:v.name.trim(),model:v.model.trim(),url:v.url.trim()};
      if(v.provider.startsWith('shared:')){
        item.provider='channel';item.channelId=v.provider.slice(7);
      }
      if(item.provider!=='api'){delete item.key;delete item.url;}
      if(item.provider==='cli')item.model='';
      item.effortProvider=item.provider==='channel'?'api':item.provider;
      item.noStream=item.provider==='api'&&!!v.noStream;
      item.useExec=item.provider==='codex'&&!!v.useExec;
      if(manager){item.maxParallel=Number(v.maxParallel);t.manager=item;}
      else if(worker)t.workers[t.workers.findIndex(w=>w.id===a.id)]=item;
      else t.workers=[...S.team.workers,item];
      return change('team',{team:t});
    },worker?()=>{t.workers=t.workers.filter(w=>w.id!==a.id);return change('team',{team:t});}:null,manager||worker?ui('保存'):ui('添加员工'));
  form.elements.rate.step='any';form.elements.rate.min=0;form.elements.memory.maxLength=4000;
  if(manager)form.elements.criteria.maxLength=2000;
  const provider=form.elements.provider;
  const chooseModel=attachPicker(form,a);
  $('manageChannels').onclick=()=>openChannels((choice,model)=>{
    const previous=provider.value;
    provider.innerHTML=Object.entries(providerOptions(!manager)).map(([id,name])=>`<option value="${id}">${name}</option>`).join('');
    provider.value=choice||previous;
    if(!provider.value)provider.value='codex';
    if(previous!==provider.value)provider.onchange();
    else if(previous==='agy')form.querySelector('#refreshModels')?.click();
    if(choice==='agy'&&model!==undefined)chooseModel(model);
  });
  browse(form);
}
const kinds={time:ui('本地时间'),stats:ui('文本统计'),files:ui('项目目录概览'),clean:ui('去重清洗'),json:ui('JSON 格式化'),instruction:ui('Skill 指令'),program:ui('外部插件 · 本地程序')};
function skillForm(worker,skill) {
  if(skill?.managed)return managedSlot(worker,skill);
  const s=skill||{name:ui('外部插件'),kind:'program',id:crypto.randomUUID(),enabled:true,always:true};
  const t=teamCopy(),w=t.workers.find(a=>a.id===worker.id);
  const form=popup('3 · '+worker.name+ui(' 的技能'),
    options('kind',ui('技能类型'),kinds,s.kind)+field('name',ui('名称'),s.name)+
    field('description',ui('用途'),s.description,ui('告诉员工何时使用'))+
    `<div id="instruction">${field('content',ui('技能指令'),s.content,ui('可粘贴 SKILL.md 内容'),'area')}<button type="button" id="import">${ui("导入 .md / .txt")}</button></div>`+
    programFields(s)+check('enabled',ui('启用技能'),s.enabled)+check('always',ui('每次执行该员工任务时调用'),s.always)+
    ui('<small>取消“每次执行”后，由员工按需调用。启用的技能结果会传给该员工使用的模型。</small>'),
    v=>{
      const item={...s,...v,enabled:!!v.enabled,always:!!v.always};
      if(item.kind!==s.kind)delete item.marketId;
      w.skills=skill?worker.skills.map(x=>x.id===s.id?item:x):[...worker.skills,item];
      return change('team',{team:t});
    },skill?()=>{w.skills=worker.skills.filter(x=>x.id!==s.id);return change('team',{team:t});}:null);
  const kind=form.elements.kind;
  function toggle(){
    $('instruction').hidden=kind.value!=='instruction';
    $('program').hidden=kind.value!=='program';
  }
  kind.onchange=()=>{form.elements.namedItem('name').value=kinds[kind.value];toggle();};
  toggle();browse(form);
  $('import').onclick=async()=>{
    const content=await api.request('pick',{kind:'instruction'});
    if(content)form.elements.content.value=content;
  };
}
function markdown(text) {
  return text.split('```').map((block,i)=>{
    if(i%2)return '<pre>'+esc(block.replace(/^[\w+-]*\r?\n/,''))+'</pre>';
    return esc(block).replace(/^#{1,5} (.+)$/gm,'<strong>$1</strong>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>')
      .replace(/`([^`\n]+)`/g,'<code>$1</code>');
  }).join('');
}
function message(m,append=true) {
  const div=document.createElement('article'), mine=m.role==='user';
  div.className=(mine?'mine':'agent')+(m.error?' failed':'');
  div.innerHTML=mine?'<div class="bubble">'+esc(m.text)+(m.consult?'<details><summary>'+pickText('联动 · ','Consulted · ')+esc(m.consult.name)+'</summary>'+esc(m.consult.brief)+'</details>':'')+'</div>':
    `<div class="author"><img src="logo.svg" alt="">${esc(m.name||S.team.manager.name)} <time>${new Date(m.at).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})}</time></div>
      <details class="trace" hidden><summary></summary><div></div></details><div class="answer">${markdown(m.error?diagnostic(m.text):m.text)}</div>
      <button class="copy" title="${ui("复制回答")}">${icon('copy')}</button>`;
  if(!mine) {
    if(m.text&&!m.error){
      const remember=document.createElement('button');
      remember.className='remember';
      remember.textContent=pickText('记为经验','Remember');
      remember.onclick=()=>rememberResult(m.text);
      div.append(remember);
    }
    if(m.decisions?.length){
      const record=document.createElement('details');
      record.className='decisionLog';
      record.innerHTML=`<summary>${pickText('本轮确认','Your decisions')} · ${m.decisions.length}</summary>`+
        m.decisions.map(d=>`<p>${esc(d.question)}</p><b>${esc(d.reply)}</b>`).join('');
      div.querySelector('.answer').before(record);
    }
    div.querySelector('.copy').onclick=async()=>{await navigator.clipboard.writeText(div.querySelector('.answer').innerText);toast(ui('已复制'));};
    showTrace(div,m.events||[]);
    if(m.firstMs!=null)div.querySelector('.trace summary').textContent+=pickText(' · 首字 ',' · First text ')+(m.firstMs/1000).toFixed(2)+' s';
  }
  if(append)$('messages').append(div);
  return div;
}
function activityTitle(events){
  const active=events.filter(e=>e.state==='running');
  if(active.length>1)return pickText(active.length+' 项并行中',active.length+' in parallel');
  if(active.length)return active[0].name+' · '+ui(active[0].label)+'…';
  return ui('执行记录 · ')+events.length+(english&&events.length===1?' step':ui(' 步'));
}
function traceTime(events){
  if(!events.every(e=>Number.isFinite(e.at)))return '';
  const start=events[0].at;
  const end=events.reduce((t,e)=>Math.max(t,e.elapsed==null?Date.now():e.at+e.elapsed),start);
  return ' · '+((end-start)/1000).toFixed(2)+' s';
}
function showTrace(div,events) {
  const box=div.querySelector('.trace');
  if(!events.length)return;
  box.hidden=false;
  box.querySelector('summary').textContent=activityTitle(events)+traceTime(events);
  const keep=[...box.querySelectorAll('.step')].map(e=>e.open);
  box.querySelector('div').innerHTML=events.map((e,i)=>`<details class="step ${e.state}" ${keep[i]?'open':''}><summary>
    ${esc(e.name)} · ${esc(ui(e.label))} · ${({running:ui('进行中'),done:ui('完成'),error:ui('失败'),stopped:ui('已停止')})[e.state]}
    ${e.elapsed==null?'':(e.elapsed/1000).toFixed(2)+'s'}</summary><div>${esc(e.state==='error'?diagnostic(e.detail):e.detail||ui('正在运行…'))}</div></details>`).join('');
}
let running,frame,buffer='',replace=false,plan=[],reported=new Set(),queued=false,stopping=false;
function paintAnswer(){
  frame=0;
  if(!running)return;
  const follow=nearEnd(),answer=running.querySelector('.answer');
  if(replace)answer.textContent=buffer;
  else if(answer.lastChild)answer.lastChild.appendData(buffer);
  else answer.textContent=buffer;
  buffer='';replace=false;
  running.classList.remove('waiting');
  if(follow)scrollEnd();else updateLatest();
}
function paintWork(){
  const box=running.querySelector('.activity');
  if(!plan.length)return;
  const active=trace.filter(e=>e.state==='running');
  const states=new Map();
  const list=box.querySelector('ul');
  const title=box.querySelector('summary');
  title.textContent=pickText('员工已提交 ','Reports ')+reported.size+' / '+plan.length;
  box.hidden=false;
  list.replaceChildren();
  for(const task of plan){
    const current=active.find(e=>e.worker===task.worker);
    const deps=task.after.filter(n=>!reported.has(n));
    const done=reported.has(task.worker);
    const row=document.createElement('li');
    const label=document.createElement('b'),status=document.createElement('span'),brief=document.createElement('small');
    brief.textContent=task.task;
    label.textContent=task.name;
    row.title=task.task;
    row.dataset.phase=done?'done':current?'active':'wait';
    status.textContent=done?pickText('已提交','Reported'):current?ui(current.label):
      deps.length?pickText('等待 ','Waiting for ')+deps.map(n=>plan.find(t=>t.worker===n)?.name).join(', '):pickText('排队中','Queued');
    status.title=status.textContent;
    const phase=row.dataset.phase;
    const short=done?pickText('已提交','Reported'):current?pickText('工作中','Working'):
      deps.length?pickText('等待前序','Waiting'):pickText('排队中','Queued');
    states.set(task.id,{phase,label:short});
    row.append(label,brief,status);list.append(row);
  }
  hive.workStatus(states);
}
api.onProgress(msg=>{
  if(!busy||!running)return;
  if(msg.type==='approval'){reviewDispatch(msg);return;}
  if(msg.type==='callCount'){showLimits(msg.used);return;}
  if(msg.type==='resolved'&&msg.token===approval.dataset.token){approval.close();return;}
  if(msg.type==='decision'||msg.type==='resolved'){showDecision(msg);updateLatest();return;}
  if(msg.type==='killError'){stopping=false;updateQueue();return toast(msg.message);}
  if(msg.type==='legacy')return toast(ui('流式协议不可用，改用 Codex exec'));
  if(msg.type==='replace'||msg.type==='delta'){
    if(msg.type==='replace'){replace=true;buffer='';}
    buffer+=msg.text;
    if(!frame)frame=requestAnimationFrame(paintAnswer);
    return;
  }
  const follow=nearEnd();
  if(msg.type==='step')trace.push(msg.event);
  else if(msg.type==='finish')trace[msg.event.index]=msg.event;
  else if(msg.type==='plan')plan=msg.workers;
  else if(msg.type==='reported')reported.add(msg.worker);
  else return;
  paintWork();
  showTrace(running,trace);
  hive.lights(trace,true);
  if(follow)scrollEnd();else updateLatest();
});
function resizeDraft(){
  const el=$('input');
  el.style.height='';
  if(el.value)el.style.height=Math.min(190,Math.max(58,el.scrollHeight))+'px';
  updateQueue();
}
function updateQueue(){
  const button=$('enqueue');
  const hint=document.querySelector('#dock .hint');
  if(!hint.dataset.idle)hint.dataset.idle=hint.textContent;
  hint.textContent=!busy?hint.dataset.idle:queued?
    pickText('本轮成功后自动发送一次，停止或失败时保留草稿','Sends once on success. Stopping or failure keeps the draft.'):
    pickText('当前任务进行中，可提前输入一条追问','You can queue one follow-up while this runs.');
  button.hidden=!busy||stopping||!$('input').value.trim();
  button.textContent=queued?pickText('取消排队','Unqueue'):pickText('排队发送','Queue');
  button.title=pickText('当前任务成功后，在本对话自动发送一次，不重复跨公司咨询。','Send once on success in this chat, without repeating a consultation.');
  button.setAttribute('aria-pressed',String(queued));
  $('input').readOnly=queued;
  $('input').placeholder=busy?pickText('输入追问，点击「排队发送」','Type a follow-up, then click Queue'):ui('给 Agent 1 发送消息…');
  $('send').disabled=stopping;
}
$('enqueue').onclick=()=>{
  if(!busy||stopping||!$('input').value.trim())return;
  queued=!queued;
  updateQueue();
  if(!queued)$('input').focus();
};
async function send() {
  if(busy){
    stopping=true;queued=false;updateQueue();
    try{await api.request('stop');}
    finally{stopping=false;updateQueue();}
    return;
  }
  if(!S)return;
  if(!S.team.manager.provider)return agentForm({manager:true});
  const text=$('input').value.trim();
  if(!text){$('input').focus();return;}
  const manager=S.team.manager;
  $('input').value='';$('input').style.height='';
  const {mode,consult}=currentRouting();
  busy=true;showLimits(0);trace=[];plan=[];reported.clear();buttons();companyControls();updateQueue();$('welcome').hidden=true;
  message({text,role:'user',consult});
  running=message({text:'',role:'assistant',name:manager.name,at:Date.now()});
  running.classList.add('waiting');
  running.querySelector('.copy').hidden=true;
  running.querySelector('.trace').insertAdjacentHTML('beforebegin','<details class="activity" open hidden><summary></summary><ul></ul></details>');
  hive.lights([],true);scrollEnd();
  const clock=setInterval(()=>{
    if(trace.some(e=>e.state==='running'))running.querySelector('.trace summary').textContent=activityTitle(trace)+traceTime(trace);
  },1000);
  let next=false;
  const sentChat=S.cid;
  try {
    const result=await api.request('send',{cid:S.cid,text,mode,consult});
    clearConsult();
    render(result,trace);
    next=queued&&!stopping&&!S.messages.at(-1)?.error&&!S.messages.at(-1)?.needsWork;
  } catch(e) {
    if(S.cid===sentChat)$('input').value=[text,$('input').value].filter(Boolean).join('\n\n');
    render(S);$('input').oninput();toast(e);
  } finally {
    clearInterval(clock);cancelAnimationFrame(frame);frame=0;buffer='';replace=false;
    running=null;busy=false;approval.close();showLimits();queued=false;buttons();$('decision').hidden=true;companyControls();updateQueue();updateLatest();
  }
  if(next)return send();
}
$('send').onclick=send;
$('input').onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing) {e.preventDefault();if(!busy)send();}
};
$('input').oninput=()=>{
  resizeDraft();
  if(S)api.request('draft',{cid:S.cid,text:$('input').value}).catch(e=>toast(e));
};
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.ctrlKey&&e.key.toLowerCase()==='n'){e.preventDefault();createChat();}
  if(e.key==='Escape')document.body.classList.remove('full');
});
const body=document.body;
for(const [id,cls] of Object.entries({foldLeft:'noSide',unfold:'noSide',foldRight:'noHive',reveal:'noHive',expand:'full'})){
  $(id).onclick=()=>{
    if(id==='foldRight'&&body.classList.contains('full'))body.classList.remove('full');
    else body.classList.toggle(cls);
    $('expand').title=body.classList.contains('full')?ui('退出全屏'):ui('全屏调度台');
  };
}
for(const [id,key] of [['leftBar','--left'],['rightBar','--right']]) {
  const bar=$(id);
  if(localStorage[key])body.style.setProperty(key,localStorage[key]);
  bar.onpointerdown=e=>{
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove=m=>{
      const w=id==='leftBar'?Math.min(340,Math.max(195,m.clientX)):Math.max(325,Math.min(innerWidth*.55,innerWidth-m.clientX));
      body.style.setProperty(key,w+'px');localStorage[key]=w+'px';
    };
  };
  bar.onlostpointercapture=()=>bar.onpointermove=null;
  bar.ondblclick=()=>{body.style.removeProperty(key);localStorage.removeItem(key);};
}
const modes=$('appearance').querySelectorAll('[data-mode]');
$('appearance').setAttribute('aria-label',pickText('外观','Appearance'));
function showMode(dark){
  for(const button of modes)button.setAttribute('aria-pressed',String(dark===(button.dataset.mode==='dark')));
}
for(const button of modes){
  const mode=button.dataset.mode;
  button.title=mode==='dark'?pickText('夜间模式','Dark mode'):pickText('白天模式','Light mode');
  button.setAttribute('aria-label',button.title);
  button.onclick=async()=>{
    await api.request('theme',{mode});
    showMode(mode==='dark');
  };
}
showMode(matchMedia('(prefers-color-scheme: dark)').matches);
$('language').querySelector('span').textContent=pickText('English','简体中文');
$('language').onclick=()=>{
  if(!idle())return;
  sessionStorage.setItem('acDraft',$('input').value);
  localStorage.acLanguage=english?'zh':'en';
  api.request('reloadLanguage');
};
window.addEventListener('DOMContentLoaded',async()=>{
  await change('load',{language:locale});
  const resume=sessionStorage.getItem('introStep');
  sessionStorage.removeItem('introStep');
  if(S&&(resume!==null||(!localStorage.introSeen&&!S.team.manager.provider&&!S.messages.length&&!S.draft)))introGuide(Number(resume)||0);
  if(sessionStorage.getItem('acDraft')!==null){
    $('input').value=sessionStorage.getItem('acDraft');
    sessionStorage.removeItem('acDraft');
    $('input').oninput();
  }
});
