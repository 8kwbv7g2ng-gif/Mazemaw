// マネキンを描く。体の組み立ては noa-attack と同じ考え方で、体を細くし、帽子・眼鏡・地図の束を足した
import * as T from "three"; import { IDEAS, SET, TRY, LAY, MOTIONS } from "./poses.mjs";
const D=Math.PI/180,V=(x,y,z)=>new T.Vector3(x,y,z),wood=c=>new T.MeshStandardMaterial({color:c,roughness:.62,side:T.DoubleSide});
// 地図の紙：道すじと印だけの簡単な絵
const paper=(()=>{const c=document.createElement("canvas");c.width=128;c.height=256;const x=c.getContext("2d");x.fillStyle="#e2cd9b";x.fillRect(0,0,128,256);x.strokeStyle="#a8895a";x.lineWidth=3;for(let i=0;i<7;i++){x.strokeRect(14+(i%2)*38,14+i*34,46+(i%3)*12,24);}x.strokeStyle="#b8402f";x.lineWidth=5;x.beginPath();x.moveTo(30,20);x.lineTo(90,70);x.lineTo(40,130);x.lineTo(96,190);x.lineTo(70,236);x.stroke();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;})();
const M={body:wood("#d9b98c"),R:wood("#d98a5a"),L:wood("#6f94b8"),joint:wood("#5b4636"),roll:wood("#dcc48c"),end:wood("#a8895a"),sheet:new T.MeshStandardMaterial({map:paper,roughness:.8,side:T.DoubleSide}),map:new T.MeshStandardMaterial({map:paper,roughness:.8,side:T.DoubleSide,emissive:"#ffffff",emissiveMap:paper,emissiveIntensity:.28}),hat:wood("#3a4468"),band:wood("#c79a4e"),feather:wood("#b8402f"),post:wood("#b9b2aa"),post2:wood("#938b83")};
const ball=(g,p,r,m)=>{const o=new T.Mesh(new T.SphereGeometry(r,20,14),m);o.position.copy(p);g.add(o);};
const limb=(g,a,b,r1,r2,m,cap=1)=>{const d=b.clone().sub(a),c=new T.Mesh(new T.CylinderGeometry(r2,r1,d.length(),20),m);c.position.copy(a).addScaledVector(d,.5);c.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(c);if(cap){ball(g,a,r1,m);ball(g,b,r2,m);}};
function ik(a,t,l1,l2,pole){const d=t.clone().sub(a);const L=Math.min(d.length(),(l1+l2)*.99);d.normalize();const c=(l1*l1+L*L-l2*l2)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-c*c)),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();return[a.clone().addScaledVector(d,c).addScaledVector(p,h),a.clone().addScaledVector(d,L)];}
// 巻いた地図1本（中心・向き・長さ）
const roll=(g,c,ax,len=.62,r=.042)=>{const a=c.clone().addScaledVector(ax,-len/2),b=c.clone().addScaledVector(ax,len/2);limb(g,a,b,r,r,M.roll,0);for(const e of[-1,1]){const p=c.clone().addScaledVector(ax,e*len/2);limb(g,p.clone().addScaledVector(ax,-.004),p.clone().addScaledVector(ax,.004),r*.62,r*.62,M.end,0);}};
// 帯状の紙。pts＝通り道、side＝幅の向き（無ければ、通り道に直角で少し手前へ傾ける）、f＝絵のどこまでが見えているか（1＝全部）
function strip(g,pts,w,side,f=1){const cv=new T.CatmullRomCurve3(pts),n=40,pos=[],uv=[],ix=[];for(let i=0;i<=n;i++){const p=cv.getPoint(i/n),t=cv.getTangent(i/n),s=side||V(-t.y,t.x,.55).normalize();for(const e of[-1,1]){const q=p.clone().addScaledVector(s,e*w/2);pos.push(q.x,q.y,q.z);uv.push(e*.5+.5,1-i/n*f);}if(i<n){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}}
  const b=new T.BufferGeometry();b.setAttribute("position",new T.Float32BufferAttribute(pos,3));b.setAttribute("uv",new T.Float32BufferAttribute(uv,2));b.setIndex(ix);b.computeVertexNormals();g.add(new T.Mesh(b,M.sheet));return cv.getPoint(1);}
