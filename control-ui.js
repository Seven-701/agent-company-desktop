const approval=$('approval');
function showLimits(used){
  const t=pickText,c=S.team.manager.controls||{},button=$('controls');
  const label=t('调度设置','Controls');
  button.title=label+' · '+(c.review?t('派活前确认','Review first'):t('自动派活','Auto dispatch'))+(c.limit?' · '+c.limit:'');
  button.setAttribute('aria-label',button.title);
  button.classList.toggle('guarded',!!(c.review||c.limit));
  button.disabled=busy;
  button.querySelector('span').textContent=c.limit?(used==null?'':used+'/')+c.limit+t(' 次',' calls'):c.review?t('需确认','Review'):label;
}
function projectControls(){
  if(!idle())return;
  const t=pickText,controls=S.team.manager.controls||{};
  const form=popup(t('调度设置','Dispatch controls'),`<div class="policyPanel">
    <small>${esc(ownCompany().name)} / ${esc(current().name)} · ${t('仅影响这个项目的后续消息','Applies to future turns in this project')}</small>
    ${check('review',t('员工开工前，由我确认分工','Review assignments before staff start'),controls.review)}
    <small>${t('可修改每个人的任务或停止本轮。总管先完成规划。单独授权的跨公司咨询在规划前执行。直接聊天不会弹窗。','Edit each assignment or stop. The manager plans first. Separately authorized partner calls precede planning. Direct replies skip review.')}</small>
    ${field('limit',t('每轮模型调用上限','Model call limit per turn'),controls.limit||'',t('不限','Unlimited'),'number')}
    <div id="limitChoices">${[0,5,10,20].map(n=>`<button type="button" data-max="${n}">${n||t('不限','Unlimited')}</button>`).join('')}</div>
    <small>${t('每次请求模型计一次，包括联动、规划、验收和返工。额度不足时停止新调用。0 或留空表示不限。实际费用取决于模型和用量。','Includes partners, planning, review and revisions. New requests stop at the limit. Leave blank or enter 0 for unlimited. Fees vary by provider.')}</small>
    </div>`,v=>change('controls',{review:!!v.review,limit:Number(v.limit)}));
  const n=form.elements.limit;
  n.min=0;n.max=500;n.step=1;
  const buttons=form.querySelectorAll('[data-max]');
  n.oninput=()=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.max)===Number(n.value))));
  buttons.forEach(b=>b.onclick=()=>{n.value=Number(b.dataset.max)||'';n.oninput();});
  n.oninput();
}
$('controls').onclick=projectControls;

function reviewDispatch({token,plan}){
  const t=pickText;
  approval.dataset.token=token;
  approval.innerHTML=`<form><header>${icon('tree')}<b>${t('确认本轮分工','Review assignments')}</b></header>
    <section class="fields">
    <div class="planIntro">${t('核对或修改任务后再开工。员工尚未执行。','Edit the plan before staff begin.')}
    <small>${t('已调用','Calls used')} ${plan.used} · ${t('至少还需','Minimum remaining')} ${plan.minimum} · ${t('上限','Limit')} ${plan.limit||t('不限','None')}</small></div>
    ${plan.rows.map((row,i)=>`<div class="briefCard"><div><i>${i+1}</i><b>${esc(row.name)}</b>
      <span>${row.after.length?t('等待 ','After ')+esc(row.after.join('、')):t('可独立开始','Independent')}</span></div>
      ${row.role?`<small>${esc(row.role)}</small>`:''}
      <textarea aria-label="${esc(row.name)}" rows="3" maxlength="32000" required>${esc(row.task)}</textarea>
      ${row.skills.length?`<small>${t('可用技能','Available skills')} · ${esc(row.skills.join(' / '))}</small>`:''}</div>`).join('')}
    </section><footer><button type="button" id="declinePlan">${t('停止本轮','Stop turn')}</button><span></span>
    <button class="accent">${t('确认并开工','Approve and start')}</button></footer></form>`;
  const form=approval.querySelector('form');
  let waiting=false;
  async function submit(cancel){
    if(waiting)return;
    const tasks=Array.from(form.querySelectorAll('textarea'),x=>x.value.trim());
    if(!cancel&&tasks.some(x=>!x))return toast(t('请填写每项任务','Fill in every task'));
    waiting=true;
    try{await api.request('approvePlan',{token,cancel,tasks});}
    catch(e){waiting=false;toast(e);}
  }
  form.onsubmit=e=>{e.preventDefault();submit(false);};
  $('declinePlan').onclick=()=>submit(true);
  approval.oncancel=e=>{e.preventDefault();submit(true);};
  approval.showModal();
}
