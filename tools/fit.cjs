const N=require('../scripts/core');
module.exports=function(sets,version){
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
;
