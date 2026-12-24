import * as T from "three"; import { MOTIONS as ATTACK, facing } from "./poses.mjs"; import { MOVES } from "../../jack-moves/src/moves.mjs";
const MOTIONS=[...ATTACK.map((m,i)=>({cat:"attack",...(i?m:facing(m))})),...MOVES.map(m=>m.pick&&m.cat!=="idle"?facing(m):m)];
const D=Math.PI/180,V=(x,y,z)=>new T.Vector3(x,y,z),A=a=>V(...a),wood=(c,o)=>new T.MeshStandardMaterial({color:c,roughness:.62,side:T.DoubleSide,...o});
const M={body:wood("#d9b98c"),R:wood("#d98a5a"),L:wood("#6f94b8"),joint:wood("#5b4636"),hat:wood("#3f7a45"),band:wood("#b8506a"),coat:wood("#4c8a52",{transparent:true,opacity:.5,depthWrite:false}),
  gold:new T.MeshStandardMaterial({color:"#f0b429",roughness:.3,metalness:.3,emissive:"#7a4a00",emissiveIntensity:.45}),card:wood("#fbfaf5"),cardback:wood("#b8344a"),die:wood("#f7f3e8"),pip:wood("#2b2430"),pip1:wood("#c8303a"),
  foe:wood("#b8322f"),foeTail:new T.MeshBasicMaterial({color:"#c8504a",transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide}),dummy:wood("#a9a3a0"),dummyDark:wood("#7f7875"),streak:new T.MeshBasicMaterial({color:"#f0a030",transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide}),flash:new T.MeshBasicMaterial({color:"#ff8a1e",transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide})};
const add=(g,geo,m)=>{const o=new T.Mesh(geo,m);g.add(o);return o;};
const ball=(g,p,r,m)=>{add(g,new T.SphereGeometry(r,18,12),m).position.copy(p);};
const limb=(g,a,b,r1,r2,m)=>{const d=b.clone().sub(a),c=add(g,new T.CylinderGeometry(r2,r1,d.length(),16),m);c.position.copy(a).addScaledVector(d,.5);c.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());ball(g,a,r1,m);ball(g,b,r2,m);};
function ik(a,t,l1,l2,pole){const d=t.clone().sub(a);const L=Math.min(d.length(),(l1+l2)*.99);d.normalize();const c=(l1*l1+L*L-l2*l2)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-c*c)),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();return[a.clone().addScaledVector(d,c).addScaledVector(p,h),a.clone().addScaledVector(d,L)];}
const fr=a=>V(Math.sin(a*D),0,Math.cos(a*D)),rt=a=>V(-Math.cos(a*D),0,Math.sin(a*D));
const basis=(x,y,z)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
const sm=u=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u);};
// 関節の位置だけを出す（持ち物の置き場所にも使う）
function skel(P){
  const tall=P.tall??0,hs=1-.07*tall,hip=A(P.hip),pf=fr(P.yaw),pr=rt(P.yaw),cL=Math.cos(P.lean*D),cT=Math.cos(P.tilt*D),up=V(Math.sin(P.tilt*D)*cL,cL*cT,0).addScaledVector(pf,Math.sin(P.lean*D)*cT).normalize(),ang=Math.acos(Math.max(-1,Math.min(1,up.y)))/D,lie=sm((ang-40)/45),pu=V(0,1,0).lerp(up,lie).normalize(),r0=rt(P.cy),cr=r0.clone().addScaledVector(up,-r0.dot(up)).normalize();
  const chest=hip.clone().addScaledVector(up,.35),neck=hip.clone().addScaledVector(up,.53),h0=fr(P.hd),hf=h0.clone().multiplyScalar(Math.cos(P.hp*D)).add(V(0,-Math.sin(P.hp*D),0));
  // 頭は体の傾きの半分だけついていく（寝たときは全部）
  const hu0=V(0,1,0).lerp(up,.5+.5*lie).normalize();const hu=hu0.addScaledVector(hf,-hu0.dot(hf)).normalize(),hr=hu.clone().cross(hf).normalize().negate(),head=neck.clone().addScaledVector(up,.07).addScaledVector(hu,.10*hs).addScaledVector(hf,.015);
  const arm=(s,H,K,N,E)=>{const sh=chest.clone().addScaledVector(up,.12).addScaledVector(cr,s*.215),pole=V(0,-1,0).addScaledVector(cr,s*.45).addScaledVector(pf,-.3).add(A(E)),[el,wr]=ik(sh,A(H),.31,.29,pole),d=A(K).normalize(),n0=A(N),n=n0.addScaledVector(d,-n0.dot(d)).normalize();return{sh,el,wr,d,n,s,palm:wr.clone().addScaledVector(d,.055),tip:wr.clone().addScaledVector(d,.13)};};
  const leg=(s,F,toe,K,So)=>{const hj=hip.clone().addScaledVector(pr,s*.10).addScaledVector(pu,-.03),yd=fr(F[3]),an=V(F[0],F[1]+.1+Math.sin(Math.max(0,toe)*D)*.16,F[2]),[kn,ak]=ik(hj,an,.43+.025*tall,.42+.025*tall,yd.clone().add(A(K)));
    const td=yd.clone().multiplyScalar(Math.cos(toe*D)).add(V(0,-Math.sin(toe*D),0)),so=A(So);return{hj,kn,ak,td,so};};
  return{hs,ang,lie,pu,hip,up,pf,pr,cr,chest,neck,head,hf,hu,hr,R:arm(1,P.RH,P.RK,P.RN,P.ER),L:arm(-1,P.LH,P.LK,P.LN,P.EL),RL:leg(1,P.RF,P.toeR,P.KR,P.SR),LL:leg(-1,P.LF,P.toeL,P.KL,P.SL),hat:{p:head.clone().addScaledVector(hu,.075*hs),q:basis(hr,hu,hr.clone().cross(hu).normalize())}};
}
function hand(g,a,G,m){ // 手のひら・指4本・親指
  const side=a.n.clone().cross(a.d).normalize().multiplyScalar(a.s);const o=add(g,new T.SphereGeometry(1,16,12),m);o.position.copy(a.palm);o.quaternion.copy(basis(a.d,a.n,a.d.clone().cross(a.n).normalize()));o.scale.set(.056,.024,.042);
  for(let i=0;i<4;i++){const b=a.wr.clone().addScaledVector(a.d,.095).addScaledVector(side,(1.5-i)*.021),c1=G*75*D,c2=c1+G*95*D,dir=c=>a.d.clone().multiplyScalar(Math.cos(c)).addScaledVector(a.n,Math.sin(c)),j=b.clone().addScaledVector(dir(c1),.042);limb(g,b,j,.0115,.0105,m);limb(g,j,j.clone().addScaledVector(dir(c2),.036),.0105,.009,m);}
  const b=a.wr.clone().addScaledVector(a.d,.04).addScaledVector(side,.032);limb(g,b,b.clone().addScaledVector(side,.034*(1-G*.5)).addScaledVector(a.d,.045).addScaledVector(a.n,.022*G),.013,.011,m);
}
// 帽子。原点はつばの中心
function hat(g,p,q,s=1){const h=new T.Group();h.scale.setScalar(s);const b=add(h,new T.CylinderGeometry(.19,.19,.014,28),M.hat);b.scale.z=.92;add(h,new T.CylinderGeometry(.118,.108,.17,24),M.hat).position.y=.09;add(h,new T.CylinderGeometry(.113,.112,.04,24),M.band).position.y=.03;
  for(let i=0;i<5;i++){const u=i/4,f=add(h,new T.SphereGeometry(1,12,8),M.band);f.scale.set(.02,.036-.012*u,.05);f.position.set(.06,.10+.09*Math.sin(u*2.4),.10+.17*u);f.rotation.x=-.7+u*1.5;}
  h.position.copy(p);h.quaternion.copy(q);g.add(h);return h;}
