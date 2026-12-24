import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { repairAnatomyName } from "../../src/components/medicine/anatomyNameRepair";
import { cutGut } from "../../src/components/medicine/gutParts";
import { caminhos } from "./caminhos";
import { plates, type Look } from "./chapas";

/**
 * Página só de desenvolvimento: desenha, com as peças reais do corpo 3D, as imagens do mapa do "Por dentro".
 * Como usar: com o servidor local ligado, abra /scripts/mapa-por-dentro/index.html, salve o texto de #saida em
 * um arquivo e rode: node scripts/mapa-por-dentro/salvar.mjs <arquivo>. Com ?lista aparecem os nomes das peças.
 */
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("/medicine/models/draco/"));
const files = ["zanatomy-organs-hd-v2", "zanatomy-cardiovascular-hd-v2", "zanatomy-nervous-hd-v2", "zanatomy-surface-hd-v2", "zanatomy-musculoskeletal-hd-v2", "flora-hra-extras", "flora-hra-renal", "flora-hra-pelvic", "flora-hra-female", "vayu-human-internal-systems-v1"];
type Peca = { raw: string; file: string; mesh: T.Mesh };
const pecas: Peca[] = [];
await Promise.all(
  files.map(async (file) => {
    const { scene } = await loader.loadAsync(`/medicine/models/${file}.glb`);
    if (file.startsWith("flora-hra")) scene.position.set(0.009, 0.846, 0.06);
    if (file === "zanatomy-organs-hd-v2") cutGut(scene);
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      pecas.push({ raw: repairAnatomyName(String(o.userData.anatomyName || o.userData.structureId || o.name)), file: file.replace(/zanatomy-|-hd-v2|flora-|-v1/g, ""), mesh: o });
    });
  }),
);

const saida = (id: string, text: string) => {
  const pre = document.createElement("pre");
  pre.id = id;
  pre.textContent = text;
  document.body.append(pre);
};

if (location.search.includes("lista")) {
  saida(
    "saida",
    pecas
      .map(({ raw, file, mesh }) => {
        const b = new T.Box3().setFromObject(mesh);
        return [file, raw, ...b.min.toArray(), ...b.max.toArray()].map((x) => (typeof x === "number" ? x.toFixed(3) : x)).join("|");
      })
      .join("\n"),
  );
} else {
  const vidro = (look: Look) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { tom: { value: new T.Color(look.color) }, a: { value: look.alpha ?? 0.6 }, p: { value: look.edge ?? 2.2 }, base: { value: look.base ?? 0.03 } },
      vertexShader: "#include <clipping_planes_pars_vertex>\nvarying vec3 n;void main(){n=normalMatrix*normal;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}",
      clipping: true,
      fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform vec3 tom;uniform float a,p,base;varying vec3 n;void main(){\n#include <clipping_planes_fragment>\nfloat f=pow(1.-abs(normalize(n).z),p);gl_FragColor=vec4(tom,base+a*f);\n#include <colorspace_fragment>\n}",
    });
  const cheio = (look: Look) =>
    new T.MeshStandardMaterial({ color: look.color, roughness: 0.62, transparent: (look.alpha ?? 1) < 1, opacity: look.alpha ?? 1, side: T.DoubleSide, emissive: look.color, emissiveIntensity: look.glow ?? 0.08, depthWrite: (look.alpha ?? 1) >= 0.5 });
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.localClippingEnabled = true;
  renderer.autoClear = false;
  const so = new URLSearchParams(location.search).get("so")?.split(",");
  const feitas: Record<string, string> = {};
  for (const plate of plates) {
    if (so && !so.includes(plate.id)) continue;
    const scene = new T.Scene();
    const sun = new T.DirectionalLight("#fff3e6", 2.4),
      fill = new T.DirectionalLight("#a9e4ff", 1.1);
    const [u0, v0, u1, v1] = plate.box,
      cu = (u0 + u1) / 2,
      cv = (v0 + v1) / 2;
    const side = plate.view === "lado";
    // De lado: a câmera fica à esquerda da pessoa, com o rosto virado para a esquerda da imagem.
    const camera = new T.OrthographicCamera((u0 - u1) / 2, (u1 - u0) / 2, (v1 - v0) / 2, (v0 - v1) / 2, 0.01, 6);
    if (side) camera.position.set(3, cv, -cu);
    else camera.position.set(cu, cv, 3);
    camera.lookAt(side ? new T.Vector3(0, cv, -cu) : new T.Vector3(cu, cv, 0));
    sun.position.copy(camera.position).add(new T.Vector3(side ? 0 : -1.6, 2, side ? 1.6 : 0));
    fill.position.copy(camera.position).add(new T.Vector3(side ? 0 : 2, -1.5, side ? -2 : 0));
    sun.target.position.set(0, cv, 0);
    fill.target.position.set(0, cv, 0);
    scene.add(sun, sun.target, fill, fill.target, new T.HemisphereLight("#ffffff", "#7d6a72", 1.2));
    const h = plate.height,
      w = Math.round((h * (u1 - u0)) / (v1 - v0));
    renderer.setPixelRatio(1);
    renderer.setSize(w * 2, h * 2, false);
    renderer.setClearColor(0, 0);
    renderer.clear();
    const group = new T.Group();
    scene.add(group);
    for (const look of plate.looks) {
      group.clear();
      const fundo = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });
      const mat = look.glass ? vidro(look) : cheio(look);
      if (look.cut !== undefined) mat.clippingPlanes = [new T.Plane(new T.Vector3(side ? -1 : 0, 0, side ? 0 : -1), look.cut)];
      if (look.thin) mat.clippingPlanes = [-1, 1].map((q) => new T.Plane(new T.Vector3(q, 0, 0), look.thin));
      let found = 0;
      for (const { raw, file, mesh } of pecas) {
        if (look.file && !look.file.split(",").includes(file)) continue;
        if (!look.is.test(raw) || look.not?.test(raw)) continue;
        const copy = new T.Mesh(mesh.geometry, mat);
        copy.matrixAutoUpdate = false;
        copy.matrix.copy(mesh.matrixWorld);
        copy.renderOrder = 1;
        group.add(copy);
        // "Só a frente": o relevo de trás não aparece através do da frente.
        if (look.front) {
          const back = copy.clone();
          back.material = fundo;
          back.renderOrder = 0;
          group.add(back);
        }
        found++;
      }
      if (!found) console.warn(plate.id, "sem peças para", String(look.is));
      renderer.render(scene, camera);
      if (look.front) renderer.clearDepth();
    }
    const small = document.createElement("canvas");
    small.width = w;
    small.height = h;
    const g = small.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(renderer.domElement, 0, 0, w, h);
    feitas[plate.id] = small.toDataURL("image/webp", 0.76);
  }
  const find = (raw: RegExp, file?: string) => {
    const got = pecas.find((p) => raw.test(p.raw) && (!file || p.file === file));
    if (!got) throw new Error("peça não encontrada: " + raw);
    return got.mesh;
  };
  const linhas = caminhos(find);
  const chapas = plates.map(({ id, box: [u0, v0, u1, v1] }) => ({
    id,
    size: [Math.round((u1 - u0) * 1000), Math.round((v1 - v0) * 1000)],
    // Em milímetros, a partir do canto de cima à esquerda da imagem.
    lines: Object.fromEntries(Object.entries(linhas[id] ?? {}).map(([k, pts]) => [k, pts.map(([u, v]) => [+((u - u0) * 1000).toFixed(1), +((v1 - v) * 1000).toFixed(1)])])),
  }));
  saida("saida", JSON.stringify({ feitas, chapas }));
}
