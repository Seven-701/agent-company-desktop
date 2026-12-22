const fs=require('node:fs');
const path=require('node:path');

// Never pass an ASAR directory to an external program or keep databases in the install tree.
function pathsFor(packaged,profile,resources,source=__dirname){
  const data=path.join(packaged?profile:source,'data');
  return {
    data, initial:packaged?path.join(profile,'Projects','Workspace'):source,
    policy:path.join(packaged?resources:source,'agy-chat.json'),
    cli:path.join(data,'tools','agy.exe')
  };
}

function backup(db,target){
  if(!path.isAbsolute(target)||path.extname(target).toLowerCase()!=='.sqlite'||fs.existsSync(target))
    throw Error('请选择未使用的 .sqlite 文件名 / Choose a new .sqlite filename');
  db.prepare('VACUUM INTO ?').run(target);
}

function transcript(chat,english){
  // Keep message bodies literal, including remote image syntax and HTML.
  const lines=['# Agent Company','',english?'Conversation':'对话',''];
  const literal=value=>String(value||'').split(/\r\n?|\n/).map(s=>'    '+s).join('\n');
  lines.push(literal(chat.title),'');
  for(const m of JSON.parse(chat.messages)){
    const label=m.role==='user'?(english?'You':'用户'):'Manager';
    const at=Number.isFinite(m.at)?new Date(m.at).toISOString():'';
    lines.push('## '+label+'  '+at,'',literal(m.text),'');
    for(const d of m.decisions||[])lines.push(literal(d.question),'',literal(d.reply),'');
  }
  return lines.join('\r\n');
}

function exportChat(chat,target,english){
  if(!path.isAbsolute(target)||path.extname(target).toLowerCase()!=='.md')throw Error('请使用 .md 文件名 / Choose a .md file');
  fs.writeFileSync(target,transcript(chat,english),{encoding:'utf8',flag:'wx'});
}

module.exports={pathsFor,backup,transcript,exportChat};