const coin=(g,p,spin,r=.048)=>{const c=add(g,new T.CylinderGeometry(r,r,.012,24),M.gold);c.position.copy(p);c.rotation.set(spin,0,.5);};
const card=(g,p,q)=>{const c=new T.Group();const a=add(c,new T.BoxGeometry(.105,.15,.003),M.card);const b=add(c,new T.BoxGeometry(.085,.13,.0045),M.cardback);b.position.z=-.001;a.position.z=.001;const e=add(c,new T.CircleGeometry(.030,4),M.pip1);e.scale.x=.75;e.position.z=.0034;c.position.copy(p);c.quaternion.copy(q);g.add(c);};
const PIPS={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,1],[-1,1],[1,-1]],5:[[-1,-1],[1,1],[-1,1],[1,-1],[0,0]],6:[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]};
function die(g,p,q,s){const d=new T.Group();add(d,new T.BoxGeometry(1,1,1),M.die);const F=[[5,V(0,1,0),V(1,0,0)],[2,V(0,-1,0),V(1,0,0)],[6,V(0,0,1),V(1,0,0)],[1,V(0,0,-1),V(1,0,0)],[4,V(1,0,0),V(0,1,0)],[3,V(-1,0,0),V(0,1,0)]];
  for(const[n,N,U]of F){const W=N.clone().cross(U);for(const[a,b]of PIPS[n]){const o=add(d,new T.SphereGeometry(n===1?.16:.095,12,8),n===1?M.pip1:M.pip);o.position.copy(N).multiplyScalar(.485).addScaledVector(U,a*.27).addScaledVector(W,b*.27);o.scale.set(1-Math.abs(N.x)*.7,1-Math.abs(N.y)*.7,1-Math.abs(N.z)*.7);}}
  d.position.copy(p);d.quaternion.copy(q);d.scale.setScalar(s);g.add(d);}
