// Make a standalone HTML file. No build dependencies.
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const data={};
for(const key of ['meta','prompts','challenges','digits']) data[key==='prompts'?'classic':key]=JSON.parse(read('data/'+key+'.json'));
data.demoMeta=JSON.parse(read('data/example-meta.json'));
data.demo=read('data/example.jsonl').trim().split(/\r?\n/);
data.binary=fs.readFileSync(path.resolve(__dirname,'../data/shared_detector.bin')).toString('base64');
fs.writeFileSync(path.resolve(__dirname,'../scripts/embedded.js'),'const NumprintData='+JSON.stringify(data)+';');
const page=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>'+read(src).replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace('</body>',()=>'<!-- Dubias\n'+read('NOTICE-Dubias.txt')+'-->\n</body>');
fs.writeFileSync(process.argv[2]||'../Numprint.html',page);
