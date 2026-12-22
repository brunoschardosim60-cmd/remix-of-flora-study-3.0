import * as T from "three";
import type { LabGroup } from "./labModels";
import { capillaryBed, endothelium, heartFibres, vascularMesh } from "./coronaryBed";
import { coronaryPath, oxygenShift } from "./coronaryPath";
import { cardiacPart } from "./cardiacVessels";

const { lerp, smoothstep: smooth } = T.MathUtils;
const zAxis = new T.Vector3(0,0,1);
// Transporta a orientação da câmera sem trocar de eixo nas curvas verticais.
export function insideFrames(path: ReturnType<typeof coronaryPath>) {
  const frames:T.Quaternion[]=[];
  const previous=zAxis.clone(), rotation=new T.Quaternion();
  for(let i=0;i<=800;i++) {
    const t=i/800;
    const tangent=path.at(t-.002).p.sub(path.at(t+.002).p).normalize();
    const q=new T.Quaternion().setFromUnitVectors(previous,tangent);
    rotation.premultiply(q).normalize();
    frames.push(rotation.clone());
    previous.copy(tangent);
  }
  return frames;
}
const logarithmic = (a:number,b:number,t:number) => a*Math.pow(b/a,t);
type Stage = { model: LabGroup; pivot: T.Group; content: T.Group; scene: T.Scene; camera: T.PerspectiveCamera };

// Disco bicôncavo com depressão central e borda arredondada. A forma alonga-se
// ao passar em fila nos capilares. O tamanho das hemácias é ampliado na vista macro.
function disc(detail:number) {
  const g = new T.SphereGeometry(1,detail,Math.round(detail*.7));
  const p=g.attributes.position;
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i);
    p.setZ(i,p.getZ(i)*(.14+.62*(x*x+y*y)));
  }
  g.computeVertexNormals();
  const narrow = p.clone();
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i);
    narrow.setZ(i,p.getZ(i)*1.17+.52*(.55-x*x-y*y));
  }
  g.morphAttributes.position=[narrow];
  return g;
}

// Amostra a coluna de sangue em unidades de raio. Assim o espaçamento não
// cresce abruptamente quando a câmera percorre um trecho longo em pouco tempo.
export function bloodColumn(path:ReturnType<typeof coronaryPath>) {
  const count=1800, units=[0];
  let last=path.at(0);
  for (let i=1;i<=count;i++) {
    const p=path.at(i/count);
    units.push(units[i-1]+p.p.distanceTo(last.p)*2/(p.r+last.r));
    last=p;
  }
  return function offset(t:number,distance:number) {
    const i=Math.min(count-1,Math.floor(t*count));
    const location=lerp(units[i],units[i+1],t*count-i)+distance;
    if (location<0 || location>units[count]) return -1;
    let lo=0,hi=count;
    while(hi-lo>1) {
      const mid=(lo+hi)>>1;
      if (units[mid]<location) lo=mid; else hi=mid;
    }
    return (lo+(location-units[lo])/(units[hi]-units[lo]))/count;
  };
}

