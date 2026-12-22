const test=require('node:test'),assert=require('node:assert/strict');
const N=require('../scripts/core'),B=require('../scripts/bank');
const rows=B.demo.rows;
test('held-out sample is not a lookup by input format',()=>{
  const result=N.analyze(rows.map(s=>JSON.parse(s).join('，')),B);
  assert.equal(result.top[0].name,B.demo.name);
  assert.equal(result.votes,3);assert.equal(result.top.length,3);
  assert.ok(result.top[0].probability>0);
  assert.deepEqual(N.analyze(rows,B).top,result.top);
});
test('parser rejects malformed or uninformative replies',()=>{
  const a=Array.from({length:200},(_,i)=>i+1);
  for (const s of ['',a.join(','),'9 '.repeat(200),'0 '.repeat(250),'secret '+rows[0],rows[0]+' -2',rows[0]+' 4.5'])
    assert.throws(()=>N.parse(s));
  assert.throws(()=>N.analyze([rows[0],rows[0]],B),/相同/);
  assert.throws(()=>N.analyze([],B));
  assert.equal(N.parse('```json\n'+rows[0]+'\n```').length,218);
  assert.equal(N.parse(JSON.parse(rows[0]).join(' ')+ ' 380').ignored,1);
});
test('feature and reference dimensions, finite statistics',()=>{
  const f=N.features(N.parse(rows[0]));
  assert.equal(f.length,398);assert.equal(B.L.length,398*399/2);
  assert.equal(B.models.length,84);
  assert.ok(B.models.every(m=>m.center.length===f.length&&m.center.every(Number.isFinite)));
  assert.ok(N.analyze(rows.slice(0,1),B).warnings.length);
});
test('personal profiles participate in ranking',()=>{
  const c=N.profile('local-example',rows.map(N.parse));
  const result=N.analyze(rows,B,[c]);
  assert.equal(result.top[0].name,c.name);assert.ok(result.warnings.some(w=>w.includes("自建")));
});
test('endpoint restrictions',()=>{
  assert.equal(N.endpoint('http://127.0.0.1:1234/v1/'),'http://127.0.0.1:1234/v1/chat/completions');
  assert.equal(N.endpoint('https://example.org'),'https://example.org/chat/completions');
  for(const u of ['http://example.org','https://u:p@example.org','https://example.org/v1?a=1','file:///tmp/abc'])
    assert.throws(()=>N.endpoint(u));
});
test('3 independent calls, no redirects and no secret in report',async()=>{
  let n=0;
  const answers=await N.collect({base:'https://example.test/v1',key:'fake-key',model:'fake',request:async (url,options)=>{
    assert.equal(url,'https://example.test/v1/chat/completions');assert.equal(options.redirect,'error');
    assert.equal(options.headers.Authorization,'Bearer fake-key');
    assert.equal(JSON.parse(options.body).messages[0].content,N.prompts[n]);
    return Response.json({choices:[{message:{content:rows[n++]}}]});
  }});
  assert.equal(n,3);assert.deepEqual(answers,rows);assert.ok(!JSON.stringify(N.analyze(answers,B)).includes('fake-key'));
});
test('stops on API error and does not echo response',async()=>{
  let n=0;
  await assert.rejects(N.collect({base:'https://example.test/v1',model:'x',request:async()=>{
    n++;return new Response('secret',{status:401});
  }}),e=>e.message.includes('401')&&!e.message.includes('secret'));
  assert.equal(n,1);
});
test('probabilities cover the full bank at all sample sizes',()=>{
  for(let k=1;k<=3;k++){
    const r=N.analyze(rows.slice(0,k),B);
    assert.ok(Math.abs(r.top.reduce((s,m)=>s+m.probability,r.otherProbability)-1)<1e-12);
    assert.ok(!JSON.stringify(r).includes('distance'));
    assert.ok(r.top.every((m,i)=>m.probability>=0&&m.probability<=1&&(!i||m.probability<=r.top[i-1].probability)));
    assert.ok(B.calibration.beta[k-1]>0);
  }
  assert.deepEqual(N.probabilities([-1e6,-1e6,-2e6],300),[0.5,0.5,0]);
});
test('self mode reads 3 replies via stdin, labels shared context, never uses the network',()=>{
  const {execFileSync}=require('node:child_process');
  const r=JSON.parse(execFileSync(process.execPath,[require.resolve('../scripts/cli.cjs'),'self'],{input:rows.join('\n')}));
  assert.equal(r.source,'self');
  assert.match(r.warnings[0],/同一上下文/);
  assert.deepEqual(r.top,require('../scripts/engine').summary(rows).top);
  assert.equal(r.ranking.length,84);assert.ok(!r.rows);
});
