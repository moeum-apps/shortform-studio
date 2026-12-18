// node render.js script.json out.mp4
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const {spawn,execFileSync}=require('child_process');
const FPS=30,PAD=0.25;
(async()=>{
 const spec=JSON.parse(fs.readFileSync(process.argv[2]));const out=process.argv[3];
 const work=path.resolve('_build');fs.mkdirSync(work,{recursive:true});
 // 1) TTS
 const scenes=[];let t0=0;
 for(const [i,s] of spec.scenes.entries()){
  const mp3=path.join(work,`${i}.mp3`),wav=path.join(work,`${i}.wav`);
  const args=['--voice',spec.voice,'--rate',spec.rate||'+0%','--text',s.text,'--write-media',mp3];
  if(process.env.HTTPS_PROXY)args.push('--proxy',process.env.HTTPS_PROXY);
  execFileSync('edge-tts',args,{env:{...process.env,SSL_CERT_FILE:'/root/.ccr/ca-bundle.crt'}});
  const d=parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',mp3]))+PAD;
  execFileSync('ffmpeg',['-v','error','-y','-i',mp3,'-af',`apad=whole_dur=${d}`,'-ar','44100','-ac','2',wav]);
  scenes.push({...s,start:t0,dur:d,wav});t0+=d;console.log(`tts ${i+1}/${spec.scenes.length} ${d.toFixed(1)}s`);
 }
 fs.writeFileSync(path.join(work,'a.txt'),scenes.map(s=>`file '${s.wav}'`).join('\n'));
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',path.join(work,'a.txt'),path.join(work,'voice.wav')]);
 // 2) HTML
 const body=fs.readFileSync('scenes.html','utf8');
 const html=`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"></head><body>
<header><p>${spec.label}</p><h2>${spec.title}</h2></header>${body}<footer><span id="sub"></span></footer>
<script>
const S=${JSON.stringify(scenes.map(({id,start,dur,text})=>({id,start,dur,text})))};
const ease=x=>1-Math.pow(1-Math.min(Math.max(x,0),1),3);
window.setT=t=>{
 const s=S.findLast(s=>t>=s.start)||S[0];const p=(t-s.start)/s.dur, sec=t-s.start;
 for(const x of S){const el=document.getElementById(x.id);el.style.display=x===s?'flex':'none';}
 const root=document.getElementById(s.id);
 root.querySelectorAll('[data-in]').forEach(e=>{const k=ease((sec-(+e.dataset.in)*s.dur)/0.45);e.style.opacity=k;e.style.transform=e.tagName==='svg'?'':\`translateY(\${(1-k)*50}px)\`;});
 root.querySelectorAll('[data-grow]').forEach(e=>{const k=ease((sec-(+e.dataset.at)*s.dur)/0.9);const g=e.dataset.grow;
  if(g==='w')e.style.width=(k*e.dataset.to*0.62)+'%'; else if(g==='h')e.style.height=(k*e.dataset.to)+'%';
  else e.setAttribute('y',+e.dataset.from+k*(+e.dataset.toY-e.dataset.from));});
 root.querySelectorAll('[data-count]').forEach(e=>{const k=ease((sec-(+e.dataset.at)*s.dur)/1.0);e.textContent=Math.round(k*e.dataset.count);});
 document.getElementById('sub').textContent=s.text;
};</script></body></html>`;
 fs.writeFileSync('index.html',html);
 // 3) 프레임 렌더링
 const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
 await pg.goto('file://'+path.resolve('index.html'));await pg.evaluate(()=>document.fonts.ready);
 if(process.env.PREVIEW){for(const t of process.env.PREVIEW.split(',')){await pg.evaluate(t=>setT(t),+t);await pg.screenshot({path:`_build/p${t}.png`});}await b.close();return;}
 const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-i',path.join(work,'voice.wav'),
  '-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest',out],{stdio:['pipe','inherit','inherit']});
 const N=Math.ceil(t0*FPS);
 for(let f=0;f<N;f++){await pg.evaluate(t=>setT(t),f/FPS);const buf=await pg.screenshot({type:'jpeg',quality:92});
  if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));if(f%150===0)console.log(`frame ${f}/${N}`);}
 ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log('done',out,t0.toFixed(1)+'s');
})();
