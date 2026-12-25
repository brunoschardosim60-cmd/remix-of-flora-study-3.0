import { DoubleSide, MeshStandardMaterial, Vector4 } from "three";

// Surface noise is illustrative. Sample in model coordinates to avoid texture seams.
// The fragment shader changes color, roughness and reflected light, never the mesh.
export type Finish =
  | "muscle"
  | "valve"
  | "lung"
  | "brain"
  | "viscera"
  | "kidney"
  | "cell"
  | "bone"
  | "skin"
  | "vessel"
  // Coração por dentro: película lisa das câmaras, folhetos das valvas, forro dos vasos e gordura.
  | "endocardium"
  | "leaflet"
  | "intima"
  | "fat";
const profiles: Record<Finish, number[]> = {
  muscle: [0.42, 0.2, 0.17, 0.8],
  valve: [0.36, 0.09, 0.09, 0.45],
  lung: [0.55, 0.26, 0.25, 0.05],
  brain: [0.51, 0.13, 0.12, 0.06],
  viscera: [0.36, 0.22, 0.16, 0.05],
  kidney: [0.43, 0.17, 0.15, 0.26],
  cell: [0.49, 0.17, 0.21, 0.02],
  bone: [0.68, 0.09, 0.15, 0.1],
  skin: [0.58, 0.11, 0.09, 0.03],
  vessel: [0.4, 0.1, 0.07, 0.12],
  endocardium: [0.34, 0.12, 0.05, 0],
  leaflet: [0.38, 0.05, 0.03, 0],
  intima: [0.36, 0.07, 0.03, 0],
  fat: [0.44, 0.12, 0.16, 0],
};
const noise = `
varying vec3 samplePoint;
uniform vec4 tissueParams;
uniform float scatterWeight;
float pixelHash(vec3 p){
  p = fract(p*vec3(.1031,.11369,.13787));
  p += dot(p, p.yxz+19.19);
  return fract((p.x+p.y)*p.z);
}
float grain3(vec3 p){
  vec3 q=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  vec3 a=vec3(1.,0.,0.);
  return mix(mix(mix(pixelHash(q),pixelHash(q+a),f.x),
    mix(pixelHash(q+a.yxz),pixelHash(q+a+a.yxz),f.x),f.y),
    mix(mix(pixelHash(q+a.zyx),pixelHash(q+a+a.zyx),f.x),
    mix(pixelHash(q+a.yxz+a.zyx),pixelHash(q+1.),f.x),f.y),f.z);
}
`;
export const maxWindows = 24;
export function cuttingSurface() {
  return {
    wet: { value: 1 },
    centers: { value: Array.from({ length: maxWindows }, () => new Vector4()) },
    count: { value: 0 },
  };
}
export function biologicalMaterial(
  color: string,
  finish: Finish,
  frequency = 1,
  windows?: ReturnType<typeof cuttingSurface>,
) {
  const [roughness, variation, bump, fibres] = profiles[finish];
  const mat = new MeshStandardMaterial({ color, roughness, side: DoubleSide, clipShadows: true });
  mat.customProgramCacheKey = () => (windows ? "flora-tissue-cut" : "flora-tissue-v5");
  const scatter = { bone: .025, muscle: .27, skin: .14, vessel: .28, valve: .24, lung: .25, brain: .17, viscera: .22, kidney: .21, cell: .15, endocardium: .3, leaflet: .42, intima: .26, fat: .3 }[finish];
  mat.onBeforeCompile = (shader) => {
    if (windows) {
      shader.uniforms.wetMargin = windows.wet;
      shader.uniforms.opening = windows.centers;
      shader.uniforms.openCount = windows.count;
    }
    shader.uniforms.scatterWeight = { value: scatter };
    shader.uniforms.tissueParams = { value: [frequency, variation, bump, fibres] };
    shader.vertexShader =
      "varying vec3 samplePoint;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nsamplePoint=position;");
    if (windows)
      shader.vertexShader =
        "#ifdef USE_COLOR\nattribute vec3 seamShift;\n#endif\n" +
        shader.vertexShader.replace(
          "#include <morphtarget_vertex>",
          "#include <morphtarget_vertex>\n#ifdef USE_COLOR\ntransformed+=seamShift;\n#endif",
        );
    const local = windows
      ? "uniform float wetMargin;\n#define FLORA_WOUND\nuniform int openCount; uniform vec4 opening[" +
        maxWindows +
        "];\n"
      : "";
    shader.fragmentShader =
      local +
      noise +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      ${
        windows
          ? `for(int i=0;i<openCount;i++){
        vec3 delta=samplePoint-opening[i].xyz;
        if(dot(delta,delta)<opening[i].w*opening[i].w) discard;
      }`
          : ""
      }
      vec3 p=samplePoint*tissueParams.x;
      // Torce a amostragem de baixa frequência para quebrar a grade cartesiana.
      vec3 sampleWarp=p + .038*sin(p.yzx*12.+sin(p.zxy*7.));
      float tissueA=grain3(sampleWarp*8.)-.5;
      float footprint=length(fwidth(p));
      float tissueB=(grain3(p*36.+tissueA*1.5)-.5)*(1.-smoothstep(.009,.035,footprint));
      float tissueC=grain3(p*155.+tissueB)-.5;
      float fine=(1.-smoothstep(.002,.011,length(fwidth(p))));
      float fiberWave=p.x*385.+p.z*92.+16.*sin(p.y*5.+tissueA*.44)+tissueB*3.+tissueA*7.;
      float strand=sin(fiberWave)*tissueParams.w*(1.-smoothstep(.3,3.,fwidth(fiberWave)));
      float micro=(grain3(p*500.+tissueC*1.7)-.5)*(1.-smoothstep(.0006,.0025,length(fwidth(p))));
      // Feixes largos sob as fibras finas. A frequência visível depende do tamanho do pixel.
      float phase=p.x*96.+p.z*19.+5.*sin(4.*p.y+tissueA*.62)+tissueB*.7;
      float bundles=cos(phase)*tissueParams.w*(1.-smoothstep(.4,3.,fwidth(phase)));
      float relief=tissueB*.38+tissueC*.68*fine+strand*.26+micro*.46+bundles*.35;
      float tone=(1.85*tissueA+1.15*tissueB+.7*relief)*tissueParams.y;
      diffuseColor.rgb *= max(vec3(.35),1.+tone*vec3(.85,1.24,1.37));
      float stain=0.;
      #ifdef USE_COLOR
      #ifdef FLORA_WOUND
        float boundary=clamp((1.-vColor.g)*1.55,0.,1.);
        stain=wetMargin*smoothstep(.08,.74,boundary+.28*tissueB+.18*tissueC)*smoothstep(0.,.24,boundary);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.0017,.0065)*(.82+tissueB*.42+tissueC*.18),stain);
      #endif
      #endif
    `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(clamp(roughnessFactor + .15*tissueB+.09*relief-.08*tissueA,.24,.9),.205+.055*tissueC,stain);
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      // Aproximação da luz difusa nas bordas. Mantém o brilho especular separado.
      float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      vec3 scatterTint=mix(diffuseColor.rgb,sqrt(max(vec3(0.),diffuseColor.rgb)),.45);
      outgoingLight+=scatterWeight*grazing*grazing*scatterTint*vec3(1.,.74,.62)*(1.-stain*.65);
      #include <opaque_fragment>
    `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
      #include <normal_fragment_maps>
      vec3 tangentX=normalize(dFdx(-vViewPosition)+vec3(1e-9));
      vec3 tangentY=normalize(dFdy(-vViewPosition)+vec3(1e-9));
      float boost = clamp(.006 / max(length(fwidth(p)),.0001),.45,6.);
      normal=normalize(normal-tissueParams.z*sqrt(boost)*(dFdx(relief)*tangentX+dFdy(relief)*tangentY));
    `,
        );
  };
  return mat;
}
