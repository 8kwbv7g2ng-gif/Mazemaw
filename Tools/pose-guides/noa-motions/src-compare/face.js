import * as T from "three"; import { SEL } from "./chosen.mjs"; import { FrameHero, between } from "./frames.ts";
const D=Math.PI/180,V=(x,y,z)=>new T.Vector3(x,y,z),wood=c=>new T.MeshStandardMaterial({color:c,roughness:.62,side:T.DoubleSide});
const M={body:wood("#d9b98c"),R:wood("#d98a5a"),L:wood("#6f94b8"),joint:wood("#5b4636"),blade:new T.MeshStandardMaterial({color:"#e8edf2",roughness:.25,metalness:.2}),grip:wood("#3a2a22"),shield:wood("#8fa3b5"),band:wood("#c79a4e")};
const ball=(g,p,r,m)=>{const o=new T.Mesh(new T.SphereGeometry(r,20,14),m);o.position.copy(p);g.add(o);};
const limb=(g,a,b,r1,r2,m)=>{const d=b.clone().sub(a),c=new T.Mesh(new T.CylinderGeometry(r2,r1,d.length(),20),m);c.position.copy(a).addScaledVector(d,.5);c.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(c);ball(g,a,r1,m);ball(g,b,r2,m);};
function ik(a,t,l1,l2,pole){const d=t.clone().sub(a);const L=Math.min(d.length(),(l1+l2)*.99);d.normalize();const c=(l1*l1+L*L-l2*l2)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-c*c)),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();return[a.clone().addScaledVector(d,c).addScaledVector(p,h),a.clone().addScaledVector(d,L)];}
// 大盾：上が欠けた形、少し丸みがある
const bend=g=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)-p.getX(i)**2*.9);g.computeVertexNormals();return g;};
const grid=(w,h,y,z)=>{const g=new T.BoxGeometry(w,h,.03,14,1,1);g.translate(0,y,z);return bend(g);};
const topY=X=>{const x=-X;return x<-.17?.52-(x+.32)*.13:x<-.10?.50+(x+.17)*1.5:.605+(x+.10)*.14;},botY=x=>-.66+(Math.abs(x)/.32)**2*.26;
const plate=(()=>{const g=new T.PlaneGeometry(.64,1,64,12),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setY(i,botY(x)+(p.getY(i)+.5)*(topY(x)-botY(x)));}return bend(g);})();
const BK=1.32; // 太さ（よろいの大柄な体）
function figure(P){
  const g=new T.Group(),J={},part=(n,f)=>{const a=g.children.length;f();for(const o of g.children.slice(a))o.userData.part=n;},hip=V(...P.hip),fr=a=>V(Math.sin(a*D),0,Math.cos(a*D)),rt=a=>V(-Math.cos(a*D),0,Math.sin(a*D));
  const pf=fr(P.yaw),pr=rt(P.yaw),up=V(0,Math.cos(P.lean*D),0).addScaledVector(pf,Math.sin(P.lean*D)).normalize(),r0=rt(P.cy),cr=r0.clone().addScaledVector(up,-r0.dot(up)).normalize();
  const chest=hip.clone().addScaledVector(up,.36),neck=hip.clone().addScaledVector(up,.54);
  const egg=(p,u,ri,s,m)=>{const o=new T.Mesh(new T.SphereGeometry(1,26,18),m);o.position.copy(p);o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ri,u,ri.clone().cross(u).normalize()));o.scale.set(...s);g.add(o);};
  egg(hip.clone().addScaledVector(up,.02),V(0,1,0),pr,[.19,.14,.145],M.body);ball(g,hip.clone().addScaledVector(up,.14),.13,M.joint);egg(chest,up,cr,[.24,.225,.165],M.body);limb(g,neck.clone().addScaledVector(up,-.03),neck.clone().addScaledVector(up,.06),.06,.055,M.joint);
  const cp=Math.cos(P.hp*D),hf=V(Math.sin(P.hy*D)*cp,-Math.sin(P.hp*D),Math.cos(P.hy*D)*cp).normalize(),hv=up.clone().lerp(V(0,1,0),.4*Math.max(0,Math.cos(P.lean*D))),hu=hv.addScaledVector(hf,-hv.dot(hf)).normalize(),hr=hu.clone().cross(hf).normalize(),hc=neck.clone().addScaledVector(up,.17).addScaledVector(hf,.03);
  egg(hc,hu,hr.clone().negate(),[.1,.13,.112],M.body);const nose=new T.Mesh(new T.ConeGeometry(.018,.05,12),M.joint);nose.position.copy(hc).addScaledVector(hf,.118);nose.quaternion.setFromUnitVectors(V(0,1,0),hf);g.add(nose);for(const s of[-1,1])ball(g,hc.clone().addScaledVector(hf,.098).addScaledVector(hr,s*.038).addScaledVector(hu,.024),.013,M.joint);
  for(const[s,H,m]of[[1,P.RH,M.R],[-1,P.LH,M.L]]){
    const sh=chest.clone().addScaledVector(up,.12).addScaledVector(cr,s*.265),pole=V(0,-1,0).addScaledVector(cr,s*.45).addScaledVector(pf,-.3),[el,wr]=ik(sh,V(...H),.31,.29,pole);
    const n0=g.children.length;if(s>0)Object.assign(J,{sh,el,wr});limb(g,sh.clone().lerp(el,.12),el.clone().lerp(sh,.1),.05*BK,.043*BK,m);ball(g,el,.043*BK,M.joint);limb(g,el.clone().lerp(wr,.1),wr,.043*BK,.034*BK,m);const fd=wr.clone().sub(el).normalize(),hand=wr.clone().addScaledVector(fd,.05);ball(g,hand,.062,m);if(s>0)for(const o of g.children.slice(n0))o.userData.part="arm";ball(g,sh,.092,m);
    if(s>0){const k=V(...P.RK).normalize();{const o=hand.clone().lerp(V(...P.SP),P.sd),lim=-Math.max(0,o.y-.025)/.84;if(k.y<lim){const h=Math.hypot(k.x,k.z)||1,n=Math.sqrt(1-lim*lim);k.set(k.x/h*n,lim,k.z/h*n);}}const c=new T.Group();limb(c,V(0,-.13,0),V(0,.1,0),.017,.017,M.grip);const b=new T.Mesh(new T.CylinderGeometry(.006,.036,.74,4),M.blade);b.position.y=.47;b.scale.z=.4;c.add(b);const q=new T.Mesh(new T.BoxGeometry(.24,.03,.03),M.band);q.position.y=.1;c.add(q);c.position.copy(hand).lerp(V(...P.SP),P.sd);c.quaternion.setFromUnitVectors(V(0,1,0),k);c.userData.part="arm";g.add(c);J.po=c.position.clone().addScaledVector(k,-.13);J.ti=c.position.clone().addScaledVector(k,.84);}
    else{const c=new T.Group();c.add(new T.Mesh(plate,M.shield));for(const y of[.26,-.24])c.add(new T.Mesh(grid(y>0?.63:.6,.09,y,.012),M.band));c.rotation.set((P.S[1])*D,P.S[0]*D,P.S[2]*D,"YXZ");const n=V(0,0,1).applyEuler(c.rotation);c.position.copy(hand).addScaledVector(n,.11).lerp(V(...P.ZP),P.zd);
      const low=c.position.y-.66*Math.abs(Math.cos(P.S[1]*D));if(low<.0)c.position.y-=low;c.userData.part="shield";g.add(c);c.updateMatrixWorld();const w=(x,y)=>V(x,y,0).applyMatrix4(c.matrixWorld);J.s0=w(0,.52);J.s1=w(0,-.66);J.sl=w(-.32,0);J.sr=w(.32,0);}
  }
  for(const[s,F,toe,m]of[[1,P.RF,P.toeR,M.R],[-1,P.LF,P.toeL,M.L]]){
    const hj=hip.clone().addScaledVector(pr,s*.115).add(V(0,-.03,0)),yd=fr(F[3]),an=V(F[0],F[1]+.1+Math.sin(Math.max(0,toe)*D)*.17,F[2]),[kn,ak]=ik(hj,an,.42,.41,yd.clone().add(V(.25,.1,0)));
    ball(g,hj,.095,M.joint);limb(g,hj.clone().lerp(kn,.1),kn.clone().lerp(hj,.08),.078*BK,.06*BK,m);ball(g,kn,.06*BK,M.joint);limb(g,kn.clone().lerp(ak,.1),ak.clone().lerp(kn,.05),.057*BK,.042*BK,m);
    const q=s>0?1:2;J["h"+q]=hj;J["k"+q]=kn;J["a"+q]=ak;
    const td=yd.clone().multiplyScalar(Math.cos(toe*D)).add(V(0,-Math.sin(toe*D),0));limb(g,ak.clone().addScaledVector(td,-.03).add(V(0,-.05,0)),ak.clone().addScaledVector(td,.18).add(V(0,-.06,0)),.048,.04,m);J["t"+q]=ak.clone().addScaledVector(td,.2).add(V(0,-.06,0));
  }
  Object.assign(J,{hip,neck,top:hc.clone().addScaledVector(hu,.13),cl:hip.clone()});g.userData.J=J;return g;
}
const scene=new T.Scene();scene.add(new T.HemisphereLight("#ffffff","#8a7f78",1.7));const sun=new T.DirectionalLight("#fff4e2",2.4);sun.position.set(-2,4,4);scene.add(sun);
const floor=new T.Mesh(new T.PlaneGeometry(30,3.2),new T.MeshBasicMaterial({color:"#d9d6d2"}));floor.rotation.x=-Math.PI/2;floor.position.y=-.012;scene.add(floor);
const cam=new T.PerspectiveCamera(16,1,.1,50);cam.position.set(.06,1.25,9.6);cam.lookAt(.06,.98,0);
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});document.body.appendChild(R.domElement);R.setClearColor("#ececec");
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*k):a+(b-a)*k,E={in:k=>k*k,out:k=>1-(1-k)**3,io:k=>k*k*(3-2*k),lin:k=>k};
const at=(m,t)=>{const L=m.keys;let i=0;while(i<L.length-2&&L[i+1].at<t)i++;const A=L[i],B=L[i+1],k=E[B.e](Math.min(1,Math.max(0,(t-A.at)/(B.at-A.at)))),o={};for(const n in A)if(n!=="name"&&n!=="e")o[n]=mix(A[n],B[n],k);return o;};

