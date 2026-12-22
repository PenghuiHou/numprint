#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),N=require('./core'),engine=require('./engine');
const R=require('./rounds.cjs');
const [cmd,...args]=process.argv.slice(2);
async function main(){
  const index=args.indexOf('--out');
  if(index>=0&&!args[index+1]?.trim()) throw Error('请指定报告目录。');
  const out=index>=0?args.splice(index,2)[1]:undefined;
  let texts,batch,counts=[];
  const ci=args.indexOf('--counts');
  if(ci>=0){
    if(!['files','self'].includes(cmd)||!args[ci+1])throw Error('请为已有回答指定题量。');
    counts=args.splice(ci,2)[1].split(',').map(Number);
  }
  if(cmd==='prompts'||cmd==='api')batch=R.plan(args[0]&&args[0]!=='classic'?Number(args[0]):undefined,args[0]==='classic');
  if(cmd==='demo'){
    if(args.length)throw Error('演示不接受外部样本。');
    texts=fs.readFileSync(require('node:path').join(__dirname,'../data/example.jsonl'),'utf8').trim().split(/\r?\n/);
    batch=R.plan(require('../data/example-meta.json').seed);
    counts=batch.map(q=>q.count);
  }
  else if(cmd==='prompts') return console.log(JSON.stringify(batch,null,2));
  else if(cmd==='files') texts=args.map(f=>fs.readFileSync(f,'utf8'));
  else if(cmd==='self'){
    if(!args.length&&process.stdin.isTTY) throw Error('请通过标准输入传入三行 JSON 数组，或指定三个回答文件。');
    texts=args.length?args.map(f=>fs.readFileSync(f,'utf8')):fs.readFileSync(0,'utf8').trim().split(/\r?\n/);
    if(texts.length!==3) throw Error('自测需要当前助手直接作答的三组数字。');
  }
  else if(cmd==='api'){
    // Use a dedicated set of variables. Never forward an unrelated account key.
    const {NUMPRINT_BASE:base,NUMPRINT_MODEL:model,NUMPRINT_KEY:key}=process.env;
    if(!base||!model) throw Error('请先配置 NUMPRINT_BASE 和 NUMPRINT_MODEL。');
    counts=batch.map(q=>q.count);
    texts=await N.collect({validate:(t,i)=>engine.validate(t,counts[i]),base,model,key,questions:batch.map(x=>x.prompt),onStep:i=>console.error('正在向 '+new URL(base).origin+' 发送第 '+(i+1)+' / 3 组')});
  }else{
    console.error('node scripts/cli.cjs demo | prompts | files a.txt [b.txt c.txt] | self | api');
    process.exitCode=2;return;
  }
  if(out!==undefined){
    console.log(require('./detect.cjs')(texts,cmd,counts,out));
    return;
  }
  const {rows,...report}=engine.summary(texts,counts);
  if(cmd==='demo')report.warnings.unshift('Codex 实测回放。三组回答来自同一对话，未对当前助手采样。');
  if(cmd==='self') report.warnings.unshift('自测的三组回答来自同一上下文，可能相互影响，合并概率可能偏高。');
  console.log(JSON.stringify({source:cmd,batch,...report},null,2));
}
main().catch(e=>{
  console.error(e.name==='TimeoutError'?'请求超时。':e instanceof TypeError?'请求失败，请检查网络或接口配置。':e.message);
  process.exitCode=1;
});