function hat(fe){const h=new T.Group(),brim=new T.Mesh(new T.CylinderGeometry(.235,.25,.014,36),M.hat);h.add(brim);const cr=new T.Mesh(new T.CylinderGeometry(.095,.118,.13,28),M.hat);cr.position.y=.068;h.add(cr);const top=new T.Mesh(new T.SphereGeometry(.095,24,12),M.hat);top.scale.y=.35;top.position.y=.133;h.add(top);const bd=new T.Mesh(new T.CylinderGeometry(.121,.121,.024,28),M.band);bd.position.y=.022;h.add(bd);
  // 羽根：本人の右うしろへ流す（z＝顔の向き、x＝本人の左）
  const fq=(x,y,z,n)=>V(x,y+Math.sin(fe*D)*n,z*Math.cos(fe*D)),cv=new T.QuadraticBezierCurve3(V(-.10,.05,.02),fq(-.16,.20,-.10,.08),fq(-.16,.13,-.36,.36));for(let i=0;i<9;i++){const f=i/8,o=new T.Mesh(new T.SphereGeometry(1,14,10),M.feather);o.position.copy(cv.getPoint(f));const s=.026+.034*Math.sin(Math.PI*Math.min(1,f*.85+.12));o.scale.set(s*.5,s,s*1.1);h.add(o);}
  return h;}
