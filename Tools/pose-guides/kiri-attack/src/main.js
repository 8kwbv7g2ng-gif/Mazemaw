import * as T from "three"; import { POSES } from "./poses.mjs";
const D=Math.PI/180, V=(x,y,z)=>new T.Vector3(x,y,z);
const wood=c=>new T.MeshStandardMaterial({color:c,roughness:.62});
const M={body:wood("#d9b98c"),R:wood("#d98a5a"),L:wood("#6f94b8"),joint:wood("#5b4636"),blade:new T.MeshStandardMaterial({color:"#e8edf2",roughness:.25,metalness:.2}),grip:wood("#3a2a22")};
function limb(g,a,b,r1,r2,m){const d=b.clone().sub(a),l=d.length(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());const c=new T.Mesh(new T.CylinderGeometry(r2,r1,l,28),m);c.position.copy(a).addScaledVector(d,.5);c.quaternion.copy(q);g.add(c);ball(g,a,r1,m);ball(g,b,r2,m);}
function ball(g,p,r,m,s){const o=new T.Mesh(new T.SphereGeometry(r,28,20),m);o.position.copy(p);s&&o.scale.set(...s);g.add(o);return o;}
function ik(a,t,l1,l2,pole){const d=t.clone().sub(a);let L=Math.min(d.length(),(l1+l2)*.995);d.normalize();const e=a.clone().addScaledVector(d,L);const c=(l1*l1+L*L-l2*l2)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-c*c));const p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();return [a.clone().addScaledVector(d,c).addScaledVector(p,h),e];}
function figure(P){
  const g=new T.Group(), hip=V(...P.hip);
  const qy=new T.Quaternion().setFromAxisAngle(V(0,1,0),P.yaw*D), pf=V(0,0,1).applyQuaternion(qy), pr=V(-1,0,0).applyQuaternion(qy);       // 前と、本人の右
  const cy=P.yaw-P.twist, qc=new T.Quaternion().setFromAxisAngle(V(0,1,0),cy*D), f0=V(0,0,1).applyQuaternion(qc), r=V(-1,0,0).applyQuaternion(qc);
  const lf=pf.clone(), up=V(0,1,0).multiplyScalar(Math.cos(P.lean*D)).addScaledVector(lf,Math.sin(P.lean*D)).normalize();
  const cr=r.clone().addScaledVector(up,-r.dot(up)).normalize(), cf=cr.clone().cross(up).normalize(); if(cf.dot(f0)<0)cf.negate();
  const waist=hip.clone().addScaledVector(up,.14), chest=hip.clone().addScaledVector(up,.37), neck=hip.clone().addScaledVector(up,.54);
  // 胴
  const box=(p,u,ri,s,m)=>{const o=new T.Mesh(new T.SphereGeometry(1,32,24),m);o.position.copy(p);const fw=ri.clone().cross(u).normalize();o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ri,u,fw));o.scale.set(...s);g.add(o);};
  box(hip.clone().addScaledVector(up,.02),V(0,1,0),pr,[.155,.125,.115],M.body); ball(g,waist,.098,M.joint); box(chest,up,cr,[.185,.205,.122],M.body);
  limb(g,neck.clone().addScaledVector(up,-.02),neck.clone().addScaledVector(up,.08),.045,.043,M.joint);
  // 頭（右＝敵を見る）
  const hy=cy+P.head, hf=V(Math.sin(hy*D),-.08,Math.cos(hy*D)).normalize(), hc=neck.clone().addScaledVector(up,.10).add(V(0,.10,0)).addScaledVector(hf,.02);
  const hu=V(0,1,0).addScaledVector(hf,-hf.y).normalize(), hr=hu.clone().cross(hf).normalize(); const hd=new T.Mesh(new T.SphereGeometry(1,32,24),M.body);hd.position.copy(hc);hd.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(hr,hu,hf));hd.scale.set(.092,.125,.108);g.add(hd);
  const nose=new T.Mesh(new T.ConeGeometry(.018,.05,16),M.joint);nose.position.copy(hc).addScaledVector(hf,.115).addScaledVector(hu,-.012);nose.quaternion.setFromUnitVectors(V(0,1,0),hf);g.add(nose);
  for(const s of[-1,1])ball(g,hc.clone().addScaledVector(hf,.094).addScaledVector(hr,s*.036).addScaledVector(hu,.022),.012,M.joint);
  const sp=h=>chest.clone().addScaledVector(cf,h[0]).addScaledVector(cr,h[1]).addScaledVector(up,h[2]), dir=k=>V(0,0,0).addScaledVector(cf,k[0]).addScaledVector(cr,k[1]).addScaledVector(up,k[2]).normalize();
  for(const [s,H,K,m] of[[1,P.RH,P.RK,M.R],[-1,P.LH,P.LK,M.L]]){
    const sh=chest.clone().addScaledVector(up,.115).addScaledVector(cr,s*.205), pole=V(0,-.9,0).addScaledVector(cr,s*.55).addScaledVector(cf,-.35);
    const [el,wr]=ik(sh,sp(H),.285,.26,pole); ball(g,sh,.062,M.joint); limb(g,sh.clone().lerp(el,.12),el.clone().lerp(sh,.1),.05,.041,m); ball(g,el,.043,M.joint); limb(g,el.clone().lerp(wr,.1),wr,.04,.029,m);
    const fd=wr.clone().sub(el).normalize(), hand=wr.clone().addScaledVector(fd,.055); ball(g,wr,.031,M.joint); ball(g,hand,.046,m);
    const k=dir(K); limb(g,hand.clone().addScaledVector(k,-.075),hand.clone().addScaledVector(k,.07),.014,.014,M.grip);
    const b=new T.Mesh(new T.ConeGeometry(.026,.36,4),M.blade);b.position.copy(hand).addScaledVector(k,.255);b.quaternion.setFromUnitVectors(V(0,1,0),k);b.scale.z=.45;g.add(b);
  }
  for(const [s,F,toe,m] of[[1,P.RF,P.toeR||0,M.R],[-1,P.LF,P.toeL||0,M.L]]){
    const hj=hip.clone().addScaledVector(pr,s*.092).add(V(0,-.03,0)), yd=V(Math.sin(F[3]*D),0,Math.cos(F[3]*D)), an=V(F[0],F[1]+.085+Math.sin(Math.max(0,toe)*D)*.17,F[2]);
    const [kn,ak]=ik(hj,an,.41,.40,yd.clone().multiplyScalar(1).add(V(.25,.1,0))); ball(g,hj,.075,M.joint); limb(g,hj.clone().lerp(kn,.1),kn.clone().lerp(hj,.08),.078,.055,m); ball(g,kn,.057,M.joint); limb(g,kn.clone().lerp(ak,.1),ak.clone().lerp(kn,.05),.052,.034,m); ball(g,ak,.037,M.joint);
    const td=yd.clone().multiplyScalar(Math.cos(toe*D)).add(V(0,-Math.sin(toe*D),0)); const heel=ak.clone().addScaledVector(td,-.035).add(V(0,-.048,0)), tip=ak.clone().addScaledVector(td,.165).add(V(0,-.055,0)); limb(g,heel,tip,.037,.03,m);
  }
  return g;
}
const scene=new T.Scene();scene.add(new T.HemisphereLight("#ffffff","#8a7f78",1.7));const sun=new T.DirectionalLight("#fff4e2",2.4);sun.position.set(-2,4,4);scene.add(sun);
const cam=new T.PerspectiveCamera(16,1000/560,.1,50);cam.position.set(.14,1.12,7.9);cam.lookAt(.14,.93,0);
const R=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});document.body.appendChild(R.domElement);
window.shot=(i,w,h,bg)=>{R.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();R.setClearColor(bg||"#ececec",bg==="none"?0:1);const g=figure(typeof i==="number"?POSES[i]:i);scene.add(g);R.render(scene,cam);scene.remove(g);return R.domElement.toDataURL("image/png");};window.names=POSES.map(p=>p.name);
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i],k)):typeof a==="number"||typeof b==="number"?(a||0)+((b||0)-(a||0))*k:a;
window.at=t=>{const L=[...POSES,{...POSES[0],at:1.2}];let i=0;while(i<L.length-2&&L[i+1].at<t)i++;const A=L[i],B=L[i+1];let k=Math.min(1,Math.max(0,(t-A.at)/(B.at-A.at)));k=i===2?k*k:k*k*(3-2*k);const o={};for(const n of new Set([...Object.keys(A),...Object.keys(B)]))if(n!=="name")o[n]=mix(A[n],B[n],k);return o;};
window.ok=1;
