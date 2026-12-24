import * as T from "three"; import { SETS } from "./poses.mjs";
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
  const g=new T.Group(),hip=V(...P.hip),fr=a=>V(Math.sin(a*D),0,Math.cos(a*D)),rt=a=>V(-Math.cos(a*D),0,Math.sin(a*D));
  const pf=fr(P.yaw),pr=rt(P.yaw),up=V(0,Math.cos(P.lean*D),0).addScaledVector(pf,Math.sin(P.lean*D)).normalize(),r0=rt(P.cy),cr=r0.clone().addScaledVector(up,-r0.dot(up)).normalize();
  const chest=hip.clone().addScaledVector(up,.36),neck=hip.clone().addScaledVector(up,.54);
  const egg=(p,u,ri,s,m)=>{const o=new T.Mesh(new T.SphereGeometry(1,26,18),m);o.position.copy(p);o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ri,u,ri.clone().cross(u).normalize()));o.scale.set(...s);g.add(o);};
  egg(hip.clone().addScaledVector(up,.02),V(0,1,0),pr,[.19,.14,.145],M.body);ball(g,hip.clone().addScaledVector(up,.14),.13,M.joint);egg(chest,up,cr,[.24,.225,.165],M.body);limb(g,neck.clone().addScaledVector(up,-.03),neck.clone().addScaledVector(up,.06),.06,.055,M.joint);
  const cp=Math.cos(P.hp*D),hf=V(Math.sin(P.hy*D)*cp,-Math.sin(P.hp*D),Math.cos(P.hy*D)*cp).normalize(),hv=up.clone().lerp(V(0,1,0),.4*Math.max(0,Math.cos(P.lean*D))),hu=hv.addScaledVector(hf,-hv.dot(hf)).normalize(),hr=hu.clone().cross(hf).normalize(),hc=neck.clone().addScaledVector(up,.17).addScaledVector(hf,.03);
  egg(hc,hu,hr.clone().negate(),[.1,.13,.112],M.body);const nose=new T.Mesh(new T.ConeGeometry(.018,.05,12),M.joint);nose.position.copy(hc).addScaledVector(hf,.118);nose.quaternion.setFromUnitVectors(V(0,1,0),hf);g.add(nose);for(const s of[-1,1])ball(g,hc.clone().addScaledVector(hf,.098).addScaledVector(hr,s*.038).addScaledVector(hu,.024),.013,M.joint);
  for(const[s,H,m]of[[1,P.RH,M.R],[-1,P.LH,M.L]]){
    const sh=chest.clone().addScaledVector(up,.12).addScaledVector(cr,s*.265),pole=V(0,-1,0).addScaledVector(cr,s*.45).addScaledVector(pf,-.3),[el,wr]=ik(sh,V(...H),.31,.29,pole);
    ball(g,sh,.092,m);limb(g,sh.clone().lerp(el,.12),el.clone().lerp(sh,.1),.05*BK,.043*BK,m);ball(g,el,.043*BK,M.joint);limb(g,el.clone().lerp(wr,.1),wr,.043*BK,.034*BK,m);const fd=wr.clone().sub(el).normalize(),hand=wr.clone().addScaledVector(fd,.05);ball(g,hand,.062,m);
    if(s>0){const k=V(...P.RK).normalize();{const o=hand.clone().lerp(V(...P.SP),P.sd),lim=-Math.max(0,o.y-.025)/.84;if(k.y<lim){const h=Math.hypot(k.x,k.z)||1,n=Math.sqrt(1-lim*lim);k.set(k.x/h*n,lim,k.z/h*n);}}const c=new T.Group();limb(c,V(0,-.13,0),V(0,.1,0),.017,.017,M.grip);const b=new T.Mesh(new T.CylinderGeometry(.006,.036,.74,4),M.blade);b.position.y=.47;b.scale.z=.4;c.add(b);const q=new T.Mesh(new T.BoxGeometry(.24,.03,.03),M.band);q.position.y=.1;c.add(q);c.position.copy(hand).lerp(V(...P.SP),P.sd);c.quaternion.setFromUnitVectors(V(0,1,0),k);g.add(c);}
    else{const c=new T.Group();c.add(new T.Mesh(plate,M.shield));for(const y of[.26,-.24])c.add(new T.Mesh(grid(y>0?.63:.6,.09,y,.012),M.band));c.rotation.set((P.S[1])*D,P.S[0]*D,P.S[2]*D,"YXZ");const n=V(0,0,1).applyEuler(c.rotation);c.position.copy(hand).addScaledVector(n,.11).lerp(V(...P.ZP),P.zd);
      const low=c.position.y-.66*Math.abs(Math.cos(P.S[1]*D));if(low<.0)c.position.y-=low;g.add(c);}
  }
  for(const[s,F,toe,m]of[[1,P.RF,P.toeR,M.R],[-1,P.LF,P.toeL,M.L]]){
    const hj=hip.clone().addScaledVector(pr,s*.115).add(V(0,-.03,0)),yd=fr(F[3]),an=V(F[0],F[1]+.1+Math.sin(Math.max(0,toe)*D)*.17,F[2]),[kn,ak]=ik(hj,an,.42,.41,yd.clone().add(V(.25,.1,0)));
    ball(g,hj,.095,M.joint);limb(g,hj.clone().lerp(kn,.1),kn.clone().lerp(hj,.08),.078*BK,.06*BK,m);ball(g,kn,.06*BK,M.joint);limb(g,kn.clone().lerp(ak,.1),ak.clone().lerp(kn,.05),.057*BK,.042*BK,m);
    const td=yd.clone().multiplyScalar(Math.cos(toe*D)).add(V(0,-Math.sin(toe*D),0));limb(g,ak.clone().addScaledVector(td,-.03).add(V(0,-.05,0)),ak.clone().addScaledVector(td,.18).add(V(0,-.06,0)),.048,.04,m);
  }
  return g;
}
const scene=new T.Scene();scene.add(new T.HemisphereLight("#ffffff","#8a7f78",1.7));const sun=new T.DirectionalLight("#fff4e2",2.4);sun.position.set(-2,4,4);scene.add(sun);
const floor=new T.Mesh(new T.PlaneGeometry(30,3.2),new T.MeshBasicMaterial({color:"#d9d6d2"}));floor.rotation.x=-Math.PI/2;floor.position.y=-.012;scene.add(floor);
const cam=new T.PerspectiveCamera(16,1,.1,50);cam.position.set(.06,1.25,9.6);cam.lookAt(.06,.98,0);
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});document.body.appendChild(R.domElement);R.setClearColor("#ececec");
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*k):a+(b-a)*k,E={in:k=>k*k,out:k=>1-(1-k)**3,io:k=>k*k*(3-2*k),lin:k=>k};
const at=(m,t)=>{const L=m.keys;let i=0;while(i<L.length-2&&L[i+1].at<t)i++;const A=L[i],B=L[i+1],k=E[B.e](Math.min(1,Math.max(0,(t-A.at)/(B.at-A.at)))),o={};for(const n in A)if(n!=="name"&&n!=="e")o[n]=mix(A[n],B[n],k);return o;};
window.plain=()=>{floor.visible=false;cam.position.set(.40,1.30,9.8);cam.lookAt(.40,1.22,0);};
window.shot=(set,m,t,w,h)=>{R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();const g=figure(at(SETS[set][m],t));scene.add(g);R.render(scene,cam);scene.remove(g);return R.domElement.toDataURL("image/jpeg",.94);};
window.info=Object.fromEntries(Object.entries(SETS).map(([n,L])=>[n,L.map(m=>({name:m.name,len:m.len,hit:m.hit??null,keys:m.keys.filter(k=>k.name).map(k=>[k.at,k.name])}))]));window.ok=1;