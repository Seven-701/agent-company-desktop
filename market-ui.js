const permissions={ask:ui('每次询问'),allow:ui('始终允许'),deny:ui('禁止调用')};
const syncModes={notify:ui('发现更新时提醒'),auto:ui('自动同步并重新询问权限'),manual:ui('手动检查')};
const syncStates={available:ui('有新版本'),updated:ui('已同步，权限已重置'),failed:ui('检查失败，保留旧版'),current:ui('已是最新版本')};
let refreshMarket;
api.onProgress(msg=>{
  if(msg.type!=='pluginSync'||busy||S?.cid!==msg.state.cid)return;
  S.catalog=localCatalog(msg.state.catalog);S.installed=msg.state.installed;
  for(const w of S.team.workers)for(const s of w.skills)if(s.managed){
    const plugin=S.catalog.find(i=>i.id===s.marketId);
    if(plugin)s.name=plugin.name;
  }
  hive.draw(S.team);syncBadge();refreshMarket?.();
});
function syncBadge(){
  const n=S.catalog.filter(i=>i.updateState==='available'||i.updateState==='failed').length;
  $('market').classList.toggle('needsUpdate',!!n);
}
const marketCategories=['效率','办公','写作','开发','设计','数据','其他'];
function managedSlot(worker,skill){
  const item=S.catalog.find(p=>p.id===skill.marketId);
  const team=teamCopy(),w=team.workers.find(x=>x.id===worker.id);
  popup('3 · '+skill.name,
    `<small>${esc(item.source)} · ${permissions[item.permission]}</small><p class="intro">${esc(item.description)}</p>`+
    check('enabled',ui('在该员工上启用'),skill.enabled)+
    (skill.kind==='mcp'?ui('<small>MCP 由员工按需调用，参数按工具定义生成。</small>'):check('always',ui('每次执行该员工任务时使用'),skill.always))+
    ui('<button id="managePlugin" type="button" class="take">管理全局权限与更新</button>'),v=>{
      Object.assign(w.skills.find(s=>s.id===skill.id),{enabled:!!v.enabled,always:!!v.always});
      return change('team',{team});
    },()=>{
      w.skills=w.skills.filter(s=>s.id!==skill.id);
      return change('team',{team});
    });
  $('managePlugin').onclick=()=>{modal.close();openMarket(worker.id,item);};
}