// 長いコートのすそ。前は開いている。揺れは sim の値。C.w＝風の波の進み（0〜2π。待機だけ。1周でもとの形に戻る）。
// 寝ているときは体にそって流れ、床に着いた分は横に広がる
function coat(g,k,P,C){const N=30,R=9,pos=[],idx=[];const w=k.hip.clone().addScaledVector(k.up,.16),L=.66,ax=V(0,-1,0).lerp(k.up.clone().negate(),sm((k.ang-35)/50)).normalize(),Q=new T.Quaternion().setFromUnitVectors(V(0,-1,0),ax),hx=C.x-k.hip.x,hz=C.z-k.hip.z,off=Math.hypot(hx,hz),wv=C.w;
  // 風：遅い波1つと、速さのちがう小さい波2つを重ねる。すその左右（f）で山の位置をずらし、同じ形で止まる瞬間を作らない
  const wind=(u,f)=>wv==null?[0,0,0]:[-.070*u**1.5-.055*u**1.4*Math.sin(wv-2.1*u+f*.35)-.016*u**1.6*Math.sin(3*wv-3.6*u+f*1.1),.020*u**1.3*Math.sin(2*wv-2.6*u+f*.8),.030*u**1.4*Math.sin(2*wv-2.8*u+f*1.3)];
  for(let r=0;r<=R;r++){const u=r/R,c=w.clone().addScaledVector(ax,L*u*(1-Math.min(.45,C.fl*.9))).add(V(hx,0,hz).multiplyScalar(Math.pow(u,1.4)));c.y+=(.085-c.y)*k.lie*Math.min(1,u*2.2);
    for(let i=0;i<=N;i++){const f=(38+284*i/N),a=(P.yaw+(C.yaw-P.yaw)*u+180-(f-180))*D,rad=.135+(.10+C.fl)*Math.pow(u,1.15)+.012*Math.sin(f*D*7)*u,o=V(Math.sin(a)*rad,off*off*.5*u*u,Math.cos(a)*rad*.85).applyQuaternion(Q);o.y*=1-.72*k.lie;o.z*=1+.35*k.lie;const W=wind(u,(f-180)*D),q=c.clone().add(o).add(V(W[0],W[1]*(1+Math.sin(a)*-.4),W[2])),low=Math.max(0,.03-q.y);
      const h=V(o.x,0,o.z);if(h.length()>.001)h.normalize();q.addScaledVector(h,Math.min(low,.5)*.55*(1-k.lie));q.y=Math.max(.03+.004*Math.sin(i*1.7+r),q.y);pos.push(q.x,q.y,q.z);}}
  for(let r=0;r<R;r++)for(let i=0;i<N;i++){const a=r*(N+1)+i;idx.push(a,a+1,a+N+1,a+1,a+N+2,a+N+1);}
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();add(g,geo,M.coat);}
function figure(g,P,C,withHat,vest){
  const k=skel(P),egg=(p,u,ri,s,m,geo)=>{const o=add(g,geo??new T.SphereGeometry(1,26,18),m);o.position.copy(p);o.quaternion.copy(basis(ri,u,ri.clone().cross(u).normalize()));o.scale.set(...s);};
  egg(k.hip.clone().addScaledVector(k.up,.02),k.pu,k.pr,[.155,.125,.115],M.body);ball(g,k.hip.clone().addScaledVector(k.up,.14),.10,M.joint);egg(k.chest,k.up,k.cr,[.185,.205,.125],M.body);
  // 胸の前の目印（ベスト）。卵形の胴だけでは、どちらを向いているか分からないため
  if(vest){const f=(w,a,b)=>new T.SphereGeometry(1.03,20,18,Math.PI*1.5-w,w*2,a,b);egg(k.chest,k.up,k.cr,[.185,.205,.125],M.band,f(.52,.35,2.6));egg(k.hip.clone().addScaledVector(k.up,.02),k.pu,k.pr,[.155,.125,.115],M.joint,f(.16,.3,1.6));}
  limb(g,k.neck.clone().addScaledVector(k.up,-.03),k.neck.clone().addScaledVector(k.up,.06),.045,.043,M.joint);
  const hs=k.hs;egg(k.head,k.hu,k.hr,[.092*hs,.125*hs,.105*hs],M.body);const nose=add(g,new T.ConeGeometry(.017,.05,12),M.joint);nose.position.copy(k.head).addScaledVector(k.hf,.112*hs);nose.quaternion.setFromUnitVectors(V(0,1,0),k.hf);for(const s of[-1,1])ball(g,k.head.clone().addScaledVector(k.hf,.090*hs).addScaledVector(k.hr,s*.036*hs).addScaledVector(k.hu,.018*hs),.012,M.joint);
  for(const[a,G,m]of[[k.R,P.RG,M.R],[k.L,P.LG,M.L]]){ball(g,a.sh,.070,m);limb(g,a.sh.clone().lerp(a.el,.12),a.el.clone().lerp(a.sh,.1),.050,.042,m);ball(g,a.el,.043,M.joint);limb(g,a.el.clone().lerp(a.wr,.1),a.wr,.041,.030,m);hand(g,a,G,m);}
  for(const[l,m]of[[k.RL,M.R],[k.LL,M.L]]){ball(g,l.hj,.082,M.joint);limb(g,l.hj.clone().lerp(l.kn,.1),l.kn.clone().lerp(l.hj,.08),.078,.058,m);ball(g,l.kn,.059,M.joint);limb(g,l.kn.clone().lerp(l.ak,.1),l.ak.clone().lerp(l.kn,.05),.056,.042,m);
    const t=l.td.clone().addScaledVector(l.so,-l.td.dot(l.so)*(l.so.y<-.99||l.so.length()<.5?0:1)).normalize();limb(g,l.ak.clone().addScaledVector(t,-.03).addScaledVector(l.so,.05),l.ak.clone().addScaledVector(t,.17).addScaledVector(l.so,.06),.046,.036,m);}
  coat(g,k,P,C);if(withHat)hat(g,k.hat.p,k.hat.q,hs);return k;
}
// 敵の代わりの木人。当たると揺れる
function dummy(g,m,t){let a=0;for(const[h,p]of m.hits)if(t>=h){const u=t-h;a+=p*13*Math.exp(-5.5*u)*Math.sin(16*u+.35);}
  const d=new T.Group();limb(d,V(0,.0,0),V(0,.75,0),.05,.05,M.dummyDark);const b=add(d,new T.SphereGeometry(1,24,18),M.dummy);b.scale.set(.19,.34,.19);b.position.y=1.08;ball(d,V(0,1.55,0),.135,M.dummy);limb(d,V(0,1.22,-.34),V(0,1.22,.34),.035,.035,M.dummyDark);const f=add(g,new T.CylinderGeometry(.20,.24,.05,24),M.dummyDark);f.position.set(m.tx,.025,0);
  d.position.x=m.tx;d.rotation.z=-a*D;g.add(d);}
