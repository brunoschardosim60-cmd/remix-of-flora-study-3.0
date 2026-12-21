import { Color, MeshStandardMaterial, Vector4 } from "three";
import { biologicalMaterial } from "./labTissue";

export function activity(raw: string, layer: string) {
  if (/umbilical_artery/.test(raw)) return 10;
  if (/placenta_vessels/.test(raw)) return 11;
  if (/basal_plate/.test(raw)) return 12;
  if (/umbilical_vein/.test(raw)) return 13;
  if (/outer_cortex_of_kidney/.test(raw)) return 14;
  if (/renal_pyramid/.test(raw)) return 15;
  if (/calyx|renal_papilla|_ureter$/.test(raw)) return 16;
  if (/kidney|calyx|renal_|_ureter$/.test(raw)) return 0;
  if (/ventricle|papillary|atrioventricular|leaflet/i.test(raw) && layer === "vascular") return 1;
  if (/atrium/i.test(raw)) return 2;
  if (/lobe of .*lung/i.test(raw)) return 3;
  if (/liver|spleen|gallbladder|stomach|pancreas/i.test(raw)) return 4;
  if (/oesophagus|jejunum|duodenum|colon|ileum|rectum|ureter\.|ductus deferens/i.test(raw)) return 5;
  if (/aorta|pulmonary trunk|coronary artery/i.test(raw)) return 6;
  if (layer === "muscular") return 7;
  if (/urinary.bladder/i.test(raw)) return 8;
  if (/lens\./i.test(raw)) return 9;
  return 0;
}

export function movingMaterial(base: MeshStandardMaterial, kind: number, clock: Vector4, accent: boolean) {
  const compile = base.onBeforeCompile;
  base.customProgramCacheKey = () => "flora-living-4";
  base.onBeforeCompile = (shader, renderer) => {
    compile.call(base, shader, renderer);
    shader.uniforms.bodyClock = { value: clock };
    shader.uniforms.organKind = { value: kind };
    shader.uniforms.lessonFocus = { value: accent ? 1 : 0 };
    shader.vertexShader =
      "uniform vec4 bodyClock; uniform float organKind; varying float pulsePosition;\n" +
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
 if(organKind==1.){
    vec3 q=world-vec3(.015,1.312,.066);
    float w=1.-smoothstep(1.26,1.36,world.y);
    delta=vec3(-q.x*.145,-q.y*.17,-q.z*.18)*pump*(.58+.42*w);
    delta.xz+=vec2(-q.z,q.x)*.085*pump*w;
 }else if(organKind==2.){
    vec3 q=world-vec3(.005,1.335,.012);
    delta=-q*.09*(1.-pump);
 }else if(organKind==3.){
    float dome=1.-smoothstep(1.18,1.43,world.y);
    delta=vec3(world.x*.054,-.019*dome,(world.z+.035)*.078)*air;
 }else if(organKind==4.){
    delta.y=-.007*air*smoothstep(.02,.085,abs(world.x));
 }else if(organKind==5.){
    float ring=1.-smoothstep(.0,.034,abs(world.y-(1.48-.68*t)));
    delta=-(mat3(modelMatrix)*normal)*ring*.0028*amplitude;
 }else if(organKind==6.){
    delta=(mat3(modelMatrix)*normal)*pump*.00095;
 }else if(organKind==7.){
    delta=(mat3(modelMatrix)*normal)*sin(3.14159265*t)*.0025*amplitude;
 }else if(organKind==8.){
    delta=(mat3(modelMatrix)*normal)*sin(t*3.14159265)*.003*amplitude;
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
 if(organKind>=14.){
   float stage=min(3.,floor(bodyClock.x*4.));
   float lit=stage<2.?14.:(stage==2.?15.:16.);
   if(organKind==lit)totalEmissiveRadiance+=vec3(.38,.2,.055)*bodyClock.y*(.4+.6*wave);
 }else if(organKind>=10.){
   float phase=bodyClock.x*4.-(organKind-10.);
   float activeStage=step(0.,phase)*(1.-step(1.,phase));
   float pulse=.65+.35*sin(phase*12.566);
   totalEmissiveRadiance+=vec3(.58,.39,.13)*activeStage*bodyClock.y*pulse;
 }else totalEmissiveRadiance+=lessonFocus*(vec3(.025,.08,.075)+wave*bodyClock.y*vec3(.14,.105,.035));
 `,
      );
  };
  return base;
}
export function focusTissue(color: string, kind: number, clock: Vector4) {
  const m = movingMaterial(biologicalMaterial(color, "viscera", 7), kind, clock, true);
  m.color.lerp(new Color(0.18, 0.67, 0.53), 0.28);
  return m;
}
