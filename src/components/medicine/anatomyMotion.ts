import { MeshStandardMaterial, Vector4 } from "three";
import { cardiacPart } from "./cardiacVessels";
import { eye } from "./motionPieces";

/**
 * Batimento do coração no corpo em movimento. Todas as peças perto do coração (câmaras, valvas,
 * coronárias, veias cardíacas e o começo dos grandes vasos) usam o MESMO deslocamento, que depende só
 * da posição no espaço: dois pontos que se tocam se movem juntos, então as emendas não se abrem.
 * Longe do coração o deslocamento vai a zero e os vasos ficam parados.
 */
export const heartShape = {
  ventricles: [0.015, 1.312, 0.066],
  atria: [0.005, 1.335, 0.012],
  /** Até `reach[0]` do meio do coração o batimento é inteiro; depois de `reach[1]`, nenhum. */
  reach: [0.07, 0.115],
} as const;
/** x: contração dos átrios (0 a 1). O relógio do corpo (`z`) leva a dos ventrículos. */
export const heartClock = new Vector4();
/** Onde o alimento está (`w`: 1 quando há alimento) e o ponto logo atrás dele, em que a parede aperta. */
export const passClock = { at: new Vector4(), behind: new Vector4() };
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Contração atrial no fim do enchimento (etapa 1 da linha do tempo), antes de os ventrículos contraírem. */
export function atrialKick(t: number) {
  return smooth(0.13, 0.2, t) * (1 - smooth(0.24, 0.31, t));
}
/** Deslocamento (m) de um ponto pelo batimento; espelha `heartField` do shader. */
export function heartShift(p: readonly [number, number, number], pump: number, atrial: number): [number, number, number] {
  const [vx, vy, vz] = heartShape.ventricles, [ax, ay, az] = heartShape.atria;
  const axis = [ax - vx, ay - vy, az - vz];
  const q = [p[0] - vx, p[1] - vy, p[2] - vz];
  const upper = smooth(0.45, 0.85, (q[0] * axis[0] + q[1] * axis[1] + q[2] * axis[2]) / (axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2));
  const w = 1 - smooth(1.26, 1.36, p[1]);
  const k = pump * (0.58 + 0.42 * w);
  const vent = [-q[0] * 0.145 * k - q[2] * 0.085 * pump * w, -q[1] * 0.17 * k, -q[2] * 0.18 * k + q[0] * 0.085 * pump * w];
  const atr = [-(p[0] - ax) * 0.09 * atrial, -(p[1] - ay) * 0.09 * atrial, -(p[2] - az) * 0.09 * atrial];
  const mid = [(vx + ax) / 2, (vy + ay) / 2, (vz + az) / 2];
  const reach = 1 - smooth(heartShape.reach[0], heartShape.reach[1], Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]));
  return [0, 1, 2].map((i) => reach * (vent[i] + (atr[i] - vent[i]) * upper)) as [number, number, number];
}
const glsl = (v: readonly number[]) => "vec3(" + v.map((n) => n.toFixed(4)).join(",") + ")";
const heartFieldGlsl = `
vec3 heartCenter(){return (${glsl(heartShape.ventricles)}+${glsl(heartShape.atria)})*.5;}
float heartReach(vec3 world){return 1.-smoothstep(${heartShape.reach[0].toFixed(3)},${heartShape.reach[1].toFixed(3)},length(world-heartCenter()));}
vec3 heartField(vec3 world,float pump,float atrial){
  vec3 vc=${glsl(heartShape.ventricles)},ac=${glsl(heartShape.atria)},axis=ac-vc,q=world-vc;
  float upper=smoothstep(.45,.85,dot(q,axis)/dot(axis,axis));
  float w=1.-smoothstep(1.26,1.36,world.y);
  vec3 vent=vec3(-q.x*.145,-q.y*.17,-q.z*.18)*pump*(.58+.42*w);
  vent.xz+=vec2(-q.z,q.x)*.085*pump*w;
  vec3 atr=-(world-ac)*.09*atrial;
  return heartReach(world)*mix(vent,atr,upper);
}
`;