function figure(P){
  const g=new T.Group(),p=P.p,hip=V(...P.hip),fr=a=>V(Math.sin(a*D),0,Math.cos(a*D)),rt=a=>V(-Math.cos(a*D),0,Math.sin(a*D));
  const pf=fr(P.yaw),pr=rt(P.yaw),up=V(0,Math.cos(P.lean*D),0).addScaledVector(pf,Math.sin(P.lean*D)).normalize(),r0=rt(P.cy),cr=r0.clone().addScaledVector(up,-r0.dot(up)).normalize();
  const chest=hip.clone().addScaledVector(up,.36),neck=hip.clone().addScaledVector(up,.54);
  const egg=(c,u,ri,s,m)=>{const o=new T.Mesh(new T.SphereGeometry(1,26,18),m);o.position.copy(c);o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ri,u,ri.clone().cross(u).normalize()));o.scale.set(...s);g.add(o);};
  egg(hip.clone().addScaledVector(up,.02),V(0,1,0),pr,[.145,.12,.115],M.body);ball(g,hip.clone().addScaledVector(up,.15),.098,M.joint);egg(chest,up,cr,[.18,.21,.125],M.body);limb(g,neck.clone().addScaledVector(up,-.03),neck.clone().addScaledVector(up,.07),.045,.042,M.joint);
  // コートの前の合わせ目・ボタン・えり・ベルトの金具。卵の形だけでは胸の向きが読めず、Muse が正面向きに描いたので足した
  const cf=up.clone().cross(cr).normalize(),skin=(v,h)=>chest.clone().addScaledVector(up,.212*Math.sin(v*D)).addScaledVector(cr,.182*Math.cos(v*D)*Math.sin(h*D)).addScaledVector(cf,.127*Math.cos(v*D)*Math.cos(h*D));
  for(let v=-50;v<20;v+=10)limb(g,skin(v,0),skin(v+10,0),.007,.007,M.hat);for(const v of[-40,-22,-4,14])ball(g,skin(v,0),.016,M.band);for(const s of[-1,1])for(let q=0;q<4;q++)limb(g,skin(20+q*11,s*q*11),skin(31+q*11,s*(q+1)*11),.011,.011,M.hat);
  ball(g,hip.clone().addScaledVector(pf,.118).add(V(0,.05,0)),.024,M.band);
  // 頭・眼鏡・帽子
  const hf=V(Math.sin(P.head[0]*D)*Math.cos(P.head[1]*D),-Math.sin(P.head[1]*D),Math.cos(P.head[0]*D)*Math.cos(P.head[1]*D)),ax=V(0,1,0).lerp(up,P.HT).normalize(),hu=ax.clone().addScaledVector(hf,-hf.dot(ax)).normalize(),hr=hu.clone().cross(hf).normalize(),hc=neck.clone().addScaledVector(up,.09).addScaledVector(ax,.08).addScaledVector(hf,.02);
  egg(hc,hu,hr.clone().negate(),[.088,.122,.1],M.body);const nose=new T.Mesh(new T.ConeGeometry(.016,.045,12),M.joint);nose.position.copy(hc).addScaledVector(hf,.106).addScaledVector(hu,-.008);nose.quaternion.setFromUnitVectors(V(0,1,0),hf);g.add(nose);
  const hm=new T.Matrix4().makeBasis(hr,hu,hf);for(const s of[-1,1]){const q=new T.Mesh(new T.TorusGeometry(.026,.005,8,24),M.joint);q.position.copy(hc).addScaledVector(hf,.1).addScaledVector(hr,s*.035).addScaledVector(hu,.022);q.quaternion.setFromRotationMatrix(hm);g.add(q);}
  const h=hat(P.FE),free=new T.Quaternion().setFromEuler(new T.Euler(P.HR[0]*D,(P.head[0]+P.HR[1])*D,P.HR[2]*D,"XZY"));h.position.copy(hc).addScaledVector(hu,.068).addScaledVector(hf,-.008).lerp(V(...P.HC),P.HA);h.quaternion.setFromRotationMatrix(hm).slerp(free,P.HA);g.add(h);
  // 腕
  let lh,nh;for(const[s,H,m]of[[1,P.RH,M.R],[-1,P.LH,M.L]]){
    const sh=chest.clone().addScaledVector(up,.12).addScaledVector(cr,s*.205),pole=V(0,-1,0).addScaledVector(cr,s*.45).addScaledVector(pf,-.3),[el,wr]=ik(sh,V(...H),.31,.29,pole);
    ball(g,sh,.07,m);limb(g,sh.clone().lerp(el,.12),el.clone().lerp(sh,.1),.05,.041,m);ball(g,el,.042,M.joint);limb(g,el.clone().lerp(wr,.1),wr,.041,.031,m);const fd=wr.clone().sub(el).normalize(),hand=wr.clone().addScaledVector(fd,.045);ball(g,hand,.05,m);
    if(s>0)nh=hand;
    if(s<0){lh=hand;if(p.point)limb(g,hand,hand.clone().addScaledVector(fd,.13),.017,.013,m);}
  }
  // 地図の束と、垂れた1枚
  const bk=V(...P.BK).normalize(),bc=V(...P.BC),bn=V(0,1,0).addScaledVector(bk,-bk.y).normalize();
  if(p.rolls>1)roll(g,bc.clone().addScaledVector(bn,.045).lerp(V(...P.B2),P.B2A),bk.clone().lerp(V(...P.K2),P.B2A).normalize());if(!P.SC)roll(g,bc.clone().addScaledVector(bn,-.043),bk,.6);
  // 下の1本が落ちてほどける。上のふちは右手に残り、巻いた残りが下へ落ちながら細くなる
  else{const f=Math.min(1,P.SC/.84),a=bc.clone().addScaledVector(bn,-.043+.035*Math.min(1,P.SC/.15)).add(V(0,0,-.13)),q=[0,.33,.66,1].map((x,i)=>a.clone().add(V([0,-.012,.012,0][i]*f+P.FE*.0016*x,-P.SC*x,[0,.015,0,.02][i]*f)));roll(g,a.clone().add(V(0,0,.10)),bk,.6,.012);roll(g,strip(g,q,.57,bk,f),bk,.6,.042-.018*f);}
  if(P.SL>.02&&!P.SC){const w=.3,sd=V(...P.SD).normalize(),wv=Math.min(1,Math.abs(sd.y)*2),a=bc.clone().addScaledVector(bn,-.075).add(V(0,0,-.02)),q=[0,.33,.66,1].map((f,i)=>a.clone().addScaledVector(sd,P.SL*f).add(V([0,-.015,.015,-.02][i]*wv+P.FE*.0016*f,0,[0,.02,0,.03][i]*wv)));const e=strip(g,q,w,bk);if(P.SL>.3)roll(g,e,bk,w+.04,.026);}
  // 広げる地図（.64×.34）。びょうぶのように4つに折れる。大きさは変えず、両手の間が広いほど平らになる。はさまっている間は、束の下に、たたんだ形で見える
  if(p.map){const W=.64,H=.34,u=bk.clone().lerp(V(...P.MU).normalize(),P.MH).normalize(),f=bn.clone().lerp(V(...P.MF).normalize(),P.MH);f.addScaledVector(u,-f.dot(u)).normalize();
    const hang=bc.clone().addScaledVector(bn,-.235).add(V(0,0,-.03)),edge=(h,s)=>h.clone().addScaledVector(u,s).addScaledVector(f,-P.MD),a=hang.clone().lerp(edge(lh,P.MS),P.MH),b=hang.clone().lerp(edge(lh.clone().lerp(nh,P.MA**3),P.MS+(P.MB-P.MS)*P.MA**3),P.MH),d=a.distanceTo(b),h=Math.sqrt(Math.max(.0004,(W*W-d*d)/16));
    const at=q=>a.clone().lerp(b,q/4).addScaledVector(f,q%2?h:0).add(V(0,0,(q-2)*.006)),pos=[],uv=[];for(let q=0;q<4;q++){const A=at(q),B=at(q+1),c=(p,e,k)=>{const v=p.clone().addScaledVector(u,e*H/2);pos.push(v.x,v.y,v.z);uv.push(e*.5+.5,1-k/4);};c(A,-1,q);c(A,1,q);c(B,-1,q+1);c(A,1,q);c(B,1,q+1);c(B,-1,q+1);}
    const m=new T.BufferGeometry();m.setAttribute("position",new T.Float32BufferAttribute(pos,3));m.setAttribute("uv",new T.Float32BufferAttribute(uv,2));m.computeVertexNormals();g.add(new T.Mesh(m,M.map));}
  // 左手の1本と、ほどけた地図
  if(p.one){const lk=V(...P.LK).normalize();roll(g,lh.clone().addScaledVector(lk,p.strip?0:.22),lk,p.strip?.34:.6,p.strip?.03:.044);}
  if(p.strip){const q=P.RB.map(o=>lh.clone().add(V(...o)));const e=strip(g,q,.25);const t=q[4].clone().sub(q[3]).normalize();roll(g,e,V(-t.y,t.x,.55).normalize(),.28,.026);}
  // 足
  for(const[s,F,toe,m]of[[1,P.RF,P.toeR,M.R],[-1,P.LF,P.toeL,M.L]]){
    const hj=hip.clone().addScaledVector(pr,s*.09).add(V(0,-.03,0)),yd=fr(F[3]),an=V(F[0],F[1]+.1+Math.sin(Math.max(0,toe)*D)*.17,F[2]),[kn,ak]=ik(hj,an,.43,.42,yd.clone().add(V(.25,.1,0)));
    ball(g,hj,.075,M.joint);limb(g,hj.clone().lerp(kn,.1),kn.clone().lerp(hj,.08),.072,.055,m);ball(g,kn,.054,M.joint);limb(g,kn.clone().lerp(ak,.1),ak.clone().lerp(kn,.05),.051,.038,m);
    const td=yd.clone().multiplyScalar(Math.cos(toe*D)).add(V(0,-Math.sin(toe*D),0));limb(g,ak.clone().addScaledVector(td,-.03).add(V(0,-.05,0)),ak.clone().addScaledVector(td,.17).add(V(0,-.06,0)),.043,.035,m);ball(g,ak.clone().addScaledVector(td,.178).add(V(0,-.06,0)),.036,M.joint);
  }
  return g;
}
const star=(g,x,y,d,a)=>{const mt=new T.MeshBasicMaterial({color:"#f0a63c",transparent:true,opacity:a});for(let i=0;i<8;i++){const q=i/8*Math.PI*2,r=.14+d*1.1,l=(i%2?.12:.22),n=new T.Mesh(new T.ConeGeometry(.022,l,6),mt);n.position.set(x+Math.cos(q)*r,y+Math.sin(q)*r,.5);n.rotation.z=q-Math.PI/2;g.add(n);}};
// 練習台（敵の場所の目印）と、当たりの光。見本を Muse に渡すときは消す
function target(m,t){const g=new T.Group(),d=t-m.hit;if(m.breath)return g;if(m.fx==="ball"){const[cx,cy]=m.fxAt;if(d>-.22&&d<0)ball(g,V(cx-d*9,cy,.1),.07,M.post2);if(d>=0&&d<.3)star(g,cx,cy,d,1-d/.3);return g;}
  const sh=d>0&&d<.35?Math.sin(d*50)*.05*(1-d/.35):0,x=m.post;limb(g,V(x,0,0),V(x+sh,1.42,0),.05,.05,M.post2);limb(g,V(x+sh*.6,.72,0),V(x+sh,1.36,0),.14,.14,M.post);
  if(d>=0&&d<.3){const a=1-d/.3;const c=V(x-.12,1.22,.45);
    if(m.fx==="beam"){const b=new T.Mesh(new T.CylinderGeometry(.16*a+.02,.16*a+.02,2.6,24),new T.MeshBasicMaterial({color:"#f4c14e",transparent:true,opacity:.75*a}));b.position.set(x,1.4,.25);g.add(b);c.x=x;}
    star(g,c.x,c.y,d,a);}
  return g;}
