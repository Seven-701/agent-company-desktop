const routes=new Map();
const ownCompany=()=>S.companies.find(c=>c.id===S.org);
function currentRouting(){
  if(!routes.has(S.cid))routes.set(S.cid,{mode:'auto'});
  return routes.get(S.cid);
}
function clearConsult(){delete currentRouting().consult;}
function companyControls(){
  const t=pickText,c=ownCompany(),{mode,consult}=currentRouting();
  hive.companies(S,consult);
  $('companySwitch').innerHTML=`<i>${icon('building')}</i><span><b>${esc(c.name)}</b><small>${c.total} ${t('个项目 · 切换公司',c.total===1?'project · Switch':'projects · Switch')}</small></span>${icon('down')}`;
  $('companySwitch').title=c.goal||c.name;
  $('routeAuto').textContent=t('智能调度','Auto');
  $('routeDiscuss').textContent=t('仅讨论','Discuss only');
  $('routeAuto').title=t('简单问题由主管回答，复杂工作按需分派','The manager handles simple requests and delegates complex work');
  $('routeDiscuss').title=t('由本公司主管直接回答，不安排员工','Ask this manager directly without assigning staff');
  $('routeAuto').setAttribute('aria-pressed',String(mode==='auto'));
  $('routeDiscuss').setAttribute('aria-pressed',String(mode==='discuss'));
  $('consult').textContent=consult?'↗ '+consult.name:t('跨公司联动','Consult company')+' ↗';
  $('consult').classList.toggle('linked',!!consult);
  $('consult').title=consult?.brief||t('单次咨询其他公司的主管','One-time consultation with another manager');
  $('workRoles').textContent=t('分工','Roles');
  for(const id of ['routeAuto','routeDiscuss','consult','companySwitch'])$(id).disabled=busy;
}
$('routeAuto').onclick=()=>{currentRouting().mode='auto';companyControls();};
$('routeDiscuss').onclick=()=>{
  if(currentRouting().consult&&!confirm(pickText('切为仅讨论将清除本轮联动简报，继续吗？','Remove the brief and switch to discussion only?')))return;
  clearConsult();currentRouting().mode='discuss';companyControls();
};
function companyList(){
  if(!idle())return;
  const t=pickText;
  const form=popup(t('我的公司','My companies'),`<div class="orgList">${S.companies.map(c=>`
    <button type="button" data-company="${esc(c.id)}" aria-pressed="${c.id===S.org}">
      ${icon('building')}<span><b>${esc(c.name)}</b><small>${esc(S.templates.find(x=>x.id===c.template)?.name)} · ${c.total} ${t('个项目','projects')}</small></span>
      ${icon(c.id===S.org?'check':'right')}</button>`).join('')}</div>
      <button type="button" class="manage" id="editOrg">${icon('settings')}${t('编辑当前公司与目标','Edit current company and goal')}</button>
      <button type="button" class="manage" id="browseTeams">${icon('store')}${t('公司模板市场','Company templates')}</button>
      <button type="button" class="accent" id="createOrg">${icon('plus')}${t('创立公司','Create company')}</button>`);
  form.querySelectorAll('[data-company]').forEach(b=>b.onclick=()=>{
    if(b.dataset.company===S.org)return modal.close();
    return change('switchCompany',{org:b.dataset.company});
  });
  $('browseTeams').onclick=gallery;
  $('createOrg').onclick=()=>companyForm(false);
  $('editOrg').onclick=()=>companyForm(true);
}
$('companySwitch').onclick=companyList;
function companyForm(edit,preset){
  const c=edit?ownCompany():null,t=pickText;
  const channels={'':t('稍后配置','Configure later'),codex:'Codex',agy:'Antigravity',claude:'Claude Code',gemini:'Gemini CLI'};
  for(const ch of S.channels)channels['shared:'+ch.id]='API · '+esc(ch.name);
  const templates=`<div class="orgTemplates">${S.templates.map(x=>`<button type="button" data-template="${x.id}" aria-pressed="${x.id==='blank'}">
     <b>${esc(x.name)}</b><small>${esc(x.roles.join(' · ')||t('只有主管','Manager only'))}</small></button>`).join('')}</div>
     <input type="hidden" name="template" value="blank">`;
  const form=popup(edit?t('编辑公司','Edit company'):t('创立公司','Create company'),
    field('name',t('公司名称','Company name'),c?.name,t('给公司取个名字','Name your company'))+
    (edit?'':templates)+field('goal',t('公司目标','Company goal'),c?.goal,t('主管会参考这个目标分配工作','Used by the manager when assigning work'),'area')+
    (edit?'':options('connection',t('主管渠道 · 员工默认沿用','Manager connection · shared by staff initially'),channels,'')+
    check('pickFolder',t('选择本地项目文件夹','Choose a local project folder'),false)+
    `<small>${t('不勾选会创建独立空目录。各公司分开保存项目、团队和对话，共用本机渠道和插件库。','Leave unchecked for a new empty folder. Projects, teams and chats are separate. Connections and plugins are shared.')}</small>`),
    async v=>{
      if(!v.name.trim())throw Error(t('请输入公司名称','Enter a company name'));
      await change(edit?'editCompany':'createCompany',v);
    },null,edit?ui('保存'):t('创建并进入','Create and open'));
  form.elements.name.maxLength=60;form.elements.goal.maxLength=1600;
  const tiles=form.querySelectorAll('[data-template]');
  tiles.forEach(b=>b.onclick=()=>{
    const prev=S.templates.find(x=>x.id===form.elements.template.value);
    form.elements.template.value=b.dataset.template;
    const next=S.templates.find(x=>x.id===b.dataset.template);
    if(!form.elements.goal.value.trim()||form.elements.goal.value===prev.goal)form.elements.goal.value=next.goal;
    tiles.forEach(btn=>btn.setAttribute('aria-pressed',String(b===btn)));
  });
  if(preset){
    Array.from(tiles).find(b=>b.dataset.template===preset)?.click();
    form.elements.name.value=S.templates.find(x=>x.id===preset)?.name||'';
    form.elements.name.select();
  }
  form.elements.name.focus();
}
$('workRoles').onclick=()=>{
  const t=pickText;
  popup(t('项目分工','Project roles'),`<small>${esc(ownCompany().name)} · ${esc(current().name)}</small>
    ${S.team.workers.map(w=>`<div class="roleRow"><b>${esc(w.name)}</b> · ${esc(modelSummary(w))}
    <p>${esc(w.assignment||t('等待主管分工','Awaiting assignment'))}</p>
    <small>${esc(w.prompt||t('通用能力','Generalist'))}</small></div>`).join('')||t('点击蜂窝空位添加员工','Use a free slot to add staff')}
    <small>${t('显示主管最近一次给每位员工安排的项目职责。新任务可以调整分工。','Shows each worker’s latest role. The manager may reassign roles as tasks change.')}</small>`);
};
$('consult').onclick=()=>openConsult();
function openConsult(peer){
  const t=pickText,route=currentRouting(),old=route.consult;
  if(!S.partners.length){
    popup(t('跨公司联动','Consult another company'),`<p>${t('先为另一家公司的项目配置主管，即可向它发送单次简报。','Configure a manager in another company to send a one-time brief.')}</p><button type="button" class="accent" id="otherCompany">${t('管理公司','Manage companies')}</button>`);
    $('otherCompany').onclick=companyList;return;
  }
  if(old?.targets&&!peer)return autoConsult();
  const targets=Object.fromEntries(S.partners.map(p=>[p.id,esc(p.company+' / '+p.name)]));
  const selected=peer?(peer.draft?.pid||peer.targets.find(p=>p.id===peer.history.at(-1)?.pid)?.id||peer.targets[0].id):old?.pid;
  const replacing=!!old&&old.pid!==selected;
  const form=popup(t('跨公司联动','Consult another company'),
    `<button type="button" id="autoPartners" class="manage">${icon('building')}${t('让主管自动选择多家公司','Let the manager select partners')}</button>`+
    options('partner',t('接收简报的主管','Recipient manager'),targets,selected)+
    field('brief',t('本轮共享简报','Brief for this turn'),replacing?'':old?.brief,t('只写需要对方了解的内容','Share only what the recipient needs'),'area')+
    `<small>${t('下一次发送时只向对方主管转交此简报，不附带本公司聊天或项目文件。意见交给本公司主管处理。会额外调用一次模型，自动切换到智能调度。','On the next send, only this brief goes to the other manager. No local chat or project files are attached. Your manager receives the advice. Adds one model call and selects Auto.')}</small>`+
    (old&&!replacing?`<button id="detach" type="button">${t('取消本次联动','Remove consultation')}</button>`:''),
    v=>{
      const p=S.partners.find(x=>x.id===v.partner);
      if(!p||!v.brief.trim())throw Error(t('请输入简报','Enter a brief'));
      if(old&&old.pid!==p.id&&!confirm(t('本轮只能咨询一位主管。替换当前联动？','One manager per turn. Replace the current consultation?')))return;
      route.mode='auto';route.consult={org:p.org,pid:p.id,project:p.name,name:p.company+' / '+p.name,brief:v.brief.trim()};
      document.body.classList.remove('full','noHive');
      companyControls();modal.close();$('input').focus();
    },null,t('附到下一条消息','Attach to next message'));
  $('autoPartners').onclick=()=>autoConsult(form.elements.brief.value);
  form.elements.brief.maxLength=4000;
  if(old&&!replacing)$('detach').onclick=()=>{clearConsult();companyControls();modal.close();};
}
function companyConnection(peer){
  const t=pickText;
  if(peer.draft||(!peer.history.length&&peer.targets.length))return openConsult(peer);
  const ready=peer.targets.length>0;
  const history=peer.history.slice().reverse().map(r=>{
    const state=({done:t('已回复','Replied'),error:t('咨询失败','Failed'),stopped:t('已停止','Stopped')})[r.status]||t('未完成','Incomplete');
    return `<details class="peerLog"><summary>${esc(state)} · ${esc(r.project||r.name)} · ${new Date(r.at).toLocaleString(locale)}</summary>
      <small>${t('发送的简报','Outgoing brief')}</small><p>${esc(r.brief)}</p>
      ${r.detail?`<small>${r.status==='done'?t('回复摘要','Reply excerpt'):t('执行记录','Activity')}</small><p>${esc(r.detail)}</p>`:''}</details>`;
  }).join('');
  const form=popup(peer.name,`<small>${t('仅显示当前对话中的联动记录，每次咨询需单独附上简报。','Only consultations in this chat are shown. Attach a new brief for each request.')}</small>
    ${history}${ready?'':`<p>${t('这家公司还没有配置主管。切换过去，配置完成后再回到这里发起联动。','Set up a manager in the other company, then return to this chat to consult it.')}</p>`}
    <button type="button" class="accent" id="linkAction">${ready?t('发起新咨询','New consultation'):t('切换并配置主管','Switch and set up manager')}</button>`);
  const first=form.querySelector('details');
  if(first)first.open=true;
  $('linkAction').onclick=async()=>{
    if(ready)return openConsult(peer);
    await change('switchCompany',{org:peer.id});
    if(S.org===peer.id)agentForm({manager:true});
  };
}
function showDecision(msg){
  const box=$('decision'),t=pickText;
  if(msg.type==='resolved'){if(box.dataset.token===msg.token)box.hidden=true;return;}
  if(modal.open)modal.close();
  document.body.classList.remove('full');
  box.hidden=false;box.dataset.token=msg.token;
  $('decisionTitle').textContent=t('主管需要你决定','Your manager needs a decision');
  $('decisionText').textContent=msg.question;
  $('decisionInput').placeholder=t('回复后继续当前任务，请勿输入密钥','Reply to resume. Do not enter secrets.');
  $('decisionInput').value='';$('decisionInput').focus();
  $('decisionSend').textContent=t('回复并继续','Reply and continue');
  $('decisionSend').disabled=false;
}
$('decision').onsubmit=async e=>{
  e.preventDefault();
  const answer=$('decisionInput').value.trim();
  if(!answer)return;
  $('decisionSend').disabled=true;
  try{await api.request('decide',{token:$('decision').dataset.token,answer});}
  catch(err){$('decisionSend').disabled=false;toast(err);}
};