const star=(g,p,u,s)=>{if(u<0||u>.11)return;const r=s*.21*(u<.03?.45+u/.03*.55:1-(u-.03)/.08*.75),sh=new T.Shape();for(let i=0;i<18;i++){const a=i/18*Math.PI*2,q=r*(i%2?.42:1);i?sh.lineTo(Math.cos(a)*q,Math.sin(a)*q):sh.moveTo(Math.cos(a)*q,Math.sin(a)*q);}const o=add(g,new T.ShapeGeometry(sh),M.flash);o.position.copy(p);};
const tail=(g,a,b,r,mt=M.streak)=>{if(a.distanceTo(b)<.02)return;const d=b.clone().sub(a),c=add(g,new T.CylinderGeometry(r,r*.15,d.length(),10),mt);c.position.copy(a).addScaledVector(d,.5);c.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());};
const lp=(a,b,u)=>a.clone().lerp(b,u),bez=(a,b,c,d,u)=>{const v=1-u;return a.clone().multiplyScalar(v*v*v).addScaledVector(b,3*v*v*u).addScaledVector(c,3*v*u*u).addScaledVector(d,u*u*u);};
const hop=(a,b,y,u)=>{const p=lp(a,b,u),top=y-Math.max(a.y,b.y);p.y=a.y+(b.y-a.y)*u+4*(top+Math.abs(a.y-b.y)*.5)*u*(1-u);return p;};
const qz=a=>new T.Quaternion().setFromAxisAngle(V(0,0,1),a);
// 待機・被ダメージ・ガード・死亡の持ち物。道のり（track）をたどる
const RZ=a=>new T.Quaternion().setFromAxisAngle(V(0,0,1),a),inh=q=>({p:q.R.palm.clone().addScaledVector(q.R.d,.20),q:basis(q.R.d.clone().cross(q.R.n.clone().negate()).normalize(),q.R.n.clone().negate(),q.R.d.clone().negate())});
function anc(q,a){if(Array.isArray(a))return{p:V(a[0],a[1],a[2]),q:RZ((a[3]||0)*D),w:1};
  if(a==="L")return{p:q.L.tip.clone().addScaledVector(q.L.n,.03)};
  if(a.startsWith("N:")){const s=q.L.n.clone().cross(q.L.d).normalize();return{p:q.L.wr.clone().addScaledVector(q.L.d,.115).addScaledVector(s,+a.slice(2)*.045).addScaledVector(q.L.n,-.045)};}
  if(a==="head")return{p:q.hat.p,q:q.hat.q};if(a==="R")return inh(q);
  if(a==="hands")return{p:q.R.tip.clone().add(q.L.tip).multiplyScalar(.5).add(V(0,-.01,0)),q:q.hat.q};
  if(a==="open")return{p:q.R.palm.clone().add(V(.13,.02,.02)),q:RZ(80*D)}; // 口を敵に向ける
  return{p:q.R.palm.clone().add(V(.17,.0,0)),q:RZ(172*D)};} // cup：口を上に向ける