const scene=new T.Scene();scene.add(new T.HemisphereLight("#ffffff","#8a7f78",1.7));const sun=new T.DirectionalLight("#fff4e2",2.4);sun.position.set(-2,4,4);scene.add(sun);
const floor=new T.Mesh(new T.PlaneGeometry(30,3.2),new T.MeshBasicMaterial({color:"#d9d6d2"}));floor.rotation.x=-Math.PI/2;floor.position.y=-.012;scene.add(floor);
const cam=new T.PerspectiveCamera(16,1,.1,50);cam.position.set(.60,1.25,9.5);cam.lookAt(.60,1.15,0);
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});document.body.appendChild(R.domElement);R.setClearColor("#ececec");
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i],k)):a+(b-a)*k,E={in:k=>k*k,out:k=>1-(1-k)**3,io:k=>k*k*(3-2*k),lin:k=>k};
// 束は前後が同じ形なので、近い方の向きへ回す（BK）
// 待機は、姿勢ごとに止まらず、なめらかに通りすぎる（行きすぎない3次の曲線）
const flow=(L,i,x,g)=>{const n=L.length,v=q=>g(L[q]),h=q=>L[q+1].at-L[q].at,s=q=>(v(q+1)-v(q))/h(q),d=q=>{if(q<=0||q>=n-1)return 0;const a=s(q-1),b=s(q);return a*b<=0?0:3*(h(q-1)+h(q))/((2*h(q)+h(q-1))/a+(h(q)+2*h(q-1))/b);},w=h(i),c=x*x,e=c*x;return(2*e-3*c+1)*v(i)+(e-2*c+x)*w*d(i)+(3*c-2*e)*v(i+1)+(e-c)*w*d(i+1);};
const at=(m,t)=>{t=Math.min(m.len,Math.max(0,t));const L=m.keys;let i=0;while(i<L.length-2&&L[i+1].at<=t+1e-6)i++;const A=L[i],B=L[i+1],k=E[B.e](Math.min(1,Math.max(0,(t-A.at)/(B.at-A.at)))),o={p:k>=1?B.p:A.p};for(const n in A)if(!["name","e","p","skip"].includes(n)){if(m.breath){const x=Math.min(1,Math.max(0,(t-A.at)/(B.at-A.at)));o[n]=Array.isArray(A[n])?A[n].map((_,j)=>flow(L,i,x,K=>K[n][j])):flow(L,i,x,K=>K[n]);continue;}let b=B[n];if(n==="BK"&&A.BK.reduce((s,v,j)=>s+v*b[j],0)<0)b=b.map(v=>-v);o[n]=mix(A[n],b,k);}
  if(m.breath){const w=t/m.breath*Math.PI*2,y=-.012*(.5-.5*Math.cos(w));for(const n of["hip","LH","RH","BC"])o[n][1]+=y;o.lean+=y*60;o.FE+=9*Math.sin(w-.7);}return o;};
