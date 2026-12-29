global.window=undefined;
const E=require('../assets/engine.js');const fs=require('fs');
const B=JSON.parse(fs.readFileSync(__dirname+'/../assets/bank.js','utf8').replace('window.BANK=','').replace(/;$/,''));
const Q=[];B.chapters.forEach(c=>c.q.forEach(q=>Q.push(q)));const F=s=>Q.find(q=>q.q.startsWith(s))||(()=>{throw s})();
// 1. the model answer itself must earn full marks
let bad=0;for(const q of Q){const t=q.k=='mcq'?q.o[q.c]:q.a?q.a[0]:q.pts.join('. ');const r=E.grade(q,t);if(r.marks!==q.m){bad++;console.log('MODEL FAIL',q.id,q.q,'|',t.slice(0,80),r.marks)}
 if(q.a)q.a.forEach(a=>{if(E.grade(q,a).marks!==q.m)console.log('ALT FAIL',q.id,a)});
 if(q.k=='mcq')q.o.forEach((o,i)=>{const p=E.pickOption(q,o);if(p!==i){bad++;console.log('OPT',q.id,o,p)};'ABCD'.split('').forEach((l,k)=>{if(E.pickOption(q,'option '+l)!==k)console.log('LET',q.id)})})}
// 2. repeating the question, or another question's answer, must not earn marks
let echo=0,cross=0,n=0,cx=[];for(const q of Q){if(q.k=='mcq')continue;const r=E.grade(q,q.q);if(r.marks>0){echo++;console.log('ECHO',q.id,q.q,'|',(q.a||q.pts)[0],r.marks)}
 }
const T=Q.filter(q=>q.pts);for(let i=0;i<T.length;i++)for(const d of [7,31,77]){const q=T[i],o=T[(i+d)%T.length];n++;const r=E.grade(q,o.pts.join('. '));cross+=r.marks/q.m;if(r.marks/q.m>=.5)cx.push(q.q.slice(0,50)+' <= '+o.q.slice(0,50)+' '+r.marks+'/'+q.m)}
const O=Q.filter(q=>q.a);let c1=0,n1=0;for(let i=0;i<O.length;i++)for(const d of [5,23,60]){n1++;const r=E.grade(O[i],O[(i+d)%O.length].a[0]);if(r.marks){c1++;cx.push('1m '+O[i].q.slice(0,50)+' ['+O[i].a[0]+'] <= '+O[(i+d)%O.length].a[0])}}
console.log({total:Q.length,bad,echo,crossAvg:(cross/n).toFixed(3),oneMarkFalse:c1+'/'+n1});console.log(cx.slice(0,25).join('\n'));
// 3. realistic spoken answers with speech errors
const S=[
['Who introduced Dual','robert clive',1],['Who was the Nawab of Bengal','siraj ud daula',1],['Who was the Nawab of Bengal','mir jaffar',0],['On which kingdom did the Dutch','travan core',1],['Who founded the Satya','jyothi ba phule',1],['Who founded the Satya','swami vivekananda',0],
['What is unemployment','it means people not getting a job even though they are able and interested to work',1],['What is soil erosion?|','the top soil is carried away by wind and water',1],
['Which two seas','red sea and mediterranean sea',1],['Which two seas','red sea and arabian sea',0],['What is Diwani right','the power to collect land tax',1],['Which is the first city','x',0],
['What is irrigation','supplying water to crops through canals and wells',1],['Why did the Bedas','because the british told them to give up their guns',1],['What is the term of office of UPSC','6 years or 65 years of age',1],
['What were the teachings of the Brahmo','they were against idol worship they believed in one god they were against sati and child marriage they supported english education and modern science',[2,3]],
['What were the teachings of the Brahmo','they supported idol worship and polytheism and they encouraged sati',[0,.5]],
['What are the reasons for soil erosion','cutting down of trees over grazing by animals and too much irrigation',[1,2]],
['Explain how Marthanda','marthanda verma ruled from 1729 to 1758 he moved his capital to thiruvananthapuram he made the nearby areas oppose the dutch the dutch attacked travancore with help of kochi and kayamkulam but marthanda varma defeated them and he captured kottarakara and in 1741 the dutch lost heavily',[2.5,4]],
['What is the importance of forests','forests give us fresh air and food they bring rain they stop soil erosion animals and birds live there we get medicine from plants it gives jobs',[2.5,3]],
['What are the functions of a bank','bank takes deposits from people and gives loans it transfers money from one place to another it provides lockers and it exchanges foreign money',[2,3]],
['What are the functions of a bank','i do not know the answer',[0,0]],
['Explain the rights given by John','right to safety right to choose right to be heard',[1.5,1.5]],
['How was Junagadh','the king of juna gad wanted to join pakistan but the people were against it so the king ran away and then india sent the army and it was merged with india',[1.5,2]],
['What are the effects of unemployment','it leads to poverty and crime and corruption and bad health',[1.5,2]],
];
for(const [s,a,w] of S){let q;try{q=F(s.replace('|',''))}catch(e){continue}const r=E.grade(q,a);const ok=Array.isArray(w)?r.marks>=w[0]&&r.marks<=w[1]:r.marks===w;console.log(ok?'ok  ':'BAD ',q.q.slice(0,48),'=>',r.marks+'/'+q.m,'|',a.slice(0,60))}
