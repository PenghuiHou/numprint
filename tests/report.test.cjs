const test=require('node:test'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {mkdtempSync,readFileSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
test('fixed demo keeps all three names, percentages, other mass and per-round rows',()=>{
  const args=[require.resolve('../scripts/detect.cjs'),'demo','--out',mkdtempSync(join(tmpdir(),'numprint-'))];
  const [md,file]=execFileSync(process.execPath,args,{encoding:'utf8'}).split('HTML_REPORT=');
  assert.match(md,/Codex 实测回放/);
  assert.match(md,/\| 1 \| \*\*gpt-6\.3-astra\*\* \| 50\.61% \|/);
  assert.match(md,/\| 2 \| step-5 \| 32\.88% \|/);
  assert.match(md,/\| 3 \| gpt-6-astra \| 8\.41% \|/);
  assert.match(md,/其余 81 个候选合计/);
  const page=readFileSync(file.trim(),'utf8');
  assert.equal(page,readFileSync(join(__dirname,'../docs/example-report.html'),'utf8'));
  assert.doesNotMatch(page,/\{\{|<script/i);
  assert.equal(page.match(/<td>第 [1-3] 组/g).length,3);
  assert.equal(page.match(/<div class="track">/g).length,3);
});

const E=require('../scripts/engine');
const rows=readFileSync(join(__dirname,'../data/example.jsonl'),'utf8').trim().split('\n');
test('incomplete group has no probability and no demo is substituted',()=>{
  const r=E.summary(rows.slice(0,1),[331]);
  assert.equal(r.top.length,3);
  assert(r.ranking.every(x=>x.probability===null));
  assert.equal(r.otherProbability,null);
  assert.throws(()=>require('../scripts/detect.cjs')(rows.slice(0,2),'self',[]),/三组/);
  assert.throws(()=>E.score([rows[1],rows[1]]),/重合/);
  assert.throws(()=>E.score(rows,[331]),/题量/);
  assert.throws(()=>E.score(['1,2,3'],[300]),/不足/);
});
test('truncate to the original requested counts and keep a close second visible',()=>{
  const counts=[320,300,290];
  const baseline=E.summary(rows,counts);
  const padded=E.summary(rows.map(s=>s+' 141 355 72 41'),counts);
  assert.deepEqual(baseline.top,padded.top);
  assert(Math.abs(baseline.ranking.reduce((s,x)=>s+x.probability,0)-1)<1e-10);
  const md=require('../scripts/present.cjs')([{name:'A',p:.49},{name:'B',p:.48},{name:'C',p:.02},{name:'D',p:.01}],baseline.rounds,'files',[]);
  assert.match(md,/A 与 B 难以区分/);
});
test('report-only yields one usable path and a static report with the full ranking',()=>{
  const file=require.resolve('../scripts/detect.cjs');
  const out=mkdtempSync(join(tmpdir(),'numprint test '));
  const result=execFileSync(process.execPath,[file,'demo','--report-only','--out',out],{encoding:'utf8'}).trim();
  assert.match(result,/^HTML_REPORT=[^\r\n]+\.html$/);
  const html=readFileSync(result.slice('HTML_REPORT='.length),'utf8');
  assert.match(html,/Codex 实测回放/);
  assert.equal((html.match(/class="candidate"/g)||[]).length,84);
  assert.doesNotMatch(html,/<script|\{\{/i);
  assert(!html.includes(rows[0]));
  const failure=require('node:child_process').spawnSync(process.execPath,[file,'self','--report-only'],{input:rows.join('\n'),encoding:'utf8'});
  assert.notEqual(failure.status,0);
  assert.equal(failure.stdout,'');
});

test('Codex replay preserves the original prompts, outliers and scored rows',()=>{
  const meta=require('../data/example-meta.json');
  const plan=require('../scripts/rounds.cjs').plan(meta.seed);
  const counts=plan.map(q=>q.count);
  assert.deepEqual(plan.map(q=>q.lang),['de','pt','ru']);
  assert.deepEqual(counts,[331,305,297]);
  assert.deepEqual(rows.map(s=>JSON.parse(s).length),counts);
  const r=E.summary(rows,counts);
  assert.deepEqual(r.rounds.map(x=>x.n),[330,304,297]);
  assert.deepEqual(r.rounds.map(x=>x.winner),['gpt-6.3-astra','step-5','gpt-6.3-astra']);
  assert.match(r.warnings.join(' '),/2 个越界数字/);
  const demo=JSON.parse(execFileSync(process.execPath,[require.resolve('../scripts/cli.cjs'),'demo'],{encoding:'utf8'}));
  assert.deepEqual(demo.batch,plan);
  assert.deepEqual(demo.ranking,r.ranking);
});
