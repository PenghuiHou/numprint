#!/usr/bin/env python3
"""Offline Numprint. Use bundled JS via Node, or the offline Python/NumPy implementation."""
import json
import math
import shutil
import subprocess
import sys
sys.dont_write_bytecode = True
from present import present
from rounds import check, plan
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / 'data'


def read_data(name):
    return json.loads((DATA / name).read_text(encoding='utf-8'))


def setup():
    try:
        from dubias_py._analysis import Scorer
        from dubias_py._codec import decode_detector
    except ImportError as e:
        raise ValueError('需要 Node.js 18+ 或 Python 3.10+ 和 NumPy，也可以使用离线网页版。') from e
    meta=read_data('meta.json')
    art=decode_detector((DATA/'shared_detector.bin').read_bytes())
    scorer=Scorer(meta,art)
    if (art['source_reference_sha256']!=meta['reference_sha256'] or
            list(art['model_ids'])!=[m['id'] for m in meta['models']] or
            art['rerank_version']!=2 or not scorer.calibration or len(meta['models'])!=84):
        raise ValueError('Dubias 参数与参考库不匹配。')
    return scorer


def report(texts,mode,counts,out,report_only=False):
    if not 1<=len(texts)<=3 or (mode=='self' and len(texts)!=3):
        raise ValueError('自测需要三组回答，文件分析支持一至三组。')
    if counts and len(counts)!=len(texts):
        raise ValueError('题量与回答数不匹配。')
    scorer=setup()
    from dubias_py._features import parse_numbers
    inputs,rows,notes=[],[],[]
    for i,text in enumerate(texts):
        if len(text)>50000:
            raise ValueError('单组输入过长。')
        nums=parse_numbers(text)
        n=counts[i] if counts else len(nums)
        if not 80<=n<=5000 or len(nums)<max(80,math.ceil(n*.55)):
            raise ValueError(f'第 {i+1} 组有效数字不足或题量无效。')
        rows.append(nums[:n])
        inputs.append(dict(text=text,expected_count=n))
    check(rows)
    result=scorer.score(inputs,False)
    if not result['results']:
        raise ValueError('数字变化规律与参考样本不符，无法排名。')
    scores=[(row['model'],row['probability']) for row in result['results']]
    singles=[(scorer.score([x],False)['prediction'] or '无法单独排名',len(row)) for x,row in zip(inputs,rows)]
    ignored=sum(d['raw_out_of_range_count'] for d in result['diagnostics'])
    if ignored:
        notes.append(f'检测到 {ignored} 个越界数字')
    if any(d['parsed_numbers']>x['expected_count'] for d,x in zip(result['diagnostics'],inputs)):
        notes.append('超出原题数量的部分已截去')
    if not counts:
        notes.append('未提供原题数量，按实际有效长度评分')
    return present(scores,singles,mode,notes,out,report_only=report_only)


def main():
    mode=sys.argv[1] if len(sys.argv)>1 else 'self'
    if mode=='desk':
        from desk import desk
        if len(sys.argv)!=4 or sys.argv[2]!='--out' or not sys.argv[3].strip() or sys.argv[3].startswith('--'):
            raise ValueError('检测台只接受 --out 保存目录，不读取样本。')
        print(desk(sys.argv[3]))
        return
    node=shutil.which('node')
    if node and mode!='prompts' and '--python' not in sys.argv[2:]:
        version=subprocess.check_output([node,'--version']).decode().strip()
        if int(version.lstrip('v').split('.')[0])>=18:
            sys.exit(subprocess.call([node,str(Path(__file__).with_suffix('.cjs')),*sys.argv[1:]]))
    if mode=='check':
        setup()
        if len(plan(1))!=3:
            raise ValueError('题库不完整。')
        print('Numprint v3.2 · CHECK OK · Dubias 1768216 · Python / NumPy · 84 个标签 · 未采样，未识别模型。')
        return
    if mode=='prompts':
        arg=sys.argv[2] if len(sys.argv)>2 else None
        batch=plan(classic=True) if arg=='classic' else plan(int(arg) if arg is not None else None)
        print(json.dumps(batch,ensure_ascii=False,indent=2))
        return
    args=sys.argv[2:]
    if '--python' in args:
        args.remove('--python')
    report_only='--report-only' in args
    if report_only:
        args.remove('--report-only')
    counts=[]
    if '--seed' in args:
        if mode!='self' or '--counts' in args:
            raise ValueError('--seed 只适用于自测，不能与 --counts 同用。')
        pos=args.index('--seed')
        if pos+1>=len(args):
            raise ValueError('缺少题号。')
        counts=[q['count'] for q in plan(int(args[pos+1]))]
        del args[pos:pos+2]
    if '--counts' in args:
        pos=args.index('--counts')
        counts=[int(x) for x in args[pos+1].split(',')]
        del args[pos:pos+2]
    out=None
    if '--out' in args:
        pos=args.index('--out')
        if pos+1>=len(args) or not args[pos+1].strip() or args[pos+1].startswith('--'):
            raise ValueError('请在 --out 后指定输出目录。')
        out=args[pos+1]
        del args[pos:pos+2]
    if report_only and not out:
        raise ValueError('仅报告模式需要 --out 保存目录。')
    if any(x.startswith('--') for x in args):
        raise ValueError('存在重复或无效参数。')
    if mode not in ('self','files','demo'):
        raise ValueError('支持 desk、check、prompts、self、files 或 demo。')
    if mode=='demo':
        if args or counts:
            raise ValueError('演示模式不接受外部样本。')
        counts=[q['count'] for q in plan(read_data('example-meta.json')['seed'])]
        texts=(DATA/'example.jsonl').read_text(encoding='utf8').splitlines()
    elif args:
        texts = [Path(p).read_text(encoding='utf-8-sig') for p in args]
    elif sys.stdin.isatty():
        raise ValueError('请传入三行数字数组或提供回答文件。')
    else:
        texts = [s for s in sys.stdin.buffer.read().decode('utf-8-sig').splitlines() if s.strip()]
    print(report(texts,mode,counts,out,report_only))


if __name__=='__main__':
    for stream in (sys.stdout,sys.stderr):
        if hasattr(stream,'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    try:
        main()
    except (OSError, ValueError, KeyError, IndexError) as error:
        print('Numprint 检测失败。'+str(error),file=sys.stderr)
        sys.exit(1)
