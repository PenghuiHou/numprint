'use strict';
// Adapter for the pinned, offline Dubias build. No requests or user-supplied code.
const Engine = (()=>{
 const node=typeof module!=='undefined';
 const lib=node?require('./dubias.js'):Dubias;
 const rounds=node?require('./rounds.cjs'):Rounds;
 const meta=node?require('../data/meta.json'):NumprintData.meta;
 let artifact;
 function load(){
   if(!artifact){
     const bytes=node?require('node:fs').readFileSync(require('node:path').join(__dirname,'../data/shared_detector.bin')):
       Uint8Array.from(atob(NumprintData.binary),x=>x.charCodeAt(0));
     const a=lib.decodeDetector(bytes);
     if(!lib.supportsSharedDetector(meta,a)||a.source_reference_sha256!==meta.reference_sha256||
        a.rerank_version!==2||!lib.rankingTemperature(a))throw Error('Dubias 参数与参考库不匹配。');
     artifact=a;
   }
   return artifact;
 }
 function score(texts,counts=[],withRounds=true){
   if(!texts.length||texts.length>3||counts.length&&texts.length!==counts.length)throw Error('请提供 1–3 组回答及对应的题量。');
   const inputs=texts.map((text,i)=>{
     if(typeof text!=='string'||text.length>50000)throw Error('请限制每组输入在 5 万字符以内。');
     const n=counts.length?counts[i]:lib.parseNumbers(text).length;
     if(!Number.isInteger(n)||n<80||n>5000)throw Error('第 '+(i+1)+' 组数字不足或题量无效。');
     return {text,expected_count:n};
   });
   const rows=inputs.map(x=>lib.requestedNumbers(lib.parseNumbers(x.text),x.expected_count));
   for(const [i,row] of rows.entries()){
     if(row.length<Math.max(80,Math.ceil(inputs[i].expected_count*.55)))throw Error('第 '+(i+1)+' 组有效数字不足，请补齐后再评分。');
   }
   rounds.check(rows);
   const art=load();
   const analyze=xs=>lib.analyzeSharedOutputs(xs,meta,art,{allowPartial:true});
   const result=analyze(inputs);
   if(!result.results.length)throw Error(result.evidence.reason);
   const scores=result.results.map(r=>({name:r.model,p:r.probability,count:meta.models.find(m=>m.id===r.model).response_count}));
   const singles=withRounds?inputs.map((x,i)=>{
     const single=inputs.length===1?result:analyze([x]);
     return {name:single.prediction||'无法单独排名',p:null,n:rows[i].length};
   }):[];
   const notes=[];
   const ignored=result.diagnostics.reduce((s,d)=>s+d.raw_out_of_range_count,0);
   if(ignored)notes.push('检测到 '+ignored+' 个越界数字');
   if(inputs.some((x,i)=>result.diagnostics[i].parsed_numbers>x.expected_count))notes.push('超出原题数量的部分已截去');

   if(!counts.length)notes.push('未提供原题数量，按实际有效长度评分');
   return {scores,singles,notes,rows};
 }
 function validate(text,n){
   if(typeof text!=='string'||text.length>50000||lib.parseNumbers(text).length<Math.max(80,Math.ceil(n*.55)))throw Error('回答长度不符。');
 }
 function summary(texts,counts){
   const {scores,singles,notes,rows}=score(texts,counts);
   const ranking=scores.map(x=>({name:x.name,probability:x.p,count:x.count}));
   const top=ranking.slice(0,3), partial=top[0].probability==null;
   return {engine:'Dubias 1768216',version:meta.reference_sha256,top,ranking,candidates:scores.length,
     otherProbability:partial?null:scores.slice(3).reduce((s,x)=>s+x.p,0),
     leadPercentagePoints:partial?null:100*(scores[0].p-scores[1].p),
     rounds:singles.map(x=>({winner:x.name,n:x.n,probability:null})),
     votes:singles.filter(x=>x.name===scores[0].name).length,warnings:notes,rows};
 }
 return {load,score,meta,summary,validate};
})();
if(typeof module!=='undefined')module.exports=Engine;
