// SSE is framed by blank lines, independent of HTTP chunks and UTF-8 boundaries.
async function readReply(response,anthropic,emit,max,english,reportUsage){
  const invalid=()=>Error(english?'No valid text in the model response. Check the connection protocol.':'模型未返回有效文本，请检查渠道协议。');
  if(!/^text\/event-stream\b/i.test(response.headers?.get('content-type')||'')){
    const json=await response.json();
    reportUsage?.(json.usage);
    const text=anthropic?json.content?.filter(b=>b.type==='text').map(b=>b.text).join('\n'):json.choices?.[0]?.message?.content;
    if(typeof text!=='string'||!text.trim())throw invalid();
    if(text.length>max)throw Error('模型输出过长');
    emit?.(text);
    return text.trim();
  }
  const decoder=new TextDecoder();
  let text='',buffer='',ended=false;
  const interrupted=()=>Error(english?'Response stream interrupted. No automatic retry.':'回复流中断，未自动重试。');
  function frame(block){
    const data=block.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>s.slice(5).trimStart()).join('\n');
    if(!data)return;
    if(!anthropic&&data.trim()==='[DONE]'){ended=true;return;}
    let row;
    try{row=JSON.parse(data);}catch{throw interrupted();}
    if(row.error||row.type==='error')throw interrupted();
    reportUsage?.(row.usage||row.message?.usage);
    if(anthropic&&row.type==='message_stop'){ended=true;return;}
    const choice=row.choices?.find(c=>(c.index??0)===0);
    const part=anthropic
      ? (row.type==='content_block_delta'&&row.delta?.type==='text_delta'?row.delta.text:null)
      : choice?.delta?.content;
    if(typeof part==='string'&&part){
      if(text.length+part.length>max)throw Error('模型输出过长');
      text+=part;
      emit?.(part);
    }
  }
  for await(const chunk of response.body){
    buffer+=decoder.decode(chunk,{stream:true});
    const blocks=buffer.split(/\r?\n\r?\n/);
    buffer=blocks.pop();
    for(const block of blocks){
      frame(block);
      if(ended)break;
    }
    if(ended)break;
    if(buffer.length>max*2)throw interrupted();
  }
  if(!ended)frame(buffer+decoder.decode());
  if(!ended)throw interrupted();
  if(!text.trim())throw invalid();
  return text.trim();
}
module.exports={readReply};