function autoConsult(initial){
  const t=pickText,route=currentRouting(),old=route.consult;
  const form=popup(t('跨公司自动协作','Automatic collaboration'),
    `<small>${t('选择最多三家公司，每家选一个项目。主管根据公司名和简报选出需要的合作方，可不选。','Choose up to three companies, one project each. The manager selects relevant partners by name and brief, possibly none.')}</small>`+
    S.partners.map(p=>check('partner-'+p.id,esc(p.company+' / '+p.name),old?.targets?.some(x=>x.pid===p.id)||old?.pid===p.id)).join('')+
    field('brief',t('只共享这份简报','Share this brief only'),initial??old?.brief??'',t('写清交付物，不要填写密钥','Specify deliverables. Avoid credentials.'),'area')+
    `<small>${t('仅下一轮生效。其他公司主管提供文字成果，结果可供本公司员工使用。不会附带本公司聊天或项目文件。额外调用最多四次，可能消耗额度。','For one turn. Selected managers return text to your team without receiving local chat or project files. Up to four extra model calls may incur charges.')}</small>
    ${old?`<button type="button" id="detach">${t('取消联动','Remove')}</button>`:''}`,
    v=>{
      const targets=S.partners.filter(p=>v['partner-'+p.id]).map(p=>({org:p.org,pid:p.id,name:p.company+' / '+p.name,project:p.name}));
      if(!targets.length||targets.length>3||targets.length!==new Set(targets.map(p=>p.org)).size||!v.brief.trim())
        throw Error(t('请选择 1 至 3 家不同公司并填写简报','Choose 1–3 distinct companies and enter a brief'));
      route.mode='auto';route.consult={targets,name:targets.map(p=>p.name).join(' · '),brief:v.brief.trim()};
      document.body.classList.remove('full','noHive');companyControls();modal.close();$('input').focus();
    },null,t('仅下一轮启用','Enable for one turn'));
  form.elements.brief.maxLength=4000;
  if(old)$('detach').onclick=()=>{clearConsult();companyControls();modal.close();};
}
