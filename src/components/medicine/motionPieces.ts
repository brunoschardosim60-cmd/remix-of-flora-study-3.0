import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, LatheGeometry, Matrix4, TubeGeometry, Vector2, Vector3, type Mesh, type Object3D } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Peças do modo "Em movimento" que o modelo não traz, feitas sobre as que ele traz: a pupila (o vão da íris)
 * e o trato corticoespinal (o caminho do comando, do córtex motor à medula).
 */
/** `raw` escolhe também o tecido do zoom: atrás da pupila está o cristalino, e o trato é feito de fibras. */
type Extra = { raw: string; title: string; geometry: BufferGeometry };
const sideOf = (raw: string) => (raw.endsWith(".r") ? "direito" : "esquerdo");
const named = (root: Object3D, re: RegExp) => {
  const list: { raw: string; mesh: Mesh }[] = [];
  root.traverse((o) => {
    const raw = String(o.userData.anatomyName || o.name);
    if ((o as Mesh).isMesh && re.test(raw)) list.push({ raw, mesh: o as Mesh });
  });
  return list;
};
/** Os pontos de uma peça, no corpo. */
export function pointsOf(mesh: Mesh) {
  mesh.updateWorldMatrix(true, false);
  const at = mesh.geometry.attributes.position;
  return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld));
}
const middleOf = (list: Vector3[]) => list.reduce((s, p) => s.add(p), new Vector3()).divideScalar(list.length || 1);

/** Centro do olho esquerdo visto de frente (o direito é o espelho), raio da pupila e raio da íris, em metros. */
export const eye = { x: 0.03115, y: 1.59115, pupil: 0.0014, iris: 0.00645 };

/** A pupila é um vão: aqui, um disco escuro que fecha o furo da íris, como a gente vê de fora. */
function pupils(root: Object3D): Extra[] {
  return named(root, /^iris/i).flatMap(({ raw }) => {
    const side = raw.endsWith(".r") ? -1 : 1, geometry = new CircleGeometry(eye.pupil * 1.12, 48), end = raw.slice(-2);
    geometry.translate(side * eye.x, eye.y, 0.07395);
    // No modelo sobra uma fresta entre a íris e o branco do olho, e a retina aparecia por ela.
    const rim = new LatheGeometry([[6, 71.9], [6.5, 72.7], [7, 73.5], [7.7, 74.1]].map(([r, z]) => new Vector2(r / 1000, z / 1000)), 72);
    rim.rotateX(Math.PI / 2);
    rim.translate(side * eye.x, eye.y, 0);
    return [
      { raw: "Lens through pupil" + end, title: "Pupila do olho " + sideOf(raw), geometry },
      { raw: "Sclera rim" + end, title: "Borda da esclera do olho " + sideOf(raw), geometry: rim },
    ];
  });
}

/** Os pontos de um feixe comprido, em fatias de cima para baixo. */
export function slices(list: Vector3[], count: number) {
  const top = Math.max(...list.map((p) => p.y)), low = Math.min(...list.map((p) => p.y)), bins = Array.from({ length: count }, () => [] as Vector3[]);
  for (const p of list) bins[Math.min(count - 1, Math.floor(((top - p.y) / (top - low || 1)) * count))].push(p);
  return bins.filter((b) => b.length).map(middleOf);
}
const mm = (side: number, spots: [number, number, number][]) => spots.map(([x, y, z]) => new Vector3(x * side, y, z).divideScalar(1000));
/** Da coroa ao bulbo, medido nas peças do modelo: cápsula interna (entre o tálamo e o núcleo lentiforme), pedúnculo, ponte e pirâmide do bulbo. */
const descent: [number, number, number][] = [[23, 1650, -8], [20.5, 1630, -8], [16, 1614, -3], [10, 1604, 1.5], [6.5, 1590, 0], [4.2, 1577, -6.5], [3.4, 1564, -14]];
/** No fim do bulbo a maior parte das fibras passa para o outro lado e desce na medula (StatPearls NBK535423, Kenhub). */
const crossing: [number, number, number][] = [[0, 1555, -19.5], [-3.4, 1546, -24]];
export type Command = { side: 1 | -1; limb: "braço" | "perna"; points: Vector3[] };
/** Onde o comando nasce no giro pré-central: a perna perto do meio da cabeça, o braço mais para o lado. */
function starts(gyrus: Vector3[]) {
  const row = [...gyrus].sort((a, b) => Math.abs(a.x) - Math.abs(b.x)), at = (u: number) => middleOf(row.slice(Math.floor(row.length * (u - 0.05)), Math.ceil(row.length * (u + 0.05))));
  return { perna: at(0.08), "braço": at(0.45) };
}
/** O caminho do comando de cada lado do cérebro até a medula. */
export function commands(find: (re: RegExp) => Mesh | undefined): Command[] {
  return ([1, -1] as const).flatMap((side) => {
    const gyrus = find(side > 0 ? /^precentral gyrus.*\.l$/i : /^precentral gyrus.*\.r$/i);
    if (!gyrus) return [];
    const from = starts(pointsOf(gyrus));
    return (["braço", "perna"] as const).map((limb) => {
      const head = from[limb], gather = new Vector3(side * 0.024, 1.662, -0.008);
      return { side, limb, points: [head, head.clone().lerp(gather, 0.55), ...mm(side, descent), ...mm(side, crossing)] };
    });
  });
}
function tracts(root: Object3D): Extra[] {
  const all = commands((re) => named(root, re)[0]?.mesh);
  return ([1, -1] as const).flatMap((side) => {
    const own = all.filter((c) => c.side === side);
    if (!own.length) return [];
    const tubes = own.map(({ points }) => new TubeGeometry(new CatmullRomCurve3([...points, new Vector3(-side * 0.0036, 1.535, -0.0265)], false, "centripetal"), 90, 0.00105, 10));
    const geometry = mergeGeometries(tubes.map((g) => { g.deleteAttribute("uv"); return g; }))!;
    const raw = "Corticospinal tract" + (side > 0 ? ".l" : ".r");
    return [{ raw, title: "Trato corticoespinal, do lado " + sideOf(raw) + " do cérebro", geometry }];
  });
}
/** O que entra junto com a camada nervosa. As medidas são do corpo; a malha volta para a moldura do arquivo (`frame`). */
export function motionPieces(root: Object3D): Extra[] {
  root.updateMatrixWorld(true);
  const back = new Matrix4().copy(root.matrixWorld).invert();
  return [...pupils(root), ...tracts(root)].map(({ raw, title, geometry }) => {
    geometry.applyMatrix4(back);
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    geometry.deleteAttribute("uv");
    geometry.setAttribute("position", new BufferAttribute(Float32Array.from(geometry.attributes.position.array), 3));
    return { raw, title, geometry };
  });
}
