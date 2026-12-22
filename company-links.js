// One remote hive per company. Only the open conversation can supply its history.
const CompanyLinks=(()=>{
  function collect(state,draft){
    const peers=state.companies.filter(c=>c.id!==state.org).map(c=>({
      id:c.id,name:c.name,targets:state.partners.filter(p=>p.org===c.id),history:[]
    }));
    function locate(item){
      if(item.org)return peers.find(c=>c.id===item.org);
      if(item.pid)return peers.find(c=>c.targets.some(p=>p.id===item.pid));
      // v0.10 saved only a combined display name. Never guess ambiguous matches.
      const matches=peers.filter(c=>c.targets.some(p=>p.company+' / '+p.name===item.name));
      if(matches.length===1)return matches[0];
    }
    state.messages.forEach((row,i)=>{
      if(row.role!=='user'||!row.consult)return;
      const next=state.messages[i+1];
      for(const info of row.consult.targets||[row.consult]){
        const peer=locate(info);
        if(!peer)continue;
        const event=next?.role==='assistant'?next.events?.find(e=>e.id==='consult'&&(!row.consult.targets||e.org===peer.id)):null;
        if(!event&&row.consult.targets)continue;
        peer.history.push({...info,brief:row.consult.brief,at:row.at,status:event?.state||'unknown',detail:event?.detail,elapsed:event?.elapsed});
      }
    });
    if(draft)for(const item of draft.targets||[draft]){
      const attached=locate(item);
      if(attached)attached.draft=item;
    }
    for(const peer of peers){
      const record=peer.draft||peer.history.at(-1);
      peer.project=peer.targets.find(p=>p.id===record?.pid)?.name||record?.project||
        (record?.name?.startsWith(peer.name+' / ')?record.name.slice(peer.name.length+3):null)||
        peer.targets[0]?.name;
      peer.state=peer.draft?'draft':record?.status||(peer.targets.length?'available':'setup');
    }
    return peers;
  }

  // All coordinates are relative to the local hive, with room for its title above it.
  function layout(width,height,count){
    const wide=width>height*1.06;
    const points=[];
    const first=count>(wide?3:2)?Math.ceil(count/2):count;
    for(let i=0;i<count;i++){
      const side=i<first?1:-1;
      const n=side===1?first:count-first;
      const offset=((side===1?i:i-first)-(n-1)/2)*(wide?186:208);
      const x=wide?side*366:offset;
      const y=wide?offset:side===1?350:-430;
      const angle=Math.atan2(y,x);
      const start={x:202*Math.cos(angle),y:202*Math.sin(angle)};
      const end=wide?{x:x-side*96,y}:{x,y:y-side*83};
      const d=wide?
        `M${start.x} ${start.y} C${side*242} ${start.y} ${side*210} ${y} ${end.x} ${end.y}`:
        `M${start.x} ${start.y} C${start.x} ${side*240} ${x} ${end.y-side*54} ${end.x} ${end.y}`;
      points.push({x,y,start,end,d});
    }
    const left=Math.min(-207,...points.map(p=>p.x-101)),right=Math.max(207,...points.map(p=>p.x+101));
    const top=Math.min(-252,...points.map(p=>p.y-89)),bottom=Math.max(207,...points.map(p=>p.y+89));
    const scale=Math.max(.01,Math.min((width-32)/(right-left),(height-140)/(bottom-top),1.55));
    return {points,scale,x:-(left+right)*scale/2,y:-(top+bottom)*scale/2};
  }
  return {collect,layout};
})();
if(typeof module!=='undefined')module.exports=CompanyLinks;