let props=true;window.plain=(x,y,d)=>{props=false;floor.visible=false;cam.position.set(x,y+.07,d);cam.lookAt(x,y,0);};
// te＝光を出す秒（止まった絵を出している間も、光だけは進める）
const draw=(m,t,w,h,te=t)=>{R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();const g=new T.Group();g.add(figure(at(m,t)));if(props)g.add(target(m,te));scene.add(g);R.render(scene,cam);scene.remove(g);g.traverse(o=>o.geometry?.dispose());return R.domElement;};
window.shot=(m,t,w,h)=>draw(MOTIONS[m],t,w,h).toDataURL("image/jpeg",.95);
// 題と速さを入れた動画の1こま
const C2=document.createElement("canvas"),X=C2.getContext("2d");window.film=(m,t,w,h,title,note)=>{C2.width=w;C2.height=h;const b=60;X.fillStyle="#2e2838";X.fillRect(0,0,w,b);X.textBaseline="middle";X.font="34px IPAGothic";X.fillStyle="#f0b45c";X.fillText(title,18,b/2+2);X.font="24px IPAGothic";X.fillStyle="#fff";X.textAlign="right";X.fillText(note,w-18,b/2+2);X.textAlign="left";X.drawImage(draw(MOTIONS[m],t,w,h-b),0,b);return C2.toDataURL("image/jpeg",.92);};
window.info=MOTIONS.map((m,i)=>({i,name:m.name,len:m.len,hit:m.hit??-1,pre:m.pre??0,stay:m.stay??.35,loop:!!m.breath,keys:m.keys.filter(k=>!k.skip).map(k=>[k.at,k.name])}));window.groups={ideas:info.slice(0,IDEAS.length),motions:info.slice(IDEAS.length,IDEAS.length+SET.length),angles:info.slice(-TRY.length-LAY.length,-LAY.length),lays:info.slice(-LAY.length),idle:info.slice(IDEAS.length,IDEAS.length+1)};
// コマ送りの比べ動画：左右の台本（[始まる秒, 動き, 絵の秒]）を同じ時刻で並べる。同じ絵は一度だけ描く
const memo=new Map(),still=(m,t)=>{const k=m+"/"+t;if(!memo.has(k)){const c=document.createElement("canvas");c.width=640;c.height=560;c.getContext("2d").drawImage(draw(MOTIONS[m],t,640,560),0,0);memo.set(k,c);}return memo.get(k);};
window.duo=(A,B,t,title,note,la,lb,show=false)=>{props=show;C2.width=1280;C2.height=660;X.fillStyle="#2e2838";X.fillRect(0,0,1280,100);X.textBaseline="middle";X.font="32px IPAGothic";X.fillStyle="#f0b45c";X.fillText(title,18,30);X.font="24px IPAGothic";X.fillStyle="#fff";X.textAlign="right";X.fillText(note,1262,30);X.textAlign="center";X.fillText(la,320,78);X.fillText(lb,960,78);X.textAlign="left";
  [A,B].forEach((L,i)=>{const s=L.reduce((a,b)=>b[0]<=t+1e-6?b:a);X.drawImage(show?draw(MOTIONS[s[1]],s[2],640,560,t):still(s[1],s[2]),i*640,100);});X.fillStyle="#2e2838";X.fillRect(638,100,4,560);return C2.toDataURL("image/jpeg",.92);};
// 候補の比べ：同じ秒の姿勢を、名前を付けて3つずつ2段に並べる
window.grid=(L,t,c)=>{const b=44;C2.width=c*3;C2.height=(c+b)*2;X.textBaseline="middle";X.font="26px IPAGothic";L.forEach(([m,name],i)=>{const x=i%3*c,y=(i/3|0)*(c+b);X.fillStyle=i?"#2e2838":"#6b6474";X.fillRect(x,y,c,b);X.fillStyle="#f0b45c";X.fillText(name,x+12,y+b/2+1);X.drawImage(draw(MOTIONS[m],t,c,c),x,y+b);X.fillStyle="#2e2838";X.fillRect(x+c-1,y,2,c+b);});return C2.toDataURL("image/jpeg",.93);};