function openMarket(workerId='',focus){
  if(!idle())return;
  let tab=focus?'installed':'online',category='全部',list=[],serial=0,total=0,offset=0,state={},owner='',pending=false,timer,poll;
  const sources={company:'Agent Company',skills:'skills.sh',popular:ui('安装量数据'),registry:'MCP Registry',github:ui('GitHub 精选'),library:ui('GitHub 技能库'),mp:'SkillsMP'};
  const modes={online:ui('在线目录'),rank:ui('热门'),newest:ui('新收录'),authors:ui('开发者'),all:ui('内置'),installed:ui('已安装'),mine:ui('我创建的')};
  hubPage('store','Market 2.2',ui('Agent Company · 聚合插件市场'),ui('创建技能'),`
    <div class="hubLine directoryNav">
      <nav>${Object.entries(modes).map(([k,v])=>`<button data-tab="${k}">${v}</button>`).join('')}</nav>
      <label class="search">${icon('search')}<input id="keyword" maxlength="100" placeholder="${ui("搜索中文用途、名称、作者")}" aria-label="${ui("搜索插件")}"></label>
      <button id="onlineSearch" class="take" title="${ui("将搜索词发送到 skills.sh、SkillsMP 和 MCP Registry")}">${ui("联网搜索")}</button>
    </div>
    <div class="hubLine filters marketFilters"><div>${['全部',...marketCategories,'MCP'].map(s=>`<button data-category="${s}">${ui(s)}</button>`).join('')}</div>
      <label>${ui("挂载到 ")}<select id="target"><option value="">${ui("仅安装到技能库")}</option>${S.team.workers.map(w=>`<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label>
    </div>
    <div class="hubLine sources">
      <select id="provider" aria-label="${ui("目录来源")}"><option value="">${ui("全部来源")}</option>${Object.entries(sources).map(([id,title])=>`<option value="${id}">${title}</option>`).join('')}</select>
      <select id="entryKind" aria-label="${ui("接入条件与简介")}"><option value="">${ui("全部条目")}</option><option value="skill">GitHub Skill</option><option value="endpoint">${ui("MCP 有端点")}</option><option value="setup">${ui("MCP 自行配置")}</option><option value="chinese">${ui("有中文原文或编辑简介")}</option></select>
      <span id="sourceNote"></span><button id="scanPlugins" hidden>${ui("检查已订阅更新")}</button><button id="nextLookup" hidden>${ui("更多联网结果")}</button>
      <button id="syncPanel">${ui("同步设置")}</button><button id="refreshDir">${ui("立即同步")}</button>
    </div>
    <div class="hubScroll"><div id="cards"></div><div id="pager"><button id="prevPage">${ui("上一页")}</button><span></span><button id="nextPage">${ui("下一页")}</button></div></div>
    <div class="hubFoot"><span id="marketNote"></span><button id="external">${ui("本地程序")}</button><button id="githubImport">${icon('code')}${ui("GitHub 导入")}</button><button id="mcpImport">${icon('channels')}${ui("接入 MCP")}</button><button id="contribute">${ui("开发者投稿 ")}${icon('right')}</button></div>`);
  $('target').value=workerId;
  const root=$('cards'),scroll=hub.querySelector('.hubScroll');
  const live=()=>root.isConnected&&hub.open;
  const target=()=>S.team.workers.find(w=>w.id===$('target').value);
  const mounted=item=>target()?.skills.find(s=>s.marketId===item.id);
  const installed=item=>S.installed.includes(item.id);
  const localSkill=item=>S.catalog.find(p=>p.origin==='github'&&
    (p.url===item.url||item.slug&&p.source===item.source&&p.url.split('/').at(-2)===item.slug));
  const isOnline=()=>['online','rank','newest','authors'].includes(tab);
  const q=()=>$('keyword').value.trim();
  const fmt=n=>Number(n||0).toLocaleString(locale);
  const time=n=>n?new Date(n).toLocaleString(locale,{hour12:false}):ui('未同步');
  function indicator(){
    if(!live())return;
    if(state.providers&&!state.providers.some(p=>p.id==='company'))$('provider').querySelector('[value=company]')?.remove();
    const remote=isOnline(),errors=state.providers?.filter(p=>p.error)||[];
    const same=state.query&&state.query===q();
    const notes={rank:ui('按 skills.sh 安装量'),newest:ui('按本机首次收录时间'),authors:ui('按收录数 · 发布者或命名空间')};
    const issues=[...errors.map(p=>p.label+' · '+p.error),...(same?state.errors||[]:[])];
    const hint=owner?ui('作者 ')+owner:notes[tab]||(remote?ui('去重收录 ')+fmt(state.count)+ui(' 项'):ui('本机技能库'));
    const prefix=tab==='online'&&total===state.count?'':fmt(total)+(tab==='authors'?ui(' 位'):ui(' 项'))+' · ';
    $('sourceNote').textContent=prefix+hint+
      (pending?ui(' · 联网搜索中'):state.running?ui(' · 同步中'):state.auto?ui(' · 自动同步'):ui(' · 手动同步'))+(issues.length?ui(' · 部分来源受限'):'');
    $('sourceNote').title=issues.join('\n')||$('sourceNote').textContent;
    $('provider').hidden=$('entryKind').hidden=!remote;
    $('scanPlugins').hidden=tab!=='installed';
    $('refreshDir').disabled=!!state.running;
    $('nextLookup').hidden=!(remote&&same&&state.more);
    $('nextLookup').disabled=$('onlineSearch').disabled=pending;
    if($('feedStatus')&&editor.open)$('feedStatus').innerHTML=(state.providers||[]).map(p=>
      `<div><b>${sources[p.id]}</b><span>${fmt(p.count)}${ui(" 项")}</span><small>${p.active?ui('同步中 · ')+p.pages+ui(' 页'):p.error?esc(p.error):p.id==='mp'?ui('按需联网搜索'):time(p.updated)}</small></div>`
    ).join('')+(state.errors?.length?`<small>${esc(state.errors.join(' · '))}</small>`:'');
  }
  function card(item,index){
    if(tab==='authors')return `<div class="skillCard authorCard" data-index="${index}"><button data-do="author" class="cardTitle">
      ${badge(item.owner,String(offset+index+1))}<span><strong title="${esc(item.owner)}">${esc(item.owner)}</strong><small>${ui("收录 ")}${fmt(item.n)}${ui(" 项 · 查看插件")}</small></span></button></div>`;
    const remote=!!item.type;
    const local=remote?localSkill(item):installed(item)?item:null;
    const attached=local&&mounted(local);
    const label=attached?ui('已挂载'):local?(target()?ui('挂载'):ui('已安装')):remote?(item.reference?ui('配置说明'):item.type==='mcp'?ui('接入'):ui('预览安装')):target()?ui('安装并挂载'):ui('安装');
    const disabled=attached||local&&!target();
    const id=item.id||item.name;
    const origin=item.origin==='github'?'GitHub':item.origin==='mcp'?'MCP':item.custom?ui('个人'):ui('内置');
    const detail=overview(item);
    const subtitle=remote?(item.type==='mcp'?'MCP · ':'')+(tab==='rank'?fmt(item.installs)+ui(' 次安装'):item.curated?ui('审核收录'):item.reference?ui('需自行配置'):Number.isFinite(item.installs)?fmt(item.installs)+ui(' 次安装'):sources[item.providers[0]]):item.origin?origin+' · '+permissions[item.permission]:origin;
    const glyph=tab==='rank'?String(offset+index+1):item.kind==='mcp'||item.type==='mcp'?'M':remote||item.origin?item.name.slice(0,1).toUpperCase():'';
    return `<div class="skillCard" data-index="${index}">
      <button data-do="detail" class="cardTitle" title="${esc(item.name)}">${badge(id,glyph)}<span><strong>${esc(!english&&!item.inferred&&item.zhName?item.zhName+' · '+item.name:item.name)}</strong>
      <small>${esc(ui(item.category))} · ${esc(subtitle)}</small></span></button>
      <p title="${esc(detail)}">${esc(detail)}</p>
      ${item.origin?'<small class="watchLabel">'+esc(syncStates[item.updateState]||syncModes[item.syncMode])+'</small>':''}
      ${remote?`<small class="byline" title="${esc(item.source)}">${item.inferred?ui('用途推测 · '):''}${esc(item.source)}</small>`:''}
      <div class="row"><button data-do="detail">${local?.origin?ui('权限与更新'):remote?ui('查看来源'):ui('查看详情')}</button>
      <button data-do="use" class="take ${disabled?'added':''}" ${disabled?'disabled':''}>${label}</button></div></div>`;
  }
  function paint(){
    indicator();
    const fresh=isOnline()&&!state.running&&!state.auto&&!state.count&&!q();
    root.innerHTML=fresh?'<div class="nothing">'+pickText('在线目录尚未同步。点「立即同步」加载公开目录，或打开「内置」离线使用。','Choose Sync now to load the public catalog, or Built-in to work offline.')+'</div>':list.map(card).join('')||`<div class="nothing">${state.running&&isOnline()?ui('正在同步目录，可先使用内置技能。'):ui('未找到匹配项。请尝试其他来源、分类或联网搜索。')}</div>`;
    $('pager').hidden=!isOnline()||total<=36;
    $('prevPage').disabled=!offset;
    $('nextPage').disabled=offset+list.length>=total;
    $('pager').querySelector('span').textContent=fmt(offset+1)+' – '+fmt(offset+list.length)+' / '+fmt(total);
    $('external').hidden=!target();
    $('marketNote').textContent=target()?ui('挂载到「')+target().name+ui('」的 3 号槽位'):ui('先安装到技能库，或选择员工直接挂载');
  }
  let reading=false;
  async function draw(start=0,append=false){
    if(!live())return;
    const current=++serial;
    hub.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('chosen',b.dataset.tab===tab));
    hub.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('chosen',b.dataset.category===category));
    if(!append)scroll.scrollTop=0;
    reading=true;
    try{
      if(isOnline()){
        const r=await api.request('directory',{tab,q:q(),provider:$('provider').value,kind:$('entryKind').value,category,owner,offset:start});
        if(current!==serial||!live())return;
        state=r.state;total=r.total;
        if(append)list.push(...r.items);
        else{list=r.items;offset=start;}
      }else{
        list=S.catalog.filter(i=>(tab==='mine'?i.custom:tab==='installed'?installed(i):!i.custom&&!i.origin)&&
          (category==='全部'||i.category===category)&&[i.name,i.description,i.source,i.category].join(' ').toLowerCase().includes(q().toLowerCase()));
        total=list.length;offset=0;
      }
      paint();
    }finally{if(current===serial)reading=false;}
  }
  function reset(next){
    tab=next;category='全部';owner='';$('entryKind').value=$('provider').value='';$('keyword').value='';draw();
  }
  async function lookup(more=false){
    if(!q())return toast(ui('请输入要联网搜索的关键词'));
    if(pending)return;
    if(!more){tab='online';category='全部';owner='';$('entryKind').value=$('provider').value='';}
    pending=true;indicator();
    try{
      state=await api.request('directory',{op:'lookup',q:q(),more});
      if(!live())return;
      if(state.errors?.length)toast(state.errors.join(' · '));
      if(q()===state.query)await draw();
    }finally{pending=false;indicator();}
  }
  function settings(){
    editPage(ui('目录同步'),check('auto',ui('自动同步目录'),state.auto)+
      ui('<small>审核目录和 MCP 增量约每 5 分钟检查一次，公开技能索引每小时刷新。已安装插件请单独设置更新方式。</small><div id="feedStatus"></div>')+
      ui('<small>联网搜索会向 skills.sh、SkillsMP 和 MCP Registry 发送搜索词。SkillsMP 有匿名查询额度。Smithery 提供官网浏览。</small><button id="smithery" type="button">打开 Smithery 官网 ↗</button>'),
      ui('保存设置'),async v=>{state=await api.request('directory',{op:'auto',value:!!v.auto});indicator();});
    $('smithery').onclick=()=>api.request('smithery');indicator();
  }
  function sourceDetail(item){
    const more=item.reference?ui('该服务没有兼容的固定 HTTPS 端点，请在源站核对安装方式、认证和费用。安装可信服务后可从「接入 MCP」配置本地程序。'):
      item.type==='mcp'?ui('仅在你确认后连接服务。部分服务要求额外认证，当前支持 Bearer 令牌。'):ui('仅预览和导入 SKILL.md 正文。使用前请核对指令、依赖和许可。');
    editPage(item.name,`<small>${esc(item.providers.map(k=>sources[k]).join(' · '))}　${item.curated?ui('审核收录'):ui('第三方，未经本平台审核')}</small>
      <b>${esc(item.zhName||item.name)}</b><p class="intro" lang="zh-CN">${esc(item.zh)}</p>
      <p class="intro" lang="en">${esc(english?overview(item):overviewEnglish(item))}</p>
      <small>${item.inferred?ui('中文用途根据名称与简介推测，请以原文为准。'):''}${ui("首次收录于 ")}${time(item.firstSeen)}</small>
      <div class="sample">${esc([item.description,item.source,item.url,item.packages].filter(Boolean).join('\n\n'))}</div><small>${more}</small>`,
      item.reference?ui('打开官方目录 ↗'):item.type==='mcp'?ui('配置接入'):ui('读取并预览'),async()=>{
        if(item.reference)return api.request('registrySite',{name:item.source});
        if(item.type==='mcp')return connect(item.url);
        return preview(item);
      });
  }
  function author(item={},copy=false) {
    const edit=item.custom&&!copy;
    editPage(edit?ui('编辑技能'):ui('创建技能'),field('name',ui('技能名称'),(item.name||'')+(copy?ui(' · 副本'):''),ui('例如：客户邮件润色'))+
      field('description',ui('什么时候使用'),item.description,ui('用一句话告诉员工用途'))+
      field('content',ui('技能指令'),item.content,ui('例如：保留邮件里的日期和金额，改写成礼貌、简短的商务邮件。输出主题和正文。'),'area')+
      ui('<button type="button" id="loadSkill">从 .md / .txt 导入</button><small>用自然语言描述做法即可。保存到本机技能库，已挂载的副本保持原样。</small>')+
      (target()&&!mounted(item)?check('attach',ui('同时挂载给 ')+esc(target().name),true):''),
      edit?ui('保存修改'):ui('创建并安装'),async v=>{
        const id=await updateHub('catalog',{...v,id:edit?item.id:undefined});
        reset('mine');
        if(v.attach)await use(S.catalog.find(x=>x.id===id));
        else toast(edit?ui('技能已修改'):ui('技能已创建'));
      });
    $('loadSkill').onclick=async()=>{
      const text=await api.request('pick',{kind:'instruction'});
      if(text)editor.querySelector('textarea').value=text;
    };
  }
  async function use(item) {
    if(!installed(item))await updateHub('catalog',{action:'install',id:item.id});
    const worker=target();
    if(!worker||mounted(item)){draw();return;}
    const team=teamCopy();
    team.workers.find(w=>w.id===worker.id).skills.push({
      id:crypto.randomUUID(),marketId:item.id,kind:item.kind,name:item.name,description:item.description,
      managed:!!item.origin,content:item.content||'',enabled:true,always:item.kind!=='mcp'
    });
    await change('team',{team});
    hub.close();
    toast(ui('已挂载「')+item.name+ui('」 · 点击紫色 3 可调整调用方式'));
  }
  function detail(item) {
    const attached=mounted(item),local=installed(item);
    const label=attached?ui('配置挂载'):target()?ui('安装并挂载'):local?ui('返回市场'):ui('安装');
    editPage(item.name,`<p class="intro">${esc(item.description)}</p>
      <div class="sample">${esc(item.content||ui('本地内置工具。由应用执行，结果交给员工模型。'))}</div>
      <div class="detailOps">
        ${item.kind==='instruction'?'<button type="button" id="cloneSkill">'+(item.custom?ui('编辑技能'):ui('复制为新技能'))+'</button>':''}
        ${local?'<button type="button" class="danger" id="uninstall">'+(item.custom?ui('删除自建技能'):ui('卸载'))+'</button>':''}
      </div><small>${ui("新挂载的技能默认每次执行。可点击蜂窝中的技能改为按需调用。")}</small>`,
      label,async()=>{
        if(attached){const worker=target();hub.close();skillForm(worker,attached);}
        else if(target()||!local)await use(item);
      });
    if($('cloneSkill'))$('cloneSkill').onclick=()=>{editor.close();author(item,!item.custom);};
    if(local)$('uninstall').onclick=async()=>{
      if(!confirm(ui('从个人技能库移除「')+item.name+ui('」？已挂载的副本会保留。')))return;
      await updateHub('catalog',{id:item.id,action:'remove'});editor.close();draw();
    };
  }
  function present(p){
    const body=p.kind==='mcp'?JSON.stringify(p.inputSchema,null,2):p.content;
    return `<small>${esc(p.url||p.source)}${ui(" · 版本 ")}${esc(p.revision.slice(0,10))}</small>
      <p class="intro" lang="zh-CN">${esc(p.zh)}</p><p class="intro" lang="en">${esc(overviewEnglish(p))}</p>
      ${p.inferred?'<small>'+ui('中文用途根据名称与简介推测，请以原文为准。')+'</small>':''}
      <div class="sample">${esc(body)}</div>
      <small>${p.kind==='mcp'?ui('工具会接收模型生成的参数，结果会交给员工模型。工具定义更新后需重新确认。'):ui('只导入 SKILL.md 指令正文，不下载脚本及附属资源。请核对指令与依赖后安装。')}</small>`;
  }
  function review(result,cat){
    if(result.current)return toast(ui('当前已是最新版本'));
    if(result.choices){
      const hint=result.slug?ui('未唯一匹配 ')+esc(result.slug)+ui('，请核实文件路径。'):'';
      const form=editPage(ui('选择仓库中的技能'),'<small>'+hint+(result.truncated?ui('GitHub 仅返回了部分目录，也可直接填写文件地址。'):'')+'</small>'+
        field('filter',ui('筛选文件路径'),'',ui('输入名称或文件夹'))+ui('<label>SKILL.md 文件<select required name="choice"></select></label>'),ui('预览技能'),
        v=>preview({url:result.choices[v.choice].url,category:cat}));
      form.elements.filter.oninput=()=>{
        const term=form.elements.filter.value.toLowerCase();
        const options=result.choices.map((c,i)=>c.path.toLowerCase().includes(term)?`<option value="${i}">${esc(c.path)}</option>`:'').join('');
        form.elements.choice.innerHTML='<option value="">'+(options?ui('请选择技能文件'):ui('没有匹配项'))+'</option>'+options;
      };
      form.elements.filter.oninput();
      return;
    }
    const items=result.items;
    const choices=items.length>1?ui('<label>选择要安装的工具<select name="choice">')+items.map((it,i)=>`<option value="${i}">${esc(it.name)}</option>`).join('')+'</select></label>':'';
    const form=editPage(ui('确认插件内容'),choices+'<div id="previewBody"></div>'+
      (items[0].origin==='github'?options('syncMode',ui('版本更新'),syncModes,S.catalog.find(p=>p.id===items[0].id)?.syncMode||'notify'):'')+
      ui('<small>更新会同步所有项目。禁止调用的插件保持禁用，其他插件恢复每次询问。</small>'),
      ui('确认安装'),async v=>{
        const item=items[Number(v.choice||0)];
        await change('applyPlugin',{key:result.key,id:item.id,syncMode:v.syncMode});
        reset('installed');
        if(target()&&!mounted(item))await use(item);
        else toast(ui('已保存到技能库'));
      });
    function show(){
      const p=items[Number(form.elements.choice?.value||0)];
      $('previewBody').innerHTML='<b>'+esc(p.name)+'</b>'+present(p);
      const prev=S.catalog.find(i=>i.id===p.id);
      form.querySelector('button.accent').textContent=(prev?ui('确认覆盖 ')+prev.revision.slice(0,7):ui('确认安装'))+(target()&&!mounted(p)?ui('并挂载'):'');
    }
    form.onchange=show;show();
  }
  async function preview(v){
    const form=editor.open&&editor.querySelector('form');
    toast(ui('正在读取 GitHub 技能…'));
    const result=await api.request('previewGithub',{url:v.url,slug:v.slug,category:v.category});
    if(root.isConnected&&hub.open&&(!form?!editor.open:editor.open&&form.isConnected))review(result,v.category);
  }
  function manage(item){
    editPage(item.name,present(item)+options('permission',ui('调用权限 · 对所有项目生效'),permissions,item.permission)+
      (item.localServer?ui('<small>本地 MCP 需手动检查，后台不会启动程序。</small>'):options('syncMode',ui('版本更新'),syncModes,item.syncMode)+
        ui('<small>应用开启时约每 5 分钟检查一次。自动同步还会在调用前核验，失败则停止调用。更新后需重新授权。远程 MCP 使用保存的令牌。</small>'))+
      (item.checked?'<small>'+esc(syncStates[item.updateState])+' · '+time(item.checked)+'</small>':'')+
      ui('<div class="detailOps"><button type="button" id="checkPlugin">检查更新</button><button type="button" class="danger" id="removePlugin">卸载</button></div>'),
      ui('保存权限'),async v=>{
        if(v.permission==='allow'&&!confirm(ui('允许所有挂载该插件的员工免确认使用？')))throw Error(ui('未更改权限'));
        await change('setPermission',{id:item.id,revision:item.revision,...v});draw();toast(ui('已保存权限'));
      });
    $('checkPlugin').onclick=async e=>{
      const b=e.currentTarget;
      b.disabled=true;b.textContent=ui('检查中…');
      try{
        const result=await api.request('checkPlugin',{id:item.id});
        if(b.isConnected&&editor.open){
          if(result.current){await updateHub('pluginState',{});syncBadge();draw();editor.close();}
          review(result,item.category);
        }
      }finally{b.disabled=false;b.textContent=ui('检查更新');}
    };
    $('removePlugin').onclick=async()=>{
      if(!confirm(ui('卸载「')+item.name+ui('」并移除它在所有项目中的挂载？')))return;
      await change('removePlugin',{id:item.id});editor.close();draw();toast(ui('已卸载'));
    };
  }
  function connect(url=''){
    const form=editPage(ui('接入 MCP 工具'),options('transport',ui('连接方式'),{http:'Streamable HTTP',stdio:ui('本机程序 · stdio')},'http')+
      '<div id="httpFields">'+field('url',ui('服务地址'),url,'https://example.com/mcp')+field('key',ui('Bearer 令牌（可选）'),'',ui('安装后加密保存'),'password')+'</div>'+
      '<div hidden id="stdioFields">'+field('exe',ui('可信程序的绝对路径'),'','C:\\Program Files\\nodejs\\node.exe')+
      ui('<button id="chooseServer" type="button">选择 .exe</button>')+field('args',ui('启动参数 · JSON 数组'),'[]','["D:\\\\server.js"]')+
      ui('<small>选择本地已安装的服务。程序拥有当前用户权限，参数明文保存，请勿输入密钥。</small></div>')+
      ui('<small>连接后读取工具清单，再选择需要安装的工具。请只连接可信来源。</small>'),
      ui('连接并读取工具'),async v=>{
        const result=await api.request('inspectMcp',v);
        if(form.isConnected&&editor.open)review(result);
      });
    form.elements.transport.onchange=()=>{
      $('httpFields').hidden=form.elements.transport.value!=='http';
      $('stdioFields').hidden=!$('httpFields').hidden;
    };
    $('chooseServer').onclick=async()=>{
      const exe=await api.request('pick',{kind:'program'});
      if(exe)form.elements.exe.value=exe;
    };
  }
  $('contribute').onclick=()=>editPage(ui('开发者投稿'),
    ui('<small>投稿会公开显示。请使用公开来源，勿填写密钥。将在浏览器预填 GitHub Issue，由你检查并提交，审核合并后才会收录。</small>')+
    field('name',ui('插件名称'))+options('type',ui('插件类型'),{skill:'GitHub Skill',mcp:'MCP · HTTPS'},'skill')+
    options('category',ui('分类'),Object.fromEntries(marketCategories.map(c=>[c,ui(c)])),'效率')+
    field('url',ui('SKILL.md 链接或 MCP 端点'))+field('description',ui('功能简介'))+field('author',ui('作者和许可证'))+field('permission',ui('权限、费用和测试方式')),
    ui('在 GitHub 预览'),v=>api.request('submitPlugin',v));
  $('githubImport').onclick=()=>editPage(ui('从 GitHub 安装'),
    field('url',ui('公开仓库、目录或 SKILL.md'),'','https://github.com/owner/repo')+
    ui('<small>支持 github.com 与 raw.githubusercontent.com。多技能仓库可以选择具体文件。无需安装 Git。</small>'),ui('读取并预览'),preview);
  $('mcpImport').onclick=()=>connect();
  $('createItem').onclick=()=>author();

  $('target').onchange=paint;
  $('provider').onchange=()=>{owner='';draw();};
  $('entryKind').onchange=()=>{if($('entryKind').value==='skill'&&category==='MCP')category='全部';owner='';draw();};
  $('syncPanel').onclick=settings;
  refreshMarket=()=>{if(live()&&tab==='installed')draw();};
  $('scanPlugins').onclick=async e=>{
    const b=e.currentTarget;b.disabled=true;
    try{const n=await api.request('watchPlugins');toast(n?ui('检查完成'):ui('没有可检查的订阅，或检查正在进行'));}
    finally{b.disabled=false;}
  };
  $('keyword').oninput=()=>{
    clearTimeout(timer);owner='';
    timer=setTimeout(()=>draw(),180);
  };
  $('onlineSearch').onclick=()=>lookup();
  $('keyword').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)lookup();};
  $('nextLookup').onclick=()=>lookup(true);
  $('prevPage').onclick=()=>draw(Math.max(0,offset-36));
  $('nextPage').onclick=()=>draw(offset+list.length);
  scroll.onscroll=()=>{
    if(isOnline()&&!reading&&scroll.scrollTop>0&&scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-160&&
      list.length<108&&offset+list.length<total)draw(offset+list.length,true);
  };
  $('refreshDir').onclick=async()=>{
    state=await api.request('directory',{op:'sync'});indicator();
    toast(state.running?ui('已开始同步，现有目录仍可浏览'):ui('来源暂时受限，请稍后再试'));
  };
  $('external').onclick=()=>{const worker=target();hub.close();skillForm(worker);};
  hub.onclick=async e=>{
    if(e.target===hub)return hub.close();
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.tab)return reset(b.dataset.tab);
    if(b.dataset.category){category=b.dataset.category;if(category==='MCP'&&$('entryKind').value==='skill')$('entryKind').value='';draw();}
    if(!b.dataset.do)return;
    let item=list[b.closest('[data-index]').dataset.index];
    if(b.dataset.do==='author'){owner=item.owner;tab='online';return draw();}
    b.disabled=true;
    try{
      if(item.type){
        const local=localSkill(item);
        if(!local){
          if(b.dataset.do==='detail'||item.reference)return sourceDetail(item);
          if(item.type==='mcp')return connect(item.url);
          return await preview(item);
        }
        item=local;
      }
      if(b.dataset.do==='detail')return item.origin?manage(item):detail(item);
      await use(item);
    }finally{b.disabled=false;}
  };
  hub.addEventListener('close',()=>{clearInterval(poll);clearTimeout(timer);},{once:true});
  poll=setInterval(async()=>{
    if(!live()){clearInterval(poll);return;}
    if(reading||pending||busy)return;
    const info=await api.request('directory',{op:'status'});
    if(!live())return;
    const changed=info.version!==state.version;
    state=info;indicator();
    if(changed&&isOnline()&&!reading&&!editor.open&&scroll.scrollTop<10&&!offset)draw();
  },2500);
  draw();
  if(focus)manage(focus);
}
