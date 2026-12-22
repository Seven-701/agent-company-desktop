function createHive({select,move,persist}) {
  const get=id=>document.getElementById(id);
  const svg=get('map'), world=get('world');
  const network=get('network'),switcher=get('linkView');
  let peers=[],home='',chat,linked=false,layout,networkView,drawnWidth=0,drawnHeight=0;
  const ns=svg.namespaceURI;
  let team, view, slots=[], scale=1, width=0, height=0, drag, latest=[], active=false;
  function el(type,props,parent=world,text) {
    const obj=document.createElementNS(ns,type);
    for (const [k,v] of Object.entries(props)) obj.setAttribute(k,v);
    if (text!==undefined) obj.textContent=text;
    parent.append(obj);
    return obj;
  }
  function hex(r) {
    const points=Array.from({length:6},(_,i)=>[r*Math.cos(i*Math.PI/3),r*Math.sin(i*Math.PI/3)]);
    return points.map(([x,y],i)=>{
      const mix=j=>[(x*0.86+points[j][0]*.14),(y*.86+points[j][1]*.14)].join(' ');
      return `${i?'L':'M'}${mix((i+5)%6)} Q${x} ${y} ${mix((i+1)%6)}`;
    }).join(' ')+' Z';
  }
  function label(g,y,text,cls) {
    el('text',{x:0,y,'class':cls,'text-anchor':'middle','dominant-baseline':'central'},g,text);
  }
  function fitName(name,n) { return [...name].length>n?[...name].slice(0,n-1).join('')+'…':name; }
  function caption(g,y,name,cls,max){
    label(g,y,name,cls);
    const text=g.lastChild;
    if(text.getComputedTextLength()<=max)return;
    const chars=[...name];
    let lo=0,hi=chars.length;
    while(lo+1<hi){
      const n=Math.floor((lo+hi)/2);
      text.textContent=chars.slice(0,n).join('')+'…';
      if(text.getComputedTextLength()>max)hi=n;
      else lo=n;
    }
    text.textContent=chars.slice(0,lo).join('')+'…';
  }
  function paintNetwork(){
    network.replaceChildren();
    if(!linked||!layout)return;
    el('circle',{r:202,class:'orgOrbit'},network);
    peers.forEach((peer,i)=>{
      const {x,y,start,d}=layout.points[i];
      const group=el('g',{class:'orgBridge'},network);
      const line=el('path',{d,class:'linkTrack'},group);
      el('path',{d,class:'linkFlow'},group);
      el('circle',{cx:start.x,cy:start.y,r:4.5,class:'linkPort'},group);
      const len=line.getTotalLength(),p=line.getPointAtLength(len/2),q=line.getPointAtLength(len/2+1);
      const angle=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;
      const arrow=el('g',{transform:`translate(${p.x} ${p.y}) rotate(${angle})`},group);
      el('circle',{r:12,class:'linkBadge'},arrow);
      el('path',{d:'M-5 0 H5 M0 -5 L5 0 0 5',class:'linkDirection'},arrow);
      el('path',{d:'M-5 0 H5 M0 -5 V5',class:'linkPlus',transform:`rotate(${-angle})`},arrow);
      const g=el('g',{transform:`translate(${x} ${y})`,class:'cell remote',tabindex:0,role:'button'},group);
      g.info={peer};
      el('title',{},g);
      el('path',{d:hex(96),class:'tile'},g);
      el('path',{d:hex(89),class:'remoteInset'},g);
      el('path',{d:'M-14 -32 H14 M-11 -32 V-54 H3 V-32 M3 -47 H11 V-32 M-6 -48 H-3 M-6 -43 H-3 M-6 -38 H-3',class:'building'},g);
      caption(g,-10,peer.name,'peerName',163);
      caption(g,14,peer.project||pickText('公司主管','Manager'),'peerProject',146);
      el('rect',{x:-56,y:32,width:112,height:26,rx:13,class:'linkPill'},g);
      label(g,45,'','peerStatus');
    });
    const title=el('g',{class:'homeTitle',transform:'translate(0 -230)'},network);
    el('title',{},title,home);
    el('rect',{x:-140,y:-20,rx:20,width:280,height:40},title);
    el('circle',{cx:-119,r:4},title);
    caption(title,0,pickText('本公司 · ','Home · ')+home,'homeName',219);
    updateLinks();
  }
  function updateLinks(){
    if(!linked)return;
    const states={available:['可联动','Available'],setup:['待配置','Set up'],draft:['待发送','Attached'],
      running:['咨询中','Consulting'],done:['已回复','Replied'],error:['咨询失败','Failed'],stopped:['已停止','Stopped'],unknown:['未完成','Incomplete']};

    network.querySelectorAll('.orgBridge').forEach((group,i)=>{
      const peer=peers[i],g=group.querySelector('.remote');
      const current=latest.find(e=>e.id==='consult'&&(!e.org||e.org===peer.id));
      const phase=peer.draft&&active&&current?current.state:peer.state;
      if(group.dataset.phase===phase)return;
      group.classList.toggle('returned',phase==='done'&&group.dataset.phase==='running');
      group.dataset.phase=phase;
      const state=pickText(...(states[phase]||states.unknown));
      g.querySelector('.peerStatus').textContent=state;
      const title=[peer.name,peer.project,state].filter(Boolean).join(' · ');
      g.querySelector('title').textContent=title;
      g.setAttribute('aria-label',title);
    });
  }
  function setLinked(on){
    linked=on&&peers.length>0;
    networkView={x:0,y:0,zoom:1};
    view=linked?networkView:team.view;
    drawnWidth=0;layout=null;
    switcher.setAttribute('aria-pressed',String(linked));
    switcher.textContent=pickText('公司联动','Companies')+(peers.length?'':' +');
    switcher.title=linked?pickText('隐藏其他公司','Hide other companies'):pickText('查看公司联动','Show company connections');
    svg.classList.toggle('showLinks',linked);
    network.replaceChildren();
    resize();
  }
  function companies(state,draft){
    const changed=chat!==state.cid;
    const newlyAttached=draft&&!peers.some(p=>p.draft===draft||draft.targets?.includes(p.draft));
    const hadPeers=peers.length;
    peers=CompanyLinks.collect(state,draft);
    chat=state.cid;
    home=state.companies.find(c=>c.id===state.org).name;
    if(changed||newlyAttached||hadPeers!==peers.length)setLinked(!!peers.length);
    else if(linked)paintNetwork();
  }
  switcher.onclick=()=>{
    if(!peers.length){if(idle())companyList();return;}
    setLinked(!linked);
  };
  function node(type,x,y,r,info,title) {
    if(type==='manager'||type==='worker')title+='\n'+modelSummary(info.worker||team.manager)+(info.worker?.assignment?'\n'+info.worker.assignment:'');
    const g=el('g',{transform:`translate(${x} ${y})`,class:'cell '+type,tabindex:0,role:'button','aria-label':title});
    g.info=info;
    el('title',{},g,title);
    el('path',{d:hex(r),class:'tile'},g);
    if(type==='manager') el('path',{d:hex(r-5),class:'inset'},g);
    if(type==='empty') {
      el('path',{d:'M-10 0H10 M0 -10V10',class:'cross'},g);
    } else if(type==='skill') {
      if(info.skill) {
        label(g,-8,'3','skillNo');
        label(g,9,fitName(info.skill.name,5),'skillLabel');
        if(!info.skill.enabled||info.skill.denied) g.classList.add('off');
      } else label(g,0,'3  +','skillNo');
    } else {
      const manager=type==='manager', a=manager?team.manager:info.worker;
      label(g,-17,manager?'1':'2','number');
      label(g,10,fitName(a.name,7),'nodeName');
      label(g,31,manager?(a.provider?ui('总管'):ui('待配置')):ui('员工'),'nodeSub');
    }
    return g;
  }
  function draw(t) {
    team=t; view=linked?networkView:t.view;
    world.replaceChildren();
    const n=Math.max(6,...t.workers.map(w=>w.slot+1),t.workers.length+1);
    const radius=n===6?132:74/Math.sin(Math.PI/n);
    slots=Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n-Math.PI/2;
      return {a,x:radius*Math.cos(a),y:radius*Math.sin(a)};
    });
    let bound=radius+68;
    slots.forEach(({a,x,y},i)=>{
      const w=t.workers.find(w=>w.slot===i);
      if(!w) {node('empty',x,y,66,{slot:i},ui('添加员工 · 空位 ')+(i+1));return;}
      node('worker',x,y,66,{worker:w,id:w.id},ui('员工 · ')+w.name+ui('（拖动换位）'));
      const list=[...w.skills,null];
      list.forEach((s,j)=>{
        const row=Math.floor(j/2), paired=j%2 || list[j+1]!==undefined;
        const offset=paired?(j%2?37:-37):0;
        const dist=radius+105+row*68;
        const sx=dist*Math.cos(a)-offset*Math.sin(a), sy=dist*Math.sin(a)+offset*Math.cos(a);
        bound=Math.max(bound,Math.hypot(sx,sy)+35);
        node('skill',sx,sy,35,{worker:w,skill:s,id:s?.id},w.name+' · '+(s?s.name:ui('添加技能')));
      });
    });
    node('manager',0,0,69,{manager:true,id:t.manager.id},ui('配置总管 · ')+t.manager.name);
    world.bound=bound;
    get('count').textContent=t.workers.length;
    get('skillCount').textContent=t.workers.reduce((n,w)=>n+w.skills.length,0);
    resize(); lights(latest,active);
  }
  function workStatus(states){
    for(const g of world.querySelectorAll('.worker')){
      const info=states.get(g.info.id);
      if(!info)continue;
      const sub=g.querySelector('.nodeSub');
      sub.textContent=info.label;
      g.dataset.phase=info.phase;
      g.setAttribute('aria-label',g.info.worker.name+' · '+info.label);
    }
  }
  function lights(events,busy) {
    latest=events;active=busy;
    if(!team) return;
    updateLinks();
    const running=events.filter(e=>e.state==='running');
    for (const g of world.children) {
      const e=g.info.id && events.findLast(x=>x.id===g.info.id);
      if (g.dataset.state!==(e?.state||'')) g.dataset.state=e?.state||'';
    }
    const status=get('online');
    status.className=busy?'busy':team.manager.provider?'ready':'';
    status.lastElementChild.textContent=busy?(running.length?activityTitle(running):ui('连接中')):team.manager.provider?ui('就绪'):ui('等待配置');
  }
  function resize() {
    width=svg.clientWidth;height=svg.clientHeight;
    if(!width||!height||!team) return;
    if(linked){
      if(width!==drawnWidth||height!==drawnHeight){
        drawnWidth=width;drawnHeight=height;
        layout=CompanyLinks.layout(width,height,peers.length);
        paintNetwork();
      }
      scale=layout.scale*190/world.bound;
    }else scale=Math.max(.01,Math.min((width-32)/(world.bound*2),(height-136)/(world.bound*2),1.55));
    transform();
  }
  function transform() {
    const x=width/2+view.x+(linked&&layout?layout.x*view.zoom:0);
    const y=height/2+view.y-10+(linked&&layout?layout.y*view.zoom:0);
    world.setAttribute('transform',`translate(${x} ${y}) scale(${scale*view.zoom})`);
    if(linked&&layout)network.setAttribute('transform',`translate(${x} ${y}) scale(${layout.scale*view.zoom})`);
    get('percent').textContent=Math.round(view.zoom*100)+'%';
  }
  function zoom(factor,x=0,y=0) {
    const z=Math.min(6,Math.max(.25,view.zoom*factor));
    view.x=x-(x-view.x)*z/view.zoom;
    view.y=y-(y-view.y)*z/view.zoom;
    view.zoom=z;
    transform();if(!linked)persist();
  }
  svg.addEventListener('wheel',e=>{
    e.preventDefault();
    const box=svg.getBoundingClientRect();
    zoom(Math.exp(-Math.sign(e.deltaY)*.13),e.clientX-box.x-width/2,e.clientY-box.y-height/2+10);
  },{passive:false});
  svg.onpointerdown=e=>{
    if(e.button!==0||!team)return;
    const g=e.target.closest('.cell');
    drag={g,id:e.pointerId,x:e.clientX,y:e.clientY,ox:view.x,oy:view.y,
      swap:!active&&g?.classList.contains('worker')};
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<5)return;
    drag.moved=true;
    if(drag.swap) {
      const start=slots[drag.g.info.worker.slot];
      const x=start.x+dx/(scale*view.zoom),y=start.y+dy/(scale*view.zoom);
      drag.g.setAttribute('transform',`translate(${x} ${y})`);
      drag.g.classList.add('moving');
      drag.target=slots.findIndex(p=>Math.hypot(p.x-x,p.y-y)<72);
      for(const g of world.children)g.classList.toggle('target',(g.info.slot??g.info.worker?.slot)===drag.target && !g.info.skill);
    } else {
      view.x=drag.ox+dx; view.y=drag.oy+dy;transform();
    }
  };
  svg.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(!d.moved) {if(d.g)select(d.g.info);return;}
    if(d.swap) {
      draw(team);
      if(d.target>=0 && d.target!==d.g.info.worker.slot)move(d.g.info.worker.id,d.target);
    } else if(!linked)persist();
  };
  svg.onpointercancel=()=>{drag=null;draw(team);};
  svg.onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.info){e.preventDefault();select(e.target.info);}};
  get('minus').onclick=()=>zoom(1/1.2);
  get('plus').onclick=()=>zoom(1.2);
  get('percent').onclick=()=>zoom(1/view.zoom);
  get('fit').onclick=()=>{Object.assign(view,{zoom:1,x:0,y:0});transform();if(!linked)persist();};
  new ResizeObserver(resize).observe(svg);
  return {draw,lights,companies,workStatus};
}
