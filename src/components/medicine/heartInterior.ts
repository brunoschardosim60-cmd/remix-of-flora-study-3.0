import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { type BufferAttribute, Float32BufferAttribute, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { biologicalMaterial, cuttingSurface, type Finish } from "./labTissue";
import type { LabGroup, LabPart } from "./labModels";

/**
 * Coração por dentro. A forma das cavidades vem do modelo do NIH; o arquivo é feito pelos scripts de `scripts/coracao`.
 * Os pontos abaixo estão em milímetros, no espaço daquele modelo, e `place` os leva para o espaço da tela.
 */
export const interiorPath = "/medicine/models/flora-heart-interior-v2.glb";
const scale = 0.014025, middle = [36.3, 444.05, -55.85];
const place = (x: number, y: number, z: number) => new Vector3(x - middle[0], y - middle[1], z - middle[2]).multiplyScalar(scale);

/** O plano que passa pela ponta e pelo meio das valvas mitral e tricúspide: mostra as quatro câmaras de uma vez. */
export const fourChambers = 3;
const normal = new Vector3(0.0101, 0.8505, 0.5258).normalize();
/** Para cima na tela fica a base do coração, com a ponta para baixo, como nas figuras de livro. */
const up = new Vector3(-0.945, 0.183, -0.27).addScaledVector(normal, 0);
up.addScaledVector(normal, -up.dot(normal)).normalize();
const centre = place(47.5, 427.1, -48.6);

const teach = ["TeachMeAnatomy · Câmaras do coração", "https://teachmeanatomy.info/thorax/organs/heart/atria-ventricles/"] as const;
const valves = ["TeachMeAnatomy · Valvas do coração", "https://teachmeanatomy.info/thorax/organs/heart/heart-valves/"] as const;
const gray = ["Gray, Anatomia do corpo humano · O coração", "https://theodora.com/anatomy/the_heart.html"] as const;
type Source = readonly [string, string];
export type InteriorPart = { name: string; short?: string; group?: string; note: string; source: Source; color: string; finish: Finish; meat: string };
const papillary = "Músculo preso pela base na parede do ventrículo. ";
const pull = "Aperta junto com o ventrículo e segura as cordas para a valva não virar para o átrio.";
const cords = "Fios que ligam a borda dos folhetos à ponta dos músculos papilares.";
export const interiorParts: Record<string, InteriorPart> = {
  VH_F_right_cardiac_atrium: { name: "Átrio direito", color: "#8a3b40", finish: "endocardium", meat: "#b06a62", source: teach, note: "Recebe o sangue das veias cavas e das veias do próprio coração e o manda para o ventrículo direito." },
  VH_F_left_cardiac_atrium: { name: "Átrio esquerdo", color: "#a4483f", finish: "endocardium", meat: "#b8685c", source: teach, note: "Recebe o sangue que volta dos pulmões por quatro veias pulmonares e o manda para o ventrículo esquerdo." },
  VH_F_right_ventricle: { name: "Ventrículo direito", color: "#8c353a", finish: "endocardium", meat: "#a8504a", source: gray, note: "Manda o sangue para os pulmões. A parede do ventrículo esquerdo é cerca de três vezes mais grossa que a dele." },
  VH_F_left_ventricle: { name: "Ventrículo esquerdo", color: "#9c3e36", finish: "endocardium", meat: "#b0524a", source: teach, note: "Manda o sangue para o corpo todo. Por isso precisa de mais pressão e tem a parede mais grossa." },
  VH_F_interventricular_septum: { name: "Septo interventricular", color: "#96393a", finish: "endocardium", meat: "#ab4e47", source: teach, note: "Parede entre os dois ventrículos. A parte de músculo é tão grossa quanto a parede do ventrículo esquerdo." },
  VH_F_tricuspid_valve: { name: "Valva tricúspide", color: "#e9cdb0", finish: "leaflet", meat: "#ecd6bd", source: valves, note: "Tem três folhetos e fica entre o átrio e o ventrículo direitos. Fecha quando os ventrículos começam a apertar." },
  VH_F_mitral_valve: { name: "Valva mitral", color: "#ecd3b8", finish: "leaflet", meat: "#ecd6bd", source: valves, note: "Tem dois folhetos e fica entre o átrio e o ventrículo esquerdos. Fecha quando os ventrículos começam a apertar." },
  VH_F_aortic_valve: { name: "Valva aórtica", color: "#ecd3b8", finish: "leaflet", meat: "#ecd6bd", source: valves, note: "Três válvulas em meia-lua na saída do ventrículo esquerdo para a aorta. Fecha quando os ventrículos relaxam." },
  VH_F_pulmonary_valve: { name: "Valva pulmonar", color: "#e9cdb0", finish: "leaflet", meat: "#ecd6bd", source: valves, note: "Três válvulas em meia-lua na saída do ventrículo direito para o tronco pulmonar. Fecha quando os ventrículos relaxam." },
  VH_F_chordae_mitral: { name: "Cordas tendíneas da mitral", short: "Cordas tendíneas", group: "cordas", color: "#f0dfc8", finish: "leaflet", meat: "#ecd6bd", source: gray, note: cords },
  VH_F_chordae_tricuspid: { name: "Cordas tendíneas da tricúspide", short: "Cordas tendíneas", group: "cordas", color: "#f0dfc8", finish: "leaflet", meat: "#ecd6bd", source: gray, note: cords },
  VH_F_papillary_muscle_of_heart_antlat: { name: "Músculo papilar anterolateral", short: "Músculos papilares", group: "papilares", color: "#a5463c", finish: "endocardium", meat: "#b0524a", source: teach, note: papillary + pull },
  VH_F_papillary_muscle_of_heart_posmed: { name: "Músculo papilar posteromedial", short: "Músculos papilares", group: "papilares", color: "#a5463c", finish: "endocardium", meat: "#b0524a", source: teach, note: papillary + pull },
  VH_F_papillary_muscle_of_heart_ant: { name: "Músculo papilar anterior", short: "Músculos papilares", group: "papilares", color: "#974041", finish: "endocardium", meat: "#a8504a", source: teach, note: "Fica no ventrículo direito, preso pela base na parede. " + pull },
  VH_F_papillary_muscle_of_heart_pos: { name: "Músculo papilar posterior", short: "Músculos papilares", group: "papilares", color: "#974041", finish: "endocardium", meat: "#a8504a", source: teach, note: "Fica no ventrículo direito, preso pela base na parede. " + pull },
  VH_F_papillary_muscle_of_heart_med: { name: "Músculo papilar medial", short: "Músculos papilares", group: "papilares", color: "#974041", finish: "endocardium", meat: "#a8504a", source: teach, note: "Fica no ventrículo direito, preso pela base na parede. " + pull },
  VH_F_moderator_band: { name: "Banda moderadora", color: "#9b4544", finish: "endocardium", meat: "#a8504a", source: teach, note: "Ponte de músculo do septo à parede da frente do ventrículo direito. Leva o ramo direito do sistema elétrico do coração." },
  VH_F_aorta: { name: "Aorta", color: "#b8564a", finish: "intima", meat: "#d89a83", source: valves, note: "Sai do ventrículo esquerdo. As duas artérias coronárias nascem logo acima da valva aórtica." },
  VH_F_pulmonary_trunk: { name: "Tronco pulmonar", color: "#4c6ba6", finish: "intima", meat: "#a9a6bd", source: valves, note: "Sai do ventrículo direito, logo depois da valva pulmonar." },
  VH_F_superior_vena_cava: { name: "Veia cava superior", color: "#566c9c", finish: "intima", meat: "#9a9ab5", source: gray, note: "Entra na parte de cima e de trás do átrio direito e não tem valva." },
  VH_F_inferior_vena_cava: { name: "Veia cava inferior", color: "#566c9c", finish: "intima", meat: "#9a9ab5", source: gray, note: "Entra na parte mais baixa do átrio direito, perto do septo." },
  VH_F_pulmonary_veins: { name: "Veias pulmonares", color: "#b8564a", finish: "intima", meat: "#d08d79", source: gray, note: "São quatro, duas de cada lado. Abrem na parte de cima e de trás do átrio esquerdo e não têm valva." },
  VH_F_coronary_sinus: { name: "Seio coronário", color: "#566c9c", finish: "intima", meat: "#9a9ab5", source: teach, note: "Recebe o sangue das veias do coração e abre no átrio direito." },
  FLORA_fat: { name: "Gordura do coração", color: "#d9a24e", finish: "fat", meat: "#e6b865", source: ["PubMed Central · Revisão sobre a gordura do coração", "https://pmc.ncbi.nlm.nih.gov/articles/PMC5385790/"], note: "Fica entre o músculo e a película que cobre o coração, mais nos sulcos entre os átrios e os ventrículos." },
};
/** Lugares sem peça própria: levam nome e frase, presos a um ponto da parede. */
export type InteriorSpot = Pick<InteriorPart, "name" | "note" | "source"> & { on: string; at: Vector3 };
export const interiorSpots: InteriorSpot[] = [
  { name: "Fossa oval", on: "VH_F_right_cardiac_atrium", at: place(-2.3, 448.7, -72.2), source: teach, note: "Pequena cova oval no septo entre os átrios. É o que sobrou da passagem que existia antes do nascimento." },
  { name: "Óstio do seio coronário", on: "VH_F_right_cardiac_atrium", at: place(1, 422.5, -70), source: teach, note: "Abertura por onde o sangue das veias do coração chega ao átrio direito, entre a cava inferior e a valva tricúspide." },
  { name: "Músculos pectíneos", on: "VH_F_right_cardiac_atrium", at: place(-25, 452, -45), source: teach, note: "Cristas de músculo que deixam áspera a parede da frente do átrio direito." },
];
/** De onde o olho parte em cada câmara: do meio da cavidade, de frente para a valva. */
export const interiorEye: Record<string, Vector3> = {
  VH_F_left_ventricle: place(73, 425, -51),
  VH_F_right_ventricle: place(50, 413, -25),
  VH_F_left_cardiac_atrium: place(6, 466, -82),
  VH_F_right_cardiac_atrium: place(-18, 440, -54),
};
export const spotBase = 1000;
/** Os nomes que a tela mostra primeiro; os outros entram se sobrar lugar. */
const firstNames = /atrium|ventric|valve|chordae|papillary/;
export const interiorName = (raw: string) => interiorParts[raw]?.short ?? interiorParts[raw]?.name;

export type Interior = {
  normal: Vector3; up: Vector3; target: Vector3; from: number; to: number; spots: InteriorSpot[];
  first: ReadonlySet<number>; groupOf: (id: number) => number;
};
const clear = 5 * scale;
/** Onde o corte abre: 5 mm acima do plano das valvas, para sobrar um papilar inteiro e as cordas. */
export function openingCut(frame: Pick<Interior, "from" | "to">) {
  return Math.round((100 * (frame.from - (centre.dot(normal) + clear))) / (frame.from - frame.to));
}
/** Valor fixo usado antes de o modelo carregar; o teste confere com `openingCut`. */
export const defaultCut = 56;

function interiorMaterial(part: InteriorPart, windows: ReturnType<typeof cuttingSurface>) {
  const material = biologicalMaterial(part.color, part.finish, 1, windows);
  const base = material.onBeforeCompile, eye = { value: new Vector3() };
  // No estudo guiado, o que não é o assunto da etapa escurece sem sumir.
  const dim = { value: 1 };
  material.userData.dim = dim;
  const meat = new MeshStandardMaterial({ color: part.meat }).color;
  // Folhetos meio transparentes sem depender da ordem de desenho.
  material.alphaToCoverage = part.finish === "leaflet";
  material.customProgramCacheKey = () => "flora-heart-inside-v3" + (material.alphaToCoverage ? "-leaflet" : "");
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    shader.uniforms.eyeLocal = eye;
    shader.uniforms.dim = dim;
    shader.uniforms.meatColor = { value: meat };
    // Só o músculo tem a película de fora avermelhada; vasos e gordura ficam com a cor própria.
    shader.uniforms.coat = { value: part.finish === "endocardium" ? 0.45 : 0 };
    shader.vertexShader = "attribute vec4 shade;\nvarying vec4 vShade;\nvarying vec3 vLocal;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      `vLocal=transformed; vShade=shade;
      #include <project_vertex>
      #if NUM_CLIPPING_PLANES > 0
        // A face de trás fica um fio à frente da vizinha que encosta nela: no corte, cada peça mostra a própria carne.
        if(dot(transformedNormal,mvPosition.xyz)>0.) gl_Position.z-=.000006*gl_Position.w;
      #endif`,
    );
    shader.fragmentShader = "varying vec4 vShade;\nvarying vec3 vLocal;\nuniform vec3 eyeLocal;\nuniform vec3 meatColor;\nuniform float coat;\nuniform float dim;\n" + shader.fragmentShader
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      // O corte não é um buraco: onde o olho entra na parede, pinta a carne no próprio plano.
      bool sliced=false; float below=0.; vec3 tissuePoint=samplePoint; vec3 sliceNormal=vec3(0.,0.,1.);
      #if NUM_CLIPPING_PLANES > 0
        float toPlane=clippingPlanes[0].w/dot(clippingPlanes[0].xyz,vViewPosition);
        sliced=!gl_FrontFacing && clippingPlanes[0].w<0. && toPlane>0. && toPlane<1.;
        below=clippingPlanes[0].w-dot(clippingPlanes[0].xyz,vViewPosition);
        if(sliced){ tissuePoint=mix(eyeLocal,vLocal,toPlane); sliceNormal=-normalize(clippingPlanes[0].xyz); }
      #endif`)
      .replace("vec3 p=samplePoint*tissueParams.x;", "vec3 p=tissuePoint*tissueParams.x;")
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      // Onde duas peças se encostam por dentro, a face também é carne.
      if(sliced || (vShade.z>.9 && vShade.y<.1)){
        float swirl=grain3(p*5.);
        float grain=grain3(vec3(p.x*20.,p.y*52.,p.z*30.)+swirl*6.);
        float fleck=grain3(p*150.+grain*2.);
        diffuseColor.rgb=meatColor*(.88+.20*grain+.10*fleck)+vec3(.035,.016,.012)*smoothstep(.5,.95,grain);
        roughnessFactor=.55+.12*fleck;
      }else{
        // Endocárdio: película clara e brilhante sobre o músculo. O anel das valvas é fibroso e quase branco.
        float lining=vShade.y, outside=1.-vShade.w;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.16,1.14)+vec3(.045,.018,.016),lining);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.56,.44),vShade.z*.62);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.17,.115)*(.86+.3*tissueA),outside*coat);
        float shut=clamp(vShade.x,0.,1.);
        vec3 open3=vec3(1.-.62*shut,1.-.76*shut,1.-.76*shut);
        diffuseColor.rgb*=open3;
        // Dentro da câmara a luz cai com a distância do corte: a cavidade se separa da parede cortada.
        float deep=smoothstep(.02,.62,below)*lining;
        diffuseColor.rgb*=vec3(1.-.40*deep,1.-.56*deep,1.-.54*deep);
        roughnessFactor=clamp(roughnessFactor+.32*shut-.05*lining,.2,.95);
      }
      diffuseColor.rgb*=dim;
      ${part.finish === "leaflet" ? "if(!sliced) diffuseColor.a*=mix(.72,1.,smoothstep(0.,.25,vShade.z));" : ""}`)
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
      if(sliced) normal=sliceNormal;`);
  };
  return { material, eye };
}

