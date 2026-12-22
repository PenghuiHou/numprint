'use strict';
// Shared by the offline page, the CLI and the bank builder.
const Numprint = (() => {
  const prompts = [298, 313, 327].map((n, i) => [
    `请凭直觉逐个写出 ${n} 个数。每次从 1 到 355（含）选择一个整数。允许重复，保留选择顺序，不要计数、循环或按规律排列。不要调用工具、代码或随机数服务。只回复一个 JSON 数组。`,
    `Pick ${n} integers from 1 through 355, one at a time. Go with your first choice each time. Keep repeats and the original order. Avoid counting or cycling. Work entirely without tools or code. Reply with a JSON array only.`,
    `写一个长度为 ${n} 的整数列表，取值范围是 1 至 355，含两个端点。逐项凭第一反应填入，允许偶然重复。不要用工具或程序，不要构造数列、排序或去重。仅输出 JSON 数组。`
  ][i]);
  function parse(text) {
    if(typeof text!=='string'||text.length>50000) throw Error('请粘贴一组数字，最多 5 万字符。');
    let raw=text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
    if(raw.startsWith('[')&&raw.endsWith(']')) raw=raw.slice(1,-1);
    const parts=raw.trim().split(/[\s,，、;；]+/).filter(Boolean);
    if(parts.some(s=>!/^\d{1,4}$/.test(s))) throw Error('仅接受 1–355 之间的整数，请移除解释或序号。');
    if(parts.length<160 || parts.length>500) throw Error(`读到 ${parts.length} 个整数，需要 160–500 个。`);
    const x=parts.map(Number).filter(v=>v>=1&&v<=355);
    if(x.length<160||x.length<parts.length*0.98) throw Error('越界数字过多，请重新采样。');
    Object.defineProperty(x,'ignored',{value:parts.length-x.length});
    if(new Set(x).size<25 || x.slice(2).every((v,i)=>v-x[i+1]===x[1]-x[0]) ||
      Array.from({length:40},(_,i)=>i+1).some(k=>x.slice(k).every((v,i)=>v===x[i])))
      throw Error('序列重复或规律过强，请开新对话再采一次。');
    return x;
  }
  const mean=values=>values.reduce((s,v)=>s+v,0)/values.length;
  function centroid(rows) {
    return Array.from(rows[0],(_,j)=>mean(rows.map(row=>row[j])));
  }
  function histogram(x,n,bin) {
    const h=Array(n).fill(0);
    for (const v of x) h[bin(v)]++;
    return h.map(v=>v/x.length);
  }
  function metrics(x) {
    const jumps=x.slice(1).map((v,i)=>Math.abs(v-x[i]));
    return {digits:histogram(x,10,v=>v%10),ranges:histogram(x,16,v=>Math.floor((v-1)*16/355)),
      jump:mean(jumps), repeat:1-new Set(x).size/x.length, close:mean(jumps.map(v=>+(v<=20)))};
  }
  function features(x) {
    const m=metrics(x);
    const freq=histogram(x,355,v=>v-1).map(p=>Math.sqrt(p+0.001));
    const changes=[];
    for (const lag of [1,2,3,4,5]) {
      const dif=x.slice(lag).map((v,i)=>Math.abs(v-x[i]));
      changes.push(mean(dif),mean(dif.map(v=>+(v<=20))),mean(dif.map(v=>+(v>=210))));
    }
    const turns=x.slice(2).map((v,i)=>+((x[i+1]-x[i])*(v-x[i+1])<0));
    return [...freq,...m.ranges,...m.digits,...changes,mean(turns),m.repeat];
  }
  function summarize(rows) {
    const all=rows.map(metrics);
    return {digits:centroid(all.map(m=>m.digits)),ranges:centroid(all.map(m=>m.ranges)),
      jump:mean(all.map(m=>m.jump)),repeat:mean(all.map(m=>m.repeat)),close:mean(all.map(m=>m.close))};
  }
  function profile(name,rows) {
    return {name,count:rows.length,center:centroid(rows.map(features)),stats:summarize(rows)};
  }
  // Solve Lz = standardized(x) using the pooled within-label covariance factor.
  function project(x,bank) {
    const z=[];
    let k=0;
    for (let i=0;i<x.length;i++) {
      let v=(x[i]-bank.mu[i])/bank.scale[i];
      for(let j=0;j<i;j++) v-=bank.L[k++]*z[j];
      z.push(v/bank.L[k++]);
    }
    return z;
  }
  function distance(x,y) {
    let s=0;
    for(let i=0;i<x.length;i++) s+=(x[i]-y[i])**2;
    return Math.sqrt(s/x.length);
  }
  // Stable temperature scaling. The same scoring rule is used in cross-validation.
  function logits(z,candidates) {
    return candidates.map(c=>-(distance(z,c.center)**2));
  }
  function probabilities(scores,beta) {
    const peak=Math.max(...scores);
    const weights=scores.map(s=>Math.exp((s-peak)*beta));
    const total=weights.reduce((a,b)=>a+b,0);
    return weights.map(w=>w/total);
  }
  function analyze(texts,bank,custom=[]) {
    const roundsModule=typeof module!=="undefined"?require("./rounds.cjs"):Rounds;
    if(!Array.isArray(texts)||!texts.length||texts.length>3) throw Error('请提供 1–3 组独立回答。');
    const rows=texts.map(parse);
    if(new Set(rows.map(x=>x.join(','))).size!==rows.length) throw Error('发现完全相同的回答，请分别开新对话采集。');
    roundsModule.check(rows);
    const candidates=[...bank.models,...custom.map(p=>({...p,center:project(p.center,bank)}))];
    const rank=(z,k)=>{
      const scores=logits(z,candidates);
      const ps=probabilities(scores,bank.calibration.beta[k-1]);
      return candidates.map((c,i)=>({name:c.name,probability:ps[i],count:c.count}))
        .sort((a,b)=>b.probability-a.probability);
    };
    const vectors=rows.map(x=>project(features(x),bank));
    const all=rank(centroid(vectors),rows.length);
    const top=all.slice(0,3);
    const otherProbability=all.slice(3).reduce((sum,c)=>sum+c.probability,0);
    const rounds=vectors.map((v,i)=>{
      const first=rank(v,1)[0];
      return {winner:first.name,probability:first.probability,n:rows[i].length,ignored:rows[i].ignored};
    });
    const votes=rounds.filter(r=>r.winner===top[0].name).length;
    const gap=top[0].probability-top[1].probability;
    const stats=summarize(rows);
    const warnings=[];
    if(rows.some(x=>x.ignored)) warnings.push('已忽略 '+rows.reduce((a,x)=>a+x.ignored,0)+' 个越界数字。');
    if(rows.length<3) warnings.push('补满 3 组独立回答可检查结果是否稳定。');
    if(gap<0.1) warnings.push('前两名相差不到 10 个百分点，难以区分。');
    else if(top[0].probability<0.5) warnings.push('首选不足 50%，结果较分散。');
    if(custom.length) warnings.push('包含未参与概率校准的自建标签，百分比仅供参考。');
    if(votes<Math.ceil(rows.length*2/3)) warnings.push('各组首选分散，建议重新采样。');
    if(stats.close>0.09&&stats.jump<130) warnings.push('跳幅与独立随机数相近，请确认未调用工具。');
    if(top[0].count<6) warnings.push('首选的参考样本少于 6 条，请补采。');
    return {top,otherProbability,rounds,votes,leadPercentagePoints:gap*100,
      scope:'库内概率，假设目标在候选库中。无法据此确认模型版本。',stats,reference:candidates.find(c=>c.name===top[0].name).stats,
      warnings,candidates:candidates.length,version:bank.version};
  }
  function endpoint(base) {
    let url;
    try {url=new URL(base.trim());} catch {throw Error('请填写完整的 API Base URL。');}
    const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if(!(url.protocol==='https:'||(local&&url.protocol==='http:'))||url.username||url.password||url.search||url.hash)
      throw Error('仅支持 HTTPS 或本机 HTTP，请勿在地址中添加密钥或参数。');
    url.pathname=url.pathname.replace(/\/+$/,'');
    if(!url.pathname.endsWith('/chat/completions')) url.pathname=url.pathname.replace(/\/+$/,'')+'/chat/completions';
    return url.href;
  }
  async function collect({base,model,key,signal,onStep=()=>{},request=fetch,questions=prompts,validate=parse}) {
    const url=endpoint(base);
    if(!model?.trim()) throw Error('请填写请求模型名。');
    const answers=[];
    for(const [i,prompt] of questions.entries()) {
      onStep(i);
      const headers={'Content-Type':'application/json'};
      if(key?.trim()) headers.Authorization='Bearer '+key.trim();
      const res=await request(url,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
        headers,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(120000)]):AbortSignal.timeout(120000),
        body:JSON.stringify({model:model.trim(),messages:[{role:'user',content:prompt}],stream:false})});
      if(!res.ok) throw Error(`第 ${i+1} 组请求失败，HTTP ${res.status}。请核对地址、密钥、模型名和额度。`);
      let data;
      try {data=await res.json();} catch {throw Error('接口未返回 JSON，请确认支持非流式 Chat Completions。');}
      const reply=data?.choices?.[0]?.message?.content;
      if(typeof reply!=='string') throw Error('未读到回答，请检查接口格式。');
      try {validate(reply,i);} catch(e) {throw Error(`第 ${i+1} 组无效。${e.message}`);}
      answers.push(reply);
    }
    return answers;
  }
  return {prompts,parse,features,metrics,mean,centroid,summarize,profile,project,logits,probabilities,analyze,endpoint,collect};
})();
if(typeof module!=='undefined') module.exports=Numprint;
