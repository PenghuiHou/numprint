// node tools/compare.cjs path/to/dubias [output.json]
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const N=require('../scripts/core'),B=require('../scripts/bank'),D=require('../scripts/dubias');
const meta=require('../data/meta.json');
const artifact=D.decodeDetector(fs.readFileSync(path.join(__dirname,'../data/shared_detector.bin')));
assert(D.supportsSharedDetector(meta,artifact));assert.equal(meta.reference_sha256,B.version);
const src=process.argv[2]+'/holdout/';
const all=JSON.parse(fs.readFileSync(src+'report/latest.json'));
assert.equal(meta.reference_sha256,all.reference_sha256);
const samples=new Map(fs.readFileSync(src+'samples.jsonl','utf8').trim().split('\n').map(l=>{const x=JSON.parse(l);return [x.sample_id+':'+x.attempt,x]}));
const results=[];let maxDiff=0;
for(const g of all.groups.filter(g=>g.complete)){
 const rows=g.samples.map(s=>samples.get(s.id+':'+s.selected_attempt));
 assert(rows.every(x=>x?.status==='accepted'));
 const r=D.analyzeSharedOutputs(rows,meta,artifact,{allowPartial:true});
 assert.equal(r.prediction,g.result.prediction,g.id);
 const diff=Math.abs(r.probability-g.result.top1_probability);
 maxDiff=Math.max(maxDiff,diff);
 const texts=rows.map(x=>x.text);
 const adapted=require('../scripts/engine').score(texts,rows.map(x=>x.expected_count),false);
 assert.equal(adapted.scores[0].name,g.result.prediction);
 assert(Math.abs(adapted.scores[0].p-g.result.top1_probability)<1e-10);
 const result={id:g.id,label:g.model,old:null,oldNormalized:null,new:r.prediction,p:r.probability,top3:r.results.slice(0,3).map(x=>x.model)};
 for(const [key,ts] of [['old',texts],['oldNormalized',rows.map(s=>JSON.stringify(D.requestedNumbers(D.parseNumbers(s.text),s.expected_count)))]]){
   try{const v=N.analyze(ts,B);result[key]=v.top[0].name;result[key+'P']=v.top[0].probability;result[key+'3']=v.top.map(x=>x.name)}
   catch(e){result[key+'Error']=e.message}
 }
 results.push(result);
}
const hit=(rows,key)=>rows.filter(x=>x[key]===x.label).length;
console.log('maxDif',maxDiff);
for(const key of ['old','oldNormalized','new']){
 const covered=results.filter(x=>x[key]), num=hit(covered,key);
 console.log(key,{all:results.length,covered:covered.length,top1:num,newOnSame:hit(covered,'new'),top3:covered.filter(x=>x[key==='new'?'top3':key+'3'].includes(x.label)).length,improved:covered.filter(x=>x[key]!==x.label&&x.new===x.label).length,regressed:covered.filter(x=>x[key]===x.label&&x.new!==x.label).map(x=>x.id)});
}
console.log(results.filter(x=>x.label==='gpt-6.2-astra'));
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(results,null,2));
