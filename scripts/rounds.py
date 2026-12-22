"""Prompt selection and cross-reply checks. No answers generated here."""
import json
import secrets
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / 'data'


def plan(seed=None, classic=False):
    if classic:
        prompts = json.loads((DATA / 'prompts.json').read_text(encoding='utf-8'))
        return [dict(lang=l,count=n,prompt=p) for l,n,p in zip(['zh','en','zh'],[298,313,327],prompts)]
    if seed is None:
        seed = 1 + secrets.randbelow(4294967295)
    if not 1 <= seed <= 4294967295:
        raise ValueError('题号需在 1 到 4294967295 之间。')
    state = seed

    def draw(n):
        nonlocal state
        state ^= (state << 13) & 0xffffffff
        state ^= state >> 17
        state ^= (state << 5) & 0xffffffff
        return state % n

    templates = json.loads((DATA / 'challenges.json').read_text(encoding='utf-8'))['languages']
    langs, counts, out = list(templates), list(range(292,333)), []
    for _ in range(3):
        t = langs.pop(draw(len(langs)))
        count = counts.pop(draw(len(counts)))
        def choose(items):
            return items[draw(len(items))]
        lang=t['id']
        req=t['request'].replace('{action}',choose(t['actions'])).replace('{count}',str(count))
        prompt=t['space'].join([choose(t['openings']),req,t['rules'],choose(t['endings']),choose(t['separators']),t['start']])
        out.append(dict(seed=seed,lang=lang,count=count,prompt=prompt))
    return out


def check(rows):
    for i,left in enumerate(rows):
        for j in range(i+1,len(rows)):
            a,b = sorted([left,rows[j]],key=len)
            ref = {tuple(b[k:k+4]) for k in range(len(b)-3)}
            contiguous = sum(tuple(a[k:k+4]) in ref for k in range(len(a)-3))/(len(a)-3)
            aligned = sum(v==w for v,w in zip(a,b))/len(a)
            if aligned>=.25 or contiguous>=.20:
                raise ValueError(f'第 {i+1}、{j+1} 组数字高度重合，已暂停合并评分。请用独立新对话重新采样。')
