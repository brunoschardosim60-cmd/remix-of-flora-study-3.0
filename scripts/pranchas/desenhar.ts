/**
 * Desenha as pranchas do atlas 2D a partir do boneco 3D. Roda dentro do navegador (ver `gerar.mjs`).
 * Todas saem da mesma câmera, então as camadas do corpo se encaixam umas nas outras.
 */
import {
  BufferAttribute, Color, DirectionalLight, DoubleSide, FloatType, FrontSide, AmbientLight, HalfFloatType, Mesh, MeshBasicMaterial, NearestFilter,
  NoBlending, NoToneMapping, OrthographicCamera, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer, WebGLRenderTarget,
  type Material,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { repairAnatomyName } from "../../src/components/medicine/anatomyNameRepair";
import { cutGut } from "../../src/components/medicine/gutParts";
import { heartVessels } from "../../src/components/medicine/heartVessels";
import { fitProfile } from "../../src/components/medicine/atlasFit";
import { patch } from "./remendos";
import { biologicalMaterial, type Finish } from "../../src/components/medicine/labTissue";

export type Layer = "surface" | "muscular" | "skeletal" | "organs" | "vascular" | "nervous";
export type Piece = { mesh: Mesh; raw: string; layer: Layer; file: string; id: number };

export const W = 1600, H = 2843;
/** Meio e altura do quadro, em metros. */
const frame = { x: 0, y: 0.846, height: 1.79 };
const folder = "/medicine/models/";

export const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
export const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setClearColor(0x000000, 0);
renderer.localClippingEnabled = true;

export const scene = new Scene();
const far = 24, camera = new PerspectiveCamera((2 * Math.atan(frame.height / 2 / far) * 180) / Math.PI, W / H, far - 1, far + 1);
/** `side` 1 olha a frente do corpo; -1, as costas. */
export function look(side: 1 | -1) {
  camera.position.set(frame.x, frame.y, far * side);
  camera.lookAt(frame.x, frame.y, 0);
  camera.updateMatrixWorld();
}
/** Lugar de um ponto do corpo na prancha, em porcento. */
export function spot(p: Vector3) {
  const v = p.clone().project(camera);
  return [(v.x / 2 + 0.5) * 100, (0.5 - v.y / 2) * 100] as const;
}

const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(folder + "draco/").setWorkerLimit(4));
export const pieces: Piece[] = [];
/** Peças que só existem nos pacotes antigos do projeto: linfonodos, tonsilas e orelha interna. */
const old: Record<string, { file: string; keep: RegExp }> = {
  lymph: { file: "vayu-human-internal-systems-v1.glb", keep: /cervical nodes|jugular nodes?[.]|jugulodigastric|submandibular nodes|submental nodes|supraclavicular nodes|axillary nodes|inguinal nodes?[)]?[.]|palatine tonsil/i },
  ear: { file: "vayu-zanatomy-nervous-sensory-v1.glb", keep: /^(cochlea|vestibule)[.]/i },
};
const kinds: Record<string, Layer> = { surface: "surface", bone: "skeletal", muscle: "muscular", organ: "organs", vascular: "vascular", nervous: "nervous" };
/** `whole`: deixa o intestino delgado e o grosso como vêm no arquivo, sem separar as partes. */
export async function load(file: string, whole = false) {
  if (pieces.some((p) => p.file === file)) return;
  const hra = file.startsWith("hra-"), extra = file === "organs-extra";
  const { scene: root } = await loader.loadAsync(folder + (old[file] ? old[file].file : hra ? `flora-${file}.glb` : extra ? "zanatomy-organs-extra-v1.glb" : `zanatomy-${file}-hd-v2.glb`));
  if (hra) root.position.set(0.009, 0.846, 0.06);
  if (file === "organs" && !whole) cutGut(root);
  if (file === "cardiovascular") for (const { raw, geometry } of heartVessels()) root.add(Object.assign(new Mesh(geometry), { name: raw, userData: { anatomyName: raw, anatomyType: "vascular" } }));
  scene.add(root);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const raw = repairAnatomyName(String(o.userData.anatomyName || o.userData.structureId || o.parent?.userData.structureId || o.name));
    if (old[file] && !old[file].keep.test(raw)) { o.visible = false; return; }
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    o.visible = false;
    o.castShadow = o.receiveShadow = true;
    pieces.push({ mesh: o, raw, file, id: pieces.length + 1, layer: hra ? (raw === "VH_F_skin" ? "surface" : "organs") : extra || old[file] ? "organs" : kinds[o.userData.anatomyType] });
  });
}
/** Junta uma peça feita aqui, com o nome da peça que ela completa. */
function add(mesh: Mesh, like: Piece) {
  mesh.visible = false;
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  pieces.push({ ...like, mesh, id: pieces.length + 1 });
}
export const closeStomach = () => { const own = pieces.filter((p) => p.raw === "Stomach"); if (own.length === 1) add(patch(own[0], new Vector3(0.06, 1.153, 0.081)), own[0]); };
export const female = (on: boolean) => pieces.forEach((p) => { fitProfile(p.mesh, p.raw, on); p.mesh.updateMatrixWorld(true); });

