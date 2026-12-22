"""Build the self-contained web apps and the portable Numprint skill."""
from pathlib import Path
import hashlib
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
DIST.mkdir(exist_ok=True)
subprocess.run(['node','tools/pack.cjs',str(DIST/'Numprint.html')],cwd=ROOT,check=True)
desk = subprocess.check_output(['node','scripts/detect.cjs','desk','--out',str(DIST)],cwd=ROOT,text=True)
path = Path(desk.split('HTML_DESK=',1)[1].strip())
path.replace(DIST/'Numprint-Desk.html')

# Only local detection and reporting go into the portable skill.
members = [Path('SKILL.md'),Path('agents/openai.yaml')]
members += [Path('data')/f for f in (
    'NOTICE-Dubias.txt','challenges.json','desk.html','example.jsonl','example-meta.json',
    'meta.json','prompts.json','report.html','shared_detector.bin')]
members += [Path('scripts')/f for f in (
    'desk.cjs','desk.py','detect.cjs','detect.py','dubias.js','engine.js',
    'present.cjs','present.py','rounds.cjs','rounds.py')]
members += [p.relative_to(ROOT) for p in (ROOT/'scripts/dubias_py').glob('*.py')]
with zipfile.ZipFile(DIST/'numprint.zip','w',compression=zipfile.ZIP_DEFLATED,compresslevel=8) as z:
    for f in sorted(members):
        z.write(ROOT/f,'numprint/'+f.as_posix())
with zipfile.ZipFile(DIST/'numprint.zip') as z:
    assert z.testzip() is None
with (DIST/'SHA256SUMS.txt').open('w',encoding='utf8',newline='\n') as sums:
    for name in ('numprint.zip','Numprint-Desk.html','Numprint.html'):
        digest = hashlib.sha256((DIST/name).read_bytes()).hexdigest()
        sums.write(f'{digest}  {name}\n')
        print(name,(DIST/name).stat().st_size)
