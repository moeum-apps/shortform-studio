// 모든 문장 TTS (캐시). node tts.js
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process');
const ENV={...process.env};if(fs.existsSync('/root/.ccr/ca-bundle.crt'))ENV.SSL_CERT_FILE='/root/.ccr/ca-bundle.crt';
const c=JSON.parse(fs.readFileSync('content.json'));fs.mkdirSync('audio',{recursive:true});
const lines=[...c.intro,...c.outro].map(b=>b.text);
for(const ch of c.chapters){lines.push(ch.lead,ch.hook,...ch.beats.map(b=>b.text));}
const durs=fs.existsSync('audio/durs.json')?JSON.parse(fs.readFileSync('audio/durs.json')):{};
const h=t=>crypto.createHash('md5').update(c.voice+c.rate+t).digest('hex').slice(0,12);
let tot=0;
for(const t of lines){const k=h(t),f=`audio/${k}.mp3`;
 if(!fs.existsSync(f)){try{const a=['--voice',c.voice,'--rate',c.rate,'--text',t,'--write-media',f];if(process.env.HTTPS_PROXY)a.push('--proxy',process.env.HTTPS_PROXY);
  for(let i=0;;i++){try{execFileSync('edge-tts',a,{env:ENV,stdio:'pipe'});break;}catch(e){try{fs.unlinkSync(f)}catch{};if(i>=5)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,3000*(i+1));}}}catch(e){throw e}}
 if(!durs[k])durs[k]=parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',f]));
 tot+=durs[k];}
fs.writeFileSync('audio/durs.json',JSON.stringify(durs));
console.log('lines',lines.length,'speech total',tot.toFixed(1),'s');
