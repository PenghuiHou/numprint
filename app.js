'use strict';
const $=id=>document.getElementById(id), N=Numprint;
let mode='manual',idx=0,answers=['','',''],example=false,current=null,controller=null;
let batch=Rounds.plan(),local=[];
const lite=()=>$('engine').value==='lite', demoPlan=Rounds.plan(NumprintData.demoMeta.seed);
let qty=batch.map(q=>q.count);
const demoLanguages={de:'德语',pt:'葡萄牙语',ru:'俄语'};
const names={zh:'中',en:'英',de:'德',ja:'日',es:'西',pt:'葡',it:'意',ko:'韩',fr:'法',vi:'越',ru:'俄'};
function batchInfo(){
  $('langs').textContent=batch.map(x=>names[x.lang]+' '+x.count).join(' / ');
  $('renew').hidden=!batch[0].seed;
  $('picker').hidden=mode==='manual'&&example;
}
function newBatch(){
  if(!example&&answers.some(x=>x.trim())&&!confirm('更换题目会清空已填写的回答，继续吗？')){
    $('scheme').value=batch[0].seed?'multi':'fixed';return;
  }
  batch=Rounds.plan(undefined,$('scheme').value==='fixed');
  $('clear').click();
}
$('renew').onclick=newBatch;
$('scheme').onchange=newBatch;
try{local=JSON.parse(localStorage.getItem('numprint-v1')||'[]');if(!Array.isArray(local)) local=[];}catch{}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=n=>(100*n).toFixed(1)+'%';
const prob=p=>p==null?"—":p<.0001?'&lt;0.01%':p>.9999?'&gt;99.99%':(100*p).toFixed(2)+'%';
function draw(){
  const c=$('print').getContext('2d');
  c.translate(500,305);c.rotate(.31);
  const grad=c.createLinearGradient(-200,-215,155,205);
  grad.addColorStop(0,'#a190ff');grad.addColorStop(.5,'#c3b4ff');grad.addColorStop(1,'#675ae3');
  c.lineCap='round';c.lineWidth=5.2;c.strokeStyle=grad;
  for(let j=0;j<21;j++){
    const r=12+j*10.2;
    c.beginPath();
    for(let t=-Math.PI;t<=Math.PI;t+=.009){
      const x=r*Math.sin(t)*(1+.08*Math.cos(t*3))+.06*r*Math.cos(t);
      const y=-r*1.16*Math.cos(t)+22*Math.sin(t*2)*r/230+26*Math.sin(x/72)+
        42*Math.exp(-(((x+80)/75)**2))*(1+Math.cos(t))*.5;
      const gap=(Math.abs(t)>2.98-.23*Math.sin(j*.71))||
        ((j%4===1||j%5===2)&&Math.abs(t-1.45*Math.sin(j*8))<.07);
      if(gap)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.stroke();
  }
}
function refresh(){
  $('size').textContent=$('numModels').textContent=lite()?Bank.models.length+local.length:Engine.meta.models.length;
  $('numRows').textContent=(lite()?Bank.train+local.reduce((s,v)=>s+v.count,0):Engine.meta.models.reduce((s,m)=>s+m.response_count,0)).toLocaleString('en-US');
}
$('engine').onchange=()=>{resetReport();refresh();select(idx);if(example&&mode==='manual')render(answers,'示例');};
$('qty').oninput=()=>{qty[idx]=Number($('qty').value);resetReport();};
function error(msg=''){$('error').hidden=!msg;$('error').textContent=msg;}
function resetReport(){
  current=null;$('state').textContent='等待采样';$('report').hidden=true;$('empty').hidden=false;error();
}
function count(){
  const s=answers[idx].trim();
  $('count').textContent=(s.match(/\d+/g)||[]).length+' 个数字';
  $('progress').textContent=answers.filter(a=>a.trim()).length+' / 3 组已填写';
  [...$('groups').children].forEach((el,i)=>{
    el.className=(i===idx?'active ':'')+(answers[i].trim()?'done':'');
    el.setAttribute('aria-pressed',String(i===idx));
  });
}
function select(i){
  idx=i;batchInfo();$('qty').value=example?demoPlan[i].count:qty[i];$('qty').disabled=example;
  $('qty').parentElement.hidden=lite();$('answer').value=answers[i];
  $('prompt').textContent=example?
    `Codex 实测回放 · ${demoLanguages[demoPlan[i].lang]}题 · ${demoPlan[i].count} 个数。三组回答来自同一对话，可能互相影响。`:batch[i].prompt;
  $('copy').hidden=example;$('answer').readOnly=example;
  $('hint').textContent=example?'只读示例 · 点击「清空全部」开始自己的检测。':'每组用新对话作答。粘贴其他题目的回答时，请填原题要求的数量。';
  count();
}
function switchMode(m){
  if(controller) return;
  mode=m;batchInfo();const manual=m==='manual';
  $('manualBox').hidden=!manual;$('apiBox').hidden=manual;
  $('manual').setAttribute('aria-pressed',manual);$('api').setAttribute('aria-pressed',!manual);
  $('run').querySelector('span').textContent=manual?'分析指纹':'一键检测 · 3 次请求';
  if(manual) $('secret').value='';
  resetReport();
}
$('manual').onclick=()=>switchMode('manual');$('api').onclick=()=>switchMode('api');
[...$('groups').children].forEach((el,i)=>el.onclick=()=>select(i));
$('answer').oninput=e=>{answers[idx]=e.target.value;count();resetReport();};
$('clear').onclick=()=>{example=false;answers=['','',''];qty=batch.map(q=>q.count);select(0);resetReport();};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(batch[idx].prompt);}
  catch{
    const r=document.createRange();r.selectNodeContents($('prompt'));getSelection().removeAllRanges();getSelection().addRange(r);
    if(!document.execCommand('copy'))return error('已选中题目，请用系统快捷键复制。');
  }
  $('copy').querySelector('span').textContent='已复制';
  setTimeout(()=>$('copy').querySelector('span').textContent='复制题目',1500);
};
function show(title,html){$('title').textContent=title;$('body').innerHTML=html;if(!$('dialog').open)$('dialog').showModal();}
$('close').onclick=()=>$('dialog').close();
$('home').onclick=()=>window.scrollTo({top:0,behavior:'smooth'});
$('method').onclick=$('help').onclick=()=>show('使用说明与数据来源',`
<h3>怎样和原站比较</h3><p>将同一模型的三次回答分别粘贴进来，每组填入原题要求的数字个数。用相同回答和题量才能比较评分器。独立采样时每题开新对话，并关闭代码工具。演示回放 Codex 在同一对话中对德语、葡萄牙语和俄语题的原始回答。</p>
<h3>原站评分</h3><p>内置 <a href="https://github.com/Ikaleio/dubias/tree/1768216c06124702992b2b1748c87a50a7359bbb" target="_blank" rel="noreferrer">Dubias 1768216</a> 的代码和参数，覆盖 84 个标签、4,069 条参考回答。比较数字的频率、位置和顺序，完整三组会对前四名重新排序。少于三组只给排名。前两名相差不足 10 个百分点时提示难以区分。库外模型也可能得到高分。</p>
<h3>输入与采样</h3><p>从 11 种语言选三种，每题要求 292–332 个数。按原题要求截取数字，每组有效数字至少达到题量的 55% 且不少于 80 个。若各组高度重合则停止合并。API 仅向填写的目标发送三个独立请求，可能产生费用。</p>
<h3>本地复测</h3><p>在 Dubias 公开留出的 168 组完整测试中，默认版首选命中 156 组。旧版按同一题量和解析方式处理后命中 143 组。对其他平台和新版本的准确率仍需单独验证。</p>
<h3>轻量版与自建库</h3><p>切换到轻量版可复现旧评分方法、查看及追加本地标签。它使用 3,504 条内置回答，按实际长度计算，要求每组 160–500 个整数。自建库只保存统计量，切换回原站评分时不参与排名。</p>`);
function saveLocal(next){
  try{localStorage.setItem('numprint-v1',JSON.stringify(next));}
  catch{show('无法写入本地存储','<p>请允许浏览器使用本地存储，或改用普通窗口。</p>');return false;}
  local=next;refresh();resetReport();return true;
}
function library(){
  const models=lite()?Bank.models:Engine.meta.models.map(m=>({name:m.id,count:m.response_count}));
  const custom=lite()?local:[];
  show('指纹库','<p>内置 '+Bank.models.length+' 个模型标签，另有 '+local.length+' 个本地标签。自建标签仅在轻量版中参与排名和管理。</p><input id="find" aria-label="搜索模型" placeholder="搜索模型名称"><div class="list" id="items"></div>');
  function list(){
    const q=$('find').value.trim().toLowerCase();
    $('items').innerHTML=[...custom,...models].map((m,i)=>m.name.toLowerCase().includes(q)?
      `<div class="row"><span>${esc(m.name)}</span><span>${m.count} 条</span>${i<custom.length?'<button data-i="'+i+'">删除本地</button>':''}</div>`:'').join('')||'<p>未找到匹配标签</p>';
    $('items').querySelectorAll('button').forEach(el=>el.onclick=()=>{
      if(confirm('删除本地指纹 '+local[el.dataset.i].name+'？')&&saveLocal(local.filter((_,i)=>i!==+el.dataset.i))) library();
    });
  }
  $('find').oninput=list;list();
}
$('library').onclick=library;
function enroll(texts){
  show('保存已知模型的指纹','<p>仅当你已确认来源时使用。已有同名本地标签会合并这 3 组数据，请避免重复录入。</p><input id="label" maxlength="60" placeholder="如 my-local-model"><p id="issue"></p><button id="save" class="primary">保存到本机</button>');
  $('save').onclick=()=>{
    const name=$('label').value.trim();
    if(!name||Bank.models.some(m=>m.name===name))return $('issue').textContent='请输入名称，不能与内置标签相同。';
    const p=N.profile(name,texts.map(N.parse)),old=local.find(m=>m.name===name);
    if(old){
      const mix=(a,b)=>(a*old.count+b*p.count)/(old.count+p.count);
      const blend=(a,b)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i])):mix(a,b);
      p.center=blend(old.center,p.center);
      for(const k of Object.keys(p.stats))p.stats[k]=blend(old.stats[k],p.stats[k]);
      p.count+=old.count;
    }
    if(saveLocal([p,...local.filter(m=>m.name!==name)])){
      if(mode==='manual')$('clear').click();
      library();
    }
  };
}
function render(texts,source){
  const plan=source==='示例'?demoPlan:source==='API'?batch:batch.flatMap((q,i)=>answers[i].trim()?[{...q,count:qty[i]}]:[]);
  const counts=plan.map(q=>q.count);
  const r=lite()?N.analyze(texts,Bank,local):Engine.summary(texts,counts);
  if(!lite()){
    r.stats=N.summarize(r.rows);delete r.rows;
    r.reference={digits:NumprintData.digits[r.top[0].name]};
    r.counts=counts;
    if(r.leadPercentagePoints==null)r.warnings.push('不足三组，只显示排名。');
    else if(r.leadPercentagePoints<10)r.warnings.push('前两名相差不到 10 个百分点，难以区分。');
  }else{r.engine='Numprint v2.1';r.warnings.push('轻量版使用旧评分方法。');}
  if(source==='API'||source==='示例')r.plan=plan;
  if(source==='示例')r.example=NumprintData.demoMeta;
  current=r;error();$('empty').hidden=true;$('report').hidden=false;
  $('state').textContent=source==='示例'?'固定演示':r.rounds.length<3?'初步结果':r.leadPercentagePoints<10?'难以区分':'已完成';
  const a=r.stats.digits,b=r.reference.digits,max=Math.max(...a,...b);
  $('report').innerHTML=`<p>${source==='示例'?'Codex 实测回放 · 行为最接近':r.engine+' · 行为最接近'}</p><h3>${esc(r.top[0].name)}</h3>
  <p>${r.votes} / ${r.rounds.length} 组首选一致 · 共比较 ${r.candidates} 个候选</p>
  ${r.warnings.map(w=>'<p class="warn">'+esc(w)+'</p>').join('')}
  <div class="ranking"><div class="row"><p>候选排名</p><p>库内概率</p></div>
  ${r.top.map((t,i)=>`<div class="row candidate"><span>0${i+1}　${esc(t.name)}</span><b>${prob(t.probability)}</b><div class="meter"><div style="width:${t.probability*100}%"></div></div></div>`).join('')}
  <div class="row others"><span>其他 ${r.candidates-3} 个候选合计</span><b>${prob(r.otherProbability)}</b></div></div>
  ${r.ranking?`<details><summary>全部 ${r.candidates} 个候选</summary><div class="allRank">${r.ranking.map((t,i)=>`<div class="row"><span>${i+1}　${esc(t.name)}</span><b>${prob(t.probability)}</b></div>`).join('')}</div></details>`:''}
  <p class="scope">概率仅在库内分配，实际模型可能未收录。</p>
  <div class="row"><strong>尾数分布</strong><p><span style="color:#86f2ce">● 本次</span>　<span style="color:#a494fe">● 首选参考</span></p></div>
  <div class="chart">${a.map((v,i)=>`<div title="尾数 ${i} · 本次 ${pct(v)} / 首选 ${pct(b[i])}"><span style="height:${pct(v/max)}"></span><span style="height:${pct(b[i]/max)}"></span><small>${i}</small></div>`).join('')}</div>
  <details><summary>查看各组结果与更多特征</summary>
  ${r.rounds.map((x,i)=>`<p>样本 ${i+1} · ${x.n} 个数 · ${esc(x.winner)}${x.probability==null?'':' · '+prob(x.probability)}</p>`).join('')}
  <p>平均跳幅　${r.stats.jump.toFixed(1)}${lite()?' / 参考 '+r.reference.jump.toFixed(1):''}</p>
  <p>重复比例　${pct(r.stats.repeat)}${lite()?' / 参考 '+pct(r.reference.repeat):''}</p>
  <p>首选参考来自 ${r.top[0].count} 条回答。</p></details>
  <div class="actions"><button id="export">导出 JSON ↓</button>${lite()&&texts.length===3&&source!=='示例'?'<button id="enroll">存为已知指纹</button>':''}</div>`;
  $('export').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({source,...r},null,2)],{type:'application/json'}));
    a.download='numprint-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  if($('enroll'))$('enroll').onclick=()=>enroll(texts);
  if(innerWidth<=850)$('panel').scrollIntoView({behavior:'smooth'});
}
$('demo').onclick=()=>{
  if(!example&&answers.some(s=>s.trim())&&!confirm('用示例替换当前手动回答？'))return;
  switchMode('manual');example=true;answers=[...NumprintData.demo];select(0);render(answers,'示例');
};
for(const id of ['url','model','secret']) $(id).oninput=()=>{if(!controller)resetReport();};
$('run').onclick=async()=>{
  if(controller){controller.abort();return;}
  resetReport();
  const lock=value=>{for(const id of ['url','model','secret','api','manual','demo','library','scheme','renew','engine'])$(id).disabled=value;};
  try{
    if(mode==='manual')return render(answers.filter(s=>s.trim()),example?'示例':'手动');
    N.endpoint($('url').value);
    if(!$('model').value.trim())throw Error('请填写请求模型名。');
    controller=new AbortController();lock(true);
    const key=$('secret').value;$('secret').value='';
    const texts=await N.collect({validate:lite()?N.parse:(text,i)=>Engine.validate(text,batch[i].count),questions:batch.map(q=>q.prompt),base:$('url').value,model:$('model').value,key,signal:controller.signal,
      onStep:i=>{$('state').textContent='采样中';$('run').querySelector('span').textContent='取消采样 · '+(i+1)+' / 3';}});
    render(texts,'API');
  }catch(e){
    $('state').textContent='等待采样';
    error(e.name==='AbortError'?'采样已取消。':e.name==='TimeoutError'?'请求超时，请稍后重试。':
      e instanceof TypeError?'连接失败。请检查网络和浏览器跨域限制，或改用本地 CLI。':e.message);
  }finally{
    if(controller){controller=null;lock(false);$('run').querySelector('span').textContent='一键检测 · 3 次请求';}
  }
};
draw();select(0);refresh();
