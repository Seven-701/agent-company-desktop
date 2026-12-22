const { randomUUID } = require('node:crypto');
const { validate } = require('./engine');
const { publicPlugin } = require('./plugins');

// 内置库只包含应用已实现的本机操作和可预览的文本指令。
const catalog=[
  ['clock','本地时间','效率','time','读取本机日期、时间与时区。'],
  ['summary','会议纪要','办公','instruction','从会议记录中整理决策与行动项。','根据提供的会议记录，分为已确认决策、待办、待确认三部分。待办用表格列出事项、负责人、截止时间。未知信息标注待确认，不补造姓名或日期。'],
  ['review','代码审查','开发','instruction','检查代码里的逻辑缺陷、边界条件和测试缺口。','仅基于用户提供的代码，按影响排序报告可复现的问题，注明位置、触发条件和建议修复。最后给出最小回归测试集，不能声称运行过未经执行的测试。'],
  ['word-count','文本统计','效率','stats','统计字符、非空白字符和行数。'],
  ['translate','双语翻译','写作','instruction','中英互译并保留格式、术语和代码。','按用户指定的目标语言翻译，没有指定时中英互译。保留代码、标识符、链接和段落结构，统一术语，不引入原文没有的事实。'],
  ['project','项目目录','开发','files','列出当前项目顶层文件和文件夹名称。'],
  ['tidy','去重清洗','效率','clean','逐行去除多余空白、空行与重复内容，保留顺序。'],
  ['spec','需求拆解','办公','instruction','把需求整理为可执行任务和验收标准。','提炼用户目标和已知约束，分解为有先后顺序的具体工作，给出完成条件和可验证的验收方法。把未确定的设计假设单独列出。'],
  ['pretty','JSON 格式化','开发','json','检查 JSON 语法并按层级缩进。'],
  ['polish','中文润色','写作','instruction','简化表达，保留事实、数字与原意。','先输出润色后的完整文本，保留原文的立场、数据、引用及不确定性，删去重复和空话。只在存在歧义时附上需要确认的细节。'],
  ['weekly','周报助手','办公','instruction','将工作记录整理为进展、阻碍和下一步。','以本周成果、未完成事项及原因、下周计划为结构。只引用材料中的事实和数据，区分计划与已交付的成果。'],
  ['outline','内容大纲','写作','instruction','从主题生成文章结构和各段写作要点。','针对目标读者给出三个标题备选和一个分层大纲。为每节列明核心论点、所需证据和过渡关系。不得杜撰引用。']
].map(([id,name,category,kind,description,content])=>({id,name,category,kind,description,content}));

function createMarket(db,storage) {
  db.exec(`CREATE TABLE IF NOT EXISTS library(id TEXT PRIMARY KEY, item TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS channels(id TEXT PRIMARY KEY, item TEXT NOT NULL);`);
  const read=(table,id)=>{
    const row=db.prepare(`SELECT item FROM ${table} WHERE id=?`).get(id);
    return row && JSON.parse(row.item);
  };
  const list=table=>db.prepare(`SELECT item FROM ${table} ORDER BY rowid`).all().map(r=>JSON.parse(r.item));
  const put=(table,item)=>db.prepare(`INSERT INTO ${table} VALUES(?,?) ON CONFLICT(id) DO UPDATE SET item=excluded.item`).run(item.id,JSON.stringify(item));
  function state() {
    const library=list('library');
    return {
      catalog:[...catalog,...library.filter(i=>i.custom),...library.filter(i=>i.origin).map(publicPlugin)],
      installed:library.map(i=>i.id),
      channels:list('channels').map(({secret,...fields})=>({...fields,hasKey:!!secret}))
    };
  }
  function skill(v) {
    if(v.action==='remove'){
      if(read('library',v.id)?.origin)throw Error('请使用插件管理卸载');
      db.prepare('DELETE FROM library WHERE id=?').run(v.id);
      return;
    }
    if(v.action==='install'){
      const built=catalog.find(i=>i.id===v.id);
      if(!built) throw Error('未找到该技能');
      put('library',built);
      return;
    }
    const old=v.id&&read('library',v.id);
    if(v.id&&!old?.custom)throw Error('请复制后再修改内置技能');
    const item={id:old?.id||randomUUID(),kind:'instruction',custom:true,category:'自建',
      name:v.name?.trim(),description:v.description?.trim(),content:v.content?.trim()};
    if(!item.name||!item.content||item.name.length>48||item.content.length>64000)throw Error('请填写技能名称（最多 48 字）和指令（最多 64000 字）');
    put('library',item);
    return item.id;
  }
  function channel(v) {
    const old=v.id&&read('channels',v.id);
    if(v.id&&!old) throw Error('该渠道不存在');
    if(v.action==='remove'){
      for(const p of db.prepare('SELECT name,team FROM projects').all()){
        const t=JSON.parse(p.team);
        if([t.manager,...t.workers].some(a=>a.channelId===v.id)) throw Error('项目「'+p.name+'」仍在使用该渠道，请先为相关 Agent 更换渠道。');
      }
      db.prepare('DELETE FROM channels WHERE id=?').run(v.id);
      return;
    }
    const c={id:old?.id||randomUUID(),provider:'api',name:v.name.trim(),url:v.url.trim(),
      protocol:v.protocol==='anthropic'?'anthropic':'chat',model:v.model.trim(),preset:v.preset,noStream:!!v.noStream};
    validate(c);
    if(list('channels').some(ch=>ch.id!==c.id&&ch.name===c.name))throw Error('请为该渠道使用不同的名称');
    if(v.key?.trim()){
      if(!storage.isEncryptionAvailable())throw Error('系统密钥存储不可用');
      c.secret=storage.encryptString(v.key.trim()).toString('base64');
    } else if(!v.clearKey&&old?.url===c.url&&old.protocol===c.protocol) c.secret=old.secret;
    if(!c.secret&&!['localhost','127.0.0.1','[::1]'].includes(new URL(c.url).hostname)&&c.preset!=='custom')
      throw Error('请填写服务商提供的 API 密钥。更换地址或协议需要重新填写。');
    put('channels',c);
    return c.id;
  }
  function resolve(a) {
    if(a.provider!=='channel')return a;
    const c=read('channels',a.channelId);
    if(!c)throw Error(a.name+' 的渠道不存在，请重新选择');
    return {...a,provider:'api',model:a.model||c.model,url:c.url,protocol:c.protocol,noStream:c.noStream,secret:c.secret};
  }
  return {state,skill,channel,resolve};
}

module.exports={createMarket,catalog};