const CW=540,CH=386,SS=1.5,AW=CW*SS,AH=CH*SS;R.setSize(AW,AH,false);cam.aspect=CW/CH;cam.updateProjectionMatrix();cam.updateMatrixWorld();
const cv=(w,h)=>Object.assign(document.createElement("canvas"),{width:w,height:h});
const R2=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R2.setSize(AW,AH,false);R2.setClearColor(0,0);
const px=v=>{const p=v.clone().project(cam);return[(p.x+1)/2*AW,(1-p.y)/2*AH];};
const joints=P=>{const J=figure(P).userData.J,o={};for(const n in J)if(n!=="sl"&&n!=="sr")o[n]=px(J[n]);const a=px(J.sl),b=px(J.sr);o.sw=[Math.max(12,Math.hypot(a[0]-b[0],a[1]-b[1])),0];return o;};
const draw1=(P,keep)=>{const g=figure(P);for(const o of g.children)o.visible=keep.includes(o.userData.part??"body");floor.visible=false;scene.add(g);R2.render(scene,cam);scene.remove(g);floor.visible=true;const c=cv(AW,AH);c.getContext("2d").drawImage(R2.domElement,0,0);return c;};
const diff=(a,b)=>{let s=0;for(const n in a)if(n!=="cl")s+=(a[n][0]-b[n][0])**2+(a[n][1]-b[n][1])**2;return s;};
// a→b の間で、本当の姿勢 q にいちばん近い割合をさがす
const best=(a,b,q,x)=>{let lo=[1e18,0];for(let i=0;i<=20;i++){const d=diff(between(a,b,i/20,x),q);if(d<lo[0])lo=[d,i/20];}for(let i=-4;i<=4;i++){const k=Math.min(1,Math.max(0,lo[1]+i/100)),d=diff(between(a,b,k,x),q);if(d<lo[0])lo=[d,k];}return lo;};
// n 枚で動きをあらわすとき、どの瞬間を絵にするか：いまの絵ではいちばんずれる瞬間を、順に足していく
function choose(m,n){const N=Math.round(m.len*40),ts=[...Array(N+1)].map((_,i)=>i/40),js=ts.map(t=>joints(at(m,t)));let pick=[0,N];const same=diff(js[0],js[N])<4,want=n+(same?1:0);
  while(pick.length<want){let w=[-1,0];for(let s=1;s<pick.length;s++){const a=pick[s-1],b=pick[s];for(let i=a+2;i<b-1;i++){const d=best(js[a],js[b],js[i],false)[0]+diff(js[a],js[b])*.004+Math.min(i-a,b-i)*.5;if(d>w[0])w=[d,i];}}if(w[0]<=0)break;pick.push(w[1]);pick.sort((x,y)=>x-y);}
  return{times:pick.map(i=>ts[i]),same};}
