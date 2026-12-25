import { BufferAttribute, FrontSide, MeshStandardMaterial, type Color, type Mesh } from "three";

/**
 * A pele de um órgão visto por fora: cada ponto da malha guarda quanta gordura tem em cima, se está aceso ou apagado,
 * se está sem sangue e que cor de estudo recebe. As trocas de um passo para o outro são suaves.
 */
export type Coat = {
  mesh: Mesh;
  raw: string;
  /** Por ponto: gordura (0 a 1), relevo da gordura e distância desde a raiz do vaso, em metros. */
  fixed: Float32Array;
  /** Por ponto: destaque (0 apagado, 1 normal, 2 aceso) e falta de sangue (0 a 1). */
  mood: Float32Array;
  /** Por ponto: cor de estudo e quanto ela cobre a cor natural. */
  tint: Float32Array;
};
type Worn = Coat & { now: { mood: BufferAttribute; tint: BufferAttribute }; moving: boolean };
/** Para que lado o sangue anda: +1 da raiz para a ponta (artéria), -1 da ponta para a raiz (veia), 0 sem fluxo. */
export type Way = 1 | -1 | 0;
/** Territórios de borda nítida: cada ponto traz a distância até cinco donos, e a cor é a do mais perto. `seam` acende a sombra da fissura. */
export type Zones = { colors: Color[]; on: { value: number }; pick: { value: number }; seam: { value: number } };

export const coatOf = (mesh: Mesh, raw: string): Coat => {
  const n = mesh.geometry.attributes.position.count, mood = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) mood[i * 2] = 1;
  return { mesh, raw, fixed: new Float32Array(n * 3), mood, tint: new Float32Array(n * 4) };
};

