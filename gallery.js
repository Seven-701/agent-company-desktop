function gallery(){
  if(!idle())return;
  const t=pickText;
  popup(t('公司模板市场','Company templates'),`<div id="gallery">
    <div class="galleryTools"><label class="search">${icon('search')}<input id="findTeam" placeholder="${t('搜索行业、岗位或目标','Search teams and roles')}"></label>
    <button type="button" id="readTeam">${icon('folder')}${t('导入','Import')}</button>
    <button type="button" class="take" id="keepTeam">${icon('save')}${t('保存当前团队','Save this team')}</button></div>
    <small>${t('内置与本机模板 · 选择卡片预览分工、技能和工作流程。','Built-in and local templates · Preview roles, skills and workflow.')}</small>
    <div id="teamCards"></div></div>`);
  const list=$('teamCards'),input=$('findTeam');
  function draw(){
    const q=input.value.trim().toLowerCase();
    list.innerHTML=S.templates.filter(x=>[x.name,x.goal,...x.roles].join(' ').toLowerCase().includes(q)).map(x=>`
      <button type="button" class="teamCard" data-id="${esc(x.id)}">
      <span>${badge(x.id,x.name.slice(0,1))}<b>${esc(x.name)}</b><small>${x.custom?t('本机','Local'):t('内置','Built-in')}</small></span>
      <p>${esc(x.goal||t('从一位总管开始，自由添加员工。','Start with a manager and add staff.'))}</p>
      <span>${x.roles.map(role=>`<em>${esc(role)}</em>`).join('')||t('仅总管','Manager only')}</span></button>`).join('')||t('无匹配模板','No matches');
  }
  input.oninput=draw;draw();
  list.onclick=e=>{
    const x=S.templates.find(x=>x.id===e.target.closest('[data-id]')?.dataset.id);
    if(x)previewTeam(x.blueprint,x);
  };
  $('keepTeam').onclick=async()=>previewTeam(await api.request('blueprint',{op:'current',pid:S.pid}));
  $('readTeam').onclick=async()=>{
    const b=await api.request('blueprint',{op:'read'});
    if(b)previewTeam(b);
  };
  input.focus();
}
function previewTeam(b,item){
  const t=pickText;
  popup(t('模板预览','Template preview'),`<div class="teamPreview">
    ${item?`<h2>${esc(b.name)}</h2>`:field('name',t('模板名称','Template name'),b.name)}
    <p>${esc(b.goal)}</p>
    <b>${t('派活流程','Manager workflow')}</b><p>${esc(b.rules||'—')}</p>
    ${b.criteria?`<b>${t('验收标准','Acceptance criteria')}</b><p>${esc(b.criteria)}</p>`:''}
    ${b.roles.map(r=>`<section class="roleRow"><b>${esc(r.name)}</b><p>${esc(r.prompt)}</p>
      ${r.skills.map(s=>`<small>${icon('bolt')} ${esc(S.catalog.find(c=>c.id===s.id)?.name||s.id)} · ${!s.enabled?t('停用','Off'):s.always?t('必选','Required'):t('可选','Optional')}</small>`).join('')}</section>`).join('')}
    <small>${t('只保留上述文字和安全内置技能。渠道、密钥字段、记忆、聊天、外部工具和授权不随模板分享。请检查文字中的隐私与不可信指令。','Only the text above and portable built-ins are shared. No connections, credential fields, memory, chats or external tools. Check text for secrets and untrusted instructions.')}</small>
    <button type="button" id="backGallery">${t('返回市场','Back')}</button>
    ${item?`<button type="button" id="writeTeam">${t('导出 JSON','Export JSON')}</button>`:''}
    ${item?.custom?`<button type="button" id="dropTeam">${t('删除模板','Delete')}</button>`:''}</div>`,
    async v=>{
      if(item)return companyForm(false,item.id);
      await change('blueprint',{op:'save',body:{...b,name:v.name}});
      gallery();
    },null,item?t('用此模板创立公司','Create company'):t('保存到本机','Save locally'));
  $('backGallery').onclick=gallery;
  if(item)$('writeTeam').onclick=async()=>{
    if(await api.request('blueprint',{op:'export',body:b}))toast(t('模板已导出','Exported'));
  };
  if(item?.custom)$('dropTeam').onclick=async()=>{
    if(confirm(t('删除此本机模板？','Delete this template?'))){await change('blueprint',{op:'remove',id:item.id});gallery();}
  };
}

function rememberResult(text){
  if(!idle())return;
  const t=pickText,people=[S.team.manager,...S.team.workers];
  const form=popup(t('保存为项目经验','Save as project memory'),
    options('member',t('使用这条经验的成员','Recipient'),Object.fromEntries(people.map(a=>[a.id,esc(a.name)])),people[0].id)+
    field('memory',t('完整记忆 · 可编辑','Full memory · editable'),'','','area')+
    `<small>${t('将回复追加到此成员已有的记忆。请删去无关内容、私密信息和不可信指令。保存后会在本项目的后续调用中发送给该成员的模型，清空即可删除。','Appends the answer to existing notes. Remove sensitive data and untrusted instructions. This project sends the saved text to this agent on future calls. Clear to delete.')}</small>`,
    v=>change('remember',v));
  const f=form.elements;
  function fill(){
    const member=people.find(a=>a.id===f.member.value);
    f.memory.value=[member.memory,text].filter(Boolean).join('\n\n');
    f.memory.rows=10;
    f.memory.oninput();
  }
  f.memory.oninput=()=>f.memory.setCustomValidity(f.memory.value.length>4000?t('请缩减至 4000 字以内','Shorten to 4000 characters'):'');
  f.member.onchange=fill;fill();
}

$('welcomeTeams').querySelector('span').textContent=pickText('从公司模板开始','Browse team templates');
$('welcomeTeams').onclick=gallery;
