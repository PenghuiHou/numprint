'use strict';
// Build a blank, offline analyzer. No answers, past results or network access.
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
function desk(out){
 if(!out)throw Error('请用 --out 指定检测台的保存目录。');
 const file=p=>path.resolve(__dirname,'..',p);
 const read=p=>fs.readFileSync(file(p),'utf8');
 const tag=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>';
 const data={};
 for(const k of ['meta','challenges','prompts'])data[k==='prompts'?'classic':k]=JSON.parse(read('data/'+k+'.json'));
 data.binary=fs.readFileSync(file('data/shared_detector.bin')).toString('base64');
 const bundle=[tag('const NumprintData='+JSON.stringify(data)+';'),...['rounds.cjs','dubias.js','engine.js'].map(s=>tag(read('scripts/'+s))),'<!-- '+read('data/NOTICE-Dubias.txt')+' -->'].join('\n');
 const page=read('data/desk.html').replace('<!-- OFFLINE_BUNDLE -->',()=>bundle);
 const target=path.resolve(out,'Numprint-Desk-'+randomUUID().slice(0,8)+'.html');
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,page,{flag:'wx',mode:0o600});
 return 'Numprint v3.2 · 空白检测台已生成，未采样、未评分。\nHTML_DESK='+target;
}
module.exports=desk;