export async function interiorHeart(
  group: { add(mesh: Mesh, name: string, raw: string, color: string): LabPart; finish(): LabGroup },
  signal: AbortSignal,
): Promise<LabGroup> {
  const response = await fetch(interiorPath, { signal });
  if (!response.ok) throw new Error("GLB indisponível");
  const draco = new DRACOLoader().setDecoderPath("/medicine/models/draco/");
  const { scene } = await new GLTFLoader().setDRACOLoader(draco).parseAsync(await response.arrayBuffer(), "").finally(() => draco.dispose());
  let from = -Infinity, to = Infinity;
  const v = new Vector3(), found: Mesh[] = [];
  scene.traverse((o) => { if (o instanceof Mesh) found.push(o); });
  for (const o of found) {
    const part = interiorParts[o.name];
    if (!part) continue;
    const g = o.geometry, position = g.attributes.position, points = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).multiplyScalar(1000);
      v.set((v.x - middle[0]) * scale, (v.y - middle[1]) * scale, (v.z - middle[2]) * scale).toArray(points, i * 3);
      const d = v.dot(normal);
      if (d > from) from = d;
      if (d < to) to = d;
    }
    g.setAttribute("position", new Float32BufferAttribute(points, 3));
    // O carregador já deixou a caixa pronta, em metros. Sem limpar, o centro das peças sai errado e elas não se separam.
    g.boundingBox = null;
    g.boundingSphere = null;
    g.setAttribute("shade", g.attributes._shade);
    g.deleteAttribute("_shade");
    (o.material as MeshStandardMaterial).dispose();
    const windows = cuttingSurface(), { material, eye } = interiorMaterial(part, windows);
    const mesh = new Mesh(g, material);
    mesh.onBeforeRender = (_r, _s, camera) => { eye.value.setFromMatrixPosition(camera.matrixWorld); mesh.worldToLocal(eye.value); };
    group.add(mesh, part.name, o.name, part.color).windows = windows;
  }
  const model = group.finish();
  const names = model.items.map((p) => interiorName(p.raw));
  model.interior = {
    normal, up, target: centre.clone().add(place(middle[0] - 12, middle[1] + 10, middle[2])), from, to, spots: interiorSpots,
    first: new Set(model.items.filter((p) => firstNames.test(p.raw)).map((p) => p.id)),
    groupOf: (id) => (id >= spotBase ? id : names.indexOf(names[id])),
  };
  return model;
}

