const hub=$('hub'), editor=$('editor');
const symbols={clock:'clock',summary:'file',review:'code','word-count':'bars',translate:'chat',project:'folder',
  tidy:'channels',spec:'tree',pretty:'code',polish:'compose',weekly:'bars',outline:'tree'};
function badge(id,title) {
  const hue=['mint','purple','blue','gold'][[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%4];
  return `<span class="art ${hue}">${title?esc(title):icon(symbols[id]||'bolt')}</span>`;
}
function hubPage(id,title,subtitle,button,body) {
  hub.innerHTML=`<header>${icon(id)}<div><b>${title}</b><small>${subtitle}</small></div>
    <button class="accent" id="createItem">${icon('plus')}${button}</button>
    <button id="exitHub" title="${ui("关闭")}">${icon('close')}</button></header>${body}`;
  $('exitHub').onclick=()=>hub.close();
  hub.showModal();
}
function editPage(title,html,saveLabel,onSave) {
  editor.innerHTML=`<form><header><b>${esc(title)}</b><button type="button" id="exitEdit">${icon('close')}</button></header>
    <div class="fields">${html}</div><footer><span></span><button type="button" id="returnHub">${ui("返回")}</button>
    <button class="accent">${saveLabel}</button></footer></form>`;
  $('exitEdit').onclick=$('returnHub').onclick=()=>editor.close();
  const form=editor.querySelector('form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const btn=form.querySelector('button.accent');
    btn.disabled=true;
    try{await onSave(Object.fromEntries(new FormData(form)));if(form.isConnected)editor.close();}
    catch(err){toast(err);}
    finally{btn.disabled=false;}
  };
  editor.showModal();
  return form;
}
async function updateHub(action,data) {
  const {saved,...state}=await api.request(action,data);
  Object.assign(S,state);
  S.catalog=localCatalog(S.catalog);
  buttons();
  return saved;
}
$('market').onclick=()=>openMarket();
$('channels').onclick=()=>openChannels();

const cliNames={codex:'Codex CLI',claude:'Claude Code',gemini:'Gemini CLI'};
const presets={
  openai:['OpenAI','https://api.openai.com/v1/chat/completions','gpt-6.1-terra'],
  claude:['Claude','https://api.anthropic.com/v1/messages','claude-sonnet-5-5','anthropic'],
  gemini:['Gemini','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions','gemini-helium'],
  deepseek:['DeepSeek','https://api.deepseek.com/chat/completions','deepseek-flash'],
  qwen:[ui('通义千问'),'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions','qwen-plus'],
  ollama:['Ollama','http://127.0.0.1:11434/v1/chat/completions',''],
  custom:[ui('自定义 API'),'','']
};
function openChannels(pick) {
  if(!idle())return;
  hubPage('channels',ui('模型渠道'),ui('总管和员工可以使用不同的接入方式'),ui('添加 API'),`
    <div class="hubScroll channels">
      <h3>${ui("本机 CLI ")}<small>${ui("复用本机登录")}</small></h3><div id="localList"></div>
      <div id="gravity"></div>
      <h3>${ui("API 服务商 ")}<small>${ui("选择服务商快速填写接口信息")}</small></h3>
      <div id="presets">${Object.entries(presets).map(([id,[name]])=>
        `<button data-new="${id}">${badge(id,name===ui('通义千问')?ui('千'):name[0])}${name}${icon('plus')}</button>`).join('')}</div>
      <h3>${ui("已保存的 API ")}<small id="total"></small></h3>
      <div id="saved"></div>
    </div>
    <div class="hubFoot">${pick?ui('选择渠道后，保存 Agent 配置即可生效。'):ui('在总管或员工配置的「接入方式」里选用渠道。')}${ui(" 检测到程序不代表已登录。")}</div>`);
  hub.onclose=()=>{if(!hub.open){hub.onclose=null;pick?.();}};
  function choose(id,model){
    hub.onclose=null;
    hub.close();
    pick?.(id,model);
  }
  function local(list) {
    $('localList').innerHTML=Object.entries(cliNames).map(([key,name])=>{
      const result=list?.find(x=>x.provider===key);
      return `<button data-cli="${key}" title="${esc(result?.file||name)}" ${!pick||!result?.file?'disabled':''}>
        ${badge(key,name[0])}<span><strong>${name}</strong>
        <small class="${result?.file?'found':''}">${result?(result.file?ui('已检测到'):ui('未检测到')):ui('正在检测…')}</small></span>
        ${pick&&result?.file?icon('right'):''}</button>`;
    }).join('');
  }
  function draw() {
    $('total').textContent=S.channels.length+ui(' 条 · 所有项目可复用');
    $('saved').innerHTML=S.channels.map(c=>`<div class="endpointRow" data-key="${c.id}">
      ${badge(c.preset,c.name[0])}<div><b>${esc(c.name)}</b>
        <small>${esc(c.model)} · ${esc(new URL(c.url).host)} · ${c.hasKey?ui('已保存密钥'):ui('无密钥')}</small></div>
      <button data-act="test">${ui("测试")}</button><button data-act="edit">${ui("编辑")}</button>
      <button data-act="remove">${ui("删除")}</button>
      ${pick?ui('<button class="take" data-act="use">选用</button>'):''}
    </div>`).join('')||ui('<div class="nothing">还没有保存 API。选择上方服务商即可添加，不影响本机 CLI。</div>');
  }
  function configure(id,c) {
    const form=editPage(c?ui('编辑 API 渠道'):ui('添加 API 渠道'),
      options('preset',ui('服务商'),Object.fromEntries(Object.entries(presets).map(([k,[name]])=>[k,name])),id)+
      field('name',ui('渠道名称'),c?.name,ui('例如：工作账号'))+
      field('model',ui('默认模型'),c?.model,ui('填写可用的模型 ID'))+
      field('key',ui('API 密钥'),'',c?.hasKey?ui('留空保留原密钥，换地址或协议请重填'):ui('本机服务可留空'),'password')+
      (c?.hasKey?check('clearKey',ui('清除原密钥'),false):'')+
      options('protocol',ui('接口协议'),{chat:'OpenAI Chat Completions',anthropic:'Anthropic Messages'},c?.protocol)+
      check('noStream',pickText('兼容模式 · 关闭流式回复','Compatibility · disable streaming'),c?.noStream)+
      field('url',ui('完整接口地址'),c?.url,'https://…')+
      ui('<small>请按账号权限确认模型名和接口地址。密钥在本机加密保存。修改后，所有绑定该渠道的 Agent 都将使用新配置。</small>'),
      pick?ui('保存并选用'):ui('保存渠道'),async v=>{
        const saved=await updateHub('channel',{...v,id:c?.id});
        draw();
        if(pick)choose('shared:'+saved);
        else toast(ui('渠道已保存'));
      });
    const f=form.elements;
    f.preset.onchange=()=>{
      const [name,url,model,protocol='chat']=presets[f.preset.value];
      Object.assign(f.namedItem('name'),{value:name});
      f.url.value=url;f.model.value=model;f.protocol.value=protocol;f.key.value='';
    };
    if(!c)f.preset.onchange();
  }
  $('createItem').onclick=()=>configure('openai');
  hub.onclick=async e=>{
    if(e.target===hub)return hub.close();
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.cli)return choose(b.dataset.cli);
    if(b.dataset.new)return configure(b.dataset.new);
    if(!b.dataset.act)return;
    const id=b.closest('[data-key]').dataset.key;
    const c=S.channels.find(x=>x.id===id);
    if(b.dataset.act==='use')choose('shared:'+id);
    if(b.dataset.act==='edit')configure(c.preset,c);
    if(b.dataset.act==='remove'&&confirm(ui('删除 API 渠道「')+c.name+ui('」及其密钥？'))){
      await updateHub('channel',{id,action:'remove'});draw();
    }
    if(b.dataset.act==='test'&&confirm(ui('向 ')+new URL(c.url).host+ui(' 发送一次简短的测试请求？可能消耗额度，不会发送聊天记录。'))){
      b.disabled=true;b.textContent=ui('测试中');
      try {await api.request('testChannel',{id});toast(ui('收到「')+c.name+ui('」的模型回复'));}
      finally{b.disabled=false;b.textContent=ui('测试');}
    }
  };
  local();draw();gravityPanel(pick?choose:null);
  api.request('detect').then(list=>{if($('localList'))local(list);});
}
function showAgyModels(models,onSelect) {
  const body=`<p class="intro">${ui("当前 CLI 返回 ")}${models.length}${ui(" 个模型。")}${onSelect?ui('选择后请保存 Agent 配置。'):ui('在总管或员工配置中选择 Antigravity 后即可指定模型。')}</p>
    <input id="modelSearch" type="search" placeholder="${ui("搜索模型名称或 ID")}" aria-label="${ui("搜索模型")}">
    <div id="agyModels"></div>`;
  editPage(ui('Antigravity · 可用模型'),body,ui('关闭'),()=>{});
  $('returnHub').hidden=true;
  function filter(){
    const q=$('modelSearch').value.toLowerCase().trim();
    const items=models.filter(m=>(m.id+' '+m.name).toLowerCase().includes(q));
    $('agyModels').innerHTML=items.map(m=>`<button type="button" data-model="${esc(m.id)}" ${onSelect?'':'disabled'}>
      <span>${esc(m.name)}<small>${esc(m.id)}</small></span>${onSelect?icon('right'):''}</button>`).join('')||ui('<small>没有匹配的模型</small>');
  }
  $('modelSearch').oninput=filter;
  $('agyModels').onclick=e=>{
    const button=e.target.closest('[data-model]');
    if(button&&onSelect){editor.close();onSelect(button.dataset.model);}
  };
  filter();
}
function quotaView(value) {
  const rows=value.split(/\r?\n/).map(line=>line.split('\t'));
  const labels={'Weekly Limit Remaining':ui('本周剩余'),'Five Hour Limit Remaining':ui('5 小时剩余')};
  if(!rows.every(r=>r.length>=3 && labels[r[1]] && /^\d+(\.\d+)?%$/.test(r[2]))) {
    return '<pre class="usage">'+esc(value)+'</pre>';
  }
  return rows.map(([name,limit,remaining,time])=>{
    const reset=time&&Number.isFinite(Date.parse(time))?new Date(time).toLocaleString(locale,{hour12:false}):'';
    return `<div class="quotaLine"><div class="row"><b>${esc(name)}</b><span>${labels[limit]} · ${esc(remaining)}</span></div>
      <progress max="100" value="${parseFloat(remaining)}"></progress>
      ${reset?ui('<small>重置时间（本机） ')+esc(reset)+'</small>':''}</div>`;
  }).join('');
}
function gravityPanel(choose) {
  const panel=$('gravity');
  let info;
  panel.innerHTML=`<div class="gravityRow">
    <div class="gravityMark"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round">
      <path d="M4 24C10 24 11 8 16 8S22 24 28 24M12 24Q16 18 20 24"/></svg></div>
    <div><b>Antigravity <span>${ui("反重力")}</span></b><div id="gravityStatus">${ui("正在检测桌面版和 CLI…")}</div></div>
    <button data-agy="refresh" class="refresh">${ui("重新检测")}</button></div>
    <div class="gravityRow actions" id="gravityActions"></div><small id="gravityInfo" role="status"></small>`;
  const note=$('gravityInfo'),actions=$('gravityActions'),state=$('gravityStatus');
  function draw() {
    const status=info.login==='yes'?ui('已登录'):info.login==='no'?ui('未登录'):ui('状态未知');
    state.innerHTML=`<span title="${esc(info.desktop)}">${ui("桌面版")}${info.desktop?ui('已安装'):ui('未检测到')}</span>
      <span title="${esc(info.cli)}">CLI ${info.cli?(info.version?'v'+esc(info.version):ui('已安装')):ui('未安装')}</span>
      ${info.cli?`<span class="${info.login==='yes'?'found':'pending'}">${status}</span>`:''}`;
    const button=(action,label,highlight='')=>`<button class="${highlight}" data-agy="${action}">${label}</button>`;
    actions.innerHTML=!info.cli?button('install',ui('安装 CLI'),'take'):
      (info.login!=='yes'?button('login',ui('登录 Google'),'take'):'')+
      button('models',ui('可用模型'))+button('usage',ui('查询额度'))+
      (choose?button('choose',ui('选用 Antigravity'),'take'):'');
    note.textContent=info.issue||(!info.cli?ui('桌面版与 CLI 独立安装。将从 Google 下载并校验 agy.exe。'):'');
  }
  async function act(action) {
    if(action==='choose')return choose('agy');
    panel.querySelectorAll('button').forEach(b=>b.disabled=true);
    note.textContent=({login:ui('请在浏览器中完成 Google 登录，完成后会自动检测。'),refresh:ui('正在读取登录状态…'),install:ui('准备下载…'),models:ui('正在读取可用模型…'),usage:ui('正在查询额度…')})[action];
    try{
      const value=action==='refresh'?await api.request('agyStatus'):await api.request('agyManage',{action});
      if(!panel.isConnected||!hub.open)return;
      note.textContent='';
      if(action==='models')showAgyModels(value,choose?id=>choose('agy',id):null);
      else if(action==='usage'){
        editPage(ui('Antigravity · 账户额度'),quotaView(value)+ui('<small>来源为 agy usage 的本次查询结果。</small>'),ui('关闭'),()=>{});
        $('returnHub').hidden=true;
      } else {info=value;draw();}
    }catch(err){
      note.textContent=diagnostic(err.message.replace(/^Error invoking remote method 'app': (Error: )?/,''));
    }finally{panel.querySelectorAll('button').forEach(b=>b.disabled=false);}
  }
  panel.onclick=e=>{
    const b=e.target.closest('button[data-agy]');
    if(b)act(b.dataset.agy);
  };
  act('refresh');
}
api.onProgress(msg=>{
  if(msg.type==='agyInstall'&&$('gravityInfo')){
    $('gravityInfo').textContent=ui('正在下载 CLI · ')+(msg.total?Math.round(100*msg.bytes/msg.total)+'%':(msg.bytes/1048576).toFixed(1)+' MB');
  }
});
