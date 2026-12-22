"""Numprint static HTML and chat report. Only aggregate data enters the template."""
import html
import re
import tempfile
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / 'data' / 'report.html'


def pct(p):
    if p is None: return "—"
    return '不足 0.01%' if p < .0001 else '超过 99.99%' if p > .9999 else f'{p*100:.2f}%'


def present(scores, rounds, mode, notes, out=None, lite=False, report_only=False):
    if report_only and not out:
        raise ValueError('仅报告模式需要 --out 保存目录。')
    top = scores[:3]
    name, p = top[0]
    nxt, p2 = top[1]
    partial=p is None
    if partial: p=p2=0
    gap = (p-p2)*100
    n = len(rounds)
    votes = sum(row[0] == name for row in rounds)
    other = "—" if partial else pct(sum(v for _,v in scores[3:]))
    rest = len(scores)-3
    source = {'self':'同一对话自测', 'files':'已有样本', 'demo':'演示 · 未测当前助手', 'api':'API 检测'}[mode]
    source=('Numprint 轻量版 · ' if lite else 'Dubias 1768216 · ')+source
    status = '初步结果' if partial else '难以区分' if gap<10 else '结果分散' if p<.5 else '初步结果' if n<3 else '已完成'
    headline = f'{name} 与 {nxt} 难以区分' if not partial and gap<10 else f'最接近 {name}'
    shown_gap = round(100*p,2)-round(100*p2,2)
    lead = ('前两名相差不足 0.01 个百分点' if shown_gap<.005 else f'前两名相差约 {shown_gap:.2f} 个百分点')
    if partial: lead='样本不足三组，暂不提供概率'
    if n>1:
        lead += f' · {n} 组均将 {name} 排在第一' if votes==n else f' · {votes}/{n} 组将 {name} 排在第一'
    how = '综合排名先将各组特征等权平均，再与参考库比对。每组第一名的票数仅供参考。' if n>1 else '只分析了 1 组，建议另开对话再测 2 组。'
    if not lite and n>1: how='完整三组会对初排前四名再次比较。单组结果只给排名，不估计概率。'
    caution = '同一对话的样本可能互相影响。' if mode=='self' else ''
    if mode=='demo':
        notes.append('演示回答已收录于参考库，原标签为 muse-ember-1.1，分数仅供预览')
    if n==3 and not votes:
        notes.append('综合第一名没有获得任何一组的单独首选，建议用独立对话复核')
        status='逐组首选不一致'
    warning = '。'.join(notes)+('。' if notes else '')
    lines = [f'### Numprint · {source}（{len(scores)} 个候选）','',
             f'**{headline}**','',lead+'。','',
             '| 排名 | 候选模型 | 库内概率 |','|---:|:---|---:|']
    ranks = []
    for i,(model,v) in enumerate(top,1):
        label = f'**{model}**' if i==1 else model
        lines.append(f'| {i} | {label} | {pct(v)} |')
        cls = ' first' if i==1 else ''
        ranks.append(f'<div class="rank{cls}"><div class="bar"><span>0{i}</span><strong>{html.escape(model)}</strong><b>{pct(v)}</b></div><div class="track"><div style="width:{(v or 0)*100:.4f}%"></div></div></div>')
    lines.extend([f'| — | 其余 {rest} 个候选合计 | {other} |',''])
    if warning:
        lines.extend([warning,''])
    lines.append('**原理**　'+('对比选数频率、尾数和相邻数字的跳幅。' if lite else '比较数字的频率、位置和顺序，三组齐全时对前四名重排。')+'库内概率无法确认真实型号。'+caution)
    if out is not None:
        fields = {k:html.escape(str(v)) for k,v in dict(source=source,size=len(scores),status=status,
                    headline=headline,lead=lead,rest=rest,other=other,notes=warning,how=how,caution=caution).items()}
        fields['ranks']=''.join(ranks)
        fields['all']=''.join(f'<tr class="candidate"><td>{i:02d}</td><td>{html.escape(model)}</td><td>{pct(v)}</td></tr>' for i,(model,v) in enumerate(scores,1))
        fields['tone']='' if status=='已完成' else 'warn'
        fields['rounds']=''.join(f'<tr><td>第 {i} 组</td><td>{html.escape(m)}</td><td>{v} 个</td></tr>' for i,(m,v) in enumerate(rounds,1))
        try:
            page=re.sub(r'\{\{(\w+)\}\}',lambda t:fields[t.group(1)],TEMPLATE.read_text(encoding='utf8'))
            folder=Path(out).resolve()
            folder.mkdir(exist_ok=True,parents=True)
            with tempfile.NamedTemporaryFile('w',encoding='utf8',dir=folder,prefix='Numprint-'+mode+'-',suffix='.html',delete=False) as file:
                file.write(page)
            if Path(file.name).read_text(encoding='utf8')!=page:
                raise OSError('写入校验失败')
            if report_only:
                return 'HTML_REPORT='+file.name
            lines.extend(['', 'HTML_REPORT='+file.name])
        except OSError as exc:
            if report_only:
                raise ValueError('已完成评分，报告未能写入或核验，请检查输出目录。') from exc
            lines.extend(['','报告未能写入或核验，请检查输出目录及写入权限。'])
    if not out and mode=='self':
        lines.extend(['','本轮仅输出文字，未保存 HTML 报告。'])
    return '\n'.join(lines)
