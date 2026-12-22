const {randomUUID}=require('node:crypto');
const path=require('node:path');

const bp=require('./blueprints');
const templates={
  film:[['影视制作','Film production'],['将创意发展为可拍摄的脚本和制作清单。','Develop scripts and production plans.'],[
    ['编剧','Screenwriter','场景结构、对白与节奏','Scenes, dialogue and pacing','outline'],
    ['导演','Director','分镜、镜头调度与视听设计','Shot list, blocking and sound'],
    ['剪辑','Editor','衔接、字幕与时长校验','Continuity, captions and time checks']]],
  marketing:[['品牌营销','Marketing'],['围绕受众制定有明确指标的推广计划。','Plan measurable audience campaigns.'],[
    ['市场分析','Strategist','人群、定位与证据','Audience, positioning and evidence'],
    ['文案','Copywriter','标题、渠道话术和行动引导','Headlines, channel copy and calls to action','polish'],
    ['运营','Operations','排期、指标和复盘方案','Schedule, metrics and evaluation']]],
  learning:[['教育培训','Education'],['根据学习目标设计课程与练习。','Design lessons and exercises around learning goals.'],[
    ['教研','Curriculum','拆分目标和知识点','Objectives and concepts','outline'],
    ['讲师','Instructor','讲解和示例','Explanations and examples'],
    ['助教','Tutor','练习和评分标准','Exercises and rubrics']]],
  service:[['客户服务','Customer care'],['把客户反馈转化成答复和改进清单。','Turn feedback into responses and actionable changes.'],[
    ['客服','Support','整理问题与答复建议','Issues and suggested responses','summary'],
    ['质检','Quality','复核承诺、措辞和升级条件','Promises, tone and escalation criteria']]],
  blank:[['空白公司','Blank company'],['',''],[]],
  studio:[['软件研发','Engineering'],['把需求变成可验证的功能。','Turn requirements into verifiable features.'],[
    ['产品','Product','需求澄清、用户流程和验收标准','Requirements, user flows and acceptance criteria','spec'],
    ['工程','Engineering','技术方案、实现与性能','Implementation, architecture and performance'],
    ['测试','QA','边界条件、回归和风险审查','Edge cases, regression and risk review','review']]],
  creative:[['创意制片','Creative studio'],['围绕目标受众制定创意和制作计划。','Develop creative work and production plans for the audience.'],[
    ['策划','Producer','受众、主题、进度和预算','Audience, theme, schedule and budget'],
    ['编剧','Writer','故事结构、文案和对白','Story structure, copy and dialogue'],
    ['视听','Director','镜头、画面和声音设计','Shots, visuals and sound design']]],
  research:[['研究咨询','Research'],['比较方案，标注依据、假设和不确定性。','Compare options and distinguish evidence from assumptions.'],[
    ['分析','Analyst','整理证据、比较数据和方案','Evidence, data and option comparison'],
    ['复核','Reviewer','反例、缺口、可靠性和不确定性','Counterexamples, gaps, reliability and uncertainty']]]
};
function catalog(en){
  const i=Number(!!en);
  return Object.keys(templates).map(id=>({id,blueprint:builtin(id,en)}));
}
function builtin(id,en){
  const i=Number(!!en),[names,goals,roles]=templates[id];
  return bp.normalize({format:'agent-company/1',name:names[i],goal:goals[i],
    rules:en?'Define deliverables first. Run independent tasks in parallel and verify the merged result.':'先明确交付物，独立任务并行，有依赖的任务按顺序完成，最后核对交付结果。',
    roles:roles.map(r=>({name:r[i],prompt:r[i+2],skills:r[4]?[{id:r[4],enabled:true,always:false}]:[]}))});
}
function createCompanies(db){
  const blueprints=bp.store(db);
  const blueprint=(id,en)=>Object.hasOwn(templates,id)?builtin(id,en):blueprints.read(id);
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const atomic=fn=>{
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value;}
    catch(e){db.exec('ROLLBACK');throw e;}
  };
  atomic(()=>db.exec(`CREATE TABLE IF NOT EXISTS companies(
    id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE COLLATE NOCASE,goal TEXT NOT NULL,template TEXT NOT NULL,lastChat TEXT);
    CREATE TABLE IF NOT EXISTS membership(pid TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
      org TEXT NOT NULL REFERENCES companies(id));
    INSERT OR IGNORE INTO companies(id,name,goal,template) VALUES('home','Agent Company','','blank');
    INSERT OR IGNORE INTO membership(pid,org) SELECT id,'home' FROM projects;`));
  function get(id){
    const c=one('SELECT * FROM companies WHERE id=?',id);
    if(!c)throw Error('公司不存在 / Company not found');
    return c;
  }
  function companyOf(pid){
    return get(one('SELECT org FROM membership WHERE pid=?',pid)?.org||'');
  }
  function switchTo(org){
    const c=get(org);
    const row=one(`SELECT c.id FROM chats c JOIN membership m ON c.pid=m.pid WHERE m.org=?
      ORDER BY (c.id=?) DESC,c.updated DESC,c.rowid DESC LIMIT 1`,org,c.lastChat);
    if(!row)throw Error('公司没有可用项目 / No project');
    return row.id;
  }
  function projects(org){
    return all('SELECT p.id,p.name,p.path FROM projects p JOIN membership m ON p.id=m.pid WHERE m.org=? ORDER BY p.rowid',org);
  }
  function describe(pid,cid,en){
    const current=companyOf(pid);
    run('UPDATE companies SET lastChat=? WHERE id=?',cid,current.id);
    const companies=all(`SELECT c.id,c.name,c.goal,c.template,count(m.pid) AS total FROM companies c
      LEFT JOIN membership m ON c.id=m.org GROUP BY c.id ORDER BY c.rowid`);
    const partners=all(`SELECT p.id,p.name,c.name AS company,c.id AS org FROM projects p JOIN membership m ON m.pid=p.id
      JOIN companies c ON c.id=m.org WHERE m.org<>? AND json_extract(p.team,'$.manager.provider') IS NOT NULL
      ORDER BY c.rowid,p.rowid`,current.id);
    return {org:current.id,companies,templates:[...catalog(en),...blueprints.list()].map(t=>({...t,name:t.blueprint.name,goal:t.blueprint.goal,roles:t.blueprint.roles.map(r=>r.name)})),partners,projects:projects(current.id),
      chats:all(`SELECT c.id,c.title,c.pid,c.updated FROM chats c JOIN membership m ON m.pid=c.pid
        WHERE m.org=? ORDER BY c.updated DESC,c.rowid DESC`,current.id)};
  }
  function project(org,folder,english,starter){
    const c=get(org);
    const old=one('SELECT p.id FROM projects p JOIN membership m ON p.id=m.pid WHERE m.org=? AND p.path=? COLLATE NOCASE',org,folder);
    if(old)return one('SELECT id FROM chats WHERE pid=? ORDER BY updated DESC,rowid DESC LIMIT 1',old.id).id;
    const pid=randomUUID(),cid=randomUUID(),t=bp.build(blueprint(c.template,english));
    if(starter)Object.assign(t.manager,starter);
    run('INSERT INTO projects(id,name,path,team) VALUES(?,?,?,?)',pid,path.basename(folder)||folder,folder,JSON.stringify(t));
    run('INSERT INTO membership VALUES(?,?)',pid,org);
    run("INSERT INTO chats VALUES(?,?,?,?,'[]')",cid,pid,'新对话',Date.now());
    return cid;
  }
  function fields(v){
    const name=String(v.name||'').trim(),goal=String(v.goal||'').trim();
    if(!name||name.length>60||goal.length>1600)throw Error('请检查公司名称和目标 / Check company name and goal');
    const match=one('SELECT id FROM companies WHERE name=?',name);
    if(match&&match.id!==v.id)throw Error('公司名称已存在 / Name already used');
    return [name,goal];
  }
  function create(v,folder,en,starter){
    blueprint(v.template,en);
    const [name,goal]=fields({...v,id:null});
    return atomic(()=>{
      const id=randomUUID();
      run('INSERT INTO companies(id,name,goal,template) VALUES(?,?,?,?)',id,name,goal,v.template);
      return project(id,folder,en,starter);
    });
  }
  function edit(id,v){
    get(id);
    run('UPDATE companies SET name=?,goal=? WHERE id=?',...fields({...v,id}),id);
  }
  return {blueprints,companyOf,switchTo,projects,describe,create,edit,open:(...args)=>atomic(()=>project(...args))};
}
function inheritModel(worker,manager){
  if(worker.provider!=='inherit')return worker;
  const result={...worker};
  for(const k of ['provider','model','channelId','url','protocol','secret','exe','args','effort','effortProvider','useExec','noStream']){
    delete result[k];
    if(manager[k]!==undefined)result[k]=manager[k];
  }
  return result;
}
module.exports={createCompanies,inheritModel};
