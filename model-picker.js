const pickText=(zh,en)=>english?en:zh;
function effortLabel(level){
  const labels={default:['默认','Default'],none:['关闭','Off'],minimal:['极低','Minimal'],low:['低','Low'],medium:['中','Medium'],
    high:['高','High'],xhigh:['超高','XHigh'],max:['最大','Max'],ultra:['极限','Ultra'],persistent:['持续','Persistent'],legacy:['兼容','Exec']};
  return labels[level]?.[english?1:0]||level;
}
function modelSummary(a){
  if(!a.provider)return ui('选择模型');
  if(a.provider==='inherit')return pickText('沿用主管','Manager connection');
  const c=S.channels.find(x=>x.id===a.channelId);
  const title=c?.name||({agy:'Antigravity',gemini:'Gemini CLI',claude:'Claude Code',codex:'Codex',cli:ui('本地 CLI'),api:'API'})[a.provider];
  const model=a.model||c?.model;
  const suffix=a.provider==='agy'&&model?.match(/-(none|low|medium|high|xhigh|max)$/);
  const effort=suffix?suffix[1]:a.provider==='codex'?a.effort||'low':a.effortProvider?a.effort:null;
  return [title,suffix?model.slice(0,-suffix[0].length):model,effort&&effort!=='default'?effortLabel(effort):null].filter(Boolean).join(' · ');
}
function pickerMarkup(a){
  const l=pickText;
  return `<section id="modelField">
    <div class="modelHeading"><b>${l('选择模型','Choose model')}</b><span id="modelCount"></span>
      <button type="button" id="refreshModels"></button></div>
    <div id="modelSource" role="status"></div>
    <div class="modelFilter">${icon('search')}<input type="search" id="modelQuery" autocomplete="off"
      placeholder="${l('搜索名称或模型 ID','Search by name or ID')}" aria-label="${l('搜索模型','Find models')}"></div>
    <div id="modelRows"></div>
    <div class="modelID"><button type="button" id="clearModel">${l('重置','Reset')}</button>
    ${field('model',l('当前模型 ID · 可手动填写','Model ID · editable'),a.model)}</div>
    <input type="hidden" name="effort">
    <div id="intensity">
      <b>${l('推理强度','Reasoning effort')}</b>
      <div id="effortChoices" role="group" aria-label="${l('推理强度','Reasoning effort')}"></div>
      <small id="effortTip"></small>
    </div>
    <div id="codexOptions" hidden>${check('useExec',l('兼容模式 · Codex exec','Compatibility · Codex exec'),a.provider==='codex'&&(a.useExec||a.effort==='legacy'))}</div>
    <div id="agyOptions" hidden><button type="button" id="testAgy">${ui('测试当前模型')}</button>
    <small id="agyTestResult" role="status"></small></div>
  </section>`;
}
function attachPicker(form,a){
  const l=pickText,f=form.elements,query=$('modelQuery'),list=$('modelRows'),source=$('modelSource'),refresh=$('refreshModels');
  const test=$('testAgy'),note=$('agyTestResult'),efforts=$('effortChoices');
  const getProvider=()=>f.provider.value.startsWith('shared:')?'api':f.provider.value;
  const channel=()=>S.channels.find(c=>'shared:'+c.id===f.provider.value);
  const currentId=()=>f.model.value.trim()||channel()?.model||'';
  let models=[],serial=0,visible=[],length=0,variants=null,testing=false;
  const agyHint=l('独立空目录 · 纯文本对话，禁用命令和文件工具','Text chat in an empty folder. Commands and file tools disabled.');
  function paintRows(reset=true){
    if(reset){
      const q=query.value.trim().toLowerCase();
      visible=models.filter(m=>(m.name+' '+m.id).toLowerCase().includes(q));
      length=0;list.replaceChildren();list.scrollTop=0;
    }
    const slice=visible.slice(length,length+80);
    length+=slice.length;
    list.insertAdjacentHTML('beforeend',slice.map(m=>`<button type="button" data-mid="${esc(m.id)}" aria-pressed="${m.id===currentId()}">
      <span>${esc(m.name)}${m.name!==m.id?`<small>${esc(m.id)}</small>`:''}</span>
      ${m.isDefault?`<em>${effortLabel('default')}</em>`:''}${icon('check')}</button>`).join(''));
    if(!visible.length&&models.length)list.textContent=l('无匹配项，可直接填写模型 ID','No match. Enter a model ID below.');
    list.hidden=query.hidden=!models.length;
    query.parentElement.hidden=query.hidden;
    $('modelCount').textContent=models.length?(query.value?visible.length+' / ':'')+models.length:'';
  }
  function selectRows(reveal){
    for(const row of list.querySelectorAll('button')){
      const match=row.dataset.mid===currentId();
      row.setAttribute('aria-pressed',String(match));
      if(match&&reveal)list.scrollTop=row.previousElementSibling?.offsetTop||0;
    }
  }
  function intensity(){
    const p=getProvider(),id=currentId(),entry=models.find(m=>m.id===id);
    let choices=[],hint='',level=f.effort.value;
    variants=null;
    if(p==='agy'){
      const suffix=id.match(/-(none|low|medium|high|xhigh|max)$/);
      if(suffix){
        const base=id.slice(0,-suffix[0].length);
        choices=['none','low','medium','high','xhigh','max'].filter(k=>k===suffix[1]||models.some(m=>m.id===base+'-'+k));
        variants=base;
        level=suffix[1];
        hint=choices.length>1?l('切换强度会同步选择对应的模型 ID。','Changing effort also selects the matching model ID.'):
          l('当前只读到这一档，可刷新模型列表。','Only this level was found. Refresh the list to check again.');
      }else if(!id||!entry)choices=['default','low','medium','high','xhigh','max'];
      else hint=l('该模型由 CLI 管理推理强度。','The CLI manages effort for this model.');
    }else if(p==='codex'){
      const active=entry||(!id&&models.find(m=>m.isDefault));
      choices=['default',...(active?active.efforts:['low','medium','high','xhigh'])];
      if(!active&&level&&!choices.includes(level))choices.push(level);
    }else if(p==='claude'&&!/haiku/i.test(id)){
      choices=['default','low','medium','high','xhigh','max'];
      hint=l('可用档位取决于 Claude Code 版本和模型。','Availability depends on Claude Code and the model.');
    }else if(p==='api'&&channel()?.protocol!=='anthropic'){
      choices=['default',...(entry?.efforts.length?entry.efforts:['low','medium','high'])];
      hint=l('仅在接口支持 reasoning_effort 时切换。默认不发送该参数。','Use only if reasoning_effort is supported. Default omits the parameter.');
    }
    if(!choices.includes(level))level=choices[0]||'default';
    f.effort.value=level;
    efforts.innerHTML=choices.map(k=>`<button type="button" data-level="${esc(k)}" aria-pressed="${k===level}">${esc(effortLabel(k))}</button>`).join('');
    $('effortTip').textContent=hint||(choices.length>1?
      l('低档通常更快，高档适合复杂任务，可能消耗更多额度。','Lower is usually faster. Higher can use more time and credits.'):
      l('当前渠道或模型未提供可调档位。','No adjustable levels for this model or provider.'));
    $('codexOptions').hidden=p!=='codex';
    $('agyOptions').hidden=p!=='agy';
    if(!testing&&!note.querySelector('button'))note.textContent=agyHint;
  }
  function choose(id,reveal=true){
    f.model.value=id;
    if(getProvider()!=='codex')f.effort.value='default';
    selectRows(reveal);intensity();
  }
  async function load(remote){
    const seq=++serial,p=getProvider(),c=channel();
    const manual=p==='api',preset=['claude','gemini'].includes(p);
    refresh.hidden=preset;
    refresh.disabled=false;
    refresh.textContent=manual?l('读取 API 模型','Load API models'):l('刷新','Refresh');
    query.value='';models=[];paintRows();
    source.textContent='';
    if(p==='cli'||p==='inherit')return;
    if(preset){
      const ids=p==='claude'?['sonnet','opus','haiku']:['auto','pro','flash','flash-lite'];
      models=ids.map(id=>({id,name:id,efforts:[]}));
      source.textContent=l('常用别名 · 以本机 CLI 支持为准','Common aliases · check local CLI support');
    }else if(manual&&!remote){
      if(c)models=[{id:c.model,name:c.model,isDefault:true,efforts:[]}];
      source.textContent=l('按需从当前接口读取目录，也可手动填写。','Load models from this endpoint or enter an ID.');
    }else{
      source.textContent=l('正在读取模型…','Loading models…');refresh.disabled=true;
      const params=c?{provider:'channel',channelId:c.id}:manual?
        {provider:'api',pid:S.pid,id:a.id,url:f.url.value,key:f.key.value,clearKey:!!f.clearKey?.checked}:{provider:p,refresh:remote};
      let result;
      try{result=await api.request('models',params);}catch{result={source:'error',models:[]};}
      if(seq!==serial||!form.isConnected)return;
      refresh.disabled=false;
      models=result.models;
      if(p==='agy'&&result.source==='error'){
        note.textContent='';
        const fix=document.createElement('button');
        fix.type='button';fix.className='take';fix.textContent=l('安装或检查 CLI','Set up CLI');
        fix.onclick=()=>$('manageChannels').click();
        note.append(fix);
      }else note.textContent=agyHint;
      source.textContent=({cli:l('本机 CLI 目录','Local CLI catalog'),cache:l('本机缓存 · 实时读取失败','Cached · live query failed'),
        api:l('API 目录 · 请选用对话模型','API catalog · select a chat model'),
        error:l('未能读取目录，可刷新或手动填写 ID','Cannot load list. Retry or enter an ID.')})[result.source]+(result.hint?' · '+result.hint:'');
    }
    paintRows();selectRows(true);intensity();
  }
  function sync(reset){
    const p=getProvider();
    $('modelField').hidden=p==='cli'||p==='inherit';
    $('program').hidden=p!=='cli';
    $('endpoint').hidden=f.provider.value!=='api';
    if(reset){f.model.value='';f.useExec.checked=false;}
    f.model.placeholder=channel()?.model||(p==='api'?l('必填','Required'):l('留空使用 CLI 默认模型','Empty for CLI default'));
    const saved=!reset&&(p==='codex'||a.effortProvider===p)&&a.effort!=='legacy'&&a.effort;
    f.effort.value=saved||(p==='codex'&&a.effort!=='legacy'?'low':'default');
    models=[];intensity();load(false);
  }
  f.provider.onchange=()=>sync(true);
  for(const el of [f.url,f.key,f.clearKey])if(el)el.oninput=()=>{if(f.provider.value==='api')load(false);};
  f.model.oninput=()=>choose(f.model.value,false);
  query.oninput=()=>paintRows();
  query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();list.querySelector('button')?.click();}};
  list.onscroll=()=>{if(length<visible.length&&list.scrollTop+list.clientHeight>=list.scrollHeight-40)paintRows(false);};
  list.onclick=e=>{const b=e.target.closest('[data-mid]');if(b)choose(b.dataset.mid,false);};
  efforts.onclick=e=>{
    const k=e.target.dataset.level;
    if(!k)return;
    f.effort.value=k;
    if(variants){
      f.model.value=variants+'-'+k;
      if(query.value){query.value='';paintRows();}
      selectRows(true);
    }
    intensity();
  };
  $('clearModel').onclick=()=>{query.value='';paintRows();f.effort.value='default';choose('');};
  refresh.onclick=()=>load(true);
  test.onclick=async()=>{
    if(!confirm(ui('仅向当前 Antigravity 模型发送一次 OK 测试，可能消耗额度。继续吗？')))return;
    const id=f.model.value.trim(),level=f.effort.value;
    testing=test.disabled=true;note.textContent=ui('测试中…');
    try{
      const r=await api.request('testAgy',{model:id,effort:level});
      note.textContent=ui('连接成功 · ')+(r.elapsed/1000).toFixed(1)+' s';
    }catch(err){note.textContent=diagnostic(err.message.replace(/^Error invoking remote method 'app': (Error: )?/,''));}
    finally{
      testing=test.disabled=false;
      if(id!==f.model.value.trim()||level!==f.effort.value)note.textContent=agyHint;
    }
  };
  sync(false);
  return choose;
}