// ---------------------------------------------------------------- luz somada: cada volta tem uma luz com sombra e um desvio de meio pixel
const quad = new Mesh(new PlaneGeometry(2, 2)), flat = new Scene().add(quad), square = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
quad.frustumCulled = false;
const adder = new ShaderMaterial({
  uniforms: { sum: { value: null }, one: { value: null }, k: { value: 1 } }, depthTest: false, depthWrite: false, blending: NoBlending,
  vertexShader: "varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: "varying vec2 q; uniform sampler2D sum,one; uniform float k; void main(){ gl_FragColor=texture2D(sum,q)+texture2D(one,q)*k; }",
});
const target = (type: typeof FloatType | typeof HalfFloatType) => new WebGLRenderTarget(W, H, { type, minFilter: NearestFilter, magFilter: NearestFilter });
const one = target(HalfFloatType);
const lamp = new DirectionalLight("#ffffff", 1), fill = new AmbientLight("#fff3ea", 0.32);
lamp.castShadow = true;
lamp.shadow.mapSize.set(4096, 4096);
Object.assign(lamp.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 5.5 });
lamp.shadow.camera.updateProjectionMatrix();
// Sem desvio pela normal: em várias peças do modelo ela aponta para dentro.
lamp.shadow.bias = -0.00045;
lamp.target.position.set(frame.x, frame.y, 0);
scene.add(lamp, lamp.target, fill);
const halton = (i: number, b: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };

/** Fotografa o que está visível, com `n` luzes. Devolve cor linear já multiplicada pela opacidade. */
export function expose(n: number, side: 1 | -1) {
  let sum = target(FloatType), next = target(FloatType);
  renderer.setRenderTarget(sum); renderer.clear();
  const warm = new Color("#fff0e2"), cool = new Color("#e4eefc"), dir = new Vector3();
  for (let i = 0; i < n; i++) {
    const a = halton(i + 1, 2), b = halton(i + 1, 3), c = halton(i + 1, 5);
    camera.setViewOffset(W, H, halton(i + 1, 7) - 0.5, halton(i + 1, 11) - 0.5, W, H);
    if (c < 0.46) {
      // luz principal: do alto, à esquerda de quem olha, com a borda da sombra macia
      const r = 0.17 * Math.sqrt(a), t = 2 * Math.PI * b;
      dir.set(-0.52 * side + r * Math.cos(t), 0.72 + r * Math.sin(t), 0.92 * side + r * 0.4 * Math.sin(3 * t));
      lamp.color.copy(warm); lamp.intensity = 4.3;
    } else {
      // céu: luz de todos os lados da frente, que escurece os vãos
      const z = 0.06 + 0.94 * a, r = Math.sqrt(1 - z * z), t = 2 * Math.PI * b;
      dir.set(r * Math.cos(t), r * Math.sin(t) * 0.92 + 0.16, z * side);
      lamp.color.copy(cool); lamp.intensity = 2.5;
    }
    lamp.position.copy(lamp.target.position).addScaledVector(dir.normalize(), 3);
    lamp.updateMatrixWorld();
    renderer.setRenderTarget(one); renderer.clear(); renderer.render(scene, camera);
    adder.uniforms.sum.value = sum.texture; adder.uniforms.one.value = one.texture; adder.uniforms.k.value = 1 / n;
    quad.material = adder; renderer.setRenderTarget(next); renderer.render(flat, square);
    [sum, next] = [next, sum];
  }
  camera.clearViewOffset();
  const out = new Float32Array(W * H * 4);
  renderer.readRenderTargetPixels(sum, 0, 0, W, H, out);
  renderer.setRenderTarget(null);
  sum.dispose(); next.dispose();
  return out;
}

/** Revela a foto: cor linear para a cor da tela, com `gain` de luz. */
export function develop(shot: Float32Array, gain = 1) {
  const sheet = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = sheet.getContext("2d")!, image = g.createImageData(W, H), d = image.data;
  const curve = (v: number) => { const x = v * gain, y = x <= 0.6 ? x : 0.6 + 0.4 * Math.tanh((x - 0.6) / 0.4); return 255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const from = ((H - 1 - y) * W + x) * 4, to = (y * W + x) * 4, a = shot[from + 3];
    if (a < 0.002) continue;
    for (let c = 0; c < 3; c++) d[to + c] = curve(shot[from + c] / a);
    d[to + 3] = Math.min(255, a * 255);
  }
  g.putImageData(image, 0, 0);
  return sheet;
}

