const {chromium}=require('/opt/node-tools/node_modules/playwright'),{spawn}=require('child_process'),fs=require('fs'),D=__dirname,only=process.argv[2]?.split(','),still=process.argv[3]==='still';
(async()=>{const b=await chromium.launch();const jobs=(only??['attack','idle','death','guard','hurt']).slice();
const work=async()=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.setContent('<body></body>');await p.addScriptTag({path:D+'/out.js'});await p.waitForFunction('window.ok');
for(let n;n=jobs.shift();){const len=await p.evaluate(n=>info[n],n),t0=Date.now(),pick=await p.evaluate(n=>load(n),n),L=Date.now()-t0;const grab=async(t,s)=>Buffer.from((await p.evaluate(a=>frame(...a),[t,s])).split(',')[1],'base64');
 if(still){for(let i=0;i<4;i++)fs.writeFileSync(`${D}/f/${n}${i}.jpg`,await grab(len*(i+.7)/4.6,''));}
 else{const idle=n==='idle',N=Math.round(len*120),F=[],step=2;for(let i=0;i<=N;i+=idle?step:1)F.push(await grab(i/120,'')) ;const S=[];if(!idle)for(let i=0;i<=N;i+=1)S.push(F[i]);
  const T0=3*(Math.ceil(F.length/2)+24)/60,vf=idle?'format=yuv420p':`drawtext=fontfile=/usr/share/fonts/truetype/fonts-japanese-gothic.ttf:text=ゆっくり再生:fontsize=30:fontcolor=0x9fd0ff:x=w-tw-20:y=16:enable=gte(t\\,${T0}),format=yuv420p`;
  const ff=spawn('ffmpeg',`-v error -y -f image2pipe -c:v mjpeg -r 60 -i - -vf ${vf} -crf 20 -preset veryfast -movflags +faststart ${D}/cmp_${n}.mp4`.split(' '),{stdio:['pipe','inherit','inherit']});
  const put=x=>new Promise(r=>ff.stdin.write(x,r));const hold=async x=>{for(let i=0;i<24;i++)await put(x)};
  for(let r=0;r<3;r++){for(let i=0;i<F.length-(idle?1:0);i+=idle?1:2)await put(F[i]);if(!idle)await hold(F[F.length-1]);}
  for(const x of S)await put(x);if(!idle)await hold(F[F.length-1]);ff.stdin.end();await new Promise(r=>ff.on('close',r));}
 console.log(n,'準備',L,'ms 全体',Date.now()-t0,'ms ずれ',JSON.stringify(await p.evaluate(()=>stat())),JSON.stringify(pick));}};
await Promise.all([work(),work(),work()]);await b.close()})();