export function activity(raw: string, layer: string) {
  if (/umbilical_artery/.test(raw)) return 10;
  if (/placenta_vessels/.test(raw)) return 11;
  if (/basal_plate/.test(raw)) return 12;
  if (/umbilical_vein/.test(raw)) return 13;
  if (/outer_cortex_of_kidney/.test(raw)) return 14;
  if (/renal_pyramid/.test(raw)) return 15;
  if (/_ureter$/.test(raw)) return 19;
  if (/calyx|renal_papilla/.test(raw)) return 16;
  if (/kidney|calyx|renal_|_ureter$/.test(raw)) return 0;
  if (/ventricle|papillary|atrioventricular|leaflet/i.test(raw) && layer === "vascular") return 1;
  if (/atrium/i.test(raw)) return 2;
  if (/lobe of .*lung/i.test(raw)) return 3;
  if (/stomach/i.test(raw)) return 18;
  if (/liver|spleen|gallbladder|pancreas/i.test(raw)) return 4;
  if (/oesophagus|jejunum|duodenum|colon|caecum|ileum|rectum|ureter\.|ductus deferens/i.test(raw)) return 5;
  if (cardiacPart(raw)?.vessel === "artery" || /aorta|pulmonary trunk|coronary artery/i.test(raw)) return 6;
  // A pele é uma peça só, do tamanho do corpo: a onda das peças compridas viraria faixas atravessando a pessoa.
  if (layer === "surface") return 20;
  // O diafragma não incha como os outros músculos: a cúpula desce com o ar que entra, e a borda fica presa às costelas.
  if (/^diaphragm$/i.test(raw)) return 21;
  if (layer === "muscular") return 7;
  if (/urinary.bladder/i.test(raw)) return 8;
  if (/lens\./i.test(raw)) return 9;
  if (/^iris[.]|^lens through pupil/i.test(raw)) return 22;
  // Demais vasos (veias cardíacas, cavas, veias pulmonares…): seguem o batimento perto do coração e ficam parados longe dele.
  if (layer === "vascular") return 17;
  return 0;
}