function track(m,t,L,k){let i=0;while(i<L.length-2&&L[i+1][0]<=t)i++;const[ta,a]=L[i],[tb,b0,o={}]=L[i+1];if(a===null)return null;const b=b0===null?a:b0,u=Math.min(1,Math.max(0,(t-ta)/(tb-ta)));
  if(o.top!=null){const A=anc(skel(at(m,ta)),a),B=anc(skel(at(m,tb)),b),p=hop(A.p,B.p,o.top,u),f=u*u*(3-2*u),q=A.q&&B.q?RZ(-2*Math.PI*(o.spin||0)*u).multiply(A.q.clone().slerp(B.q,f)):null;return{p,q,fly:u>0,sp:(o.spin||0)*2*Math.PI*u,flat:(A.w?1-u:0)+(B.w?u:0)>.97?1:0};}
  const A=anc(k,a),B=anc(k,b),f=u*u*(3-2*u);return{p:A.p.clone().lerp(B.p,f),q:A.q&&B.q?A.q.clone().slerp(B.q,f):null,sp:(o.roll||0)*2*Math.PI*f,flat:A.w&&B.w?1:0};}
function strike(g,m,t){const[a,h,to,how]=m.hit,B=V(...to),A0=V(2.1,to[1]+(how==="through"?0:.10),to[2]),thru=how==="through",ball2=p=>ball(g,p,.075,M.foe);if(t<a)return;
  if(t<h){const u=(t-a)/(h-a),p=A0.clone().lerp(B,u);tail(g,A0.clone().lerp(B,Math.max(0,u-(thru?.18:.35))),p,.06,M.foeTail);ball2(p);return;}
  if(thru)return;star(g,B.clone().add(V(0,0,.25)),t-h,how==="gone"?.9:1.5);if(how==="gone")return;const u=t-h;if(u<.42)ball2(B.clone().add(V(u*2.4,how==="up"?u*2.6-u*u*5:u*.8-u*u*7,.05)).max(V(-9,.075,-9)));}
function moveProps(g,m,t,k,guide){const c=track(m,t,m.coin||[[0,"L"],[m.len,"L"]],k);if(c&&!(guide&&(c.fly||c.flat))){const o=add(g,new T.CylinderGeometry(.048,.048,.012,24),M.gold);o.position.copy(c.p);c.flat?o.rotation.set(0,0,0):o.rotation.set(1.2+c.sp,0,.5);}
  if(m.hat){const h=track(m,t,m.hat,k);if(h&&!(guide&&h.fly))hat(g,h.p,h.q,k.hs);}
  if(m.fan){let i=0;const F=m.fan;while(i<F.length-2&&F[i+1][0]<t)i++;const w=t<F[0][0]||t>F[F.length-1][0]?0:F[i][1]+(F[i+1][1]-F[i][1])*sm((t-F[i][0])/(F[i+1][0]-F[i][0]));if(w>.02){const n=V(.62,0,.78),d0=k.L.d.clone().addScaledVector(n,-k.L.d.dot(n)).normalize(),s=d0.clone().cross(n).normalize(),o=k.L.palm.clone().addScaledVector(n,.03);
    for(let j=0;j<9;j++){const f=(j-4)*.33*w,d=d0.clone().multiplyScalar(Math.cos(f)).addScaledVector(s,Math.sin(f)),x=d.clone().cross(n).normalize(),z=1.0+1.15*w,G=new T.Group();card(G,V(0,0,0),basis(x.clone().negate(),d,x.clone().negate().cross(d)));G.position.copy(o).addScaledVector(d,.055+.075*z).addScaledVector(n,j*.006);G.scale.setScalar(z);g.add(G);}}}
  if(m.stream){const N=11,R=k.R.palm.clone().add(V(0,.045,0)),L=k.L.palm.clone().add(V(0,.045,0));if(t>.30&&t<2.60)for(let i=0;i<N;i++){let x=0;for(const[a,b,dir]of m.stream){if(t<a)break;const d=(b-a)*.45,st=a+(b-a-d)*i/(N-1),u=Math.min(1,Math.max(0,(t-st)/d));x=dir>0?u:1-u;}
    const p=R.clone().lerp(L,x);p.y+=.26*4*x*(1-x)*.5+i*.004;card(g,p,new T.Quaternion().setFromEuler(new T.Euler(-1.15+.5*Math.sin(x*Math.PI),0,(1-2*x)*1.1*(x>0&&x<1?1:.2))));}}
  if(m.hit&&!guide)strike(g,m,t);}