export function outerSkin() {
  const shared = { fat: { value: 1 }, flow: { value: 0 }, time: { value: 0 } };
  const worn = new Map<Mesh, Worn>();
  const goal = { fat: 1, flow: 0 };
  /** Acrescenta a pele a um material de tecido já pronto. */
  function material(base: MeshStandardMaterial, way: Way = 0, zones?: Zones) {
    const compile = base.onBeforeCompile;
    base.customProgramCacheKey = () => "flora-outer-5" + (zones ? "z" : "");
    base.onBeforeCompile = (shader, renderer) => {
      compile.call(base, shader, renderer);
      Object.assign(shader.uniforms, { skinFat: shared.fat, skinFlow: shared.flow, skinTime: shared.time, skinWay: { value: way } });
      if (zones) Object.assign(shader.uniforms, { zoneTone: { value: zones.colors }, zoneOn: zones.on, zonePick: zones.pick, zoneSeam: zones.seam });
      const share = zones ? "varying vec4 vNear; varying float vFifth;\n" : "";
      const varyings = share + "varying vec3 vFixed; varying vec2 vMood; varying vec4 vOwn;\nuniform float skinFat; uniform float skinFlow; uniform float skinTime; uniform float skinWay;\n";
      shader.vertexShader = (zones ? "attribute vec4 outerNear; attribute float outerFifth;\n" : "") + "attribute vec3 outerFixed; attribute vec2 outerMood; attribute vec4 outerTint;\n" + varyings +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvFixed=outerFixed; vMood=outerMood; vOwn=outerTint;\n" + (zones ? "vNear=outerNear; vFifth=outerFifth;\n" : "") + "transformed+=normal*outerFixed.y*skinFat;");
      const cells = `float pixelHash(vec3 p);
vec2 lobules(vec3 x){
  vec3 base=floor(x-.5); vec2 near=vec2(9.);
  for(int i=0;i<8;i++){
    vec3 c=base+vec3(float(i&1),float((i>>1)&1),float(i>>2));
    float d=distance(x,c+.5+.7*(vec3(pixelHash(c),pixelHash(c+17.3),pixelHash(c+41.7))-.5));
    if(d<near.x) near=vec2(d,near.x); else if(d<near.y) near.y=d;
  }
  return near;
}
`;
      shader.fragmentShader = varyings + cells + (zones ? "uniform vec3 zoneTone[5]; uniform float zoneOn; uniform float zonePick; uniform float zoneSeam;\n" : "") + shader.fragmentShader
        .replace("#include <roughnessmap_fragment>", `
      // Gordura amarela em gominhos, com a borda irregular.
      vec2 fatCell=vFixed.x*skinFat>.05?lobules(p*46.+tissueA*2.2+tissueB*.5):vec2(1.);
      float dome=1.-smoothstep(.0,.95,fatCell.x), crease=smoothstep(-.06,.42,fatCell.y-fatCell.x), lobule=dome*.6+crease*.4;
      float fatEdge=vFixed.x+tissueA*.42+(lobule-.5)*.2;
      float fatCover=smoothstep(.36,.46,fatEdge)*skinFat;
      vec3 fatTone=mix(vec3(.66,.38,.12),vec3(.92,.67,.31),lobule)*(.95+.34*tissueA);
      diffuseColor.rgb=mix(diffuseColor.rgb,fatTone,fatCover*.94);
      relief=mix(relief,(lobule-.5)*2.3+tissueC*.25,fatCover);
      // Cor de estudo: conserva a textura do tecido por baixo.
      float grainTone=clamp(.94+tone*1.3,.6,1.35);
      diffuseColor.rgb=mix(diffuseColor.rgb,vOwn.rgb*grainTone,vOwn.a*(1.-.35*fatCover));${zones ? `
      float gapTo[5]; gapTo[0]=vNear.x; gapTo[1]=vNear.y; gapTo[2]=vNear.z; gapTo[3]=vNear.w; gapTo[4]=vFifth;
      float least=9., next=9.; int who=0;
      for(int i=0;i<5;i++){ if(gapTo[i]<least){ next=least; least=gapTo[i]; who=i; } else if(gapTo[i]<next) next=gapTo[i]; }
      vec3 zone=zoneTone[who]*grainTone;
      if(zonePick>-.5&&float(who)!=zonePick) zone=mix(zone,vec3(dot(zone,vec3(.4,.4,.2))),.72)*.62;
      diffuseColor.rgb=mix(diffuseColor.rgb,zone,zoneOn*.8);
      diffuseColor.rgb*=1.-zoneOn*.62*(1.-smoothstep(.0004,.0013,next-least));
      // A fissura: onde um lobo encosta no outro, uma vala escura e fina.
      diffuseColor.rgb*=1.-zoneSeam*.8*(1.-smoothstep(.0008,.0042,vFixed.z));` : ""}
      // Sem sangue: o músculo escurece e arroxeia; o vaso esvazia e fica pálido.
      vec3 starved=skinWay==0.?vec3(.052,.024,.047)*grainTone:vec3(.40,.27,.25);
      diffuseColor.rgb=mix(diffuseColor.rgb,starved,vMood.y*(skinWay==0.?.93:.9)*(1.-.45*fatCover));
      // Apagado: some para o fundo sem desaparecer.
      float quiet=1.-min(1.,vMood.x);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.4,.2)))*vec3(.92,.80,.78)+vec3(.035,.022,.022),quiet*.86);
      // Ondas de sangue correndo pelo vaso.
      float wave=fract(vFixed.z*48.-skinTime*skinWay);
      float pulse=smoothstep(0.,.34,wave)*(1.-smoothstep(.5,1.,wave))*skinFlow*(1.-vMood.y)*(1.-quiet)*abs(skinWay);
      #include <roughnessmap_fragment>`)
        .replace("#include <metalnessmap_fragment>", "roughnessFactor=mix(roughnessFactor,.40,fatCover);\n#include <metalnessmap_fragment>")
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*(max(0.,vMood.x-1.)*.5+pulse*.95)+vec3(.05)*max(0.,vMood.x-1.);`);
    };
    return base;
  }
  /** Veste a malha. O que já estava animado continua de onde parou. */
  function put(coat: Coat) {
    const { geometry } = coat.mesh, kept = worn.get(coat.mesh);
    const now = kept?.now ?? { mood: new BufferAttribute(coat.mood.slice(), 2), tint: new BufferAttribute(coat.tint.slice(), 4) };
    geometry.setAttribute("outerFixed", new BufferAttribute(coat.fixed, 3));
    geometry.setAttribute("outerMood", now.mood);
    geometry.setAttribute("outerTint", now.tint);
    worn.set(coat.mesh, { ...coat, now, moving: true });
  }
  return {
    material, put, goal,
    /** Os alvos de alguma peça mudaram: volta a animar. */
    wake() { for (const w of worn.values()) w.moving = true; },
    /** Um quadro da animação; devolve se ainda há algo mudando. */
    tick(dt: number, still = false) {
      const k = still ? 1 : 1 - Math.exp(-dt * 6.5);
      let busy = false;
      for (const key of ["fat", "flow"] as const) {
        const d = goal[key] - shared[key].value;
        shared[key].value = Math.abs(d) < 0.004 ? goal[key] : shared[key].value + d * k;
        if (shared[key].value !== goal[key]) busy = true;
      }
      for (const w of worn.values()) {
        if (!w.moving) continue;
        w.moving = false;
        for (const key of ["mood", "tint"] as const) {
          const from = w.now[key].array as Float32Array, to = w[key];
          let most = 0;
          for (let i = 0; i < to.length; i++) {
            const d = to[i] - from[i];
            if (d === 0) continue;
            if (Math.abs(d) < 0.004) from[i] = to[i];
            else { from[i] += d * k; most = 1; }
          }
          w.now[key].needsUpdate = true;
          if (most) w.moving = busy = true;
        }
      }
      return busy;
    },
    /** Anda o relógio do fluxo, em ondas por segundo. */
    run(step: number) { shared.time.value = (shared.time.value + step) % 1000; },
    dispose() {
      for (const { mesh } of worn.values()) for (const name of ["outerFixed", "outerMood", "outerTint"]) mesh.geometry.deleteAttribute(name);
      worn.clear();
    },
  };
}
export type Skin = ReturnType<typeof outerSkin>;

/** Vidro: a peça some no meio e aparece na borda, para se ver o que está dentro sem perder a forma. */
export function glass(color: string, rim = 0.5, body = 0.05) {
  const mat = new MeshStandardMaterial({ color, transparent: true, depthWrite: false, roughness: 0.75, side: FrontSide });
  mat.customProgramCacheKey = () => "flora-glass-1";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.glassEdge = { value: [body, rim] };
    shader.fragmentShader = "uniform vec2 glassEdge;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
      float edgeOn=1.-abs(dot(normalize(normal),normalize(vViewPosition)));
      diffuseColor.a=mix(glassEdge.x,glassEdge.y,pow(edgeOn,2.2));
      #include <opaque_fragment>`);
  };
  return mat;
}
