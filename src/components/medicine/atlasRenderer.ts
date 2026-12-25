import {fitProfile,keepsShape} from "./atlasFit";
import {soften,weldFacets} from "./atlasSmooth";
import {repairAnatomyName} from "./anatomyNameRepair";
import {bloodStreams} from "./vascularFlow";
import {bodyPassage} from "./bodyPassage";
import {labelPass,type Pin} from "./labLabels";
import {hraPart} from "./hraParts";
import {activity,atrialKick,heartClock,movingMaterial} from "./anatomyMotion";
import {brainAround,contextOrgan,doubledGut,eyePose,femaleContext,frontPiece,rearPiece,tissueTint,type LivingSettings} from "./livingAnatomy";
import {eye,motionPieces} from "./motionPieces";
import {processScene} from "./processScene";
import {diseaseTwin,disposeTwin,twinSkip,type TwinKind} from "./pathologyTwin";
import {heartWall,lookColors,paleTrunk} from "./organLook";
import { cardiacPart } from "./cardiacVessels";
import { heartVessels } from "./heartVessels";
import { cutGut } from "./gutParts";
import { joinKidneys } from "./renalParts";
import { finishHeart } from "./heartFinish";
import { cerebellum } from "./zoomPath";
import { closeStomach } from "./stomachWall";
import { archBranch, archCut } from "./outerHeart";
import { biologicalMaterial } from "./labTissue";
import {
  Group,Vector4,SphereGeometry, AmbientLight, MeshBasicMaterial, Box3, DirectionalLight, DoubleSide, HemisphereLight,
  MathUtils, Matrix3, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Plane, Raycaster, Scene, type Material,
  OrthographicCamera, TOUCH, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, SRGBColorSpace, PCFShadowMap,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { cutPosition, emptyStack, inRegion, isCover, isSuperficialVessel, layers, views, type LayerId, type Part, type Region, type Stack } from "./atlasLayers";

type NativePart = Part & { mesh: Mesh; base: MeshStandardMaterial; tint: string; kind: number };
/** Vista própria de um órgão: para cada peça, o material com que aparece, `ghost` para só insinuar a forma, ou nada para esconder. */
export type Dress = (part: { id: string; raw: string; layer: LayerId }) => { mat?: Material; ghost?: boolean } | null;
/** Para onde a câmera olha: o meio, o tamanho que precisa caber na parte livre da tela e de que lado. */
export type Aim = { center: Vector3; height: number; width: number; dir: Vector3 };
type Callbacks = {
  initialRegion?: Region;
  translate: (name: string, layer: Exclude<LayerId,"surface">, index: number) => string;
  catalog: (parts: Part[]) => void;
  status: (pending: number, failed: string[]) => void;
  pick: (part: Part | null) => void;
  pins?:(pins:(Pin&{key:string})[])=>void;
  onPoint?:(name:string)=>void;
  lost: () => void;
};

/** O que é transparente no olho: por aí se vê a íris. */
const clearEye = /^(cornea|vitreous body|anterior chamber)/i;
function pigment(layer: LayerId, name: string) {
  switch (layer) {
    case "surface": return "#c58968";
    case "muscular": return /aponeuros|ligament|tendon|fascia|retinaculum/i.test(name) ? "#e1c4aa" : "#ac3930";
    case "skeletal": return /cartilage|disc/i.test(name) ? "#b0adaa" : "#e4d4b5";
    case "vascular":
      // Circulação pulmonar pela oxigenação, como nos livros: artérias pulmonares azuis e veias pulmonares vermelhas.
      if (/pulmonary vein/i.test(name)) return "#c93136";
      if (/pulmonary (trunk|artery)/i.test(name)) return "#315886";
      return /vein|venous|sinus|vena/i.test(name) ? "#315886" : /atrium|ventricle/i.test(name) ? "#963137" : "#c93136";
    case "nervous":
      // O olho: esclera branca, íris colorida e o que é transparente bem claro.
      if (/^lens through pupil/i.test(name)) return "#0c0e11";
      // Uma cor para cada lado do cérebro: assim se vê o caminho cruzar no bulbo.
      if (/^corticospinal tract/i.test(name)) return /[.]r$/i.test(name) ? "#4fb4c9" : "#ffbe3d";
      if (/^sclera/i.test(name)) return "#ece7df";
      if (/^iris/i.test(name)) return "#8f5a2a";
      if (clearEye.test(name)) return "#cfe6ee";
      if (/^lens/i.test(name)) return "#e6e3cf";
      if (/^retina/i.test(name)) return "#d8734f";
      if (/gyrus|gyri|cortex|cereb|brain|temporal pole|occipital pole|cuneus|parietal lobule|temporal plane/i.test(name) || cerebellum.test(name)) return "#d29b88";
      // O fundo dos sulcos também é córtex, só que na sombra dos giros.
      return /sulcus|sulci|^lat_fis/i.test(name) ? "#a26e61" : "#f8bf54";
    case "organs":
      if (/lung/i.test(name)) return "#b57575";
      if (/gallbladder/i.test(name)) return "#677342";
      if (/liver/i.test(name)) return "#762e2a";
      if (/trachea|bronch/i.test(name)) return "#bd9681";
      if (/pancreas|omentum/i.test(name)) return "#d49a56";
      return "#c5755b";
  }
}

// Procedural surface finish only. The GLBs supply the shapes and anatomical boundaries.
function tissue(layer: LayerId, color: string) {
  return biologicalMaterial(color,layer==="surface"?"skin":layer==="skeletal"?"bone":
    layer==="muscular"?(color==="#ac3930"?"muscle":"valve"):layer==="vascular"?"vessel":
    layer==="nervous"?"brain":color==="#b57575"?"lung":"viscera",7);
}

/** Para que lado a peça corre perto de um ponto (fibras, vaso, osso longo) e a grossura dela ali, em metros. */
function grainOf(mesh: Mesh, point: Vector3) {
  const pos = mesh.geometry.attributes.position, v = new Vector3(), world = mesh.matrixWorld;
  for (let reach = .012; reach < .2; reach *= 2) {
    const near: Vector3[] = [], step = Math.max(1,Math.floor(pos.count/20000));
    for (let i = 0; i < pos.count; i += step) if (v.fromBufferAttribute(pos,i).applyMatrix4(world).distanceTo(point) < reach) near.push(v.clone());
    if (near.length < 24) continue;
    const c = near.reduce((s,p)=>s.add(p),new Vector3()).divideScalar(near.length), m = [0,0,0,0,0,0];
    for (const p of near) { p.sub(c); m[0]+=p.x*p.x; m[1]+=p.x*p.y; m[2]+=p.x*p.z; m[3]+=p.y*p.y; m[4]+=p.y*p.z; m[5]+=p.z*p.z; }
    const axis = new Vector3(.31,.87,.38);
    for (let i = 0; i < 40; i++) axis.set(m[0]*axis.x+m[1]*axis.y+m[2]*axis.z,m[1]*axis.x+m[3]*axis.y+m[4]*axis.z,m[2]*axis.x+m[4]*axis.y+m[5]*axis.z).normalize();
    const total = m[0]+m[3]+m[5], along = near.reduce((s,p)=>s+p.dot(axis)**2,0);
    const off = near.reduce((s,p)=>s+Math.sqrt(Math.max(0,p.lengthSq()-p.dot(axis)**2)),0)/near.length;
    // Sem direção clara neste tamanho: olha um pedaço maior.
    if (along/total > .62 || reach > .09) return { axis, radius: off, clear: along/total };
  }
  return { axis: new Vector3(0,1,0), radius: .004, clear: 0 };
}

/** O corte esconde o que fica do lado negativo do plano: ali nada aparece, não tapa e não recebe toque. */
export const uncutAt = (point: Vector3, cuts: readonly Plane[]) => cuts.every(p=>p.distanceToPoint(point)>=0);

export function createAtlas(canvas: HTMLCanvasElement, callbacks: Callbacks) {
  const renderer = new WebGLRenderer({ canvas, alpha:true, antialias:true, powerPreference:"high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.localClippingEnabled = true;
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  const camera = new PerspectiveCamera(34,1,.002,12);
  const orbit = new OrbitControls(camera,canvas);
  orbit.enableDamping = !software;
  orbit.dampingFactor = .13;
  orbit.minDistance = .025;
  // No celular em pé, com a legenda aberta, o corpo inteiro só cabe de mais longe.
  orbit.maxDistance = 8;
  orbit.zoomSpeed = 1.1;
  orbit.rotateSpeed = .65;
  orbit.autoRotateSpeed = .8;
  const key = new DirectionalLight("#ffebd5",2.25);
  key.position.set(-1.8,3.5,3);
  key.target.position.y = 1;
  key.castShadow = true;
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{ left:-1,right:1,top:1.1,bottom:-1.1,near:.1,far:8 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00014;
  key.shadow.normalBias = .0014;
  const rim = new DirectionalLight("#a4e6ff",2.5);
  rim.position.set(2,2,-2);
  const back = new DirectionalLight("#ffe7dc",1.3);
  back.position.set(-2,1,-2);
  scene.add(key,key.target,rim,back,new HemisphereLight("#ffece1","#92788a",1.13),new AmbientLight("#ffebda",.27));
  const records = new Map<string,NativePart>();
  const materials = new Map<string,MeshStandardMaterial>();
  const selected = new MeshStandardMaterial({ color:"#78efd3",emissive:"#0c594d",side:DoubleSide,roughness:.44,clipShadows:true });
  const draco = new DRACOLoader().setDecoderPath("/medicine/models/draco/").setWorkerLimit(3);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const pending = new Set<string>(), failed = new Set<string>(), loaded = new Set<string>();
  const outline=new MeshStandardMaterial({color:"#80a5b9",transparent:true,opacity:.145,depthWrite:false,roughness:.85});
  let subset:Set<string>|undefined;
  let live:LivingSettings|undefined;
  let slicePlane:Plane|undefined;
  let focusIds=new Set<string>();
  // Fluxo do sangue do modo "em movimento": criado na primeira vez que esse modo abre.
  let streams:ReturnType<typeof bloodStreams>|undefined;
  // Alimento, ar e urina andando pelos tubos do corpo.
  let passage:ReturnType<typeof bodyPassage>|undefined;
  // Materiais do modo "em movimento" (o corpo se mexe pelo relógio `clock`), feitos só quando a peça aparece nele.
  /** O tecido visto como janela, para o que está atrás aparecer. */
  function clearOf(part:NativePart,selected:boolean,opacity=selected?.36:.13,color=part.tint){
    const key=["clear",color,part.kind,selected,opacity].join(":");
    if(!materials.has(key)){
      const mat=movingMaterial(tissue(part.layer,color),part.kind,clock,selected);
      mat.transparent=true;mat.opacity=opacity;mat.depthWrite=false;mat.roughness=.08;
      materials.set(key,mat);
    }
    return materials.get(key)!;
  }
  /** Peça meio transparente que tapa as outras do mesmo tipo: vê-se só a superfície dela e, por dentro, o que é cheio. */
  function veilOf(part:NativePart,selected:boolean,opacity:number,color=part.tint){
    const key=["veil",part.layer,color,part.kind,selected,opacity].join(":");
    if(!materials.has(key)){
      const mat=movingMaterial(tissue(part.layer,color),part.kind,clock,selected);
      mat.transparent=true;mat.opacity=opacity;mat.depthWrite=false;mat.userData.veil=mat.userData.shell=true;
      materials.set(key,mat);
    }
    return materials.get(key)!;
  }
  // Preta e sem brilho: dentro do olho é escuro.
  let pupilMat:MeshStandardMaterial|undefined;
  // Antes das peças meio transparentes, só a profundidade delas: sem isso, as dobras de trás somariam numa nuvem.
  const shells=new Group(),shellMat=new MeshBasicMaterial({colorWrite:false,transparent:true,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  scene.add(shells);
  function buildShells(){
    const list=live?[...records.values()].filter(p=>p.mesh.visible&&(p.mesh.material as Material).userData.shell):[];
    for(const p of records.values())p.mesh.renderOrder=0;
    for(const p of list)p.mesh.renderOrder=2;
    if(list.length===shells.children.length&&list.every((p,i)=>(shells.children[i] as Mesh).geometry===p.mesh.geometry))return;
    shells.clear();
    for(const {mesh} of list){
      const copy=new Mesh(mesh.geometry,shellMat);
      copy.matrixAutoUpdate=false;copy.matrix.copy(mesh.matrixWorld);copy.renderOrder=1;
      shells.add(copy);
    }
  }
  function livingOf(part:NativePart){
    const key="live:"+part.layer+part.tint+part.kind;
    if(!materials.has(key))materials.set(key,movingMaterial(tissue(part.layer,part.tint),part.kind,clock,false));
    return materials.get(key)!;
  }
  function focusOf(part:NativePart){
    const key="focus:"+part.layer+part.tint+part.kind;
    if(!materials.has(key))materials.set(key,movingMaterial(tissue(part.layer,part.tint),part.kind,clock,true));
    return materials.get(key)!;
  }
  let pass:ReturnType<typeof labelPass>|undefined, pinTimer=0, pinKeys:string[]=[], named=0;
  const groupAt=new Map<string,number>();
  function updatePins(){
    clearTimeout(pinTimer)
    if(!live?.labels||disposed||!callbacks.pins)return
    pinTimer=window.setTimeout(()=>{
      hushed=false
      if(disposed||travelling||!live?.labels)return
      const ahead=(camera.position.z-orbit.target.z)/camera.position.distanceTo(orbit.target)
      // Peça do outro lado do corpo que aparece pela beirada (a batata da perna, de frente) tapa, mas não leva nome.
      const far=ahead>.3?rearPiece:ahead<-.3?frontPiece:null
      const back=(p:NativePart)=>!!far&&p.layer==="muscular"&&!focusIds.has(p.id)&&far.test(p.raw)
      const own=[...records.values()].filter(p=>p.mesh.visible&&subset?.has(p.id)&&(live?.view!=="Ampliar"||focusIds.has(p.id)))
      const shown=own.filter(p=>!back(p))
      if(!shown.length)return
      // Os vizinhos cheios (os ossos, no sistema muscular) não têm nome aqui, mas tapam o que está atrás deles.
      const walls=[...own.filter(back),...[...records.values()].filter(p=>p.mesh.visible&&!subset?.has(p.id)&&p.layer!=="surface"&&!(p.mesh.material as MeshStandardMaterial).transparent)]
      const seen=[...shown,...walls]
      if(!pass||seen.length!==pinKeys.length||named!==shown.length||seen.some((p,i)=>pinKeys[i]!==p.id)){
        pass?.dispose();pinKeys=seen.map(p=>p.id);named=shown.length
        pass=labelPass(seen.map(({mesh},id)=>({id:id<shown.length?id:-1,mesh})),renderer,camera)
      }
      const w=canvas.clientWidth||1,h=canvas.clientHeight||1,tall=camera.position.distanceTo(orbit.target)>2
      const free={left:padLeft/w,right:padRight/w,top:padTop/h,bottom:padBottom/h,gap:tall?.03:.05}
      callbacks.pins?.(pass.read(new Set(pinKeys.flatMap((id,i)=>focusIds.has(id)?[i]:[])),free,id=>groupAt.get(pinKeys[id])??-1-id).map(p=>({...p,key:pinKeys[p.id]})))
    },95)
  }
  // Enquanto a câmera anda, as linhas apontariam para o lugar antigo: os nomes saem e voltam quando ela para.
  let hushed=false;
  function moved(){
    if(live?.labels&&!hushed){hushed=true;callbacks.pins?.([])}
    updatePins()
  }
  orbit.addEventListener("change",moved)
  const clock=new Vector4();
  const implant=new Group();
  implant.visible=false;implant.position.set(-.004,.883,.008);implant.scale.setScalar(.007);
  const contextMat=new MeshStandardMaterial({color:"#be8e86",transparent:true,opacity:.12,depthWrite:false,roughness:.85});
  const wombShell=new MeshStandardMaterial({color:"#ec8484",transparent:true,opacity:.27,depthWrite:false,roughness:.65});
  const follicle=new Mesh(new SphereGeometry(1,18,14),new MeshStandardMaterial({color:"#ffca8c",emissive:"#7a430d"}));
  follicle.visible=false;scene.add(implant,follicle);
  let embryo:ReturnType<typeof processScene>|undefined;
  const last={time:0,level:1,far:1};
  let travelling = false;
  let disposed = false, scheduled = 0, animating = false, first = true;
  let stack = emptyStack, coverings = false, isolated = false, current = "", hidden: string[] = [];
  // Coração isolado com aparência de peça real; guarda o material original para desfazer.
  const looked = new Map<NativePart, MeshStandardMaterial>();
  function realLook(on: boolean) {
    for (const [p, before] of looked) {
      if (p.base !== before) p.base.dispose();
      p.base = before;
    }
    looked.clear();
    if (!on || !group) return;
    for (const id of group) {
      const p = records.get(id);
      if (!p) continue;
      const cardiac = cardiacPart(p.raw);
      const color = cardiac?.color ?? (heartWall.test(p.raw) ? lookColors.myocardium : paleTrunk.test(p.raw) ? lookColors.trunk : "");
      if (!color) continue;
      looked.set(p, p.base);
      p.base = biologicalMaterial(color, cardiac?.finish ?? (heartWall.test(p.raw) ? "muscle" : "vessel"), 7);
    }
  }
  // Patologia: cópia doente do órgão isolado, ao lado dele.
  let twin: Group | undefined, twinKind: TwinKind | null = null;
  // Região vista sozinha e quanto as peças dela se afastam (0 a 1).
  let area: Region | null = null, spread = 0;
  // Órgão isolado no próprio atlas (todas as malhas do órgão).
  let group: Set<string> | undefined;
  // Passeio por fora do órgão: quem monta a vista escolhe materiais, câmera e o que acontece a cada quadro.
  let dress: Dress | undefined, aimed: Aim | undefined, hook: ((dt: number) => boolean) | undefined, before = 0;
  let arc: { from: number; ms: number; a: Vector3; b: Vector3; yaw: [number, number]; pitch: [number, number]; far: [number, number] } | undefined;
  const ghosts = new Set<string>(), lamp = { position: key.position.clone(), target: key.target.position.clone() };
  function buildTwin() {
    if (twin) { scene.remove(twin); disposeTwin(twin); twin = undefined; }
    if (!twinKind || !group) return;
    const parts = [...group].map(id => records.get(id)).filter((p): p is NativePart => !!p && p.mesh.visible && !twinSkip[twinKind!]?.test(p.raw));
    if (!parts.length) return;
    twin = diseaseTwin(twinKind, parts.map(p => ({ mesh: p.mesh, raw: p.raw, base: p.base })));
    scene.add(twin);
    renderer.shadowMap.needsUpdate = true;
  }
  function fitGroup() {
    const area = new Box3();
    for (const id of group ?? []) { const p = records.get(id); if (p && p.mesh.visible && !cutShort(p.raw)) area.expandByObject(p.mesh); }
    if (twin) area.expandByObject(twin);
    if (area.isEmpty()) return;
    const size = area.getSize(new Vector3());
    const middle = area.getCenter(new Vector3());
    if (twin) {
      // Sadio e doente lado a lado, no espaço livre entre o painel de camadas e o de patologia.
      const view = (twin.userData.view as Vector3).clone(), side = twin.userData.side as Vector3;
      const wide = camera.aspect > 1.1, t = Math.tan(MathUtils.degToRad(camera.fov / 2));
      const across = Math.abs(side.x) * size.x + Math.abs(side.z) * size.z, deep = Math.abs(side.x) * size.z + Math.abs(side.z) * size.x;
      const distance = Math.max(size.y / (2 * t * .78), across / (2 * t * camera.aspect * (wide ? .46 : .92))) + deep / 2;
      if (wide) middle.addScaledVector(side, .05 * 2 * distance * t * camera.aspect);
      focus(middle, distance, view);
      return;
    }
    focus(middle, headroom() * Math.max(.035, size.y, size.z, size.x / freeAspect()) * 2.05, camera.position.clone().sub(orbit.target));
    framing = fitGroup;
  }
  const target = new Vector3(), destination = new Vector3();
  let region: Region = callbacks.initialRegion ?? "Tronco";
  // Espaço coberto por painéis à esquerda, à direita e embaixo (px): o enquadramento usa só a parte livre da cena.
  let padLeft = 0, padRight = 0, padBottom = 0, padTop = 0;
  function freeAspect() {
    const {clientWidth:w,clientHeight:h} = canvas;
    return w && h ? Math.max(.3,(w-padLeft-padRight)/(h-padBottom-padTop)) : camera.aspect;
  }
  /** Quanto a câmera recua para a peça caber acima da legenda. */
  const headroom = () => canvas.clientHeight ? canvas.clientHeight/(canvas.clientHeight-padBottom-padTop) : 1;
  // Quanto a imagem está deslocada agora (px). Com tempo dado, ela anda até o lugar novo em vez de pular.
  const shift = { x: 0, y: 0 };
  let shifting = 0;
  function applyOffset() {
    const {clientWidth:w,clientHeight:h} = canvas;
    if (w && h && (Math.abs(shift.x) > .4 || Math.abs(shift.y) > .4)) camera.setViewOffset(w,h,shift.x,shift.y,w,h);
    else camera.clearViewOffset();
  }
  function shiftTo(x: number, y: number, ms: number) {
    cancelAnimationFrame(shifting);
    const from = { ...shift }, start = performance.now(), quick = ms <= 0 || software || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = () => {
      const u = quick ? 1 : Math.min(1,(performance.now()-start)/ms), e = u*u*(3-2*u);
      shift.x = from.x+(x-from.x)*e; shift.y = from.y+(y-from.y)*e;
      applyOffset(); draw();
      shifting = u < 1 ? requestAnimationFrame(step) : 0;
    };
    step();
  }
  /** Para onde a câmera volta ao se afastar, e a altura que ela mostra lá: o corpo todo, ou só o que está isolado. */
  let base: { center: Vector3; height: number } | undefined;
  function home() {
    if (base) return base;
    const alone = live ? (live.key === "placenta" ? subset : undefined) : isolated ? [current] : group, box = new Box3();
    for (const id of alone ?? []) { const p = records.get(id); if (p?.mesh.visible && !cutShort(p.raw)) box.expandByObject(p.mesh); }
    if (!box.isEmpty()) {
      const size = box.getSize(new Vector3());
      return base = { center: box.getCenter(new Vector3()), height: headroom()*Math.max(.02,size.y,size.z,size.x/freeAspect())*1.7 };
    }
    return base = { center: new Vector3(0,.865,0), height: Math.max(2.05,headroom()*Math.max(1.84,views.Corpo[3]/freeAspect())*1.03) };
  }
  // A pessoa levou a câmera, com o zoom ou girando: mudar o tamanho da tela não a tira de lá.
  let roamed = false;
  function render() {
    scheduled = 0;
    if (disposed || travelling) return;
    if (animating) {
      roamed = false;
      const factor = software || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : .2;
      camera.position.lerp(destination,factor);
      orbit.target.lerp(target,factor);
      animating = camera.position.distanceTo(destination) + orbit.target.distanceTo(target) > .0005;
    }
    if (arc) swing();
    orbit.update();
    if (dress) carryLamp();
    // As bolinhas têm tamanho de tela: se a câmera andou com o relógio parado, elas são refeitas.
    if (live && Math.abs(camera.position.distanceTo(orbit.target)/last.far-1) > .03) tick(last.time,last.level);
    const now = performance.now(), again = hook?.(Math.min(.1,(now-before)/1000));
    before = now;
    renderer.render(scene,camera);
    if (animating || arc || again || orbit.autoRotate) draw();
  }
  /** Um passo da volta em torno do órgão: a câmera anda num arco, sem atravessar a peça. */
  function swing() {
    const { from, ms, a, b, yaw, pitch, far } = arc!, u = Math.min(1,(performance.now()-from)/ms), e = u*u*u*(u*(6*u-15)+10);
    const y = yaw[0]+(yaw[1]-yaw[0])*e, p = pitch[0]+(pitch[1]-pitch[0])*e, r = far[0]*(far[1]/far[0])**e;
    orbit.target.lerpVectors(a,b,e);
    camera.position.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).multiplyScalar(r).add(orbit.target);
    if (u===1) arc = undefined;
  }
  function aimAt(next: Aim, seconds: number) {
    aimed = next; animating = false; roamed = false; framing = undefined;
    const far = headroom()*Math.max(next.height,next.width/freeAspect())/2/Math.tan(MathUtils.degToRad(camera.fov/2));
    const now = camera.position.clone().sub(orbit.target), to = next.dir.clone().normalize(), yaw = Math.atan2(now.x,now.z);
    const turn = Math.atan2(to.x,to.z)-yaw, r = Math.max(.01,now.length());
    arc = {
      from: performance.now(), ms: software || first || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : seconds*1000,
      a: orbit.target.clone(), b: next.center.clone(), far: [r,far],
      yaw: [yaw,yaw+Math.atan2(Math.sin(turn),Math.cos(turn))], pitch: [Math.asin(MathUtils.clamp(now.y/r,-1,1)),MathUtils.clamp(Math.asin(to.y),-1.4,1.4)],
    };
    first = false;
    draw();
  }
  /** No passeio por fora a luz anda com quem olha, para nenhum lado do órgão ficar no escuro. */
  function carryLamp() {
    const away = camera.position.clone().sub(orbit.target).normalize(), side = new Vector3(0,1,0).cross(away).normalize(), top = away.clone().cross(side);
    const spot = orbit.target.clone().addScaledVector(away,.62).addScaledVector(side,-.42).addScaledVector(top,.5);
    if (spot.distanceTo(key.position) < .002) return;
    key.position.copy(spot); key.target.position.copy(orbit.target); key.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }
  function lampReach(size: number) {
    Object.assign(key.shadow.camera,{ left:-size,right:size,top:size*1.1,bottom:-size*1.1 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = size < .5 ? .0004 : .0014;
    renderer.shadowMap.needsUpdate = true;
  }
  function draw() {
    if (!scheduled && !disposed) scheduled = requestAnimationFrame(render);
  }
  orbit.addEventListener("change",draw);
  orbit.addEventListener("start",()=>{animating=false;arc=undefined;roamed=true;});
  /** O último enquadramento pedido: se uma barra aparece e ninguém mexeu na câmera, ele é refeito com o espaço novo. */
  let framing: (() => void) | undefined;
  function focus(center: Vector3, distance: number, direction: Vector3) {
    arc = undefined; framing = undefined;
    target.copy(center);
    destination.copy(center).addScaledVector(direction.normalize(), distance);
    if (first) {
      camera.position.copy(destination);
      orbit.target.copy(target);
      first = false;
    }
    animating = true;
    draw();
  }
  function frame(view: Region) {
    region = view;
    const [x,y,height,width] = views[view];
    // Com as peças afastadas, a câmera recua na mesma proporção para caber tudo.
    const room = area===view ? 1 + 1.5*spread : 1;
    // As barras podem passar na frente da beirada de uma região. Do corpo inteiro, não.
    const space = live || view==="Corpo" ? headroom() : 1;
    focus(new Vector3(x,view==="Corpo" ? .865 : y,0),space*room*Math.max(view==="Corpo" ? 1.84 : height,width/freeAspect())/.61,new Vector3(.04,.035,1));
    framing = () => frame(view);
  }
  function fit(id: string) {
    const part = records.get(id);
    if (!part) return;
    const bounds = new Box3().setFromObject(part.mesh);
    const size = bounds.getSize(new Vector3());
    focus(bounds.getCenter(new Vector3()),headroom()*Math.max(.035,size.y, size.z, size.x/freeAspect())*2.2,
      camera.position.clone().sub(orbit.target));
    framing = () => fit(id);
  }
  function resize() {
    const {clientWidth:w,clientHeight:h} = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,software ? 1 : 1.6));
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    base = undefined;
    applyOffset();
    if (roamed) { if (!travelling) { cancelAnimationFrame(scheduled); render(); } }
    else if(live)positionView();else if (isolated) fit(current); else if (dress && aimed) aimAt(aimed,.001); else if (group) fitGroup(); else frame(region);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function renalFocus(){
    return live?.view==="Ampliar" && live.key==="heart" && live.context &&
      live.targets.some(id=>/renal (artery|vein)/i.test(records.get(id)?.raw??""))
  }
  /** O corte que abre os olhos: um plano deitado, na altura do meio deles. Fica a metade de baixo. */
  const eyePlane=new Plane(new Vector3(0,-1,0),eye.y);
  const posed=()=>live?.key==="vision"&&!live.growth&&live.view!=="Corpo"?eyePose(live.targets.map(id=>records.get(id)?.raw??"")):null;
  /** De onde olhar: quase sempre de frente. O olho muda com a etapa, e o músculo de trás é visto por trás. */
  function viewpoint(){
    const pose=posed();
    if(pose==="corte")return new Vector3(.02,1,.5);
    if(pose==="lado")return new Vector3(.86,.1,.5);
    const {view,targets}=live!;
    if((view==="Ampliar"||view==="Isolar")&&targets.length&&targets.every(id=>rearPiece.test(records.get(id)?.raw??"")))return new Vector3(-.05,.045,-1);
    return new Vector3(.05,.045,1);
  }
  function positionView(){
    if(!live)return;
    const {view,growth}=live;
    if(view==="Corpo"){frame("Corpo");return}
    if(growth){
      focus(implant.position, headroom()*(.052/Math.min(1,freeAspect()))*(view==="Região"?3.6:view==="Isolar"?1.02:1.35),new Vector3(0,.15,1));framing=positionView;return;
    }
    const area=regionBounds(live);
    if(renalFocus()){
      for(const p of records.values())if(/^kidney[.]/i.test(p.raw))area.expandByObject(p.mesh)
    }
    if(area.isEmpty())return;
    const size=area.getSize(new Vector3());
    // No corpo quase inteiro, o alto do pescoço não pode ficar cortado; em cena estreita, a peça larga deixa lugar para os nomes dos lados.
    const tall=view==="Região"?size.y*(size.y>1.2?.94:.84):size.y, wide=size.x/freeAspect()*(view==="Região"&&live.labels&&(canvas.clientWidth||1)<960?1.22:1);
    const span=Math.max(tall,size.z,wide,.038);
    focus(area.getCenter(new Vector3()),headroom()*span*(view==="Região"?2.15:2),viewpoint());
    framing=positionView;
  }
  function regionBounds(live:LivingSettings,cut=false){
    const {view,key}=live;
    const area=new Box3();
    const group=view==="Região"?live.ids:live.targets;
    const cortical=live.targets.length>0&&live.targets.some(id=>/precentral gyrus/i.test(records.get(id)?.raw??""));
    for(const id of group){
      const p=records.get(id);if(!p)continue;
      if(view==="Região"&&key==="ovary"&&!/ovary|uterus|fallopian|uterine|cervix|Flora_/i.test(p.raw))continue;
      // O xixi é seguido até a bexiga; o corte frontal vale só para os rins.
      if(view==="Região"&&key==="kidney"&&!(cut?/kidney|renal_pyramid/:/kidney|renal_pyramid|_ureter$|urinary.bladder/i).test(p.raw))continue;
      // O sistema nervoso vai da cabeça aos pés: com o córtex em estudo, a região é o encéfalo.
      if(view==="Região"&&key==="nerve"&&cortical&&!/gyrus|^medulla|cerebell/i.test(p.raw))continue;
      if(view==="Região"&&key==="heart"&&!/ventricle|atrium|leaflet/i.test(p.raw))continue;
      area.expandByObject(p.mesh);
    }
    return area;
  }

  function arrange(next:LivingSettings,layer:LayerId,reset:boolean){
    if(!live){
      // Entrando no modo em movimento: sai do órgão isolado, da patologia, da região afastada e da peça isolada.
      group=undefined;
      twinKind=null;buildTwin();realLook(false);
      area=null;spread=0;hidden=[];isolated=false;coverings=false;
    }
    if(!streams){streams=bloodStreams();scene.add(streams.markers)}
    if(!passage){passage=bodyPassage();scene.add(passage.root)}
    if((live?.female??false)!==next.female){
      for(const p of records.values())fitProfile(p.mesh,p.raw,next.female)
      streams?.invalidate()
    }
    live=next;
    orbit.maxDistance=next.key==="placenta"?1.6:8;
    subset=new Set(next.ids);
    groupAt.clear();
    // Peça que está em duas estruturas fica com a menor, como na lista.
    (next.groups??[]).map((ids,i)=>({ids,i})).sort((a,b)=>b.ids.length-a.ids.length).forEach(({ids,i})=>ids.forEach(id=>groupAt.set(id,i)));
    focusIds=new Set(next.targets);
    updatePins()
    if(streams){
      streams.markers.visible=next.flow;
      if(next.flow)streams.build([...records.values()].filter(p=>subset?.has(p.id)))
    }
    passage.build(next.growth?"":next.key,next.female,records.values());
    stack={...emptyStack,[layer]:1};
    isolated=false;
    current=next.targets[0]??"";
    outline.opacity=next.skin/100;
    renderer.clippingPlanes=[];
    slicePlane=undefined;
    if(next.slice&&!next.growth){
      const b=regionBounds(next,true);
      if(!b.isEmpty())slicePlane=new Plane(new Vector3(0,0,-1),b.max.z-(b.max.z-b.min.z)*next.slice/100);
    }
    // No urinário o corte abre só os rins: ureteres e bexiga continuam inteiros.
    if(slicePlane&&next.key!=="kidney")renderer.clippingPlanes=[slicePlane];
    implant.visible=next.growth;
    if(next.growth&&!embryo)embryo=processScene(canvas,n=>callbacks.onPoint?.(n),{root:implant,camera,render:draw});
    if(next.key==="placenta"){
      void load("hra-placenta");paint();if(reset)positionView();return
    }
    if(next.female&&(next.key==="ovary"||next.key==="kidney"))void load("hra-pelvic");
    if(next.key==="kidney")void load("hra-renal");
    if(next.key==="bone"||next.key==="nerve")void load("hra-spine");
    if(next.female || next.growth)void load("hra-female");
    else void load("surface");
    void load("hra-extras");
    if(next.key==="lung"&&!next.growth)void load("hra-diaphragm");
    if(!next.growth){
      void load(layers.find(l=>l.id===layer)!.file);
      if(next.context||layer==="organs") {void load("organs");void load("supplement")}
      if(next.context) void load("cardiovascular");
    }
    paint();
    if(reset)positionView()
  }

  /** Um corte que vale só para esta peça. */
  function clip(mat:MeshStandardMaterial,plane:Plane|null){
    if((mat.clippingPlanes?.[0]??null)===plane)return;
    if(!mat.clippingPlanes!==!plane)mat.needsUpdate=true;
    mat.clippingPlanes=plane?[plane]:null;
  }
  const cortical=()=>live!.targets.some(id=>/precentral gyrus/i.test(records.get(id)?.raw??""));
  const leaf=(id:string)=>/leaflet/i.test(records.get(id)?.raw??"");
  function livingPaint(part:NativePart){
    const {female,growth,key,view,context,skin}=live!;
    const {id,raw,layer,mesh}=part;
    const isHra=id.startsWith("hra-female:");
    const selectedPart=focusIds.has(id);
    const active=subset!.has(id);
    const surface=layer==="surface";
    const isUterus=isHra&&/uterus|uterine|ovary|fallopian|cervix|cornua/i.test(raw);
    const own=livingOf(part);
    let mat=own;
    let visible=active;
    if(surface){
      const match=(female||growth)===isHra;
      visible=match && (skin>0 || (active&&!growth)) && view!=="Isolar";
      if(isHra&&active&&!growth&&view!=="Isolar")visible=skin>0;
      else if(!active||growth)mat=outline;
      else if(view==="Isolar") visible=selectedPart;
    }else if(growth){
      visible=(isUterus||isHra&&/_compact_bone|_sacrum/.test(raw)) && view!=="Isolar";
      mat=isUterus?wombShell:contextMat;
    }else if(view==="Isolar"){
      visible=selectedPart
    }else if(!active&&context){
      visible=(contextOrgan.test(raw)&&(!female||raw!=="Urinary bladder"))||(female&&femaleContext.test(raw));
      // Os vizinhos aparecem só como vulto: cheios, eles tapariam o sistema em estudo (o intestino na frente dos rins).
      // Os ossos são a exceção: ficam atrás dos músculos e, cheios, escondem de frente a batata da perna, que é de trás.
      mat=/^kidney[.]/i.test(raw)&&renalFocus()||key==="muscle"&&layer==="skeletal"?own:contextMat;
    }
    if(!growth&&isHra&&!female)visible=false;
    if(!growth&&female&&/testis|^urethra|^prostate|penis|deferens|seminal gland|ejaculatory|epididymis/i.test(raw))visible=false;
    if(visible&&!growth&&active&&mat!==outline){
      if(selectedPart)mat=focusOf(part);
      // De perto, o encanamento da urina continua à vista: sem ele, as gotas andavam soltas.
      else if(!(key==="kidney"&&/_ureter$|renal_pelvis|calyx/.test(raw))&&(view==="Ampliar"||key==="ovary"&&/_compact_bone|_sacrum|_coccyx/.test(raw)))mat=contextMat;
    }
    if(/^abdominal aorta$/i.test(raw)&&renalFocus()){visible=true;mat=own}
    if(key==="placenta"){
      visible=active&&(view!=="Isolar"||selectedPart);
      if(view!=="Isolar"&&/amnion|umbilical_cord|chorionic_plate/.test(raw)&&!(view==="Ampliar"&&selectedPart))mat=contextMat;
    }
    if(key==="kidney"&&!growth){
      if(/^kidney[.]|^ureter[.]|^renal pelvis[.]/i.test(raw))visible=false;
      if(view==="Região"&&/kidney_capsule|hilum_of_kidney/.test(raw))mat=contextMat;
    }
    // Cortadas do fígado, estas veias viram dois tocos abertos embaixo do coração.
    if(key==="heart"&&view==="Região"&&/^hepatic veins/i.test(raw)&&!selectedPart)visible=false;
    if(key==="vision"&&!active&&layer!=="surface"&&layer!=="nervous")visible=false;
    if(key==="vision"&&layer==="nervous"){
      const open=posed()==="corte"&&view!=="Isolar",drawn=visible&&mat!==contextMat&&mat!==outline;
      // A córnea é uma janela: a íris aparece através dela.
      if(drawn&&/^cornea/i.test(raw))mat=clearOf(part,selectedPart,selectedPart?.36:.08);
      if(drawn&&/^lens through/i.test(raw))mat=pupilMat??=movingMaterial(new MeshStandardMaterial({color:"#050607",roughness:1}),22,clock,false);
      if(drawn&&open&&/^lens[.]/i.test(raw))mat=clearOf(part,selectedPart,.74);
      // A pupila é o furo da íris. Com o olho aberto, o furo aparece de verdade e o disco escuro sai.
      if(open&&/^lens through/i.test(raw))visible=false;
      // Por fora, o cristalino não se vê: ele fica atrás da pupila.
      if(!open&&view!=="Isolar"&&/^lens[.]/i.test(raw))visible=false;
      if(drawn&&/^(?:sclera|retina|cornea|iris)/i.test(raw))clip(mat,open?eyePlane:null);
    }
    // As valvas ficam dentro do coração: na etapa delas, a parede vira janela.
    if(key==="heart"&&view==="Região"&&visible&&/ventricle|atrium/i.test(raw)&&layer==="vascular"&&live!.targets.some(leaf)){mat=clearOf(part,selectedPart,.3);mat.userData.veil=true}
    if(key==="nerve"&&visible&&(view==="Corpo"||view==="Região")){
      // O encéfalo inteiro, meio transparente: o caminho do comando aparece por dentro, do córtex ao bulbo.
      if(!active&&layer==="nervous"&&brainAround.test(raw))mat=veilOf(part,false,.42,"#dba795");
      else if(/^(?:pons|midbrain)/i.test(raw)||cortical()&&/^medulla/i.test(raw))mat=veilOf(part,selectedPart,.45,"#e3b06a");
    }
    if(doubledGut.test(raw)&&(view==="Corpo"||view==="Região"))visible=false;
    if(key==="kidney"&&mat!==contextMat&&mat!==outline){
      // O corte abre só a carne do rim: cálices e pelve ficam inteiros e se ligam ao ureter.
      clip(mat,slicePlane&&/kidney|renal_(?!pelvis)/.test(raw)?slicePlane:null);
    }
    mesh.visible=visible;mesh.material=mat;
    mesh.castShadow=false;mesh.receiveShadow=false;
  }

  function tick(time:number,level:number){
    if(!live)return;
    last.time=time;last.level=level;last.far=camera.position.distanceTo(orbit.target);
    const {key,growth}=live;
    const ease=(n:number)=>{const p=Math.min(1,Math.max(0,n));return p*p*(3-2*p)};
    const vent=1-ease(time*4)+ease((time-.5)*4);
    const air=.5-.5*Math.cos(2*Math.PI*time);
    clock.set(time,level, key==="heart"?level*vent:.8*(.5-.5*Math.cos(2*Math.PI*time*4)),key==="lung"?air*level:.74*air);
    // Átrios contraem no fim do enchimento; nos outros sistemas o coração bate quatro vezes por volta.
    heartClock.set(key==="heart"?level*atrialKick(time):.8*atrialKick((time*4+.3)%1),0,0,0);
    follicle.visible=key==="ovary"&&!growth&&live.view!=="Isolar";
    if(follicle.visible){
      const released=time>=.5&&time<.75;
      follicle.material.color.set(time>=.75?"#ffb14d":"#fff4cf");
      follicle.scale.setScalar(released?.0016:.0017+.004*level*Math.min(time*2,1));
      const u=released?(time-.5)*4:0;
      follicle.position.set(.052-.012*u,.909+.006*Math.sin(Math.PI*u),.021-.008*u);
    }
    // De longe, os pontos crescem para continuar à vista; bem perto da parede, somem para não tapar a peça.
    const seen=camera.position.distanceTo(orbit.target)*2*Math.tan(MathUtils.degToRad(camera.fov/2)), far=Math.log(Math.max(.03,seen)/.2)/Math.log(9.5), close=ease((seen-.022)/.05);
    if(live.flow)streams?.tick(time,level,MathUtils.clamp(.00215*2.14**far,.0011,.0046)*close,.35*ease((seen-.6)/.6),live.view==="Ampliar"?focusIds:undefined,[clock.z,heartClock.x]);
    passage?.tick(time,level,!growth&&live.view!=="Isolar",MathUtils.clamp(1.15*1.48**far,.6,1.7)*close);
    if(growth)embryo?.paint(key,true,time,level);
    draw()
  }

  // Região em estudo: só as peças dela aparecem e podem ser afastadas do centro para ver cada uma separada.
  const homes = new Map<string, Vector3>(), centers = new Map<string, Vector3>();
  function centerOf(part: NativePart) {
    let c = centers.get(part.id);
    if (!c) {
      homes.set(part.id, part.mesh.position.clone());
      c = new Box3().setFromObject(part.mesh).getCenter(new Vector3());
      centers.set(part.id, c);
    }
    return c;
  }
  function applySpread() {
    const list = [...records.values()].filter(p => area && area !== "Corpo" && spread > 0 && p.mesh.visible);
    const moving = new Set(list);
    // Centro de cada lado nos membros (os dois braços se abrem cada um a partir do seu meio); no resto, um centro só.
    const limb = area === "Braço" || area === "Perna";
    const hub = (sign: number) => {
      const own = list.filter(p => !limb || Math.sign(centerOf(p).x || 1) === sign);
      const sum = own.reduce((acc, p) => acc.add(centerOf(p)), new Vector3());
      return own.length ? sum.divideScalar(own.length) : sum;
    };
    const hubs = { [-1]: hub(-1), [1]: hub(1) } as Record<number, Vector3>;
    const linear = new Matrix3();
    for (const part of records.values()) {
      const home = homes.get(part.id);
      if (!moving.has(part)) { if (home) part.mesh.position.copy(home); continue; }
      centerOf(part);
      const c = centers.get(part.id)!;
      const from = limb ? hubs[Math.sign(c.x || 1)] : hubs[1];
      const away = c.clone().sub(from).multiplyScalar(1.5 * spread);
      part.mesh.parent?.updateWorldMatrix(true, false);
      if (part.mesh.parent) away.applyMatrix3(linear.setFromMatrix4(part.mesh.parent.matrixWorld).invert());
      part.mesh.position.copy(homes.get(part.id)!).add(away);
    }
  }
  // Vasos profundos sob as fáscias: cópia do material que só desenha o lado sem músculos.
  const deepUnderCover = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  function beneath(base: MeshStandardMaterial, cut: number) {
    let mat = deepUnderCover.get(base);
    if (!mat) {
      mat = base.clone();
      mat.clippingPlanes = [new Plane(new Vector3(1, 0, 0), 0)];
      deepUnderCover.set(base, mat);
    }
    mat.clippingPlanes![0].constant = -cut;
    return mat;
  }
  // No órgão isolado, o ureter e os ramos do arco da aorta são só o começo, e não contam no enquadramento.
  // O ureter acaba na altura em que a aorta da peça acaba.
  const cutShort = (raw: string) => !!group && !isolated && (/^ureter[.]/i.test(raw) || archBranch.test(raw));
  const starts = new Map<string, MeshStandardMaterial>();
  function beginning(base: MeshStandardMaterial, raw: string) {
    const up = archBranch.test(raw), key = base.uuid + up;
    let mat = starts.get(key);
    if (!mat) {
      mat = base.clone();
      mat.side = DoubleSide;
      mat.clippingPlanes = [up ? new Plane(new Vector3(0, -1, 0), archCut) : new Plane(new Vector3(0, 1, 0), -1.03)];
      starts.set(key, mat);
    }
    return mat;
  }
  // Conta cada vez que o que está à vista muda: quem mira uma peça confere de novo.
  let paints = 0;
  const softened = new Set<Mesh>();
  let roundedFaces = 0, rounding = 0;
  // Peças tiradas da frente para o zoom chegar a uma escondida (os músculos do peito, na frente do diafragma).
  let parted = new Set<string>();
  function clearWay(away: Iterable<string> = []) {
    const next = new Set(away);
    if (!next.size && !parted.size) return;
    parted = next;
    paint();
  }
  function paint() {
    base = undefined;
    paints++;
    const updated = new Set<MeshStandardMaterial>();
    for (const [id,part] of records) {
      if(live){livingPaint(part);continue;}
      // Peças do Human Reference Atlas (corpo feminino, placenta) só aparecem no modo em movimento.
      if(id.startsWith("hra-")){part.mesh.visible=false;continue;}
      part.mesh.castShadow = part.mesh.receiveShadow = true;
      if (dress && group && !isolated && !twinKind) {
        const own = hidden.includes(id) ? null : dress(part);
        part.mesh.visible = !!own;
        ghosts[own?.ghost ? "add" : "delete"](id);
        if (own) part.mesh.material = own.mat ?? (own.ghost ? outline : part.base);
        if (own?.ghost) part.mesh.castShadow = part.mesh.receiveShadow = false;
        continue;
      }
      const amount = group ? 1 : stack[part.layer];
      const cover = isCover(part.raw);
      part.mesh.visible = isolated ? current===id : group ? group.has(id) && !hidden.includes(id) : amount>0 && !hidden.includes(id) && (!cover || coverings);
      const ghost=!!subset && part.layer==="surface" && !subset.has(id);
      if (subset && !isolated) part.mesh.visible=ghost||subset.has(id);
      if (area && area!=="Corpo" && !isolated && !group && !subset && part.mesh.visible) part.mesh.visible=inRegion(area,part.raw,centerOf(part));
      if (twinKind && group && twinSkip[twinKind]?.test(part.raw)) part.mesh.visible=false;
      // Com fáscias, pleura e omentos à vista, os vasos profundos não atravessam a fáscia: aparecem só fora da área coberta.
      const covered = coverings && !isolated && !group && !subset && part.layer==="vascular" && stack.muscular>0 && !isSuperficialVessel(part.raw);
      if (covered) {
        if (stack.muscular>=1) part.mesh.visible=false;
        else if (part.mesh.visible && id!==current) { part.mesh.material=beneath(part.base,cutPosition(stack.muscular)); continue; }
      }
      if (parted.has(id) && !isolated) part.mesh.visible=false;
      const mat = ghost ? outline : !isolated && id===current ? selected : part.base;
      if (cutShort(part.raw)) { part.mesh.material = beginning(mat, part.raw); continue; }
      part.mesh.material = mat;
      if (updated.has(mat)) continue;
      updated.add(mat);
      const clipped = !isolated && amount>0 && amount<1;
      if (clipped) {
        if (!mat.clippingPlanes?.length) {
          mat.clippingPlanes = [new Plane(new Vector3(-1,0,0),0)];
          mat.needsUpdate = true;
        }
        mat.clippingPlanes[0].constant = cutPosition(amount);
      } else if (mat.clippingPlanes?.length) {
        mat.clippingPlanes = null;
        mat.needsUpdate = true;
      }
    }
    applySpread();
    buildShells();
    renderer.shadowMap.needsUpdate = true;
    draw();
  }
  function status() {
    callbacks.status(pending.size,[...failed]);
  }
  async function load(file: string) {
    if (loaded.has(file) || pending.has(file) || failed.has(file)) return;
    pending.add(file);
    status();
    try {
      // Rins, baço e timo: ficaram fora do arquivo das vísceras e vêm num recorte pequeno.
      const supplement=file==="supplement";
      const hra=file.startsWith("hra-");
      // O diafragma do próprio boneco, num recorte pequeno, para a respiração não baixar os músculos todos.
      const own=file==="hra-diaphragm";
      const { scene:root } = await loader.loadAsync(own?"/medicine/models/zanatomy-diaphragm-v1.glb":hra?"/medicine/models/flora-"+file+".glb":supplement?"/medicine/models/zanatomy-organs-extra-v1.glb":"/medicine/models/zanatomy-"+file+"-hd-v2.glb");
      if(hra&&!own)root.position.set(.009,.846,.060);
      // Ceco, íleo, sigmoide e reto: separados e com o nome certo.
      if(file==="organs"){cutGut(root);closeStomach(root);}
      // Veias renais até o hilo e a pelve renal com nome próprio.
      if(file==="organs"||file==="cardiovascular")joinKidneys(root);
      // Coração e grandes vasos sem quinas, com a espessura da parede nas pontas.
      if(file==="cardiovascular")finishHeart(root);
      // Vasos do coração que o modelo não traz.
      if(file==="cardiovascular")for(const {raw,geometry} of heartVessels()){
        const mesh=new Mesh(geometry,new MeshStandardMaterial());
        mesh.name=raw;mesh.userData={anatomyName:raw,anatomyType:"vascular"};
        root.add(mesh);
      }
      // Pupila e caminho do comando: só no modo em movimento (o "hra-" do nome tira do atlas comum).
      if(file==="nervous")for(const {raw,title,geometry} of motionPieces(root)){
        const mesh=new Mesh(geometry,new MeshStandardMaterial());
        mesh.name=raw;mesh.userData={anatomyName:raw,anatomyType:"nervous",title};
        root.add(mesh);
      }
      root.traverse(object => {
        if (!(object instanceof Mesh)) return;
        const mesh = object;
        mesh.material.dispose();
        if (disposed) { mesh.geometry.dispose(); return; }
        const raw = repairAnatomyName(String(mesh.userData.anatomyName || mesh.userData.structureId || mesh.name));
        if(hra&&!mesh.geometry.attributes.normal)mesh.geometry.computeVertexNormals();
        const layer: LayerId = own?"muscular":hra?(raw==="VH_F_skin"?"surface":"organs"):supplement?"organs": ({bone:"skeletal",muscle:"muscular",organ:"organs"} as Record<string,LayerId>)[mesh.userData.anatomyType] ?? mesh.userData.anatomyType;
        if (!layers.some(l => l.id===layer)) { mesh.visible=false; return; }
        if (layer === "muscular") weldFacets(mesh.geometry);
        const id = (mesh.userData.title ? "hra-motion" : file) + ":" + mesh.name;
        const cardiac = layer === "vascular" ? cardiacPart(raw) : undefined;
        const color = own?pigment(layer,raw):hra||supplement?tissueTint(raw):cardiac?.vessel ? cardiac.color : pigment(layer,raw);
        const kind=activity(raw,layer);
        const key = layer+color;
        if (!materials.has(key)) materials.set(key,tissue(layer,color));
        const base = materials.get(key)!;
        if (layer==="nervous" && clearEye.test(raw)) { base.transparent=true; base.opacity=.26; base.depthWrite=false; base.roughness=.08; }
        // O cristalino fica escuro, como vidro: é ele que aparece no furo da íris, e a pupila é escura.
        else if (layer==="nervous" && /^lens[.]/i.test(raw)) { base.color.set("#262e35"); base.roughness=.12; }
        const title = mesh.userData.title ? String(mesh.userData.title) : hra?hraPart(raw)?.name ?? raw:cardiac?.name ?? callbacks.translate(raw,layer==="surface" ? "muscular" : layer,records.size);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.atlasId = id;
        mesh.material = base;
        records.set(id,{id,mesh,base,raw,title,layer,tint:color,kind});
      });
      if (disposed) return;
      scene.add(root);
      root.updateMatrixWorld(true);
      if(live)for(const p of records.values())if(p.id.startsWith(file+":"))fitProfile(p.mesh,p.raw,live.female);
      loaded.add(file);
      callbacks.catalog([...records.values()].map(({title,id,layer,raw})=>({title,id,layer,raw})));
      paint();
    } catch (error) {
      if (!disposed) { failed.add(file); console.warn("Modelo indisponível",file,error); }
    } finally {
      pending.delete(file);
      if (disposed && !pending.size) draco.dispose();
      if (!disposed) status();
    }
  }

  /** De que lado a câmera para diante de uma superfície: de frente para ela, sem olhar quase de cima nem de baixo. */
  function facing(normal: Vector3) {
    const side = normal.clone();
    if (Math.hypot(side.x,side.z) < .25) side.add(camera.position.clone().sub(orbit.target).setY(0).setLength(.5));
    side.y = MathUtils.clamp(side.y,-.75,.75);
    return side.normalize();
  }
  /** O que pode tapar uma peça: tudo o que está à vista (no modo em movimento, só o sistema em estudo). */
  const solid = () => [...records.values()].filter(p=>p.mesh.visible && !ghosts.has(p.id) && (!live || !!subset?.has(p.id) && p.mesh.material!==outline)).map(p=>p.mesh);
  /** Voltas em torno do corpo, em radianos, para achar de onde a peça aparece. */
  const turns = [0,.8,-.8,1.6,-1.6,2.4,-2.4,Math.PI];
  const cutsOf = (object: unknown) => [...renderer.clippingPlanes, ...(((object as Mesh).material as MeshStandardMaterial).clippingPlanes ?? [])];
  const uncut = (item: { point: Vector3; object: unknown }) => uncutAt(item.point,cutsOf(item.object));
  /**
   * Olha a peça de cada lado numa imagem pequena, ela em branco e o resto em preto. Devolve de onde sai o raio para cada ponto à vista,
   * do meio para fora. Com raios, a mesma busca passava por milhões de triângulos.
   */
  function glimpse(mesh: Mesh, seen: Mesh[], box: Box3, dirs: Vector3[]) {
    const n = 96, stage = new Scene(), sheet = new WebGLRenderTarget(n,n), bytes = new Uint8Array(n*n*4), whole = new Uint8Array(n*n*4), others = new Group(), paints = new Map<string,MeshBasicMaterial>();
    const center = box.getCenter(new Vector3()), r = Math.max(.004,box.getSize(new Vector3()).length()/2), eye = new OrthographicCamera(-r,r,r,-r,0,2.4);
    for (const one of seen.includes(mesh) ? seen : [...seen,mesh]) {
      const cuts = (one.material as MeshStandardMaterial).clippingPlanes ?? null, key = (one===mesh)+":"+(cuts?.map(p=>p.normal.toArray()+"/"+p.constant).join(";") ?? "");
      if (!paints.has(key)) paints.set(key,new MeshBasicMaterial({ color: one===mesh ? "#ffffff" : "#000000", side: DoubleSide, clippingPlanes: cuts }));
      const copy = new Mesh(one.geometry,paints.get(key));
      copy.matrixAutoUpdate = false; copy.matrix.copy(one.matrixWorld);
      (one===mesh ? stage : others).add(copy);
    }
    stage.add(others);
    // Em volta do ponto, 1 cm da peça tem de estar livre.
    const reach = Math.max(1,Math.ceil(.01/(2*r/n)));
    const before = renderer.getRenderTarget(), right = new Vector3(), up = new Vector3();
    try {
      return dirs.map(dir => {
        eye.position.copy(center).addScaledVector(dir,1.2); eye.lookAt(center); eye.updateMatrixWorld();
        renderer.setRenderTarget(sheet); renderer.render(stage,eye);
        renderer.readRenderTargetPixels(sheet,0,0,n,n,bytes);
        others.visible = false; renderer.render(stage,eye); others.visible = true;
        renderer.readRenderTargetPixels(sheet,0,0,n,n,whole);
        const hiddenAt = (x: number, y: number) => x>=0 && y>=0 && x<n && y<n && whole[4*(y*n+x)]>127 && bytes[4*(y*n+x)]<=127;
        const narrow = (x: number, y: number) => { for (let j=-reach;j<=reach;j++) for (let i=-reach;i<=reach;i++) if (i*i+j*j<=reach*reach && hiddenAt(x+i,y+j)) return true; return false; };
        right.setFromMatrixColumn(eye.matrixWorld,0); up.setFromMatrixColumn(eye.matrixWorld,1);
        const lit = (x: number, y: number) => x>=0 && y>=0 && x<n && y<n && bytes[4*(y*n+x)]>127;
        const open: { x: number; y: number; far: number; tight: boolean }[] = [];
        for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
          if (!lit(x,y)) continue;
          const u = (x+.5)/n*2-1, v = (y+.5)/n*2-1, inner = lit(x-1,y) && lit(x+1,y) && lit(x,y-1) && lit(x,y+1);
          const tight = narrow(x,y);
          open.push({ x: u, y: v, tight, far: Math.hypot(u,v)+(inner ? 0 : .5)+(tight ? 2 : 0) });
        }
        open.sort((a,b)=>a.far-b.far);
        const free = open.filter(o=>!o.tight), list = free.length ? free : open, step = Math.max(1,Math.floor(list.length/14));
        return list.filter((_,i)=>i%step===0).slice(0,14).map(({x,y,tight})=>({ start: eye.position.clone().addScaledVector(right,x*r).addScaledVector(up,y*r), tight }));
      });
    } finally {
      renderer.setRenderTarget(before);
      sheet.dispose();
      for (const paint of paints.values()) paint.dispose();
    }
  }
  /** Onde o raio encosta na peça, se nada estiver na frente. Quem tapou por último é testado primeiro: em peça escondida, quase sempre é ele de novo. */
  function openHit(mesh: Mesh, seen: Mesh[]) {
    const hit = ray.intersectObject(mesh,false).find(uncut);
    if (!hit) return;
    for (let i = 0; i < seen.length; i++) {
      const other = seen[i];
      if (other === mesh || !ray.intersectObject(other,false).some(h=>h.distance<hit.distance && uncut(h))) continue;
      if (i) { seen.splice(i,1); seen.unshift(other); }
      return;
    }
    return hit;
  }
  /** `tight`: só aparece por uma fresta, com outra peça por cima em volta. */
  type Spot = { point: Vector3; normal: Vector3; score: number; tight?: boolean };
  /** Peças entre a câmera e o ponto, olhando de `from`. */
  function blockers(mesh: Mesh, point: Vector3, from: Vector3, seen: Mesh[]) {
    ray.set(point.clone().addScaledVector(from,1.2),from.clone().negate());
    const hits = ray.intersectObjects(seen,false).filter(uncut), at = hits.findIndex(h=>h.object===mesh);
    return new Set((at<0 ? hits.filter(h=>h.distance<1.198) : hits.slice(0,at)).map(h=>String(h.object.userData.atlasId)));
  }
  /** A peça está atrás de outras: escolhe por onde há menos coisa na frente e tira só o que tapa aquele pedaço. */
  function opening(mesh: Mesh, spots: Vector3[], found: Spot[], now: Vector3) {
    const seen = solid(), list = found.slice(0,8);
    if (!list.length) for (const turn of [0,.8,-.8,Math.PI]) {
      const from = now.clone().applyAxisAngle(new Vector3(0,1,0),turn);
      for (const [i,spot] of spots.slice(0,10).entries()) {
        ray.set(spot.clone().addScaledVector(from,1.2),from.clone().negate());
        const hit = ray.intersectObject(mesh,false).find(uncut);
        if (!hit?.face) continue;
        const normal = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
        if (normal.dot(from)<0) normal.negate();
        list.push({ point: hit.point.clone(), normal, score: normal.dot(from)*1.6-Math.abs(turn)*.25-i*.03 });
      }
    }
    let best: Spot | undefined, least = Infinity;
    for (const one of list.sort((a,b)=>b.score-a.score).slice(0,8)) {
      const cost = blockers(mesh,one.point,facing(one.normal),seen).size*.3-one.score;
      if (cost<least) { least = cost; best = one; }
    }
    if (!best) return null;
    clearWay(curtain(mesh,best.point,facing(best.normal),seen));
    return best;
  }
  /**
   * As peças na frente de um quadrado de 20 cm em volta do ponto. A profundidade da peça procurada é medida com raios só nela,
   * e as outras são conferidas pelos próprios vértices: bem mais rápido do que raios no corpo todo.
   */
  function curtain(mesh: Mesh, point: Vector3, from: Vector3, seen: Mesh[]) {
    const right = new Vector3().crossVectors(new Vector3(0,1,0),from).normalize(), up = new Vector3().crossVectors(from,right), away = new Set<string>(), half = .105, cell = .03;
    const depth: number[] = [], box = new Box3(), size = new Vector3(), v = new Vector3(), m = new Matrix4(), look = new Matrix4().makeBasis(right,up,from).setPosition(point).invert();
    for (let y=-3;y<=3;y++) for (let x=-3;x<=3;x++) {
      ray.set(point.clone().addScaledVector(right,x*cell).addScaledVector(up,y*cell).addScaledVector(from,1.2),from.clone().negate());
      const hit = ray.intersectObject(mesh,false).find(uncut);
      // Bem no meio, vale o plano do ponto mesmo onde a peça não chega; mais longe, o que não a tapa pode ficar.
      depth.push(hit ? 1.2-hit.distance : Math.max(Math.abs(x),Math.abs(y))<2 ? 0 : Infinity);
    }
    for (const other of seen) {
      if (other===mesh) continue;
      const geometry = other.geometry, pos = geometry.attributes.position, cuts = cutsOf(other);
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      box.copy(geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(look,other.matrixWorld));
      if (box.isEmpty() || box.min.x>half || box.max.x<-half || box.min.y>half || box.max.y<-half || box.max.z<=.002) continue;
      // Peça grande e de poucos triângulos pode cobrir o quadrado sem ter vértice nele: aí decidem os raios.
      const coarse = pos.count<200 && box.getSize(size).length()>.1;
      let front = false;
      for (let i=0;i<pos.count && !front;i++) {
        v.fromBufferAttribute(pos,i).applyMatrix4(m);
        if (Math.abs(v.x)<half && Math.abs(v.y)<half) front = v.z>depth[(Math.round(v.y/cell)+3)*7+Math.round(v.x/cell)+3]+.002;
        // O pedaço que o corte já tirou não tapa nada.
        if (front && cuts.length) front = uncutAt(v.fromBufferAttribute(pos,i).applyMatrix4(other.matrixWorld),cuts);
      }
      for (let y=-3;y<=3 && coarse && !front;y++) for (let x=-3;x<=3 && !front;x++) {
        ray.set(point.clone().addScaledVector(right,x*cell).addScaledVector(up,y*cell).addScaledVector(from,1.2),from.clone().negate());
        const hit = ray.intersectObject(other,false).find(uncut);
        front = !!hit && 1.2-hit.distance>depth[(y+3)*7+x+3]+.002;
      }
      if (front) away.add(String(other.userData.atlasId));
    }
    return away;
  }

  let start: Vector2 | null = null;
  const ray = new Raycaster();
  /** O que está visível num ponto da tela (de -1 a 1), já descontando o que foi cortado. */
  function hitAt(x: number, y: number, any = false) {
    ray.setFromCamera(new Vector2(x, y),camera);
    return firstHit(any);
  }
  /** `any`: para o zoom, vale o que estiver à vista. Primeiro as peças cheias; sem nenhuma ali, o vulto dos vizinhos e, por fim, a pele. */
  function firstHit(any = false) {
    const seen = [...records.values()].filter(p=>p.mesh.visible && !ghosts.has(p.id));
    // Na placenta, a placa do lado do bebê fica transparente para mostrar os vasos, mas é nela que o dedo encosta.
    const full = seen.filter(p=>p.mesh.material!==outline && (p.mesh.material!==contextMat || /chorionic_plate/.test(p.raw)));
    const tries = !live ? [seen.filter(p=>p.mesh.material!==outline)]
      : any ? [full, seen.filter(p=>p.mesh.material===contextMat), seen.filter(p=>p.mesh.material===outline)]
      : [seen.filter(p=>subset?.has(p.id) && (p.mesh.material!==outline || live?.key==="skin"))];
    for (const some of tries) {
      const hit = ray.intersectObjects(some.map(p=>p.mesh),false).find(uncut);
      if (hit) return hit;
    }
  }
  function down(event: PointerEvent) {
    start = event.isPrimary && event.button===0 ? new Vector2(event.clientX,event.clientY) : null;
  }
  function up(event: PointerEvent) {
    if(live?.growth)return;
    if (!start || start.distanceTo(new Vector2(event.clientX,event.clientY))>5) return;
    const box = canvas.getBoundingClientRect();
    const hit = hitAt((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2);
    callbacks.pick(hit ? records.get(hit.object.userData.atlasId) ?? null : null);
    start = null;
  }
  canvas.addEventListener("pointerdown",down);
  canvas.addEventListener("pointerup",up);
  canvas.addEventListener("webglcontextlost",callbacks.lost);
  return {
    frame,fit,arrange,tick,positionView,
    /** Foto pequena e quadrada da peça escolhida, do lugar de onde a pessoa está olhando: o que a tapa na tela também a tapa na foto. */
    photo(id: string) {
      const mesh = records.get(id)?.mesh, paper = document.createElement("canvas"), pen = paper.getContext("2d");
      if (!mesh?.visible || travelling || !pen || !canvas.width || !canvas.height) return;
      const bounds = new Box3().setFromObject(mesh), center = bounds.getCenter(new Vector3()), size = bounds.getSize(new Vector3());
      const eye = camera.clone(), square = Math.min(canvas.width,canvas.height);
      eye.clearViewOffset();
      eye.lookAt(center);
      const half = Math.max(.02,size.length()*.75)/eye.position.distanceTo(center)*canvas.height/square;
      eye.fov = Math.min(70,2*Math.atan(half)*180/Math.PI);
      eye.updateProjectionMatrix();
      renderer.render(scene,eye);
      paper.width = paper.height = 288;
      pen.fillStyle = "#1b2a28";
      pen.fillRect(0,0,288,288);
      pen.drawImage(canvas,(canvas.width-square)/2,(canvas.height-square)/2,square,square,0,0,288,288);
      renderer.render(scene,camera);
      return paper.toDataURL("image/jpeg",.78);
    },
    // A viagem usa o mesmo contexto WebGL. O atlas conserva as camadas e a pose para a volta.
    takeCamera(landmark: RegExp, fallback: Vector3) {
      travelling = true;
      orbit.enabled = false;
      const bounds = new Box3();
      for (const part of records.values()) {
        if (!part.id.startsWith("hra-") && landmark.test(part.raw)) bounds.expandByObject(part.mesh);
      }
      const focus = bounds.isEmpty() ? fallback : bounds.getCenter(new Vector3());
      return {
        renderer, scene, camera, focus, translate: callbacks.translate, software: !!software,
        release() {
          travelling = false;
          orbit.enabled = true;
          draw();
          updatePins();
        },
      };
    },
    /** Zoom sem fim: quem chama cuida da roda e da pinça; o atlas continua girando. `calm`: só de prontidão, sem parar o que a câmera faz. */
    deep(on: boolean, calm = false) {
      orbit.enableZoom = !on;
      orbit.minDistance = on ? .0003 : .025;
      orbit.touches.TWO = on ? (-1 as TOUCH) : TOUCH.DOLLY_PAN;
      if (on) { if (!calm) { animating = false; orbit.autoRotate = false; } }
      else {
        camera.near = .002; camera.updateProjectionMatrix();
        if (camera.position.distanceTo(orbit.target) < .025) camera.position.sub(orbit.target).setLength(.06).add(orbit.target);
      }
      draw();
    },
    /** Vista própria do órgão isolado; `null` devolve a aparência do atlas. `reach` é o tamanho da área com sombra fina. */
    wear(next: Dress | null, reach = .16) {
      if (next && !dress) lampReach(reach);
      if (!next && dress) {
        key.position.copy(lamp.position); key.target.position.copy(lamp.target); key.target.updateMatrixWorld();
        lampReach(1); rim.intensity = 2.5; arc = undefined; aimed = undefined; hook = undefined; ghosts.clear();
      }
      dress = next ?? undefined;
      paint();
    },
    /** Baixa o arquivo de uma camada que vai aparecer na vista própria. */
    need(layer: LayerId) { void load(layers.find(l=>l.id===layer)!.file); if (layer==="organs") void load("supplement"); },
    aim: aimAt,
    /** Chamado a cada quadro da vista própria; devolve se ainda há movimento. */
    loop(next: ((dt: number) => boolean) | null) { hook = next ?? undefined; before = performance.now(); draw(); },
    draw,
    /** Luz de contorno, que não faz sombra: com o órgão aberto, ela clareia demais o que antes ficava coberto. */
    outline(share: number) { rim.intensity = 2.5*share; },
    /** Alguma peça saiu do lugar: refaz as sombras. */
    shade() { renderer.shadowMap.needsUpdate = true; draw(); },
    /** A peça tocada e o vértice dela mais perto do toque. */
    touch(x: number, y: number) {
      const hit = hitAt(x,y), part = hit && records.get(hit.object.userData.atlasId);
      if (!hit?.face || !part) return null;
      const { id, raw, title, layer, mesh } = part, pos = mesh.geometry.attributes.position, at = mesh.worldToLocal(hit.point.clone()), v = new Vector3();
      const vertex = [hit.face.a,hit.face.b,hit.face.c].map(i=>({ i, d: v.fromBufferAttribute(pos,i).distanceToSquared(at) })).sort((p,q)=>p.d-q.d)[0].i;
      return { id, raw, title, layer, mesh, vertex, point: hit.point.clone() };
    },
    /** O ponto está à vista da câmera, sem outra peça na frente? */
    clear(point: Vector3, slack = .002) {
      const away = point.clone().sub(camera.position), far = away.length();
      ray.set(camera.position,away.divideScalar(far));
      const hit = firstHit();
      return !hit || hit.distance > far-slack;
    },
    /** Peças carregadas que interessam a quem monta uma vista própria do órgão. */
    parts(want: (raw: string, layer: LayerId) => boolean) {
      return [...records.values()].filter(p => !p.id.startsWith("hra-") && want(p.raw,p.layer)).map(({ id, raw, title, layer, mesh }) => ({ id, raw, title, layer, mesh }));
    },
    /** A peça sob o cursor: onde foi tocada, para onde a superfície olha e para que lado ela se estende. */
    probe(x: number, y: number) {
      const hit = hitAt(x,y,true), part = hit && records.get(hit.object.userData.atlasId);
      if (!hit || !part) return null;
      const normal = hit.face ? hit.face.normal.clone().transformDirection(part.mesh.matrixWorld) : new Vector3(0,0,1);
      if (normal.dot(ray.ray.direction) > 0) normal.negate();
      const { id, raw, title, layer } = part;
      return { part: { id, raw, title, layer }, point: hit.point.clone(), normal, along: grainOf(part.mesh, hit.point) };
    },
    /** A peça aparece de onde a câmera olha, ou outra a esconde (como o olho esconde a retina)? */
    shows(id: string) {
      const mesh = records.get(id)?.mesh, pos = mesh?.geometry.attributes.position;
      if (!mesh?.visible || !pos) return false;
      const from = camera.position.clone().sub(orbit.target).normalize();
      let seen = 0;
      for (let i = 0; i < 36; i++) {
        const spot = new Vector3().fromBufferAttribute(pos,Math.floor((i+.5)/36*pos.count)).applyMatrix4(mesh.matrixWorld);
        ray.set(spot.addScaledVector(from,1.2),from.clone().negate());
        if (firstHit()?.object === mesh) seen++;
      }
      return seen >= 7;
    },
    /** Um ponto da peça com caminho livre até ela, para chegar sem apontar. Olha de vários lados e fica com o mais aberto. */
    reach(id: string) {
      clearWay();
      const record = records.get(id);
      if (!record?.mesh.visible) return null;
      const { mesh, raw, title, layer } = record, pos = mesh.geometry.attributes.position, box = new Box3().setFromObject(mesh);
      const center = box.getCenter(new Vector3()), part = { id, raw, title, layer }, now = camera.position.clone().sub(orbit.target).setY(0).normalize();
      // Pontos da própria peça, dos mais próximos do meio para os mais distantes.
      const spots = Array.from({ length: 36 }, (_, i) => new Vector3().fromBufferAttribute(pos,Math.floor((i+.5)/36*pos.count)).applyMatrix4(mesh.matrixWorld))
        .sort((a,b)=>a.distanceToSquared(center)-b.distanceToSquared(center));
      const found: Spot[] = [], seen = solid(), away = turns.map(turn=>now.clone().applyAxisAngle(new Vector3(0,1,0),turn));
      let best: Spot | undefined;
      // A placa de vídeo diz de que lados a peça aparece e em que pontos; só neles se mede a superfície.
      glimpse(mesh,seen,box,away).forEach((starts,n) => starts.forEach(({ start, tight },i) => {
        ray.set(start,away[n].clone().negate());
        const hit = ray.intersectObject(mesh,false).find(uncut);
        if (!hit?.face) return;
        const normal = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
        if (normal.dot(away[n]) < 0) normal.negate();
        // Vale mais a face virada para quem olha, perto do meio da peça e do lado em que o corpo já está.
        const score = normal.dot(away[n])*1.6-Math.abs(turns[n])*.25-i*.03;
        const one = { point: hit.point.clone(), normal, score, tight };
        found.push(one);
        if (!best || score > best.score) best = one;
      }));
      // A câmera para de frente para a superfície, e dali outra peça pode tapar o ponto (o fígado, na frente do pâncreas).
      const open = found.sort((a,b)=>b.score-a.score).slice(0,24).find(({ point, normal, tight }) => {
        if (tight) return false;
        const from = facing(normal);
        ray.set(point.clone().addScaledVector(from,1.2),from.clone().negate());
        return !!openHit(mesh,seen);
      });
      best = open ?? opening(mesh,spots,found,now) ?? best ?? { point: spots[0], normal: now.clone(), score: 0 };
      return { part, point: best.point, normal: best.normal, along: grainOf(mesh,best.point) };
    },
    /** Arredonda os músculos pequenos em volta do ponto, um por vez, para o zoom não mostrar cacos. */
    round(point: Vector3) {
      clearTimeout(rounding);
      const box = new Box3(), jobs = live ? [] : [...records.values()].filter(({ mesh, layer }) => {
        const faces = (mesh.geometry.index?.count ?? 0)/3;
        return layer==="muscular" && mesh.visible && faces>0 && faces<12000 && !softened.has(mesh) && !keepsShape(mesh) && box.setFromObject(mesh).distanceToPoint(point)<.03;
      }).map(p=>p.mesh);
      const next = () => {
        const mesh = jobs.shift();
        // Cada um pesa quatro vezes mais depois: há um teto para o tablet não encher.
        if (!mesh || disposed || live || roundedFaces>4e5) return;
        if (!softened.has(mesh) && !keepsShape(mesh)) {
          softened.add(mesh);
          const old = mesh.geometry;
          weldFacets(old,true);
          mesh.geometry = soften(old,old.index!.count<7500 ? 2 : 1);
          roundedFaces += mesh.geometry.index!.count/3;
          old.dispose();
          renderer.shadowMap.needsUpdate = true;
          draw();
        }
        rounding = window.setTimeout(next,30);
      };
      rounding = window.setTimeout(next,30);
    },
    /** Devolve ao lugar o que foi tirado da frente. */
    close: () => clearWay(),
    /** Quantas peças estão fora do lugar por causa disso. */
    away: () => parted.size,
    /** Voa até a frente de um ponto, olhando a superfície de frente. */
    glide(point: Vector3, height: number, normal: Vector3) {
      const side = facing(normal);
      camera.near = .002; camera.updateProjectionMatrix();
      focus(point,height/2/Math.tan(MathUtils.degToRad(camera.fov/2)),side);
    },
    gliding: () => animating || !!arc,
    /** Posição da câmera e do centro do giro: serve para saber se alguém girou o boneco no meio do caminho. */
    pose() { return [...camera.position.toArray(), ...orbit.target.toArray()]; },
    /** Onde um ponto do corpo aparece na tela (de 0 a 1), ou nada se estiver fora dela. */
    place(point: Vector3) {
      const p = point.clone().project(camera);
      return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1 ? { x: p.x/2+.5, y: .5-p.y/2 } : null;
    },
    /** Altura real (em metros) do que a tela mostra na distância do ponto. */
    height(point: Vector3 = orbit.target) {
      const depth = point.clone().sub(camera.position).dot(camera.getWorldDirection(new Vector3()));
      return 2*Math.max(1e-4,depth)*Math.tan(MathUtils.degToRad(camera.fov/2));
    },
    /** Chega perto do ponto até a tela mostrar `height` metros. `keep` diz quanto ele continua fora do centro;
     *  `face` gira o boneco para olhar a superfície de frente; `back` devolve o corpo inteiro ao meio da tela. */
    near(point: Vector3 = orbit.target.clone(), height: number, keep = 1, face?: { normal: Vector3; turn: number }, back = 0) {
      const ahead = camera.getWorldDirection(new Vector3()), rel = point.clone().sub(camera.position), depth = Math.max(1e-4,rel.dot(ahead));
      // Nunca além do que o giro permite: ele puxaria a câmera de volta, e o corpo escorregaria um pouco a cada quadro.
      const aside = rel.addScaledVector(ahead,-depth), want = MathUtils.clamp(height/2/Math.tan(MathUtils.degToRad(camera.fov/2)),orbit.minDistance,orbit.maxDistance);
      if (face && face.turn > 0) {
        // Gira pelo lado mais curto e não vira de ponta-cabeça.
        const yaw = Math.atan2(ahead.x,ahead.z), pitch = Math.asin(MathUtils.clamp(ahead.y,-1,1)), flat = Math.hypot(face.normal.x,face.normal.z);
        const to = flat > .25 ? Math.atan2(-face.normal.x,-face.normal.z) : yaw, lean = MathUtils.clamp(Math.asin(MathUtils.clamp(-face.normal.y,-1,1)),-1,1);
        const y = yaw+face.turn*Math.atan2(Math.sin(to-yaw),Math.cos(to-yaw)), p = pitch+face.turn*(lean-pitch);
        ahead.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p));
        const right = new Vector3().crossVectors(ahead,camera.up).normalize(), top = new Vector3().crossVectors(right,ahead);
        const oldRight = new Vector3().setFromMatrixColumn(camera.matrixWorld,0), oldUp = new Vector3().setFromMatrixColumn(camera.matrixWorld,1);
        const x = aside.dot(oldRight), v = aside.dot(oldUp);
        aside.set(0,0,0).addScaledVector(right,x).addScaledVector(top,v);
      }
      animating = false; arc = undefined;
      orbit.target.copy(point).addScaledVector(aside,-keep*want/depth);
      if (back > 0) {
        const rest = home().center.clone().sub(orbit.target);
        orbit.target.addScaledVector(rest.addScaledVector(ahead,-rest.dot(ahead)),back);
      }
      roamed = true;
      camera.position.copy(orbit.target).addScaledVector(ahead,-want);
      camera.near = Math.min(.002,want*.35);
      camera.updateProjectionMatrix();
      camera.lookAt(orbit.target);
      camera.updateMatrixWorld();
      draw();
    },
    paints: () => paints,
    /** Quanto a imagem está deslocada pelos painéis, em pixels. */
    view: () => ({ ...shift }),
    /** Altura da tela (em metros) com o corpo inteiro, ou só com o que está isolado. */
    whole: () => home().height,
    /** Arrasta o corpo na tela, em pixels: dois dedos andando juntos. */
    pan(dx: number, dy: number) {
      const per = camera.position.distanceTo(orbit.target)*2*Math.tan(MathUtils.degToRad(camera.fov/2))/Math.max(1,canvas.clientHeight);
      const move = new Vector3().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(-dx*per).addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld,1),dy*per);
      animating = false; arc = undefined; roamed = true;
      camera.position.add(move); orbit.target.add(move);
      camera.updateMatrixWorld();
      draw();
    },
    /** Direção no plano da tela, em radianos, de um eixo do corpo. */
    slant(axis: Vector3) {
      const right = new Vector3().setFromMatrixColumn(camera.matrixWorld,0), up = new Vector3().setFromMatrixColumn(camera.matrixWorld,1);
      const x = axis.dot(right), y = axis.dot(up);
      if (Math.hypot(x,y) < .25) return 0;
      const a = Math.atan2(y,x);
      return a > Math.PI/2 ? a-Math.PI : a <= -Math.PI/2 ? a+Math.PI : a;
    },
    /** Sai do modo em movimento e volta ao atlas (o atlas manda as camadas de novo com `show`). */
    leave(){
      if(!live)return;
      const wasFemale=live.female;
      live=undefined;subset=undefined;focusIds=new Set();
      orbit.maxDistance=8;
      renderer.clippingPlanes=[];implant.visible=false;follicle.visible=false;
      if(streams)streams.markers.visible=false;
      passage?.build("",false,[]);passage?.tick(0,0,false,1);slicePlane=undefined;
      clearTimeout(pinTimer);callbacks.pins?.([]);
      if(wasFemale){for(const p of records.values())fitProfile(p.mesh,p.raw,false);streams?.invalidate()}
      clock.set(0,0,0,0);isolated=false;current="";
      paint();
    },

    show(next:Stack, id:string, solo:boolean, removed:string[], membranes:boolean) {
      coverings=membranes;
      // Trocou de camada: a parede volta. Só escolher outra peça não fecha o caminho aberto.
      if (layers.some(l=>stack[l.id]!==next[l.id])) parted=new Set();
      stack=next; current=id; isolated=solo; hidden=removed;
      for (const l of layers) if (next[l.id]>0) void load(l.file);
      if (next.organs>0) void load("supplement");
      paint();
    },
    /** Mostra só as malhas de um órgão, no lugar do corpo; `null` volta ao corpo. */
    organ(ids: string[] | null, reframe: boolean) {
      group = ids ? new Set(ids) : undefined;
      paint();
      buildTwin();
      if (group && reframe && !dress) fitGroup();
    },
    /** Mostra só a região (ou `null` para o corpo todo) e afasta as peças dela do centro (`amount` de 0 a 1). */
    region(name: Region | null, amount: number) {
      const moved = name !== area || (name ? amount : 0) !== spread;
      area = name; spread = name ? amount : 0;
      paint();
      if (name && moved) frame(name);
    },
    /** Coração isolado com aspecto de peça real: músculo vermelho escuro e grandes artérias de parede clara. */
    look(on: boolean) { realLook(on); paint(); draw(); },
    /** Mostra ao lado do órgão isolado a cópia com a doença (`null` tira a cópia). */
    pathology(kind: TwinKind | null) {
      twinKind = kind;
      paint();
      buildTwin();
      // No passeio por fora, a câmera é do passeio.
      if (group && !dress) fitGroup();
      draw();
    },
    /** Espaço coberto por painéis dos lados, pela legenda embaixo e por botões em cima: o centro da imagem passa para o meio do espaço livre. */
    inset(left: number, right: number, bottom = 0, top = 0, ms = 0) {
      if (Math.abs(left-padLeft) < 1 && Math.abs(right-padRight) < 1 && Math.abs(bottom-padBottom) < 1 && Math.abs(top-padTop) < 1) return;
      padLeft = left; padRight = right; padBottom = Math.min(bottom, canvas.clientHeight*.48); padTop = top;
      base = undefined;
      shiftTo((padRight-padLeft)/2,(padBottom-padTop)/2,ms);
      if (animating || !roamed) framing?.();
      updatePins();
    },
    retry() { for (const file of [...failed]) {failed.delete(file); void load(file);} },
    rotate(value:boolean) {orbit.autoRotate=value; draw();},
    zoom(factor:number) {
      animating=false;
      camera.position.sub(orbit.target).multiplyScalar(factor).add(orbit.target);
      draw();
    },
    turn(side:number) {
      const angle = side*Math.PI/2;
      focus(orbit.target,camera.position.distanceTo(orbit.target),new Vector3(Math.sin(angle),0,Math.cos(angle)));
    },
    dispose() {
      disposed=true;
      cancelAnimationFrame(scheduled); cancelAnimationFrame(shifting);
      observer.disconnect();
      canvas.removeEventListener("pointerdown",down);
      canvas.removeEventListener("pointerup",up);
      canvas.removeEventListener("webglcontextlost",callbacks.lost);
      clearTimeout(pinTimer);pass?.dispose();streams?.dispose();passage?.dispose();orbit.removeEventListener("change",moved);
      orbit.dispose();
      if (!pending.size) draco.dispose();
      for (const part of records.values()) part.mesh.geometry.dispose();
      for (const mat of materials.values()) mat.dispose();
      for (const mat of deepUnderCover.values()) mat.dispose();
      if (twin) disposeTwin(twin);
      realLook(false);
      embryo?.dispose();contextMat.dispose();wombShell.dispose();follicle.geometry.dispose();follicle.material.dispose();
      outline.dispose();
      selected.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