function props(g,m,t,k){ // 持ち物と飛び道具
  const K=s=>skel(at(m,s)),kind=m.kind,h=m.hits[0][0],hitP=V(m.tx-.2,1.3,.05),holdL=q=>q.L.tip.clone().addScaledVector(q.L.n,.03);
  if(kind==="coin"){
    if(t<m.rel)coin(g,holdL(k),1.2);else if(t<h){const a=holdL(K(m.rel)),u=(t-m.rel)/(h-m.rel),p=lp(a,hitP,u);tail(g,lp(a,hitP,Math.max(0,u-.55)),p,.03);coin(g,p,t*90);}
    else if(t<m.back)coin(g,hop(hitP,holdL(K(m.back)),2.28,(t-h)/(m.back-h)),t*26);else coin(g,holdL(k),1.2);star(g,hitP.clone().add(V(-.02,0,.25)),t-h,1.1);}
  if(kind==="toss"){const land=q=>q.L.palm.clone().addScaledVector(q.L.n,-.035);
    if(t<m.rel)coin(g,holdL(k),1.2);else if(t<m.back)coin(g,hop(holdL(K(m.rel)),land(K(m.back)),2.27,(t-m.rel)/(m.back-m.rel)),t*24);else if(t<1.36)coin(g,land(k),.0);else coin(g,lp(land(k),holdL(k),Math.min(1,(t-1.36)/.12)),t<1.48?t*24:1.2);star(g,V(m.tx-.18,1.12,.25),t-h,1.7);}
  if(kind==="cards"){
    const wave=(rel,hit,n,sp)=>{if(t>=rel&&t<hit+.0){const a=K(rel).R.tip,u=(t-rel)/(hit-rel);for(let i=0;i<n;i++){const o=(i-(n-1)/2),b=V(m.tx-.17,1.24+o*sp,.05-o*.02),p=lp(a,b,u);tail(g,lp(a,b,Math.max(0,u-.5)),p,.016);card(g,p,qz(t*40+i));}}
      if(t>=hit&&t<hit+.55)for(let i=0;i<n;i++){const u=t-hit,o=i-(n-1)/2,p=V(m.tx-.2-u*(.5+.25*((i*7)%3)),1.24+o*sp+u*(1.1+.3*((i*5)%3))-4.6*u*u,.12+.1*o);if(p.y>.05)card(g,p,new T.Quaternion().setFromEuler(new T.Euler(u*14+i,u*9,i+u*8)));}
      for(let i=0;i<n;i++)star(g,V(m.tx-.17,1.24+(i-(n-1)/2)*sp,.25),t-hit,.62);};
    wave(m.rel,m.hits[0][0],3,.16);wave(m.rel2,m.hits[1][0],5,.17);
    const inHand=(t>.05&&t<m.rel)?3:(t>.40&&t<m.rel2)?5:0;if(inHand){const a=k.R,s=a.n.clone().cross(a.d).normalize(),q0=basis(a.d.clone().cross(a.n).normalize(),a.d,a.n.clone().negate().multiplyScalar(-1)),w=Math.min(1,(t-(inHand===3?.05:.40))/.07);for(let i=0;i<inHand;i++){const f=(i-(inHand-1)/2)*.33*w,d=a.d.clone().multiplyScalar(Math.cos(f)).addScaledVector(s,-Math.sin(f)*-1);card(g,a.wr.clone().addScaledVector(a.d,.09).addScaledVector(d,.10).addScaledVector(a.n,.012+i*.004),basis(d.clone().cross(a.n).normalize(),d,d.clone().cross(a.n).normalize().cross(d)));}}
    if(t<.05||t>1.32)coin(g,holdL(k),1.2);}
  if(kind==="dice"){const sz=.27,held=q=>{const both=q.R.tip.clone().add(q.L.tip).multiplyScalar(.5);return{both,one:q.R.palm.clone().addScaledVector(q.R.d,.10).addScaledVector(q.R.n,.12)};},Q=(a,b)=>new T.Quaternion().setFromEuler(new T.Euler(b,0,a));
    if(t<.04)coin(g,holdL(k),1.2);else if(t<m.rel){const p=held(k),u=Math.min(1,Math.max(0,(t-.13)/.07));die(g,lp(p.both.add(V(0,.06,0)),p.one,u*u*(3-2*u)),Q(-.25+t*2,.35),sz*Math.min(1,(t-.04)/.09));}
    else{const a=held(K(m.rel)).one,f1=V(1.42,sz/2,.30),f2=V(1.18,sz/2,.34);let p,r;
      if(t<h){const u=(t-m.rel)/(h-m.rel);p=lp(a,hitP.clone().add(V(-.08,.04,0)),u);r=-t*30;tail(g,lp(a,p,.35),p,.09);}
      else if(t<.66){const u=(t-h)/(.66-h);p=hop(hitP.clone().add(V(-.08,.04,0)),f1,1.85,u);r=-Math.PI*2.5*(1-u)+Math.PI/2;}
      else if(t<.86){const u=(t-.66)/.20;p=hop(f1,f2,.40,u);r=Math.PI/2+Math.PI/2*u;}else{p=f2;r=Math.PI;}
      // 止まったとき、手前と上に目が見える向きにする
      const q=new T.Quaternion().setFromAxisAngle(V(0,0,1),r-Math.PI).premultiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-.35*Math.min(1,Math.max(0,(t-h)/.5)))),s=t>1.30?Math.max(0,1-(t-1.30)/.12):1;if(s>0)die(g,p,q,sz*s);}
    if(t>1.46)coin(g,holdL(k),1.2);star(g,hitP.clone().add(V(0,.02,.28)),t-h,1.5);}
  if(kind==="hat"){
    if(t<m.rel){if(t>.09){const u=Math.min(1,(t-.09)/.06),i=inh(k);hat(g,lp(k.hat.p,i.p,u),k.hat.q.clone().slerp(i.q,u));}}
    else{const a=inh(K(m.rel)).p,spin=new T.Quaternion().setFromAxisAngle(V(0,1,0),t*34),hp=hitP.clone().add(V(-.12,.08,0));
      if(t<h){const u=(t-m.rel)/(h-m.rel),p=lp(a,hp,u);tail(g,lp(a,hp,Math.max(0,u-.6)),p,.05);hat(g,p,qz(-.12).multiply(spin));}
      else if(t<m.back){const u=(t-h)/(m.back-h),e=K(m.back).hat,w=1-(1-u)*(1-u)*(1-.0),p=bez(hp,V(1.35,2.42,.2),V(e.p.x+.15,2.36,.1),e.p,u*.35+w*.65);hat(g,p,u>.8?qz(-.12*(1-u)).multiply(spin).slerp(e.q,(u-.8)/.2):qz(.25*Math.sin(u*3)).multiply(spin));}}
    if(t<.09||t>=1.1)coin(g,holdL(k),1.2);star(g,hitP.clone().add(V(0,.06,.28)),t-h,1.25);}
}
const scene=new T.Scene();scene.add(new T.HemisphereLight("#ffffff","#8a7f78",1.7));const sun=new T.DirectionalLight("#fff4e2",2.4);sun.position.set(-2,4,4);scene.add(sun);
const floor=new T.Mesh(new T.PlaneGeometry(30,3.2),new T.MeshBasicMaterial({color:"#d9d6d2"}));floor.rotation.x=-Math.PI/2;floor.position.y=-.012;scene.add(floor);
const cam=new T.PerspectiveCamera(14,1,.1,50);
const Rr=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});document.body.appendChild(Rr.domElement);Rr.setClearColor("#ececec");
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*k):a+(b-a)*k,E={in:k=>k*k,out:k=>1-(1-k)**3,io:k=>k*k*(3-2*k),lin:k=>k};
const at=(m,t)=>{const L=m.keys;let i=0;while(i<L.length-2&&L[i+1].at<t)i++;const A=L[i],B=L[i+1],k=E[B.e](Math.min(1,Math.max(0,(t-A.at)/(B.at-A.at)))),o={};for(const n in A)if(n!=="name"&&n!=="e"&&n!=="now")o[n]=mix(A[n],B[n],k);return o;};
// すその揺れ：腰に、ばねで遅れてついてくる
const DT=1/240,sim=MOTIONS.map(m=>{const out=[],P0=at(m,0);let x=P0.hip[0],z=0,yw=P0.yaw,vx=0,vz=0,vy=0,fl=0;const n=Math.ceil(m.len/DT),lap=m.cat==="idle"?n:0;
  for(let i=-lap;i<=n;i++){const P=at(m,(i<0?i+n:i)*DT),k=skel(P),tx=P.hip[0]-k.up.x*.22,tz=P.hip[2]-k.up.z*.22;vx+=((tx-x)*120-vx*11)*DT;vz+=((tz-z)*120-vz*11)*DT;vy+=((P.yaw-yw)*170-vy*15)*DT;x+=vx*DT;z+=vz*DT;yw+=vy*DT;fl+=(Math.min(.34,Math.abs(vy)*.00032)-fl)*DT*14;if(i>=0)out.push({x,z,yaw:yw,fl,w:lap?i/n*Math.PI*2:null});}
  return out;});
