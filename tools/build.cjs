// node tools/build.cjs /path/to/unified_reference.jsonl
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const N=require('../scripts/core');
const input=fs.readFileSync(process.argv[2]);
const version=crypto.createHash('sha256').update(input).digest('hex');
const sets=new Map(), held=[],seen=new Set();
let skipped=0;
const folds=new Map();
for (const batch of input.toString().trim().split('\n').map(line=>JSON.parse(line))) {
  if(batch.purpose!=='reference') continue;
  const name=batch.model.id, group=[];
  const parts=new Map();
  if(!sets.has(name)) sets.set(name,[]);
  for(const s of batch.samples) {
    if(!/^query-\d\d$/.test(s.challenge_id)) {skipped++;continue;}
    let x;
    try {x=N.parse(s.text).slice(0,s.expected_count);} catch {skipped++;continue;}
    const key=x.join(',');
    if(seen.has(key)){skipped++;continue;}
    seen.add(key);
    if(+s.challenge_id.slice(-2)<=3) group.push(x);
    else {
      const fold=Math.floor((+s.challenge_id.slice(-2)-4)/3);
      sets.get(name).push(x);
      if(!parts.has(fold)) parts.set(fold,[]);
      parts.get(fold).push(x);
    }
  }
  for(const [fold,xs] of parts){
    if(!folds.has(fold)) folds.set(fold,[]);
    folds.get(fold).push({name,xs});
  }
  if(group.length===3) held.push({name,rows:group.map(x=>JSON.stringify(x))});
}
function fit(sets){
const models=[],rows=[];
for (const [name,samples] of sets) {
  if(samples.length<6) continue;
  const model=N.profile(name,samples);
  models.push(model);
  for (const x of samples) rows.push(N.features(x).map((v,i)=>v-model.center[i]));
}
const mu=N.centroid(models.map(m=>m.center)),d=mu.length;
const cov=Array.from({length:d},()=>new Float64Array(d));
for(const row of rows) for(let i=0;i<d;i++){
  const c=cov[i],v=row[i];
  for(let j=0;j<=i;j++) c[j]+=v*row[j];
}
const scale=cov.map((r,i)=>Math.sqrt(r[i]/rows.length)||1);
const L=[];
for(let i=0;i<d;i++) for(let j=0;j<=i;j++){
  let v=i===j?1:0.65*cov[i][j]/rows.length/scale[i]/scale[j];
  for(let k=0;k<j;k++) v-=cov[i][k]*cov[j][k];
  cov[i][j]=i===j?Math.sqrt(v):v/cov[j][j];
  L.push(cov[i][j]);
}
const bank={version,mu,scale,L,models,train:rows.length};
for(const m of models) m.center=N.project(m.center,bank);
return bank;
}
// Hold out the same three question IDs across every label and batch at once.
// No question from the final test split can enter these fits.
const calibrationRows=[[],[],[]];
for(const groups of folds.values()){
  const excluded=new Set(groups.flatMap(g=>g.xs));
  const subset=new Map([...sets].map(([k,xs])=>[k,xs.filter(x=>!excluded.has(x))]));
  const cv=fit(subset);
  for(const {name,xs} of groups) {
    const truth=cv.models.findIndex(m=>m.name===name);
    if(truth<0||xs.length!==3) continue;
    const [a,b,c]=xs.map(x=>N.project(N.features(x),cv));
    for(const vecs of [[a],[b],[c],[a,b],[a,c],[b,c],[a,b,c]]){
      const scores=N.logits(N.centroid(vecs),cv.models);
      const peak=Math.max(...scores);
      calibrationRows[vecs.length-1].push({truth,scores:scores.map(x=>x-peak)});
    }
  }
}
// Convex multinomial negative log-likelihood, solved via its derivative.
function calibrate(rows){
  if(!rows.length) throw Error('Missing calibration data');
  let lo=0,hi=4096;
  for(let step=0;step<36;step++){
    const beta=(lo+hi)/2;
    let grad=0;
    for(const {truth,scores} of rows){
      let sum=0,expected=0;
      for(const s of scores){const w=Math.exp(s*beta);sum+=w;expected+=s*w;}
      grad+=expected/sum-scores[truth];
    }
    if(grad<0) lo=beta; else hi=beta;
  }
  return (lo+hi)/2;
}
const bank=fit(sets),{models,train}=bank;
bank.calibration={method:'grouped-cv-temperature-v1',folds:folds.size,
  samples:calibrationRows.map(r=>r.length),beta:calibrationRows.map(calibrate)};
console.log(bank.calibration);
const compact=JSON.stringify(bank,(_,v)=>typeof v==='number'?+v.toFixed(7):v);
const built=JSON.parse(compact);
const results={single:0,total:0,first:0,three:0,groups:0};
let expected=0;
for(const {name,rows} of held){
  const r=N.analyze(rows,built);
  results.groups++;expected+=r.top[0].probability;
  results.single+=r.rounds.filter(a=>a.winner===name).length;
  results.total+=3;
  results.first+=+(r.top[0].name===name);
  results.three+=+r.top.some(a=>a.name===name);
}
results.meanTopProbability=expected/results.groups;
const demo=held.find(x=>x.name==='deepseek-v3.2')||held[0];
console.log({version,models:models.length,trained:train,skipped,results,demo:demo.name,ranking:N.analyze(demo.rows,built).top});
fs.writeFileSync(path.join(__dirname,'../scripts/bank.js'),
  '/* Derived from Ikaleio/dubias. See NOTICE-Dubias.txt. */\nconst Bank='+compact+
  ';\nBank.demo='+JSON.stringify(demo)+';\nBank.test='+JSON.stringify(results)+';\nif(typeof module!=="undefined") module.exports=Bank;\n');