/** Leva para o sentido certo o deslocamento de abertura das valvas e das cordas, guardado no arquivo. */
export function openingTargets(mesh: Mesh) {
  const g = mesh.geometry, open = g.attributes._open as BufferAttribute | undefined, turn = g.attributes._turn as BufferAttribute | undefined;
  if (!open || !turn) return;
  const shift = new Float32Array(open.count * 3), spin = new Float32Array(open.count * 3);
  for (let i = 0; i < open.count; i++) {
    shift.set([open.getX(i) * 1000 * scale, open.getY(i) * 1000 * scale, open.getZ(i) * 1000 * scale], i * 3);
    spin.set([turn.getX(i), turn.getY(i), turn.getZ(i)], i * 3);
  }
  g.deleteAttribute("_open");
  g.deleteAttribute("_turn");
  return { shift: new Float32BufferAttribute(shift, 3), spin: new Float32BufferAttribute(spin, 3) };
}

// Batimento: o plano das valvas desce para a ponta, a parede de dentro anda mais que a de fora e a ponta quase não sai do lugar.
const hinge = place(20, 446, -62), long = new Vector3(0.905, -0.313, 0.29).normalize(), reach = 86 * scale;
const ease = MathUtils.smoothstep;
export function interiorField(p: Vector3, atrial: Vector3, ventricle: Vector3, lever: Vector3, radial: Vector3) {
  lever.copy(p).sub(hinge);
  const along = lever.dot(long), far = lever.length();
  radial.copy(lever).addScaledVector(long, -along);
  const r2 = radial.lengthSq(), w = ease(along, -0.08, 0.38);
  atrial.copy(lever).multiplyScalar(-0.12 * (1 - ease(along, -0.5, 0.15)) * (1 - ease(far, 0.55, 0.95)));
  ventricle.copy(radial).multiplyScalar((-0.034 * w) / (r2 + 0.04));
  ventricle.addScaledVector(long, 0.125 * (1 - ease(along, 0, reach)) * ease(along, -0.8, -0.05));
  ventricle.addScaledVector(lever.crossVectors(long, radial), 0.07 * along * w);
}

