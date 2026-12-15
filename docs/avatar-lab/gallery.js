// Open /docs/avatar-lab/ with Vite. Original model studies, excluded from the game build.
import * as T from 'three';
import { createAvatarHead, getAvatarFaceTexture } from '../../src/game/graphics/AvatarArt';
import { addEclipseCrown } from '../../src/game/graphics/EclipseCrown';

const styles = [
  ['海盐团子','小鳍轻摆 · 进球眨眼','#94daff','#f8fdff','#b2dbff'],
  ['柚子水豚','柚子弹跳 · 热气飘起','#ffbd73','#f2b875','#98472a'],
  ['焦糖布丁','奶冻颤动 · 樱桃摇摆','#ff9885','#fff3a2','#ffad43'],
  ['青竹熊猫','竹叶轻晃 · 得分挥爪','#9ce7a2','#fffef4','#cdd8dd'],
  ['霓虹节拍','耳机灯带 · 进球跳动音阶','#59f5ee','#444779','#11102e'],
  ['深海邮差','潜水镜反光 · 气泡上浮','#5ed8ff','#ffbd72','#e84e36'],
  ['春日灵狐','狐耳轻颤 · 进球飘落花瓣','#ff9fb6','#fff4e8','#ffcaca'],
  ['星夜巫师','帽尖摆动 · 星屑绕行','#be9cff','#b8a3fa','#6042be'],
  ['赤焰幼龙','熔纹呼吸 · 蓄力冒火 · 喷星火','#ff855e','#ff7648','#991e30'],
  ['极光水母','伞冠变色 · 触须律动 · 水波扩散','#71eeff','#a2f7ff','#6c62e9'],
  ['月宫玉兔','长耳摆动 · 弯月环绕 · 桂花雨','#ffce87','#fffbf6','#e8c3ed'],
  ['时轮天使','机械翼展开 · 星环旋转 · 金羽落下','#f4ce76','#53587d','#111935'],
];
const renderer = new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
const camera = new T.OrthographicCamera(-2.05,2.05,2.05,-2.05,.1,50);
camera.position.set(0,.84,9);camera.lookAt(0,.21,0);
const scene=new T.Scene();
scene.add(new T.HemisphereLight(0xfffaff,0xa9a1d2,1.57));
for (const [x,y,z,c,p] of [[-3,5,4,0xfff3df,2.05],[4,1,-3,0x8addff,3.4],[1,-3,3,0xfcc9ef,.55]]) {
  const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l);
}
const gold='#ffb942',ink='#211937',white='#fffcf4',rose='#ff6996',blue='#55faff';
const materials = new Map();
function paint(color) {
  if (!materials.has(color)) materials.set(color, new T.MeshPhysicalMaterial({
    color,roughness:.34,clearcoat:.24,metalness:color===gold?.34:.03,emissive:color,emissiveIntensity:color===blue?.52:.055,
  }));
  return materials.get(color);
}
let root;
function part(geo,col,x,y,z,w=1,h=w,d=w,angle=0) {
  const mesh=new T.Mesh(geo,typeof col==='string'?paint(col):col);
  mesh.scale.set(w,h,d);mesh.position.set(x,y,z);mesh.rotation.z=angle;root.add(mesh);
  return mesh;
}
const sphere=new T.SphereGeometry(1,36,26);
const ball=(...args)=>part(sphere,...args);
const crystal=(...args)=>part(new T.OctahedronGeometry(1),...args);
const ring=(col,x,y,z,r,t,flat=false)=>{const m=part(new T.TorusGeometry(r,t,10,80),col,x,y,z);if(flat)m.rotation.x=Math.PI/2;return m};
const line=(col,t,...points)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),26,t,9,false),col,0,0,0);
const pair=fn=>[-1,1].forEach(fn);
function flower(x,y,z,r) {
  for(let n=0;n<5;n++){const a=n*1.2566;ball(rose,x+Math.sin(a)*r,y+Math.cos(a)*r,z,r*.65,r,r*.43,-a)}
  ball('#ffda62',x,y,z+.058,r*.64);
}
function face(i) {
  const [,,tone,top,bottom]=styles[i];
  const c=document.createElement('canvas');c.width=768;c.height=512;
  const g=c.getContext('2d');g.translate(384,256);g.scale(2.56,512/(Math.PI*100));
  const grad=g.createLinearGradient(0,-75,0,105);grad.addColorStop(0,top);grad.addColorStop(1,bottom);
  g.fillStyle=grad;g.fillRect(-150,-160,300,320);
  const oval=(x,y,w,h,col,a=0)=>{g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fill()};
  const path=(d,col,w=0)=>{g.fillStyle=g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';w?g.stroke(new Path2D(d)):g.fill(new Path2D(d))};
  const dark=[4,11].includes(i);
  const pen=dark?tone:ink;
  if(i===2){
    path('M-160 -180 H160 V-50 Q62 -71 61 -32 Q52 -4 46 -40 Q45 -55 15 -53 Q-30 -74 -45 -47 Q-66 -17 -73 -42 Q-94 -63 -160 -43Z','#bd541a');
  }
  if(i===6) pair(s=>{g.save();g.scale(s,1);path('M10 -34 Q39 -65 94 -62 Q61 -49 53 -25 Q30 -39 10 -34 M62 1 L98 -23 L77 7 L56 15Z','#ec495d');g.restore()});
  if(i===1||i===0||i===6)oval(0,24, i===1?36:29,24,i===1?'#884020':'#fffcf0');
  if(i===8)oval(0,47,53,36,'#ffb857');
  pair(s=>{
    const x=34*s;
    if(i===3)oval(x,-8,23,29,ink,.54*s);
    oval(53*s,14,13,6,dark?'#f073b2':'#ff879294',s*.09);
    if (i===1)path('M'+(x-10)+' -6 q10 4 21 0',ink,5);
    else if(i===4||i===11) {
      g.shadowBlur=20;g.shadowColor=tone;
      if(i===4)oval(x,-8,8,16,tone);
      else path('M'+(x-13)+' -7 q12 -14 26 0',tone,5);
      g.shadowBlur=0;
    } else {
      const size=[0,3,10].includes(i)?11:15;
      oval(x,-9,size,size*1.23,i===3?'#45334d':ink);
      oval(x,-6,size*.76,size*.85,[7,8].includes(i)?'#ffa835':i===6?'#b13561':'#54528a');
      oval(x,-10,size*.67,size*.84,ink);
      oval(x-3,-14,4.3,4.6,white);oval(x+5,-5,1.9,2,white);
      if([6,7,10].includes(i))path('M'+(x+s*10)+' -16 l'+(s*8)+' -7',ink,3.5);
      if(i===8)path('M'+(x-s*15)+' -24 l'+(s*31)+' -13',ink,7);
    }
    if(i===0)for(let n=0;n<3;n++)oval(s*(26+n*6),21+n%2*5,1.4,1.4,'#6680a1');
  });
  if([0,1,3,6,10].includes(i)){
    oval(0,13,8,5,i===10?rose:ink);
    path('M-15 26 Q-6 35 0 17 Q6 35 15 26',ink,3);
  }else if([2,8,9].includes(i)){
    path('M-19 17 Q0 23 19 17 Q16 43 0 43 Q-16 43 -19 17',ink);
    oval(0,35,10,5,rose);
    if(i===8)path('M-17 17 l7 12 4 -10 M17 17 l-7 12 -4 -10',white);
  }else path('M-13 19 Q0 33 15 17',pen,4);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  part(createAvatarHead(1),new T.MeshPhysicalMaterial({map,roughness:.48,clearcoat:.14,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.15}),0,0,0).rotation.y=-Math.PI/2;
  pair(s=>ball(tone,s*.135,-1.04,.55,.18,.105,.09,s*.2));ball(gold,0,-1.04,.64,.086);
}

function dress(i) {
  switch (i) {
    case 0:
      pair(s=>ball('#c2e6ff',s*.91,-.38,0,.18,.39,.20,s*.82));
      ball('#447be3',-.32,.94,.05,.58,.256,.54,.3);
      ball('#ffdc75',-.41,1.20,.04,.10);
      ring(white,-.31,.97,.568,.102,.024);
      pair(s=>line('#8b624b',.017,[s*.38,-.2,.918],[s*.69,-.13,.83],[s*.9,-.14,.7]));
      break;
    case 1:
      pair(s=>{ball('#8a4333',s*.68,.7,.02,.21,.22,.15);ball('#4a2331',s*.68,.715,.13,.128,.124,.055)});
      ball('#ff9024',0,1.18,0,.36,.29,.36);
      ball('#56be6a',.126,1.51,.02,.22,.08,.1,.39);
      break;
    case 2:
      for(let j=0;j<4;j++)ball(white,.052*Math.sin(2*j),.94+j*.115,0,.48-j*.09,.17,.44-j*.08);
      ball('#e81d47',.23,1.39,.03,.206);
      line('#693932',.026,[.24,1.53,0],[.32,1.69,0],[.46,1.77,.02]);
      pair(s=>ball('#ffdc79',s*.86,.24,.12,.20));
      break;
    case 3:
      pair(s=>{ball(ink,s*.68,.68,0,.36,.355,.26);ball('#4d435a',s*.68,.7,.18,.24,.22,.1);ball(ink,s*.70,-.56,.54,.19,.27,.2,-s*.26)});
      line('#4a8d38',.042,[-.69,.87,.46],[-.05,1.12,.45],[.82,.85,.42]);
      for(let k=0;k<3;k++)ball(k%2?'#5bc973':'#269554',.26+.19*k,1.15-k*.11,.48,.27,.094,.051,.82-k*.86);
      break;
    case 4:
      line(ink,.112,[-1,0,0],[-.79,.87,0],[0,1.17,0],[.79,.87,0],[1,0,0]);
      line(blue,.024,[-1,0,.09],[-.79,.87,.09],[0,1.17,.09],[.79,.87,.09],[1,0,.09]);
      pair(s=>{
        ball('#343260',s,0,.08,.253,.45,.34);
        ball(rose,s*1.07,0,.19,.19,.364,.24);
        ball(ink,s*1.1,0,.24,.178,.32,.23);
        for(let k=0;k<3;k++)ball(blue,s*(1.036+.06*k),0,.48,.017,k===1?.145:.072,.024);
      });
      line(ink,.042,[1,-.22,.4],[.89,-.43,.55],[.47,-.51,.92]);ball(blue,.47,-.51,.92,.14,.07,.08);
      break;
    case 5:
      pair(s=>{
        ball('#108699',s*.95,0,.05,.23,.37,.32);
        ring('#07535e',s*.41,.1,.895,.394,.08);ring(gold,s*.41,.1,.939,.354,.032);
        line('#fff8d9',.023,[s*.27,.299,.96],[s*.39,.34,.97],[s*.53,.32,.97]);
      });
      ball('#0e7985',0,.09,.94,.127,.062,.07);
      line('#118fa0',.081,[.9,0,.17],[1.11,.28,.24],[1.11,1.08,.24]);ball(gold,1.11,1.08,.24,.126,.16,.125);
      for(let j=0;j<3;j++)ring('#aaf3ff',1+.14*Math.sin(j*3.8),1.36+j*.18,.24,.095-j*.02,.015);
      break;
    case 6:
      pair(s=>{
        ball('#ff637b',s*.66,.79,0,.309,.605,.265,-s*.52);
        ball('#ffbcc0',s*.67,.82,.14,.195,.445,.16,-s*.52);
        ball(white,s*.81,-.23,0,.41,.16,.31,s*.39);
      });
      flower(.66,.76,.55,.154);flower(.88,.48,.52,.098);
      break;
    case 7:
      ball('#32235f',-.09,.78,0,1.21,.139,1.13,-.13);
      part(new T.CylinderGeometry(.16,.74,.87,32), '#48348d',-.22,1.16,0,1,1,1,.32);
      ring(gold,-.132,.93,0,.636,.064,true).rotation.y=-.13;
      ball('#48348d',-.49,1.49,0,.31,.135,.19,.37);
      crystal(gold,-.782,1.31,.035,.13,.235,.13);
      crystal(gold,.126,.932,.658,.182,.209,.072);
      pair(s=>crystal('#ffdd83',s*1.21,.17,.13,.084,.19,.05));
      break;
    case 8:
      pair(s=>{
        line('#58203d',.152,[.54*s,.71,0],[.86*s,1.0,0],[.83*s,1.28,0]);
        part(new T.ConeGeometry(.16,.46,24),gold,.78*s,1.39,0,1,1,1,.33*s);
        for(let k=0;k<3;k++)crystal(k===1?gold:'#e73524',s*(1.02-.04*k),.28-k*.287,0,.16,.422,.16,-s*1.01);
      });
      for(let k=0;k<3;k++)crystal('#ffbc33',0,1.12-k*.213,.08+.29*k,.175,.36-k*.06,.17);
      break;
    case 9:
      ball('#6b65ef',0,.67,0,1.128,.779,.95);
      for(let k=0;k<11;k++){
        const a=k*Math.PI/10;
        ball(k%2?blue:'#cfa6ff',Math.cos(a)*.96,.49+.042*Math.cos(4*a),Math.sin(a)*.88,.21,.158,.205);
      }
      pair(s=>{
        ball(blue,.44*s,1.12,.575,.132,.099,.13);
        for(let k=0;k<2;k++)line(k?blue:'#cb93ff',.044,[s*(1-.23*k),.53,0],[s*(1.22-.21*k),0,.25],[s*(1.11-.18*k),-.47,.19],[s*(1.23-.26*k),-.92+k*.17,.23]);
      });
      ball(white,0,1.21,.629,.082);
      break;
    case 10:
      ring(gold,0,.21,-.42,1.236,.035);
      pair(s=>{
        ball(white,.39*s,1.13,.02,.236,.687,.224,-s*.23);
        ball('#f2a7bf',.39*s,1.14,.138,.14,.529,.141,-s*.23);
        crystal(gold,1.23*s,.2,0,.093,.208,.08);
      });
      flower(.59,.75,.56,.121);
      ring(gold,0,.56,.83,.14,.034);crystal(gold,0,.48,.879,.046,.123,.052);
      break;
    case 11:
      ring(gold,0,.22,-.5,1.28,.035);ring('#ffe8b0',0,.22,-.5,1.19,.014);
      for(let k=0;k<12;k++)crystal(gold,1.28*Math.sin(k*.5236),.22+1.28*Math.cos(k*.5236),-.47,.053,.12,.064,-k*.5236);
      pair(s=>{
        for(let k=0;k<4;k++){
          const x=s*(1.22-k*.052),y=.48-k*.219;
          ball(k%2?'#ffda8c':white,x,y,0,.121,.51-.04*k,.19,-s*(.82+.17*k));
        }
        ring(gold,.93*s,.12,.39,.213,.05);ball('#884af6',.93*s,.12,.4,.171);
      });
      ring(gold,0,1.09,0,.697,.056,true);crystal(gold,0,.63,.84,.157,.246,.082);
      crystal(blue,0,.64,.908,.071,.14,.048);
  }
}
function render(i) {
  if(root)scene.remove(root);
  root=new T.Group();scene.add(root);
  if(i===12) {
    const map=getAvatarFaceTexture('eclipse','base');
    const head=part(createAvatarHead(1),new T.MeshPhysicalMaterial({map,roughness:.46,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.26}),0,0,0);
    head.rotation.y=-Math.PI/2;
    const crown=new T.Group();head.add(crown);addEclipseCrown(crown,1);
    camera.zoom=1.19;camera.updateProjectionMatrix();
    renderer.setSize(160,160);
  } else {
    face(i);dress(i);
    root.rotation.y=i%2?.16:-.16;
    renderer.setSize(680,680);
  }
  renderer.render(scene,camera);
  return renderer.domElement.toDataURL();
}
styles.forEach(([name,effect,tone],i)=>{
  const card=document.createElement('article');
  card.style.setProperty('--accent',tone+'40');
  card.style.setProperty('--tone',tone);
  card.innerHTML=`<i>${String.fromCharCode(65+i)}</i><img src="${render(i)}"><section><em>${[280,420,620,880][Math.floor(i/3)]} 币</em><strong>${name}</strong><p>${effect}</p></section>`;
  document.querySelector('main').appendChild(card);
});
window.icon=render(12);