function build(m,n){
  const{times,same}=choose(m,n),poses={},items=[],num=x=>[x[0],x[1]];
  times.forEach((t,i)=>{if(same&&i===times.length-1)return;const P=at(m,t),J=joints(P),parts={};
    const L={body:draw1(P,["body"]),shield:draw1(P,["shield"]),arm:draw1(P,["arm"])},truth=draw1(P,["body","shield"]);
    const err=o=>{const c=cv(AW,AH),x=c.getContext("2d");for(const q of o)x.drawImage(L[q],0,0);const a=x.getImageData(0,0,AW,AH).data,b=truth.getContext("2d").getImageData(0,0,AW,AH).data;let s=0;for(let q=0;q<a.length;q+=16)s+=Math.abs(a[q]-b[q]);return s;};
    const behind=err(["shield","body"])<err(["body","shield"]);
    for(const q in L){const d=L[q].getContext("2d").getImageData(0,0,AW,AH).data;let x0=AW,y0=AH,x1=0,y1=0;for(let y=0;y<AH;y++)for(let x=0;x<AW;x++)if(d[(y*AW+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(AW,x1+4);y1=Math.min(AH,y1+4);items.push({c:L[q],x0,y0,w:x1-x0,h:y1-y0,to:parts,q});}
    const js={};for(const q in J)js[q]=q==="sw"?J[q][0]:num(J[q]);poses[i]={joints:js,behind,parts};});
  items.sort((a,b)=>b.h-a.h);let x=0,y=0,row=0;for(const o of items){if(x+o.w>4000){x=0;y+=row+2;row=0;}o.to[o.q]=[x,y,o.w,o.h,o.x0,o.y0];x+=o.w+2;row=Math.max(row,o.h);}
  const atlas=cv(4000,y+row),g=atlas.getContext("2d");for(const o of items){const[a,b]=o.to[o.q];g.drawImage(o.c,o.x0,o.y0,o.w,o.h,a,b,o.w,o.h);}
  const h=new FrameHero(cv(AW,AH),{stance:0,glow:[.93,.93,.93],motions:{}},{size:[4000,y+row],poses},atlas,[0,0,AW,AH]);
  const id=i=>same&&i===times.length-1?"0":String(i),stat=[];
  return{n:times.length-(same?1:0),times,stat,show(t){let i=1;while(i<times.length-1&&times[i]<t)i++;const f=id(i-1),e=id(i),x=h.sheet.poses[f].behind!==h.sheet.poses[e].behind,A=h.pose[f],B=h.pose[e],q=joints(at(m,t)),[d,k]=best(A,B,q,x);h.from=f;h.to=e;h.k=k;h.joints=between(A,B,k,x);h.draw();stat.push(d);return h.canvas;}};
}
let cur;const load=window.load=name=>{const m=SEL[name];if(name==="attack"){cam.position.set(.34,1.35,11.4);cam.lookAt(.34,1.12,0);}else{cam.position.set(.06,1.25,9.6);cam.lookAt(.06,.98,0);}cam.updateMatrixWorld();cur={m,list:m.counts.map(n=>build(m,n)),out:cv(CW*2,58+Math.ceil((m.counts.length+1)/2)*(CH+76))};return cur.list.map(b=>[b.n,b.times]);};
const FONT='"Noto Sans CJK JP","IPAGothic",sans-serif';
window.frame=(t,note)=>{const{m,list,out}=cur,g=out.getContext("2d");g.fillStyle="#2f2838";g.fillRect(0,0,out.width,out.height);g.textBaseline="middle";g.fillStyle="#fff";g.font="30px "+FONT;g.fillText(m.title+"："+m.name,16,30);g.textAlign="right";g.fillStyle="#9fd0ff";g.fillText(note,out.width-16,30);g.textAlign="left";
  for(let i=0;i<=list.length;i++){const x=i%2*CW,y=58+(i>>1)*(CH+76),b=list[i];g.fillStyle="#ffb85c";g.font="34px "+FONT;g.fillText(b?`${b.n}枚`:"手本（枚数の制限なし）",x+14,y+26);
    const P=at(m,t),e=new T.Group();if(!b)scene.add(e),e.add(figure(P));R.setClearColor("#ececec");R.render(scene,cam);scene.remove(e);g.drawImage(R.domElement,x+2,y+50,CW-4,CH);if(b)g.drawImage(b.show(t),x+2,y+50,CW-4,CH);
    const X=s=>x+20+(CW-40)*s/m.len,Y=y+50+CH+12;g.fillStyle="#6a6076";g.fillRect(X(0),Y-1,CW-40,3);if(b)for(const s of b.times){g.fillStyle="#ffb85c";g.beginPath();g.arc(X(s),Y,6,0,7);g.fill();}g.fillStyle="#fff";g.fillRect(X(t)-2,Y-10,4,20);}
  return out.toDataURL("image/jpeg",.9);};
window.stat=()=>cur.list.map(b=>[b.n,Math.round(Math.sqrt(Math.max(...b.stat)/20)*10)/10]);
window.info=Object.fromEntries(Object.entries(SEL).map(([n,m])=>[n,m.len]));window.ok=1;const PICK={idle:4,attack:12,guard:8,hurt:8,death:8};
// Muse に渡す見本：絵にする瞬間を、比べた動画と同じ決め方で選び、1つずつ描く
window.guide=name=>{load(name);const L=cur.list[SEL[name].counts.indexOf(PICK[name])],T0=L.times.slice(0,PICK[name]);floor.visible=false;cam.position.set(.40,1.26,9.8);cam.lookAt(.40,1.18,0);R.setSize(1000,560,false);cam.aspect=1000/560;cam.updateProjectionMatrix();R.setClearColor("#ececec");
  const o=T0.map(t=>{const P=at(SEL[name],t);if(name==="attack"&&t===1.15)P.LH=[P.LH[0]+.03,P.LH[1],P.LH[2]+.18];const g=figure(P);scene.add(g);R.render(scene,cam);scene.remove(g);return[t,R.domElement.toDataURL("image/jpeg",.95)];});floor.visible=true;cam.aspect=CW/CH;cam.updateProjectionMatrix();R.setSize(AW,AH,false);return o;};
// 立ち絵の向きの案：体・胸・顔・盾を、だんだん敵の方（右）へ向ける。0＝手前、90＝真横
window.face=()=>{const B=SEL.idle.keys[0],O=[[42,30,72,42,25,66],[54,46,80,52,35,72],[66,62,85,62,45,78],[80,80,90,74,60,85],[100,104,97,90,80,92]],rt=a=>[-Math.cos(a*D),Math.sin(a*D)],s0=rt(30);
  floor.visible=true;R.setSize(760,760,false);cam.aspect=1;cam.position.set(.04,1.2,7.6);cam.lookAt(.04,.98,0);cam.updateProjectionMatrix();R.setClearColor("#ececec");
  return O.map(([yaw,cy,hy,S,rf,lf],i)=>{const s=rt(cy),dx=(s[0]-s0[0])*.265,dz=(s[1]-s0[1])*.265,u=i/4;
    const P={...B,yaw,cy,hy,hp:2,RF:[B.RF[0],0,.16,rf],LF:[B.LF[0],0,-.10,lf],S:[S,0,0],RH:[B.RH[0]+dx*.9,B.RH[1],B.RH[2]+dz*.75],RK:[-.62-.15*u,.78,-.12+.05*u],LH:[B.LH[0]-dx*.3+.06*u,B.LH[1]+.04*u,B.LH[2]-dz*.9]};
    const g=figure(P);scene.add(g);R.render(scene,cam);scene.remove(g);return R.domElement.toDataURL("image/png");});};
