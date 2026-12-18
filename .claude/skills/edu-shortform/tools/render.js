// node render.js long out.mp4        (가로 롱폼)
// node render.js short c1 out.mp4    (세로 숏폼, 챕터 하나) - 추후
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),crypto=require('crypto');const {spawn,execFileSync}=require('child_process');const {pathToFileURL}=require('url');
const FPS=30,PAD=0.8,CH_PRE=0.9,CH_POST=1.6,WORKERS=+(process.env.WORKERS||3);
const C=JSON.parse(fs.readFileSync('content.json'));const durs=JSON.parse(fs.readFileSync('audio/durs.json'));
const credits=fs.existsSync('credits.json')?JSON.parse(fs.readFileSync('credits.json')):{};
const h=t=>crypto.createHash('md5').update(C.voice+C.rate+t).digest('hex').slice(0,12);
const AC=['#E5482F','#2F8F83','#3B6FD8','#D98E04','#8E44AD','#0E9AA7','#C0392B','#2E7D32','#A0522D','#1F4E79'];
const [mode]=process.argv.slice(2);const out=process.argv[process.argv.length-1];
// 1) 타임라인
const items=[];const add=(b,ch,text)=>items.push({b,ch,text,mp3:`audio/${h(text)}.mp3`});
if(mode==='long'){
 C.intro.forEach(b=>add(b,-1,b.text));
 C.chapters.forEach((c,i)=>{add({v:'chap'},i,c.lead);c.beats.forEach(b=>add(b,i,b.text));});
 C.outro.forEach(b=>add(b,-1,b.text));
}
let t=0;for(const it of items){const sp=durs[h(it.text)];it.pre=it.b.v==='chap'?CH_PRE:0;it.dur=it.pre+sp+(it.b.v==='chap'?CH_POST:PAD);it.start=t;t+=it.dur;}
const TOTAL=t;console.log('items',items.length,'total',TOTAL.toFixed(1)+'s');
const work=path.resolve('_build');fs.mkdirSync(work,{recursive:true});
// 2) 오디오
if(!process.env.PREVIEW){
 const lst=[];items.forEach((it,i)=>{const w=`${work}/a${i}.wav`;
  execFileSync('ffmpeg',['-v','error','-y','-i',it.mp3,'-af',`adelay=${Math.round(it.pre*1000)}:all=1,apad=whole_dur=${it.dur}`,'-ar','44100','-ac','2',w]);lst.push(`file '${w}'`);});
 fs.writeFileSync(`${work}/a.txt`,lst.join('\n'));
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',`${work}/a.txt`,`${work}/voice.wav`]);
 // 챕터 타임스탬프
 const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
 const chs=['0:00 인트로'];items.forEach(it=>{if(it.b.v==='chap')chs.push(`${fmt(it.start)} ${String(it.ch+1).padStart(2,'0')}. ${C.chapters[it.ch].title}`);});
 const oi=items.findIndex(it=>it.ch===-1&&it.start>10);chs.push(`${fmt(items[oi].start)} 정리 & 퀴즈`);
 const cr=Object.values(credits).map(c=>`- ${c.title.replace('File:','')} / ${c.artist||'작자 미상'} / ${c.license} / ${c.page}`);
 fs.writeFileSync(out.replace(/\.mp4$/,'_description.txt'),`${C.title}\n\n[챕터]\n${chs.join('\n')}\n\n[사진 출처: Wikimedia Commons]\n${cr.join('\n')}\n`);
}
// 3) 페이지
const photo=k=>credits[k]&&fs.existsSync(`photos/${k}.jpg`)?{src:`photos/${k}.jpg`,cr:`사진: ${credits[k].artist||'작자 미상'} · ${credits[k].license} · Wikimedia Commons`}:null;
const P={};for(const it of items){for(const k of [it.b.key,it.b.left&&it.b.left.key,it.b.right&&it.b.right.key])if(k)P[k]=photo(k);}
const S=items.map(it=>({start:it.start,dur:it.dur,b:it.b,ch:it.ch,text:it.text,title:it.ch>=0?C.chapters[it.ch].title:C.title}));
const html=`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(path.join(__dirname,'long.css')).href}"></head><body>
<div id="top"><div class="t"></div><div class="segs">${C.chapters.map(()=>'<i></i>').join('')}</div></div>
<div id="stage"></div><div id="sub"><span></span></div><div class="credit" id="cr"></div>
<script>
const S=${JSON.stringify(S)},P=${JSON.stringify(P)},AC=${JSON.stringify(AC)},NCH=${C.chapters.length};
const hl=s=>s.replace(/\\*(.+?)\\*/g,'<span class="hl">$1</span>');
const ease=x=>1-Math.pow(1-Math.min(Math.max(x,0),1),3);
const img=k=>P[k]?'<img src="'+P[k].src+'">':'<div class="fallback"></div>';
const C={
 chap:(b,s)=>'<div class="chap"><p class="q" data-in="0">Q'+String(s.ch+1).padStart(2,"0")+'</p><h1 data-in="0.05">'+s.title+'</h1><div class="bar" data-grow="w" data-to="30" data-at="0.15"></div></div>',
 big:b=>'<p class="kicker" data-in="0">'+b.kicker+'</p><h1 class="big" data-in="0.06">'+hl(b.big)+'</h1>',
 list:b=>'<p class="kicker" data-in="0">'+b.kicker+'</p><ol class="list">'+b.items.map((x,i)=>'<li data-in="'+(0.04+i*0.05).toFixed(2)+'"><em>'+(i+1)+'</em>'+x+'</li>').join('')+'</ol>',
 bars:b=>'<p class="kicker" data-in="0">'+b.kicker+'</p><div class="bars">'+b.rows.map((r,i)=>'<div class="row" data-in="'+(0.08+i*0.2)+'"><span>'+r[0]+'</span><div class="bar" data-grow="w" data-to="'+(r[1]/b.max*75)+'" data-at="'+(0.1+i*0.2)+'"></div><strong>'+r[2]+'</strong></div>').join('')+'</div>',
 stat:b=>'<p class="kicker" data-in="0">'+b.kicker+'</p><div class="stat'+(b.rows.length==1?' one':'')+'">'+b.rows.map((r,i)=>'<div class="row" data-in="'+(0.05+i*0.25)+'"><span>'+r[0]+'</span><b>'+(r[2]?'':'1 : ')+'<i data-count="'+r[1]+'" data-at="'+(0.07+i*0.25)+'" style="font-style:normal"></i>'+(r[2]?' '+r[2]:'')+'</b></div>').join('')+'</div>',
 cards:b=>'<p class="kicker" data-in="0">'+b.kicker+'</p><div class="cards">'+b.items.map((x,i)=>'<div class="card" data-in="'+(0.06+i*0.22).toFixed(2)+'"><em>'+String(i+1).padStart(2,"0")+'</em><h2>'+x[0]+'</h2><p>'+x[1]+'</p></div>').join('')+'</div>',
 photo:b=>'<div class="photo"><div class="kb" style="width:100%;height:100%">'+img(b.key)+'</div>'+(b.cap?'<div class="cap" data-in="0.1">'+b.cap+'</div>':'')+'</div>',
 vs:b=>'<div class="vs"><div class="half">'+img(b.left.key)+'<div class="cap" data-in="0.05">'+b.left.label+'</div></div><div class="half" data-in="0.2">'+img(b.right.key)+'<div class="cap">'+b.right.label+'</div></div><div class="mid" data-in="0.3">VS</div></div>',
 slope:b=>'<p class="kicker" data-in="0">동고서저 · 한반도 단면</p><div class="diagram"><svg viewBox="0 0 1640 640"><path d="M0 600 L0 520 L1150 140 L1330 110 L1460 380 L1560 600 Z" fill="#C9A77C" stroke="#1B1B1B" stroke-width="8" data-in="0.02"/><rect x="0" y="560" width="120" height="80" fill="#5BB4D6" data-in="0.02"/><rect x="1500" y="560" width="140" height="80" fill="#5BB4D6" data-in="0.02"/><text x="10" y="545" font-size="52" data-in="0.05">서해</text><text x="1500" y="545" font-size="52" data-in="0.05">동해</text><text x="1170" y="90" font-size="48" fill="var(--ac)" data-in="0.1">높은 산줄기</text><path d="M1100 170 L150 478" stroke="#3B6FD8" stroke-width="18" stroke-linecap="round" fill="none" data-draw="0.25"/><path d="M1360 160 L1470 420" stroke="#3B6FD8" stroke-width="12" stroke-linecap="round" fill="none" data-draw="0.55"/><text x="120" y="330" font-size="56" data-in="0.3">길고 완만 → 큰 강</text><text x="1240" y="560" font-size="44" data-in="0.6">짧고 급함</text></svg></div>',
 terrace:b=>'<p class="kicker" data-in="0">하안단구 · 강가의 계단</p><div class="diagram"><svg viewBox="0 0 1640 640"><path d="M0 120 L360 120 L360 300 L560 300 L560 460 L700 460 L740 560 L900 560 L940 460 L1080 460 L1080 300 L1280 300 L1280 120 L1640 120 L1640 640 L0 640Z" fill="#C9A77C" stroke="#1B1B1B" stroke-width="8"/><rect x="740" y="520" width="160" height="40" fill="#5BB4D6"/><g data-in="0.15"><circle cx="420" cy="290" r="9" fill="#888"/><circle cx="450" cy="292" r="7" fill="#888"/><circle cx="480" cy="290" r="9" fill="#888"/><circle cx="1130" cy="290" r="8" fill="#888"/><circle cx="1170" cy="292" r="9" fill="#888"/><text x="370" y="262" font-size="38" fill="var(--ac)">옛 강바닥 (둥근 자갈)</text></g><text x="1090" y="440" font-size="44" data-in="0.3">하안단구</text><text x="700" y="620" font-size="44" fill="#fff" data-in="0.05">현재의 강</text><path d="M860 330 L860 490" stroke="var(--ac)" stroke-width="10" marker-end="url(#ar)" data-draw="0.45"/><defs><marker id="ar" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="var(--ac)"/></marker></defs><text x="885" y="420" font-size="40" data-in="0.45">강이 파고듦</text></svg></div>'
};
let cur=-1;
window.setT=t=>{
 let i=S.findLastIndex(s=>t>=s.start);if(i<0)i=0;const s=S[i],sec=t-s.start,D=s.dur;let dyn=false;
 const stage=document.getElementById('stage');
 if(i!==cur){cur=i;const ac=s.ch>=0?AC[s.ch%AC.length]:AC[0];document.documentElement.style.setProperty('--ac',ac);
  stage.innerHTML=C[s.b.v](s.b,s);const ph=s.b.v==='photo'||s.b.v==='vs';document.body.classList.toggle('ph',ph);
  document.querySelector('#top .t').innerHTML=s.ch>=0?'<b>Q'+String(s.ch+1).padStart(2,'0')+'</b>'+s.title:'<b>한국의 강</b>'+s.title;
  document.querySelectorAll('#top .segs i').forEach((e,j)=>e.className=j===s.ch?'on':(j<s.ch||(s.ch<0&&i>5)?'done':''));
  document.querySelector('#sub span').textContent=s.text;
  const ks=[s.b.key,s.b.left&&s.b.left.key,s.b.right&&s.b.right.key].filter(k=>k&&P[k]).map(k=>P[k].cr);
  document.getElementById('cr').textContent=ks.join('  |  ');dyn=true;}
 const k=(a,len)=>{const v=(sec-a*D)/len;if(v>0&&v<1)dyn=true;return ease(v);};
 stage.querySelectorAll('[data-in]').forEach(e=>{const v=k(+e.dataset.in,0.5);e.style.opacity=v;if(e.tagName!=='g'&&e.tagName!=='path'&&e.tagName!=='rect'&&e.tagName!=='text')e.style.transform=e.closest('svg')?'':'translateY('+(1-v)*40+'px)';});
 stage.querySelectorAll('[data-grow]').forEach(e=>{e.style.width=k(+e.dataset.at,0.9)*e.dataset.to+'%';});
 stage.querySelectorAll('[data-count]').forEach(e=>{e.textContent=Math.round(k(+e.dataset.at,1.2)*e.dataset.count);});
 stage.querySelectorAll('[data-draw]').forEach(e=>{const L=e.getTotalLength();e.style.strokeDasharray=L;e.style.strokeDashoffset=L*(1-k(+e.dataset.draw,1.0));});
 stage.querySelectorAll('.kb img, .vs .half img').forEach(e=>{dyn=true;const p=sec/D;e.style.transform='scale('+(1.02+0.08*p)+') translateX('+(-1.5*p)+'%)';});
 return dyn;
};</script></body></html>`;
fs.writeFileSync('index.html',html);
// 4) 렌더
(async()=>{
 const b=await chromium.launch();
 if(process.env.PREVIEW){const pg=await b.newPage({viewport:{width:1920,height:1080}});await pg.goto(pathToFileURL(path.resolve('index.html')).href);await pg.evaluate(()=>document.fonts.ready);
  for(const x of process.env.PREVIEW.split(',')){const tt=x.startsWith('i')?S[+x.slice(1)].start+S[+x.slice(1)].dur*0.7:+x;await pg.evaluate(t=>setT(t),tt);await pg.waitForTimeout(150);await pg.screenshot({path:`_build/p_${x}.jpg`,type:'jpeg',quality:80});}
  await b.close();return;}
 const N=Math.ceil((+process.env.LIMIT||TOTAL)*FPS),per=Math.ceil(N/WORKERS);const t0=Date.now();
 await Promise.all([...Array(WORKERS)].map(async(_,w)=>{
  const pg=await b.newPage({viewport:{width:1920,height:1080}});await pg.goto(pathToFileURL(path.resolve('index.html')).href);await pg.evaluate(()=>document.fonts.ready);
  const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',`${work}/v${w}.mp4`],{stdio:['pipe','inherit','inherit']});
  let last=null,lastI=-1;
  for(let f=w*per;f<Math.min(N,(w+1)*per);f++){const tt=f/FPS;const i=S.findLastIndex(s=>tt>=s.start);
   const dyn=await pg.evaluate(t=>setT(t),tt);
   if(dyn||!last||i!==lastI){if(lastI!==i)await pg.evaluate(()=>Promise.all([...document.images].map(im=>im.decode().catch(()=>{}))));last=await pg.screenshot({type:'jpeg',quality:90});lastI=i;}
   if(!ff.stdin.write(last))await new Promise(r=>ff.stdin.once('drain',r));
   if(w===0&&(f-w*per)%900===0)console.log(`w0 ${f-w*per}/${per} ${((Date.now()-t0)/1000).toFixed(0)}s`);}
  ff.stdin.end();await new Promise(r=>ff.on('close',r));}));
 await b.close();
 fs.writeFileSync(`${work}/v.txt`,[...Array(WORKERS)].map((_,w)=>`file '${work}/v${w}.mp4'`).join('\n'));
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',`${work}/v.txt`,'-i',`${work}/voice.wav`,'-c:v','copy','-c:a','aac','-b:a','160k','-shortest',out]);
 console.log('done',out,TOTAL.toFixed(1)+'s',((Date.now()-t0)/60000).toFixed(1)+'min');
})();