window.shot=(mi,t,w,h,o={})=>{const m=MOTIONS[mi];Rr.setSize(w,h,false);cam.aspect=w/h;floor.visible=!o.guide;M.coat.opacity=m.cat==="idle"?.75:.5;const mv=m.cat!=="attack",cx=o.cx??(mv?m.cx??0:.52),cy=o.cy??(mv?1.03:1.19);cam.position.set(cx,cy+.12,o.d??(mv?9.8:10.7));cam.lookAt(cx,cy,0);cam.updateProjectionMatrix();
  const g=new T.Group(),th=o.hold??t,k=figure(g,at(m,th),sim[mi][Math.min(sim[mi].length-1,Math.round(th/DT))],mv?!m.hat:(m.kind!=="hat"||t<=.09||t>=m.back),m.cat==="stance"||m.vest||o.vest);if(mv)moveProps(g,m,t,k,o.guide);else if(o.guide){if(t<=m.rel||t>=m.back)coin(g,k.L.tip.clone().addScaledVector(k.L.n,.03),1.2);}else{dummy(g,m,t);props(g,m,t,k);}scene.add(g);Rr.render(scene,cam);scene.remove(g);g.traverse(q=>q.geometry&&q.geometry.dispose());return Rr.domElement.toDataURL(o.png?"image/png":"image/jpeg",.95);};