function blood(path: ReturnType<typeof coronaryPath>, tracks: ReturnType<typeof capillaryBed>) {
  const group = new T.Group();
  const hero = new T.Mesh(disc(42),new T.MeshStandardMaterial({roughness:.31,metalness:.035}));
  hero.material.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=vec3(1.0,.58,.16)*pow(rim,2.1)*1.6;
      #include <opaque_fragment>`);
  };
  const crowd = new T.InstancedMesh(disc(18),new T.MeshStandardMaterial({roughness:.44}),560);
  const column=bloodColumn(path);
  const instance = new T.Mesh(crowd.geometry, crowd.material);
  const bubbles = new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({
    color:"#99f9fc",emissive:"#56c3cb",emissiveIntensity:1.2,roughness:.22 }),24);
  group.add(crowd,hero,bubbles);
  crowd.frustumCulled=bubbles.frustumCulled=false;
  const red = new T.Color("#ec3430"), dark=new T.Color("#841531");
  const cell=new T.Object3D(), tint=new T.Color(), tangent=new T.Vector3();
  const eyePoint=new T.Vector3();
  function draw(t:number,clock:number,inside:number,overview:number,camera:T.PerspectiveCamera) {
    group.updateWorldMatrix(true,false);
    let count=0;
    function place(lane:number,u:number,main:boolean,seed:number) {
      const track=tracks[lane];
      const {p,r}=track.at(u);
      tangent.subVectors(track.at(Math.min(track.end,u+.00035)).p,track.at(Math.max(track.start,u-.00035)).p).normalize();
      const narrow=smooth(Math.min(u,1-u),.335,.415);
      // As paredes próximas da câmera desaparecem para deixar a via em foco
      // visível. Retira também as células desses vasos do primeiro plano.
      const range=eyePoint.copy(p).applyMatrix4(group.matrixWorld).distanceTo(camera.position);
      const visibility=main ? 1 : lerp(smooth(range,4.05,5.35)*(1-smooth(range,7.6,9.8)),1,inside);
      if (visibility<.045) return;
      const size=r*lerp(main ? .42 : .25,.76,narrow)*(main ? 1+overview*1.45 : visibility);
      const mesh=main ? hero : cell;
      mesh.position.copy(p);
      mesh.quaternion.setFromUnitVectors(zAxis,tangent);
      if (!main) {
        mesh.translateX(.42*r*(1-narrow)*Math.cos(seed*2.4));
        mesh.translateY(.35*r*(1-narrow)*Math.sin(seed*2.4));
      }
      mesh.rotateY((1-narrow)*(.46+.53*Math.sin(clock*1.5+seed))+.13+narrow*.18);
      mesh.rotateX(.23+.15*Math.sin(seed+clock));
      mesh.scale.set(size,size,size);
      tint.copy(red).lerp(dark,oxygenShift(u));
      if (main) {
        hero.material.color.copy(tint);
        hero.morphTargetInfluences![0]=narrow;
        hero.material.emissive.copy(tint).multiplyScalar(.48);
      } else {
        cell.updateMatrix();
        crowd.setMatrixAt(count,cell.matrix);
        instance.morphTargetInfluences![0]=narrow;
        crowd.setMorphAt(count,instance);
        crowd.setColorAt(count++,tint.multiplyScalar(.57+.22*Math.cos(seed*10)));
      }
    }
    place(0,t,true,0);
    for (let lane=0;lane<tracks.length;lane++) {
      const {start,end}=tracks[lane];
      if (t < start-.06 || t>end+.06) continue;
      if (lane && (inside>.9 || overview>.7)) continue;
      const n=lane ? 6 : 35;
      for (let j=-n;j<=n;j++) {
        if (!lane && !j) continue;
        const u=column(t, (j+(lane ? (lane*.618)%1 : 0))*2.65);
        if (u>=start && u<=end && (inside<.92 || (j>0 && Math.abs(t-u)<.04))) place(lane,u,false,j+lane*29);
      }
    }
    crowd.count=count;
    crowd.instanceMatrix.needsUpdate=true;
    if (crowd.morphTexture) crowd.morphTexture.needsUpdate=true;
    if (crowd.instanceColor) crowd.instanceColor.needsUpdate=true;
    // As partículas ilustram a difusão de O₂ para a fibra, não a saída da hemácia.
    const exchange=smooth(t,.39,.445)*(1-smooth(t,.555,.61));
    bubbles.visible = exchange>0;
    if (exchange) {
      for(let j=0;j<24;j++) {
        const u=(clock*.53+j*.618)%1;
        const p=path.at(.428+.14*((j*13)%24)/24).p;
        p.addScaledVector(path.normal,-.001-u*.008).addScaledVector(path.lateral,(.008+Math.sin(j*17)*.004)*u);
        cell.position.copy(p);
        cell.scale.setScalar(.00046*Math.sin(Math.PI*u)*exchange);
        cell.updateMatrix();
        bubbles.setMatrixAt(j,cell.matrix);
      }
      bubbles.instanceMatrix.needsUpdate=true;
    }
  }
  return {group,draw};
}

function disposeTree(group:T.Group) {
  group.removeFromParent();
  const geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>();
  group.traverse(object=>{
    if (!(object instanceof T.Mesh)) return;
    if (object instanceof T.InstancedMesh) object.dispose();
    geometries.add(object.geometry);
    for (const mat of [object.material].flat()) materials.add(mat);
  });
  geometries.forEach(g=>g.dispose());
  materials.forEach(m=>m.dispose());
}

