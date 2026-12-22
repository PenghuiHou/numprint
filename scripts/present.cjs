'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;'}[c]));
function pct(p){
  return p==null?'—':p<.0001?'不足 0.01%':p>.9999?'超过 99.99%':(100*p).toFixed(2)+'%';
}
function present(scores,rounds,mode,notes,out,reportOnly=false){
  if(reportOnly&&!out)throw Error('仅报告模式需要 --out 保存目录。');
  const top=scores.slice(0,3),[{name,p},second]=top;
  const gap=(p-second.p)*100,n=rounds.length,votes=rounds.filter(r=>r.name===name).length;
  const other=p==null?'—':pct(scores.slice(3).reduce((s,c)=>s+c.p,0)),rest=scores.length-3;
  const source='Dubias 1768216 · '+{self:'同一对话自测',files:'已有样本',demo:'演示 · 未测当前助手',api:'API 检测',replay:'公开评测回放 · 未测当前助手'}[mode];
  const status=n===3&&!votes?'逐组首选不一致':p==null?'初步结果':gap<10?'难以区分':p<.5?'结果分散':n<3?'初步结果':'已完成';
  const headline=p!=null&&gap<10?`${name} 与 ${second.name} 难以区分`:`最接近 ${name}`;
  const shownGap=Number((p*100).toFixed(2))-Number((second.p*100).toFixed(2));
  let lead=shownGap<.005?'前两名相差不足 0.01 个百分点':`前两名相差约 ${shownGap.toFixed(2)} 个百分点`;
  if(p==null)lead='样本不足三组，暂不提供概率';
  if(n>1)lead+=votes===n?` · ${n} 组均将 ${name} 排在第一`:` · ${votes}/${n} 组将 ${name} 排在第一`;
  const how=n>1?'完整三组会对初排前四名再次比较。单组结果只给排名，不估计概率。':'只分析了 1 组，建议另开对话再测 2 组。';
  const caution=mode==='self'?'同一对话的样本可能互相影响。':'';
  if(mode==='demo')notes.push('演示回答已收录于参考库，原标签为 muse-ember-1.1，分数仅供预览');
  if(n===3&&!votes)notes.push('综合第一名没有获得任何一组的单独首选，建议用独立对话复核');
  const warning=notes.join('。')+(notes.length?'。':'');
  const lines=[`### Numprint · ${source}（${scores.length} 个候选）`,'',
    '**'+headline+'**','',lead+'。','','| 排名 | 候选模型 | 库内概率 |','|---:|:---|---:|'];
  const ranks=top.map(({name:model,p:v},i)=>{
    lines.push(`| ${i+1} | ${i===0?'**'+model+'**':model} | ${pct(v)} |`);
    return `<div class="rank${i===0?' first':''}"><div class="bar"><span>0${i+1}</span><strong>${esc(model)}</strong><b>${pct(v)}</b></div><div class="track"><div style="width:${(v*100).toFixed(4)}%"></div></div></div>`;
  }).join('');
  lines.push(`| — | 其余 ${rest} 个候选合计 | ${other} |`,'');
  if(warning)lines.push(warning,'');
  lines.push('**原理**　比较数字的频率、位置和顺序，三组齐全时对前四名重排。库内概率无法确认真实型号。'+caution);
  if(out!==undefined){
    const fields={source,size:scores.length,status,headline,lead,rest,other,notes:warning,how,caution};
    for(const key of Object.keys(fields))fields[key]=esc(fields[key]);
    fields.ranks=ranks;
    fields.all=scores.map(({name,p},i)=>'<tr class="candidate"><td>'+String(i+1).padStart(2,'0')+'</td><td>'+esc(name)+'</td><td>'+pct(p)+'</td></tr>').join('');
    fields.tone=status==='已完成'?'':'warn';
    fields.rounds=rounds.map((r,i)=>`<tr><td>第 ${i+1} 组</td><td>${esc(r.name)}</td><td>${r.n} 个</td></tr>`).join('');
    try{
      const page=fs.readFileSync(path.join(__dirname,'../data/report.html'),'utf8').replace(/\{\{(\w+)\}\}/g,(_,k)=>fields[k]);
      const target=path.resolve(out,'Numprint-'+mode+'-'+randomUUID().slice(0,8)+'.html');
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.writeFileSync(target,page,{flag:'wx',mode:0o600});
      if(fs.readFileSync(target,'utf8')!==page)throw Error('写入校验失败');
      if(reportOnly)return 'HTML_REPORT='+target;
      lines.push('','HTML_REPORT='+target);
    }catch{
      if(reportOnly)throw Error('已完成评分，报告未能写入或核验，请检查输出目录。');
      lines.push('','报告未能写入或核验，请检查输出目录及写入权限。');
    }
  }
  if(!out&&mode==='self')lines.push('','本轮仅输出文字，未保存 HTML 报告。');
  return lines.join('\n');
}
module.exports=present;