// 点検：床に着いている足が滑っていないか、両足が同時に浮いていないか
window.check=()=>MOTIONS.map(m=>{const r=[];let a=at(m,0),run={RF:0,LF:0};for(let i=1;i<=m.len*120;i++){const t=i/120,b=at(m,t);for(const f of["RF","LF"]){const d=Math.hypot(b[f][0]-a[f][0],b[f][2]-a[f][2]);if(Math.max(a[f][1],b[f][1])<.012)run[f]+=d;else{if(run[f]>.015)r.push(`${f} ${run[f].toFixed(3)}m滑る 〜${t.toFixed(2)}`);run[f]=0;}}if(Math.min(b.RF[1],b.LF[1])>.03)r.push("両足が浮く "+t.toFixed(2));a=b;}for(const f in run)if(run[f]>.015)r.push(`${f} ${run[f].toFixed(3)}m滑る 〜終わり`);// 床より下に入っていないか（関節の低い所）
let lo={};for(let i=0;i<=m.len*60;i++){const k=skel(at(m,i/60)),J={頭:[k.head,.09],腰:[k.hip,.11],右ひじ:[k.R.el,.04],左ひじ:[k.L.el,.04],右手:[k.R.tip,.012],左手:[k.L.tip,.012],右ひざ:[k.RL.kn,.055],左ひざ:[k.LL.kn,.055],右足首:[k.RL.ak,.04],左足首:[k.LL.ak,.04]};for(const n in J){const d=J[n][0].y-J[n][1];if(d<-.03&&d<(lo[n]?.[0]??0))lo[n]=[d,i/60];}}
for(const n in lo)r.push(`${n}が床の下 ${lo[n][0].toFixed(2)} ${lo[n][1].toFixed(2)}秒`);return m.cat+" "+m.name+"："+(r.join("、")||"よい");});
window.info=MOTIONS.map(m=>({cat:m.cat,pick:m.pick,name:m.name,len:m.len,hits:m.hits,keys:m.keys.map(k=>[k.at,k.name])}));window.ok=1;
// コマの時間を選ぶ：名前のある姿勢は必ず入れ、残りは、コマとコマの差の2乗の合計が一番小さくなるように置く（動きの大きい所ほど細かくなる）。1コマは 1/30 秒より短くしない
const J=(m,mi,t)=>{const k=skel(at(m,t)),c=sim[mi][Math.min(sim[mi].length-1,Math.round(t/DT))],f=m.fan;let w=0;if(f)for(let i=0;i<f.length-1;i++)if(t>=f[i][0]&&t<=f[i+1][0])w=f[i][1]+(f[i+1][1]-f[i][1])*(t-f[i][0])/(f[i+1][0]-f[i][0]);
  return[k.head,k.chest,k.hip,k.R.el,k.L.el,k.R.tip,k.L.tip,k.RL.kn,k.LL.kn,k.RL.ak,k.LL.ak,V(c.x*.6,c.fl*.6,c.z*.6),V(w*.35,0,0)];};
window.pick=(mi,n,end,first,calm=.5)=>{ // calm：止まっている所にもコマを置く強さ
  const m=MOTIONS[mi],G=120,Z=Math.round(end*G),S=[0];let a=J(m,mi,0);
  for(let i=1;i<=Z;i++){const b=J(m,mi,i/G),d=a.map((p,j)=>p.distanceTo(b[j]));S.push(S[i-1]+d.reduce((x,y)=>x+y,0)/d.length+.5*Math.max(...d)+calm/G);a=b;}
  const key=new Map(m.keys.filter(k=>k.name&&k.at>0&&k.at<end-.001).map(k=>[Math.round(k.at*G),k.at])),steps=n+(first?-1:0)+(m.stay?0:1),D=[...Array(steps+1)].map(()=>Array(Z+1).fill(1e9)),P=D.map(()=>[]);D[0][0]=0;
  for(let c=1;c<=steps;c++)for(let j=1;j<=Z;j++)for(let i=j-1;i>=0;i--){if((j-i>=4||(key.has(i)&&key.has(j)))&&D[c-1][i]<1e9){const v=D[c-1][i]+(S[j]-S[i])**2;if(v<D[c][j]){D[c][j]=v;P[c][j]=i;}}if(key.has(i))break;}
  const o=[];for(let c=steps,j=Z;c>0;c--){o.unshift(j);j=P[c][j];}if(!m.stay)o.pop();if(first)o.unshift(0);return o.map(j=>key.get(j)??+(j/G).toFixed(3));};
// となりのコマとの間に、一番動く関節が何 m 動くか（コマ数が足りているかの目安）
window.gap=(mi,ts,loop)=>{const m=MOTIONS[mi],q=loop?[...ts,m.len]:[0,...ts];return q.slice(1).map((t,i)=>+Math.max(...J(m,mi,t).slice(0,11).map((p,j)=>p.distanceTo(J(m,mi,q[i])[j]))).toFixed(3));};
// 1コマの様子を数で返す（Muse への依頼文で、8体それぞれの違いを言葉にするため）。hem＝すその中心が腰からどれだけ後ろ（−）か
window.pose=(mi,t)=>{const m=MOTIONS[mi],P=at(m,t),C=sim[mi][Math.round(t/DT)],w=C.w??0;return{hip:P.hip[1],hand:P.LH[1],open:P.LG,head:P.hp,coin:!m.coin?.some((c,i)=>c[2]?.top&&t>m.coin[i-1][0]&&t<c[0]),hem:C.x-P.hip[0]-.070-.055*Math.sin(w-2.1)-.016*Math.sin(3*w-3.6)};};