export function movingMaterial(base: MeshStandardMaterial, kind: number, clock: Vector4, accent: boolean) {
  const compile = base.onBeforeCompile;
  base.customProgramCacheKey = () => "flora-living-9";
  base.onBeforeCompile = (shader, renderer) => {
    compile.call(base, shader, renderer);
    shader.uniforms.bodyClock = { value: clock };
    shader.uniforms.heartClock = { value: heartClock };
    shader.uniforms.passAt = { value: passClock.at };
    shader.uniforms.passBehind = { value: passClock.behind };
    shader.uniforms.organKind = { value: kind };
    shader.uniforms.lessonFocus = { value: accent ? 1 : 0 };
    shader.vertexShader =
      "uniform vec4 bodyClock; uniform vec4 heartClock; uniform vec4 passAt; uniform vec4 passBehind; uniform float organKind; varying float pulsePosition;\n" +
      heartFieldGlsl +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 vec3 world=(modelMatrix*vec4(position,1.)).xyz;
 vec3 delta=vec3(0.);
 float t=bodyClock.x;
 float amplitude=bodyClock.y;
 float pump=bodyClock.z;
 float air=bodyClock.w;
 pulsePosition=world.y;
 if(organKind==1.||organKind==2.||organKind==6.||organKind==17.){
    // Coração e vasos em volta: um só campo de deslocamento, sem emendas abrindo.
    delta=heartField(world,pump,heartClock.x);
    if(organKind==6.)delta+=(mat3(modelMatrix)*normal)*pump*.00095*(1.-heartReach(world));
 }else if(organKind==3.){
    float dome=1.-smoothstep(1.18,1.43,world.y);
    delta=vec3(world.x*.054,-.019*dome,(world.z+.035)*.078)*air;
 }else if(organKind==4.||organKind==18.){
    delta.y=-.007*air*smoothstep(.02,.085,abs(world.x));
    if(organKind==18.){
      // Ondas de mistura do estômago: vão do corpo para o piloro e apertam mais perto dele.
      float q=dot(world.xy-vec2(.085,1.2),vec2(-.72,-.69))/.13;
      float ring=abs(fract(q-t*7.)-.5)*2.;
      delta-=(mat3(modelMatrix)*normal)*smoothstep(.72,1.,ring)*smoothstep(.1,.7,q)*.0034*amplitude;
    }
 }else if(organKind==5.){
    // Peristaltismo: a parede abre em volta do bolo e aperta logo atrás dele.
    float here=length(world-passAt.xyz),past=length(world-passBehind.xyz);
    delta=(mat3(modelMatrix)*normal)*(.0024*exp(-here*here/2.2e-4)-.004*exp(-past*past/2.e-4))*amplitude*passAt.w;
 }else if(organKind==7.){
    delta=(mat3(modelMatrix)*normal)*sin(3.14159265*t)*.0025*amplitude;
 }else if(organKind==8.){
    delta=(mat3(modelMatrix)*normal)*sin(t*3.14159265)*.003*amplitude;
 }else if(organKind==21.){
    delta.y=-.019*smoothstep(1.09,1.23,world.y)*air;
 }else if(organKind==22.){
    // A pupila mede uns 4 mm; na etapa dela, fecha (claro) e depois abre (escuro). A borda de fora da íris fica presa.
    vec2 spoke=world.xy-vec2(sign(world.x)*${eye.x.toFixed(5)},${eye.y.toFixed(5)});
    float far=max(length(spoke),1e-6),k=far<${eye.pupil.toFixed(5)}?far/${eye.pupil.toFixed(5)}:1.-smoothstep(${eye.pupil.toFixed(5)},${eye.iris.toFixed(5)},far);
    delta.xy=spoke/far*k*.0006*(1.-sin(6.283185*clamp(t*4.-1.,0.,1.)));
 }else if(organKind==9.){
    delta.z=sign(normal.z)*.0006*amplitude;
 }
 transformed+=transpose(mat3(modelMatrix))*delta;
 `,
      );
    shader.fragmentShader =
      "uniform vec4 bodyClock; uniform float lessonFocus; uniform float organKind; varying float pulsePosition;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
 #include <emissivemap_fragment>
 float wave=pow(.5+.5*cos(6.283185*(pulsePosition*5.+bodyClock.x*3.)),7.);
 if((organKind>=14.&&organKind<17.)||organKind==19.){
   float stage=min(3.,floor(bodyClock.x*4.));
   float lit=stage<2.?14.:(stage==2.?15.:16.);
   if(organKind==lit||(organKind==19.&&lit==16.))totalEmissiveRadiance+=vec3(.38,.2,.055)*bodyClock.y*(.4+.6*wave);
 }else if(organKind>=10.&&organKind<14.){
   float phase=bodyClock.x*4.-(organKind-10.);
   float activeStage=step(0.,phase)*(1.-step(1.,phase));
   float pulse=.65+.35*sin(phase*12.566);
   totalEmissiveRadiance+=vec3(.58,.39,.13)*activeStage*bodyClock.y*pulse;
 }else if(lessonFocus>0.){
   // Destaque: a cor do tecido fica, com um contorno de luz. A onda só corre onde algo é conduzido (tubo, nervo, músculo).
   float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.4);
   float carried=(organKind==0.||organKind==5.||organKind==7.)?wave*bodyClock.y:0.;
   totalEmissiveRadiance+=vec3(.012,.04,.034)+rim*vec3(.14,.5,.4)+carried*vec3(.14,.105,.035);
 }
 `,
      );
  };
  return base;
}
