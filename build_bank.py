import os
R=os.path.dirname(os.path.abspath(__file__))
import json,re,sys,random
C=[];ids=set()
for f in ['h','p','g','e']:
    for ln,l in enumerate(open(f'{R}/bank/{f}.txt',encoding='utf-8'),1):
        l=l.rstrip('\n')
        if not l.strip(): continue
        if l[0]=='#':
            n,t,s=l[1:].split('|'); C.append(dict(n=int(n),t=t,s=s,q=[])); continue
        parts=[x.strip() for x in l.split('|')]
        k,pg=parts[0].split(' '); ch=C[-1]
        q=dict(id=f"{ch['n']}-{len(ch['q'])+1}",p=int(pg),q=parts[1])
        if k=='M':
            assert len(parts)==6,(f,ln,l); assert len(set(parts[2:]))==4,(f,ln)
            o=parts[2:]; r=random.Random(q['id']); corr=o[0]; r.shuffle(o)
            q.update(m=1,k='mcq',o=o,c=o.index(corr))
        else:
            assert len(parts)==3,(f,ln,l); m=int(k); q['m']=m
            if m==1: q['a']=[x.strip() for x in parts[2].split(' / ')]
            else:
                q['pts']=[x.strip() for x in parts[2].split(';') if x.strip()]
                need={2:4,3:6,4:8,5:5}[m]
                if len(q['pts'])<need: print('few',q['id'],m,len(q['pts']),q['q'][:60])
        ch['q'].append(q)
book=dict(id='ka10ss1',title='Social Science - Class 10, Part 1',sub='Karnataka SSLC, English medium',builtin=True,
 pattern=[dict(k='mcq',m=1,n=8,label='Choose the correct answer'),dict(m=1,n=8,label='Answer in one sentence'),dict(m=2,n=8,label='Two to four sentences or points'),dict(m=3,n=9,label='About six sentences or points'),dict(m=4,n=4,label='About eight sentences or points'),dict(m=5,n=1,label='Five points')],
 chapters=C)
open(R+'/assets/bank.js','w',encoding='utf-8').write('window.BANK='+json.dumps(book,ensure_ascii=False,separators=(',',':'))+';')
from collections import Counter
cn=Counter(); 
for c in C:
    x=Counter((q.get('k') or str(q['m'])) for q in c['q']); cn+=x; print(c['n'],c['t'][:40],len(c['q']),dict(x))
print(sum(cn.values()),cn)