// ---------------------------------------------------------------- corpo de vidro, em volta das vísceras, vasos e nervos
const glass = new ShaderMaterial({
  side: FrontSide, blending: NoBlending, uniforms: { tint: { value: new Color("#c98f6e") }, base: { value: 0.16 }, rim: { value: 0.62 } },
  vertexShader: "varying vec3 n; void main(){ n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: "varying vec3 n; uniform vec3 tint; uniform float base,rim; void main(){ float f=1.-abs(normalize(n).z), a=base+rim*pow(f,2.4); vec3 c=mix(tint*1.12,tint*.62,pow(f,3.)); gl_FragColor=vec4(c*a,a); }",
});

/** Mostra só as peças pedidas, com o material de cada uma. */
export function dress(pick: (p: Piece) => Material | null) {
  for (const p of pieces) {
    const mat = pick(p);
    p.mesh.visible = !!mat;
    if (mat) p.mesh.material = mat;
  }
}
export const asGlass = (skin: (p: Piece) => boolean) => dress((p) => (skin(p) ? glass : null));

const kept = new Map<string, Material>();
export function tissue(color: string, finish: Finish, painted = false) {
  const key = color + finish + painted;
  if (!kept.has(key)) {
    const mat = biologicalMaterial(painted ? "#ffffff" : color, finish, 7);
    mat.side = DoubleSide;
    mat.vertexColors = painted;
    kept.set(key, mat);
  }
  return kept.get(key)!;
}

/** Cor por vértice do músculo: carne no ventre, claro no tendão. */
export function paintTendon(mesh: Mesh, mask: ArrayLike<number>, meat: string, tendon: string) {
  const a = new Color(meat), b = new Color(tendon), c = new Float32Array(mask.length * 3);
  for (let i = 0; i < mask.length; i++) { const t = mask[i]; c[i * 3] = a.r + (b.r - a.r) * t; c[i * 3 + 1] = a.g + (b.g - a.g) * t; c[i * 3 + 2] = a.b + (b.b - a.b) * t; }
  mesh.geometry.setAttribute("color", new BufferAttribute(c, 3));
}

/** Qual peça aparece em cada pixel (0 = nenhuma), de cima para baixo. */
export function whoIsWhere() {
  const paper = new WebGLRenderTarget(W, H, { minFilter: NearestFilter, magFilter: NearestFilter }), before = new Map<Mesh, Material | Material[]>();
  for (const p of pieces) if (p.mesh.visible) { before.set(p.mesh, p.mesh.material); p.mesh.material = new MeshBasicMaterial({ side: DoubleSide, blending: NoBlending, clippingPlanes: (p.mesh.material as Material).clippingPlanes, color: new Color().setRGB((p.id & 255) / 255, ((p.id >> 8) & 255) / 255, 1) }); }
  renderer.setRenderTarget(paper); renderer.clear(); renderer.render(scene, camera);
  const raw = new Uint8Array(W * H * 4), out = new Uint16Array(W * H);
  renderer.readRenderTargetPixels(paper, 0, 0, W, H, raw);
  renderer.setRenderTarget(null); paper.dispose();
  for (const [mesh, mat] of before) { (mesh.material as Material).dispose(); mesh.material = mat; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = ((H - 1 - y) * W + x) * 4; if (raw[k + 3]) out[y * W + x] = raw[k] + raw[k + 1] * 256; }
  return out;
}

/** Linhas finas onde uma peça termina e outra começa (os limites das regiões da pele). */
export function borders(strength = 0.34) {
  const n = 9, sum = new Float32Array(W * H);
  for (let k = 0; k < n; k++) {
    camera.setViewOffset(W, H, halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5, W, H);
    const who = whoIsWhere();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = who[i]; if (a && ((who[i + 1] && who[i + 1] !== a) || (who[i + W] && who[i + W] !== a))) sum[i] += 1 / n; }
  }
  camera.clearViewOffset();
  const sheet = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = sheet.getContext("2d")!, image = g.createImageData(W, H);
  for (let i = 0; i < W * H; i++) if (sum[i]) image.data.set([92, 48, 32, 255 * strength * Math.min(1, sum[i] * 1.5)], i * 4);
  g.putImageData(image, 0, 0);
  return sheet;
}

/** Entrega um arquivo a quem está comandando o navegador. */
export async function hand(name: string, sheet: HTMLCanvasElement, type = "image/webp", quality = 0.9) {
  const blob = await new Promise<Blob>((done) => sheet.toBlob((b) => done(b!), type, quality));
  const text = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result).split(",")[1]); r.readAsDataURL(blob); });
  give(name, text);
}
export function give(name: string, text: string) {
  const box = document.createElement("textarea");
  box.className = "entrega"; box.dataset.name = name; box.value = text;
  document.body.append(box);
}