// A câmera continua na cena do órgão. As coordenadas do vaso, do leito e das
// hemácias passam pela mesma transformação do coração. Só muda o enquadramento.
export function coronaryScene(stage:Stage, index:number, lane=0) {
  const {model,pivot,content,camera,scene}=stage;
  const frame=model.cardiacFrame!;
  const source=coronaryPath(index), tracks=capillaryBed(source,lane);
  const path={...source,at:tracks[0].at};
  const mm=frame.elements[0]/1000;
  const route=new T.Group();
  route.scale.setScalar(mm);
  route.position.set(0,1.3,0).applyMatrix4(frame);
  model.root.add(route);
  const wall = new T.Mesh(vascularMesh(tracks),endothelium());
  wall.renderOrder=2;
  const fibres=heartFibres(path), cells=blood(path,tracks);
  fibres.position.subVectors(path.at(.5).p,source.at(.5).p);
  route.add(wall,fibres,cells.group);
  const saved = model.items.map(({mesh,raw})=>{
    const material=mesh.material as T.MeshStandardMaterial;
    const visible=mesh.visible, opacity=material.opacity;
    const transparent=material.transparent, depthWrite=material.depthWrite, side=material.side;
    const weights=mesh.morphTargetInfluences?.slice();
    material.transparent=true; material.depthWrite=false; material.side=T.FrontSide; material.needsUpdate=true;
    mesh.visible=true;
    return {mesh,material,visible,opacity,transparent,depthWrite,side,weights,vessel:!!cardiacPart(raw)?.vessel,atrium:raw==="Right atrium"};
  });
  const fog=scene.fog;
  const mist=new T.Fog("#271721",6.35,10);
  const base=new T.Quaternion(), target=new T.Vector3();
  const matrix=new T.Matrix4();
  const microscopic=new T.Quaternion().setFromRotationMatrix(matrix.makeBasis(path.axis,path.lateral,path.normal));
  const closeUp=new T.Quaternion();
  const inward = insideFrames(path);
  const surface=new T.Quaternion().setFromEuler(new T.Euler(...(
    index===2 ? [1.2,-.42,.08] : index===1 ? [.18,1.96,0] : [.24,.45,.05]
  ) as [number,number,number],"YXZ"));
  const back=new T.Quaternion().setFromEuler(new T.Euler(.52,2.98,0,"YXZ"));
  const orientation=new T.Quaternion(), rotation=new T.Quaternion();
  const initial=pivot.quaternion.clone().invert();
  const span=1.88/Math.max(...model.bounds.getSize(new T.Vector3()).toArray());
  const offset=content.position.clone().add(route.position);
  const prevCamera=camera.clone();
  const radius=new T.Vector3();
  const fixed = path.at(.5).r;
  function draw(t:number,aspect:number,clock:number,yaw:number,pitch:number,zoom:number,mode:number) {
    const focus=path.at(t);
    const near=smooth(t,0,.124)*(1-smooth(t,.882,1));
    const micro=smooth(t,.18,.373)*(1-smooth(t,.63,.824));
    const inside=mode*smooth(t,0,.07)*(1-smooth(t,.92,.999));
    const overview=(1-near)*(1-inside);
    const heartAlpha=(1-smooth(t,.174,.28)) + smooth(t,.731,.839);
    const layer=micro*(1-smooth(Math.abs(t-.5),.105,.156));
    scene.fog=layer>.001 ? mist : fog;
    mist.near=lerp(14,6.37,layer); mist.far=lerp(20,8.7,layer);
    const u=wall.material.uniforms;
    u.clock.value=clock; u.inside.value=inside; u.overview.value=overview;
    u.travel.value=t;
    wall.material.depthWrite=inside>.997;
    fibres.visible=layer>.01;
    fibres.traverse(o=>{
      if (o instanceof T.Mesh) {
        o.material.opacity=.79*layer*(1-inside);
      }
    });
    for (const {mesh,material,weights,vessel,atrium} of saved) {
      const opacity=heartAlpha*(vessel ? .035+.33*overview : .024+.19*overview)*(1-inside);
      material.opacity=atrium ? Math.max(opacity,.52*smooth(t,.939,1)) : opacity;
      mesh.visible=material.opacity>.004;
      if (weights && mesh.morphTargetInfluences) {
        mesh.morphTargetInfluences[0]=weights[0]*(1-smooth(t,0,.035));
        mesh.morphTargetInfluences[1]=weights[1]*(1-smooth(t,0,.035));
      }
    }
    base.copy(initial).slerp(surface,smooth(t,0,.21));
    if (t>.61) base.copy(surface).slerp(back,smooth(t,.715,.93));
    const cap=smooth(Math.min(t,1-t),.34,.435);
    closeUp.copy(microscopic).multiply(rotation.setFromEuler(new T.Euler(lerp(1.09,.42,cap),.28,-.22,"XYZ")));
    base.slerp(closeUp,micro);
    // Dentro do vaso a câmera acompanha a tangente, mantendo a mesma hemácia no centro.
    const i=Math.min(inward.length-2,Math.floor(t*(inward.length-1)));
    orientation.slerpQuaternions(inward[i],inward[i+1],t*(inward.length-1)-i);
    base.slerp(orientation,inside);
    rotation.setFromEuler(new T.Euler(pitch,yaw,0,"YXZ"));
    pivot.quaternion.copy(base).multiply(rotation).invert();
    camera.aspect=aspect;
    camera.zoom=1; camera.fov=lerp(24,64,inside);
    camera.near=.025; camera.far=38;
    camera.position.z=5.95;
    const width=Math.min(1,aspect);
    const r=Math.max(focus.r,fixed);
    const nearSpan=2*5.95*Math.tan(camera.fov*Math.PI/360)/(mm*r*lerp(lerp(17,21,cap),3.2,inside));
    const scale=logarithmic(span,nearSpan,Math.max(near,inside))*zoom*lerp(width,1,inside);
    pivot.scale.setScalar(scale);
    target.copy(focus.p).multiplyScalar(mm).add(offset);
    const center=smooth(t,0,.075)*(1-smooth(t,.949,1));
    radius.copy(target).applyQuaternion(pivot.quaternion).multiplyScalar(-scale*Math.max(center,inside));
    pivot.position.copy(radius);
    camera.updateProjectionMatrix();
    cells.draw(t,clock,inside,overview,camera);
  }
  return {draw, dispose() {
    disposeTree(route); scene.fog=fog;
    for (const {mesh,material,visible,opacity,transparent,depthWrite,side,weights} of saved) {
      mesh.visible=visible;
      Object.assign(material,{opacity,transparent,depthWrite,side});
      material.needsUpdate=true;
      if (weights && mesh.morphTargetInfluences) mesh.morphTargetInfluences.splice(0,weights.length,...weights);
    }
    camera.copy(prevCamera);
  }};
}
