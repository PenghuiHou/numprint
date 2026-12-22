"""Build the standalone, empty Numprint analyzer with just the standard library."""
from pathlib import Path
import base64
import json
import tempfile


def desk(out):
    if not out:
        raise ValueError('请用 --out 指定检测台的保存目录。')
    base=Path(__file__).resolve().parent.parent
    def read(p):
        return (base/p).read_text(encoding='utf8')
    def tag(s):
        return '<script>'+s.replace('</script','<\\/script')+'</script>'
    data={('classic' if k=='prompts' else k): json.loads(read('data/'+k+'.json'))
          for k in ('meta','challenges','prompts')}
    data['binary']=base64.b64encode((base/'data/shared_detector.bin').read_bytes()).decode('ascii')
    bundle=[tag('const NumprintData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';')]
    bundle.extend(tag(read('scripts/'+f)) for f in ('rounds.cjs','dubias.js','engine.js'))
    bundle.append('<!-- '+read('data/NOTICE-Dubias.txt')+' -->')
    page=read('data/desk.html').replace('<!-- OFFLINE_BUNDLE -->','\n'.join(bundle))
    folder=Path(out).resolve()
    folder.mkdir(exist_ok=True,parents=True)
    with tempfile.NamedTemporaryFile('w',encoding='utf8',dir=folder,prefix='Numprint-Desk-',suffix='.html',delete=False) as file:
        file.write(page)
    return 'Numprint v3.2 · 空白检测台已生成，未采样、未评分。\nHTML_DESK='+file.name
