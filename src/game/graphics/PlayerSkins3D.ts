import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AvatarMood } from '../constants';
import { PLAYER_SKINS, type PlayerSkin } from '../shop/PlayerSkins';

const gold='#ffb942',ink='#211937',white='#fffcf4',rose='#ff6996',blue='#55faff';
const pair = (fn: (side: number) => void) => [-1, 1].forEach(fn);

export function paintPlayerFace(kind: PlayerSkin, mood: AvatarMood): T.CanvasTexture {
  const {accentColor: tone,top,bottom} = PLAYER_SKINS[kind];
  const c=document.createElement('canvas');c.width=384;c.height=256;
  const g=c.getContext('2d')!;g.translate(192,128);g.scale(1.28,256/(Math.PI*100));
  const grad=g.createLinearGradient(0,-75,0,105);grad.addColorStop(0,top);grad.addColorStop(1,bottom);
  g.fillStyle=grad;g.fillRect(-150,-160,300,320);
  const oval=(x:number,y:number,w:number,h:number,col:string,a=0)=>{g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fill()};
  const path=(d:string,col:string,w=0)=>{g.fillStyle=g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';w?g.stroke(new Path2D(d)):g.fill(new Path2D(d))};
  const dark=['beats', 'angel'].includes(kind);
  const pen=dark?tone:ink;
  if(kind==='pudding'){
    path('M-160 -180 H160 V-50 Q62 -71 61 -32 Q52 -4 46 -40 Q45 -55 15 -53 Q-30 -74 -45 -47 Q-66 -17 -73 -42 Q-94 -63 -160 -43Z','#bd541a');
  }
  if(kind==='fox') pair(s=>{g.save();g.scale(s,1);path('M10 -34 Q39 -65 94 -62 Q61 -49 53 -25 Q30 -39 10 -34 M62 1 L98 -23 L77 7 L56 15Z','#ec495d');g.restore()});
  if(kind==='capybara'||kind==='seal'||kind==='fox')oval(0,24, kind==='capybara'?36:29,24,kind==='capybara'?'#884020':'#fffcf0');
  if(kind==='dragon')oval(0,47,53,36,'#ffb857');
  pair(s=>{
    const x=34*s;
    if(kind==='panda')oval(x,-8,23,29,ink,.54*s);
    oval(53*s,14,13,6,dark?'#f073b2':'#ff879294',s*.09);
    const eye = kind==='panda' ? white : pen;
    if (mood==='charge') {
      path(`M${x-13*s} -4 l${27*s} -14`,eye,6);
      oval(x,-4,4,6,eye);
    } else if (mood==='shock') {
      oval(x,-8,16,19,white);
      oval(x,-7,7,10,ink);
      oval(x-3,-10,2,3,white);
    } else if (mood==='win' || (mood==='happy' && kind==='seal')) {
      path(`M${x-12} -4 q12 -22 24 0`,eye,5);
      path(`M${x+21*s} -22 l${9*s} -12 m${-1*s} 16 l${11*s} -3`,gold,4);
    } else if (mood==='happy') {
      oval(x,-9,15,17,ink);
      g.save();
      g.translate(x,-9);
      path('M0 -14 L4 -5 L14 -4 L7 3 L9 13 L0 8 L-9 13 L-7 3 L-14 -4 L-4 -5 Z','#ffe26a');
      g.restore();
    } else if (kind==='capybara')path('M'+(x-10)+' -6 q10 4 21 0',ink,5);
    else if(kind==='beats'||kind==='angel') {
      g.shadowBlur=9;g.shadowColor=tone;
      if(kind==='beats')oval(x,-8,8,16,tone);
      else path('M'+(x-13)+' -7 q12 -14 26 0',tone,5);
      g.shadowBlur=0;
    } else {
      const size=['seal', 'panda', 'bunny'].includes(kind)?11:15;
      oval(x,-9,size,size*1.23,kind==='panda'?'#45334d':ink);
      oval(x,-6,size*.76,size*.85,['wizard', 'dragon'].includes(kind)?'#ffa835':kind==='fox'?'#b13561':'#54528a');
      oval(x,-10,size*.67,size*.84,ink);
      oval(x-3,-14,4.3,4.6,white);oval(x+5,-5,1.9,2,white);
      if(['fox', 'wizard', 'bunny'].includes(kind))path('M'+(x+s*10)+' -16 l'+(s*8)+' -7',ink,3.5);
      if(kind==='dragon')path('M'+(x-s*15)+' -24 l'+(s*31)+' -13',ink,7);
    }
    if(kind==='seal')for(let n=0;n<3;n++)oval(s*(26+n*6),21+n%2*5,1.4,1.4,'#6680a1');
  });
  if (mood==='shock') {
    oval(0,26,10,15,ink);oval(0,33,6,4,rose);
    oval(65,-24,6,11,'#70d4ff',-.18);
  } else if (mood==='charge') {
    path('M-14 26 Q0 12 14 26',pen,5);
  } else if (mood==='win' || mood==='happy') {
    path('M-23 15 Q0 22 23 15 Q18 47 0 47 Q-18 47 -23 15',ink);
    oval(0,38,11,6,rose);
  } else if(['seal', 'capybara', 'panda', 'fox', 'bunny'].includes(kind)){
    oval(0,13,8,5,kind==='bunny'?rose:ink);
    path('M-15 26 Q-6 35 0 17 Q6 35 15 26',ink,3);
  }else if(['pudding', 'dragon', 'jellyfish'].includes(kind)){
    path('M-19 17 Q0 23 19 17 Q16 43 0 43 Q-16 43 -19 17',ink);
    oval(0,35,10,5,rose);
    if(kind==='dragon')path('M-17 17 l7 12 4 -10 M17 17 l-7 12 -4 -10',white);
  }else path('M-13 19 Q0 33 15 17',pen,4);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export type Act = 'enter' | 'win' | 'lose';
export type PlayerMotion = (time: number, mood: AvatarMood, act?: Act, reduced?: boolean) => void;
type Tick = (time: number, mood: AvatarMood, celebrate: boolean) => void;
type Point = [number, number, number];

// Only independently animated pieces need separate draw calls. Bake all fixed
// ornaments into a single vertex-coloured mesh in local model coordinates.
function batchFixed(root: T.Group, moving: Set<T.Object3D>) {
  const pieces: T.BufferGeometry[] = [];
  for (const part of [...root.children]) {
    if (!(part instanceof T.Mesh) || moving.has(part)) continue;
    part.updateMatrix();
    const src = part.geometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    geo.applyMatrix4(part.matrix);
    const count = geo.getAttribute('position').count;
    const colors = new T.BufferAttribute(new Float32Array(3 * count), 3);
    const { r, g, b } = part.material.color;
    for (let k=0; k<count; k++) colors.setXYZ(k,r,g,b);
    geo.setAttribute('color', colors);
    pieces.push(geo);
    root.remove(part);
  }
  if (pieces.length) {
    const material = new T.MeshStandardMaterial({vertexColors: true, roughness: .36, metalness: .08});
    root.add(new T.Mesh(mergeGeometries(pieces),material));
  }
}

export function buildPlayerAccessories(parent: T.Object3D, kind: PlayerSkin, radius: number): PlayerMotion {
  // Models face +Z in the design sheet. Rotate once to the table's +X convention.
  const root = new T.Group();
  root.scale.setScalar(radius);
  root.rotation.y = Math.PI / 2;
  parent.add(root);
  let target = root;
  const moving = new Set<T.Object3D>();
  const ticks: Tick[] = [];
  let act: Act | undefined, reduced = false;
  const ease = (t:number) => T.MathUtils.smoothstep(t,0,1);
  function animate<M extends T.Object3D>(obj: M, fn: (obj:M,t:number,scored:boolean,mood:AvatarMood)=>void) {
    moving.add(obj);
    ticks.push((t,mood,scored) => fn(obj,t,scored,mood));
    return obj;
  }
  const materials = new Map<string,T.MeshStandardMaterial>();
  function paint(color:string) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({
      color, roughness:.34, metalness:color===gold ? .34 : .03,
      emissive:color, emissiveIntensity:color===blue ? .52 : .08,
    }));
    return materials.get(color)!;
  }
  function part(geo:T.BufferGeometry,col:string,x:number,y:number,z:number,w=1,h=w,d=w,angle=0) {
    const mesh=new T.Mesh(geo,paint(col));
    mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    mesh.rotation.z=angle;
    target.add(mesh);
    return mesh;
  }
  const sphere=new T.SphereGeometry(1,20,14);
  type Args=[color:string,x:number,y:number,z:number,w:number,h?:number,d?:number,angle?:number];
  const ball=(...args: Args)=>part(sphere,...args);
  const crystal=(...args: Args)=>part(new T.OctahedronGeometry(1),...args);
  function ring(col:string,x:number,y:number,z:number,r:number,t:number,flat=false) {
    const m=part(new T.TorusGeometry(r,t,7,48),col,x,y,z);
    if(flat)m.rotation.x=Math.PI/2;
    return m;
  }
  function line(col:string,t:number,...points:Point[]) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return part(new T.TubeGeometry(curve,18,t,7,false),col,0,0,0);
  }
  function flower(x:number,y:number,z:number,r:number) {
    for(let n=0;n<5;n++){
      const a=n*1.2566;
      ball(rose,x+Math.sin(a)*r,y+Math.cos(a)*r,z,r*.65,r,r*.43,-a);
    }
    ball('#ffda62',x,y,z+.058,r*.64);
  }

  // Reuse a single instanced mesh per effect. No particle allocation on a shot.
  function particles(count:number,color:string,shape:T.BufferGeometry,
      step:(obj:T.Object3D,u:number,k:number,t:number)=>void, speed:number, charge=false) {
    const cloud = new T.InstancedMesh(shape,paint(color),count);
    const pose = new T.Object3D();
    cloud.frustumCulled=false;
    cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(cloud);
    animate(cloud,(mesh,t,scored,mood)=>{
      mesh.visible=!reduced && (scored || (charge && mood==='charge'));
      if (!mesh.visible) return;
      for (let k=0;k<count;k++) {
        const u=(t*speed+k/count)%1;
        step(pose,u,k,t);
        pose.scale.multiplyScalar(Math.sin(u*Math.PI));
        pose.updateMatrix();
        mesh.setMatrixAt(k,pose.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    });
  }
  function shower(color:string, count:number, length:number) {
    particles(count,color,sphere,(o,u,k,t)=>{
      const a = k*2.4;
      o.position.set(Math.cos(a)*1.27+.17*Math.sin(t*3+a),1.5-2.7*u,Math.sin(a)*1.18);
      o.rotation.set(a+t,t*4+a,u*5);
      o.scale.set(.05,length,.022);
    },.78);
  }

  // Move a multi-piece ornament around one hinge as a single mesh.
  function cluster(pivot: Point, draw: () => void) {
    const group = new T.Group();
    target = group;
    draw();
    target = root;
    group.position.set(...pivot);
    for (const child of group.children) child.position.sub(group.position);
    batchFixed(group,moving);
    root.add(group);
    return group;
  }
  switch (kind) {
    case 'seal':
      pair(s=>animate(ball('#c2e6ff',s*.91,-.38,0,.18,.39,.20,s*.82),(fin,t,score)=>{
        fin.position.x=s*(.91-(act==='win'?.69*Math.abs(Math.sin(t*7)):0));
        fin.position.z=act==='win'?1.08:0;
        fin.rotation.z=s*(.82+(score ? .51:.21)*Math.sin(t*(score?13:3)));
      }));
      animate(cluster([-.32,.94,.05],()=>{
      ball('#447be3',-.32,.94,.05,.58,.256,.54,.3);
      ball('#ffdc75',-.41,1.20,.04,.10);
      ring(white,-.31,.97,.568,.102,.024);
            }),(hat,t)=>{hat.rotation.z=act==='lose'?-.76*ease(t-.25):0;hat.position.x=-.32+(act==='lose'?-.43*ease(t):0);});
      pair(s=>line('#8b624b',.017,[s*.38,-.2,.918],[s*.69,-.13,.83],[s*.9,-.14,.7]));
      break;
    case 'capybara':
      pair(s=>{ball('#8a4333',s*.68,.7,.02,.21,.22,.15);ball('#4a2331',s*.68,.715,.13,.128,.124,.055)});
      animate(cluster([0,1.18,0],()=>{
        ball('#ff9024',0,1.18,0,.36,.29,.36);
        ball('#56be6a',.126,1.51,.02,.22,.08,.1,.39);
      }),(fruit,t,score)=>{
        fruit.position.set(0,1.18+(score ? .27:.065)*Math.abs(Math.sin(t*3)),0);
        fruit.rotation.z=Math.sin(t*3)*.14;
        if(act==='lose'){
          const u=ease((t-.28)/1.55);
          fruit.position.set(1.47*Math.sin(u*1.76),1.18-2.22*u*u,.28*u);
          fruit.rotation.z=-u*6;
        }else if(act==='win')fruit.position.y=1.18+.73*Math.abs(Math.sin(t*3.5));
      });
      for(let n=0;n<2;n++) {
        animate(line('#f5f0e0',.018,[0,0,0],[.05,.1,0],[0,.21,0]),(steam,t)=>{
          const u=(t*.62+n*.5)%1;
          steam.position.set((n?1:-1)*.43+.06*Math.sin(u*7),1+u*.48,0);
          steam.scale.setScalar(Math.sin(u*Math.PI));
        });
      }
      break;
    case 'pudding':
      animate(cluster([0,.9,0],()=>{
        for(let j=0;j<4;j++)ball(white,.052*Math.sin(2*j),.94+j*.115,0,.48-j*.09,.17,.44-j*.08);
        ball('#e81d47',.23,1.39,.03,.206);
        line('#693932',.026,[.24,1.53,0],[.32,1.69,0],[.46,1.77,.02]);
      }),(cherry,t,score)=>{
        cherry.rotation.z=Math.sin(t*5)*(score ? .32:.13);
        cherry.rotation.y=act==='win'?ease((t-.32)/1.6)*Math.PI*2:0;
        cherry.scale.y=1+Math.sin(t*11)*(score ? .12:.035);
      });
      pair(s=>ball('#ffdc79',s*.86,.24,.12,.20));
      break;
    case 'panda':
      pair(s=>{ball(ink,s*.68,.68,0,.36,.355,.26);ball('#4d435a',s*.68,.7,.18,.24,.22,.1);animate(ball(ink,s*.70,-.56,.54,.19,.27,.2,-s*.26),(paw,t,score)=>{
          paw.position.y=score?-.24+.22*Math.sin(t*11+s):-.56;
          paw.rotation.z=s*(score ? .5*Math.sin(t*11):-.26);
          if (act) {
            const wave=act==='enter' && s===1 ? ease((t-2.1)*3) : 0;
            const cover=act==='lose'?ease((t-.38)*2)*(1-(s===1?.65:0)*ease((t-2.25)*3)):0;
            const heart=act==='win'?ease((t-.82)*2.4):0;
            paw.position.set(s*(.70-.36*cover-.40*heart+.33*wave),
              -.56+.73*cover+.10*heart+wave*(.78+.15*Math.sin(12*t)),.54+.55*cover+.56*heart);
            paw.rotation.z=s*(-.26+.5*cover-.42*heart)+wave*.62*Math.sin(12*t);
            if (!paw.children.length) {
              for (const [x,y,r] of [[0,-.19,.42],[-.43,.29,.17],[0,.48,.17],[.43,.29,.17]]) {
                const pad=new T.Mesh(sphere,paint('#fd99ae'));
                pad.position.set(x,y,.91);
                pad.scale.set(r,.8*r,.13);
                paw.add(pad);
              }
            }
            paw.scale.set(.19+.09*cover,.27+.09*cover,.2);
          }
        })});
      line('#4a8d38',.042,[-.69,.87,.46],[-.05,1.12,.45],[.82,.85,.42]);
      animate(cluster([.45,1,.48],()=>{
        for(let k=0;k<3;k++)ball(k%2?'#5bc973':'#269554',.26+.19*k,1.15-k*.11,.48,.27,.094,.051,.82-k*.86);
      }),(leaf,t)=>leaf.rotation.z=.19*Math.sin(t*3));
      break;
    case 'beats':
      line(ink,.112,[-1,0,0],[-.79,.87,0],[0,1.17,0],[.79,.87,0],[1,0,0]);
      animate(line(blue,.024,[-1,0,.09],[-.79,.87,.09],[0,1.17,.09],[.79,.87,.09],[1,0,.09]),(band,t,score)=>{
        band.material.emissiveIntensity=act==='lose'?.55*(1-ease(t/1.6)):score?1.3+Math.sin(t*14):.55+.45*Math.sin(t*6);
      });
      pair(s=>{
        ball('#343260',s,0,.08,.253,.45,.34);
        ball(rose,s*1.07,0,.19,.19,.364,.24);
        ball(ink,s*1.1,0,.24,.178,.32,.23);
        for(let k=0;k<3;k++)animate(ball(blue,s*(1.036+.06*k),0,.48,.021,.1,.024),(bar,t,score)=>{
          bar.visible=act!=='lose'||t<.72+k*.43;
          bar.scale.y=.05+(score ? .21:.08)*Math.abs(Math.sin((score?12:4)*t+k));
        });
      });
      line(ink,.042,[1,-.22,.4],[.89,-.43,.55],[.47,-.51,.92]);ball(blue,.47,-.51,.92,.14,.07,.08);
      break;
    case 'diver':
      pair(s=>{
        ball('#108699',s*.95,0,.05,.23,.37,.32);
        if (parent.userData.stage) {
          const mist=ball('#d3f7ff',s*.41,.1,1.035,.335,.335,.022);
          mist.material.transparent=true;
          animate(mist,(fog,t)=>{fog.visible=act==='lose';fog.material.opacity=.76*ease(t-.2);});
        }
        ring('#07535e',s*.41,.1,.895,.394,.08);ring(gold,s*.41,.1,.939,.354,.032);
        animate(line('#fff8d9',.023,[s*.27,.299,.96],[s*.39,.34,.97],[s*.53,.32,.97]),
          (glint,t)=>glint.position.x=.087*Math.sin(2*t));
      });
      ball('#0e7985',0,.09,.94,.127,.062,.07);
      line('#118fa0',.081,[.9,0,.17],[1.11,.28,.24],[1.11,1.08,.24]);ball(gold,1.11,1.08,.24,.126,.16,.125);
      for(let j=0;j<3;j++)animate(ring('#aaf3ff',1,1,.24,.082,.015),(bubble,t)=>{
        const u=(t*.9+j/3)%1;
        bubble.position.set(1.11+.12*Math.sin(t*4+j),1.19+u*.68,.24);
        bubble.scale.setScalar(Math.sin(u*Math.PI));
      });
      break;
    case 'fox':
      pair(s=>{
        animate(cluster([s*.6,.75,0],()=>{
          ball('#ff637b',s*.66,.79,0,.309,.605,.265,-s*.52);
          ball('#ffbcc0',s*.67,.82,.14,.195,.445,.16,-s*.52);
        }),(ear,t,score)=>ear.rotation.z=act==='lose'?-s*1.26*ease(t-.16):s*(score ? .23:.13)*Math.sin(t*10)*Math.pow(Math.cos(1.6*t),6));
        ball(white,s*.81,-.23,0,.41,.16,.31,s*.39);
      });
      shower(rose,13,.091);
      flower(.66,.76,.55,.154);flower(.88,.48,.52,.098);
      break;
    case 'wizard':
      ball('#32235f',-.09,.78,0,1.21,.139,1.13,-.13);
      part(new T.CylinderGeometry(.16,.74,.87,32), '#48348d',-.22,1.16,0,1,1,1,.32);
      ring(gold,-.132,.93,0,.636,.064,true).rotation.y=-.13;
      animate(cluster([-.34,1.46,0],()=>{
        ball('#48348d',-.49,1.49,0,.31,.135,.19,.37);
        crystal(gold,-.782,1.31,.035,.13,.235,.13);
      }),(tip,t)=>tip.rotation.z=.32*Math.sin(t*3));
      crystal(gold,.126,.932,.658,.182,.209,.072);
      let orbit=0, previous=0;
      ticks.push((time,_,score)=>{
        orbit=act ? time*(score?3.75:1) : orbit+Math.min(.1,time-previous)*(score?3.75:1);
        previous=time;
      });
      for(let k=0;k<5;k++)animate(crystal('#ffdd83',0,0,0,.084,.19,.05),(star,t)=>{
        const a=orbit+k*2*Math.PI/5;
        star.position.set(1.23*Math.cos(a),.20*Math.sin(2*a)-.14-.71*Math.sin(a),1.04*Math.sin(a));
        if(act==='win')star.position.y+=1.39*ease(t);
        star.rotation.y=a;
        star.scale.y=.13+.07*Math.sin(a*4);
      });
      break;
    case 'dragon':
      pair(s=>{
        line('#58203d',.152,[.54*s,.71,0],[.86*s,1.0,0],[.83*s,1.28,0]);
        part(new T.ConeGeometry(.16,.46,24),gold,.78*s,1.39,0,1,1,1,.33*s);
        for(let k=0;k<3;k++)crystal(k===1?gold:'#e73524',s*(1.02-.04*k),.28-k*.287,0,.16,.422,.16,-s*1.01);
      });
      for(let k=0;k<3;k++)animate(crystal('#ffbc33',0,1.12-k*.213,.08+.29*k,.175,.36-k*.06,.17),(scale,t,_,mood)=>{
        scale.material.emissiveIntensity=mood==='charge'?1.4:.35+.33*Math.sin(t*3);
      });
      particles(20,'#ff7a15',new T.OctahedronGeometry(1),(o,u,k,t)=>{
        const a=k*2.4;
        o.position.set(.77*Math.cos(a)*(1+u),.8+u*.97,.68*Math.sin(a));
        o.scale.set(.066,.19,.066);
        o.rotation.z=.34*Math.sin(6*t+a);
      },1.48,true);
      break;
    case 'jellyfish':
      animate(ball('#6b65ef',0,.67,0,1.128,.779,.95),(cap,t)=>{
        cap.material.color.setHSL(act==='win'?(t*.52)%1:.61+.13*Math.sin(t*1.8),.86,.65);
        cap.scale.x=1.128-(act==='lose'?.52*ease(t):0);
        cap.scale.y=.78+.044*Math.sin(t*4);
      });
      for(let k=0;k<11;k++){
        const a=k*Math.PI/10;
        ball(k%2?blue:'#cfa6ff',Math.cos(a)*.96,.49+.042*Math.cos(4*a),Math.sin(a)*.88,.21,.158,.205);
      }
      pair(s=>{
        ball(blue,.44*s,1.12,.575,.132,.099,.13);
        for(let k=0;k<2;k++)animate(line(k?blue:'#cb93ff',.044,[s*(1-.23*k),.53,0],[s*(1.22-.21*k),0,.25],[s*(1.11-.18*k),-.47,.19],[s*(1.23-.26*k),-.92+k*.17,.23]),(tendril,t)=>{
          tendril.rotation.z=.155*Math.sin(t*4+k+s);
          tendril.position.y=-s*tendril.rotation.z;
        });
      });
      ball(white,0,1.21,.629,.082);
      for(let k=0;k<2;k++){
        const ripple=ring(blue,0,-.95,0,1,.025,true);
        ripple.material=ripple.material.clone();
        ripple.material.transparent=true;
        ripple.material.depthWrite=false;
        animate(ripple,(wave,t,score)=>{
        const u=(t+k*.5)%1;
        wave.visible=score;
        wave.scale.set(.5+u,.5+u,1);
        wave.position.y=-.95-.29*u;
        wave.material.opacity=1-u;
        });
      }
      break;
    case 'bunny':
      ring(gold,0,.21,-.42,1.236,.035);
      pair(s=>{
        animate(cluster([.39*s,.83,.02],()=>{
          ball(white,.39*s,1.13,.02,.236,.687,.224,-s*.23);
          ball('#f2a7bf',.39*s,1.14,.138,.14,.529,.141,-s*.23);
        }),(ear,t,score)=>{
          ear.position.set(.39*s,.83,.02);
          ear.rotation.x=0;
          ear.rotation.z=.18*Math.sin((score?8:3)*t+s);
          if(act==='lose'){
            const u=ease((t-.13)/1.15);
            ear.rotation.x=u*2.79;
            ear.position.z=.02+u*.99;
            ear.position.y=.83-u*.48;
          }
        });
        crystal(gold,1.23*s,.2,0,.093,.208,.08);
      });
      shower('#ffd26c',19,.065);
      animate(part(new T.TorusGeometry(.145,.049,7,24,4.4),gold,0,0,0),(moon,t)=>{
        moon.position.set(1.23*Math.cos(t),.21+1.23*Math.sin(t),-.35);
        moon.rotation.z=t-2.2;
      });
      flower(.59,.75,.56,.121);
      ring(gold,0,.56,.83,.14,.034);crystal(gold,0,.48,.879,.046,.123,.052);
      break;
    case 'angel':
      animate(cluster([0,.22,-.5],()=>{
        ring(gold,0,.22,-.5,1.28,.035);
        ring('#ffe8b0',0,.22,-.5,1.19,.014);
        for(let k=0;k<12;k++)crystal(gold,1.28*Math.sin(k*.5236),.22+1.28*Math.cos(k*.5236),-.47,.053,.12,.064,-k*.5236);
      }),(dial,t,score)=>dial.rotation.z=act==='enter'?Math.min(t,.73)*1.3:score?t*2.5:t*.48);
      shower('#ffdc96',17,.139);
      pair(s=>{
        animate(cluster([.92*s,.12,0],()=>{
          for(let k=0;k<4;k++){
            const x=s*(1.22-k*.052),y=.48-k*.219;
            ball(k%2?'#ffda8c':white,x,y,0,.121,.51-.04*k,.19,-s*(.82+.17*k));
          }
        }),(wing,t,score)=>{
          wing.rotation.z=s*(.13*Math.sin(t*3)+(score ? .24:0));
          wing.scale.x=score?1.26:.91;
          if(act==='lose')wing.rotation.z=-s*1.33*ease(t);
          if(act==='enter')wing.scale.x=.16+1.09*ease(t-.68);
        });
        ring(gold,.93*s,.12,.39,.213,.05);ball('#884af6',.93*s,.12,.4,.171);
      });
      ring(gold,0,1.09,0,.697,.056,true);crystal(gold,0,.63,.84,.157,.246,.082);
      crystal(blue,0,.64,.908,.071,.14,.048);
  }

  batchFixed(root,moving);
  return (time,mood,phase,low)=>{
    act=phase;
    reduced=!!low;
    const scored=mood==='win'||mood==='happy';
    for (const tick of ticks) tick(time,mood,scored);
  };
}
