'use strict';
const templates=(typeof module!=='undefined'?require('../data/challenges.json'):NumprintData.challenges).languages;
// Randomness is used only to choose prompts, never to generate a response.
function plan(seed=1+Math.floor(Math.random()*4294967295),classic=false){
  if(classic) return (typeof module!=='undefined'?require('../data/prompts.json'):NumprintData.classic).map((prompt,i)=>({lang:['zh','en','zh'][i],count:[298,313,327][i],prompt}));
  if(!Number.isInteger(seed)||seed<=0||seed>4294967295)throw Error('题号需在 1 到 4294967295 之间。');
  let state=seed;
  function draw(n){
    state^=state<<13; state^=state>>>17; state^=state<<5;
    return (state>>>0)%n;
  }
  const langs=templates.slice(),counts=Array.from({length:41},(_,i)=>292+i);
  return Array.from({length:3},()=>{
    const t=langs.splice(draw(langs.length),1)[0];
    const count=counts.splice(draw(counts.length),1)[0];
    const choose=a=>a[draw(a.length)];
    const request=t.request.replace('{action}',choose(t.actions)).replace('{count}',String(count));
    const prompt=[choose(t.openings),request,t.rules,choose(t.endings),choose(t.separators),t.start].join(t.space);
    return {seed,lang:t.id,count,prompt};
  });
}
// Screen partial copies including shifted blocks. Count windows on the shorter side.
function overlap(a,b){
  if(a.length>b.length) [a,b]=[b,a];
  const windows=x=>x.slice(3).map((_,i)=>x.slice(i,i+4).join(','));
  const ref=new Set(windows(b)),w=windows(a);
  const contiguous=w.filter(s=>ref.has(s)).length/w.length;
  const aligned=a.filter((v,i)=>b[i]===v).length/a.length;
  return {aligned,contiguous,flag:aligned>=0.25||contiguous>=0.20};
}
function check(rows){
  for(let i=0;i<rows.length;i++) for(let j=i+1;j<rows.length;j++){
    if(overlap(rows[i],rows[j]).flag)
      throw Error('第 '+(i+1)+'、'+(j+1)+' 组数字高度重合，已暂停合并评分。请用独立新对话重新采样。');
  }
}
const Rounds={plan,overlap,check};
if(typeof module!=="undefined")module.exports=Rounds;
