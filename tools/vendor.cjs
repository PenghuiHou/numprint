// Node 24. Run with a checkout of Ikaleio/dubias at 1768216c06124702992b2b1748c87a50a7359bbb.
const fs=require('node:fs'),path=require('node:path'),{stripTypeScriptTypes}=require('node:module');
const base=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.resolve(process.argv[2],p),'utf8');
const bank=JSON.parse(read('data/unified_bank.json'));
const meta={built_at:bank.built_at,reference_sha256:bank.reference_sha256,models:bank.models.map(({id,display_name,family,family_name,response_count})=>({id,display_name,family,family_name,response_count}))};
const write=(p,txt)=>fs.writeFileSync(path.join(base,p),txt);
write('data/meta.json',JSON.stringify(meta));
const digits={};
for(const m of bank.models){
 const d=Array(10).fill(0);
 m.counts.forEach((v,i)=>d[(i+1)%10]+=v);
 const total=d.reduce((s,v)=>s+v,0);
 digits[m.id]=d.map(v=>v/total);
}
write('data/digits.json',JSON.stringify(digits));
write('data/shared_detector.bin',fs.readFileSync(path.resolve(process.argv[2],'data/shared_detector.bin')));
write('data/challenges.json',read('sdk/python/src/lmfpd/templates.json'));
write('NOTICE-Dubias.txt',read('LICENSE'));
write('data/NOTICE-Dubias.txt',read('LICENSE'));
const mods=[
 ['core','fingerprint-core.js',['parseNumbers','requestedNumbers','countNumbers','hellingerFeature','orderedBlockFeature']],
 ['pos','positional.ts',['positionalDecision']],
 ['codec','detector-codec.ts',['decodeDetector']],
 ['rer','rerank.ts',['rerank']],
 ['scorer','shared-detector.ts',['analyzeSharedOutputs','supportsSharedDetector','rankingTemperature']]
];
let js="/* Dubias 1768216c06124702992b2b1748c87a50a7359bbb, MIT, see data/NOTICE-Dubias.txt */\nconst Dubias=(()=>{\n'use strict';\n";
const links={'./fingerprint-core.js':'core','./rerank':'rer','./positional':'pos'};
for(const [id,file,names] of mods){
  let src=read('shared/'+file);
  if(file.endsWith('.ts'))src=stripTypeScriptTypes(src,{mode:'strip'});
  src=src.replace(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g,(_,what,from)=>'const {'+what+'}='+links[from]+';')
    .replace("import wasm from './rerank-wasm'",read('shared/rerank-wasm.ts').replace('export default','const wasm ='))
    .replace(/export (?=(const|function) )/g,'');
  js+='const '+id+'=(()=>{\n'+src+'\nreturn {'+names.join(',')+'};})();\n';
}
js+='return {...core,...codec,...scorer};})();\nif(typeof module!=="undefined")module.exports=Dubias;\n';
write('scripts/dubias.js',js);
