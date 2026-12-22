#!/usr/bin/env node
'use strict';
const {plan}=require('./rounds.cjs'), present=require('./present.cjs'), engine=require('./engine.js');
const fs=require('node:fs'),path=require('node:path');
function option(args,flag){
 const i=args.indexOf(flag);
 if(i<0)return;
 if(!args[i+1]?.trim()||args[i+1].startsWith('--'))throw Error('缺少 '+flag+' 参数。');
 return args.splice(i,2)[1];
}
function render(texts,mode,counts,out,reportOnly=false){
 if(reportOnly&&!out)throw Error('仅报告模式需要 --out 保存目录。');
 if(mode==='self'&&texts.length!==3)throw Error('自测需要三组回答。');
 const {scores,singles,notes}=engine.score(texts,counts);
 return present(scores,singles,mode,notes,out,reportOnly);
}
function main(){
 const [mode='self',...args]=process.argv.slice(2);
 if(mode==='desk'){
   const out=option(args,'--out');
   if(args.length)throw Error('检测台只接受 --out 保存目录，不读取样本。');
   return console.log(require('./desk.cjs')(out));
 }
 if(mode==='check'){
   const a=engine.load();
   if(plan(1).length!==3||a.model_ids.length!==84)throw Error('题库或指纹库不完整。');
   return console.log('Numprint v3.2 · CHECK OK · Dubias 1768216 · Node.js · 84 个标签 · 未采样，未识别模型。');
 }
 if(mode==='prompts'){
   return console.log(JSON.stringify(args[0]==='classic'?plan(1,true):plan(args.length?Number(args[0]):undefined),null,2));
 }
 if(!['self','files','demo'].includes(mode))throw Error('支持 desk、check、prompts、self、files 或 demo。');
 const out=option(args,'--out'),seed=option(args,'--seed'),raw=option(args,'--counts');
 const reportOnly=args.includes('--report-only');
 if(reportOnly)args.splice(args.indexOf('--report-only'),1);
 if(reportOnly&&!out)throw Error('仅报告模式需要 --out 保存目录。');
 if(seed&&(raw||mode!=='self'))throw Error('--seed 只适用于自测，不能与 --counts 同用。');
 const counts=seed?plan(Number(seed)).map(x=>x.count):raw?.split(',').map(Number)||[];
 if(args.some(x=>x.startsWith('--')))throw Error('存在重复或无效参数。');
 if(mode==='demo'&&(args.length||counts.length))throw Error('演示模式只使用固定的 Codex 实测样本。');
 if(!args.length&&process.stdin.isTTY&&mode!=='demo')throw Error('请传入三行数字数组或提供回答文件。');
 const texts=mode==='demo'?fs.readFileSync(path.join(__dirname,'../data/example.jsonl'),'utf8').trim().split(/\r?\n/):
   args.length?args.map(p=>fs.readFileSync(p,'utf8')):fs.readFileSync(0,'utf8').split(/\r?\n/).filter(s=>s.trim());
 console.log(render(texts,mode,mode==='demo'?plan(require('../data/example-meta.json').seed).map(q=>q.count):counts,out,reportOnly));
}
module.exports=render;
if(require.main===module)try{main();}catch(e){console.error('Numprint 检测失败。'+e.message);process.exitCode=1;}