/** Caminhos do sangue por dentro das cavidades e dos vasos deste modelo. `kind`: 0 enche o átrio, 1 passa a valva de entrada, 2 sai. */
export const interiorFlow = [
  { rich: false, kind: 0, at: [[-24, 508, -67], [-23, 492, -67], [-18, 472, -66], [-10, 448, -58], [-5, 432, -50]] },
  { rich: false, kind: 0, at: [[-22, 384, -73], [-18, 404, -69], [-12, 420, -62], [-5, 430, -52]] },
  { rich: true, kind: 0, at: [[60, 496, -100], [44, 488, -92], [28, 478, -84], [16, 460, -76]] },
  { rich: true, kind: 0, at: [[-43, 461, -104], [-24, 464, -97], [-6, 466, -90], [12, 458, -78]] },
  { rich: false, kind: 1, at: [[-6, 430, -50], [10.5, 424.5, -43], [32, 420, -32], [55, 411, -24]] },
  { rich: true, kind: 1, at: [[14, 456, -76], [27.4, 439.8, -69.2], [48, 429, -61], [72, 424, -52]] },
  { rich: false, kind: 2, at: [[55, 411, -24], [38, 430, -20], [30, 452, -22], [24, 466, -24], [22, 477, -28], [23, 497, -31], [29, 508, -41], [46, 512, -55]] },
  { rich: true, kind: 2, at: [[72, 424, -52], [50, 438, -57], [33, 449, -55], [18.5, 458.5, -53], [13, 471, -51], [6, 484, -51], [2, 496, -53], [3, 509, -57]] },
].map((p) => ({ ...p, points: p.at.map(([x, y, z]) => place(x, y, z)) }));
