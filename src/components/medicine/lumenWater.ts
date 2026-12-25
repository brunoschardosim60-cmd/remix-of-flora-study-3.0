import type { LumenRoute, Region, Vec } from "./lumenRoutes";
import { nasoAnnex } from "./lumenAirway";
import { circuit } from "./lumenBlood";
import { cargo, swallowing, upToJejunum } from "./lumenDigestion";
import { bodySwitch, colliculusGlance, tuftGlance, urinary } from "./lumenUrinary";
import { dress, piece, weld, type Piece } from "./lumenWeld";

/**
 * A água num tubo só: entra pela boca, passa do intestino para o sangue, atravessa o fígado, o coração e os
 * pulmões, é filtrada no rim e sai como urina. Junta os caminhos da digestão, do sangue e do xixi.
 * Textos conferidos em OpenStax Anatomy and Physiology 2e (20.5, 23.5, 23.6, 25.3 e 25.4).
 */
const zoom = "vista muito ampliada",
  dark = "#7a0f20",
  bright = "#c9161d";
/** Quanto cada parte anda para ficar no lugar dela no corpo. */
const HEART: Vec = [0, -26, 3],
  KIDNEY: Vec = [0, -49, 3.5];

const gulp = {
  at: ["labios", 0.05] as [string, number],
  title: "Um gole de água",
  text: "A água não precisa ser mastigada: a língua a empurra direto para a garganta. Engolir um líquido leva cerca de 1 segundo; um alimento sólido leva de 4 a 8.",
  observe: "Acompanhe as gotas claras: elas vão mostrar o caminho até o sangue e o rim.",
  sourceId: "openstaxEsophagus",
};
const drink = upToJejunum(Object.fromEntries(Object.entries(cargo).map(([id, c]) => [id, { ...c, count: Math.max(12, c.count), gap: 0.3, size: Math.max(0.15, c.size * 0.5), stray: Math.max(0.4, c.stray), color: "#9fd4ea", mixed: 0, cluster: 0, trace: 0, wet: /labios|cavidade/.test(id) ? 0 : 0.7, front: undefined, clear: true }])));
const water: Piece = { ...drink, stations: [gulp, ...drink.stations.filter((st) => !["labios", "cavidade-oral"].includes(st.at[0]))] };

const absorbed: Piece = {
  regions: [
    { id: "vilosidade", name: "Vilosidade do intestino", color: "#dc8d7a", up: "anterior", scale: zoom, speed: 0.8, features: [{ kind: "villi", length: [0.05, 0.09], spacing: 0.055 }] },
    { id: "porta", name: "Veia porta", color: "#b5686a", up: "anterior", mode: "blood", tint: dark, speed: 2.4 },
    { id: "sinusoide", name: "Sinusoide do fígado", color: "#a9584f", up: "anterior", scale: zoom, mode: "blood", tint: dark, speed: 1.1, features: [{ kind: "alveoli", around: 9, spacing: 0.35, depth: 0.07 }] },
    { id: "veia-hepatica", name: "Veia hepática", color: "#b5686a", up: "anterior", mode: "blood", tint: dark, speed: 1.6 },
    { id: "vci", name: "Veia cava inferior", color: "#b5686a", up: "anterior", mode: "blood", tint: dark, speed: 1.6 },
  ],
  knots: [
    { p: [0.4, -55.4, 2.8], r: 1.15, region: "vilosidade" },
    { p: [-1.2, -54.8, 2.4], r: 0.55, region: "vilosidade" },
    { p: [-2.2, -53.9, 1.2], r: 0.28, region: "vilosidade" },
    // A veia porta sobe por trás do duodeno.
    { p: [-2.6, -52.6, -1.2], r: 0.32, region: "porta" },
    { p: [-2.8, -49.6, -2.5], r: 0.5, region: "porta" },
    { p: [-3.0, -45.6, -2.7], r: 0.6, region: "porta" },
    { p: [-4.0, -41.4, -1.6], r: 0.62, region: "porta" },
    { p: [-6.0, -38.0, 2.0], r: 0.45, region: "sinusoide" },
    { p: [-7.6, -36.0, 3.0], r: 0.3, region: "sinusoide" },
    { p: [-8.4, -34.0, 3.2], r: 0.3, region: "sinusoide" },
    { p: [-7.8, -32.0, 2.4], r: 0.34, region: "veia-hepatica" },
    { p: [-6.2, -30.4, 1.2], r: 0.5, region: "veia-hepatica" },
    { p: [-4.0, -29.0, 0.5], r: 0.95, region: "vci" },
    { p: [-3.68, -26.88, 0.35], r: 1.05, region: "vci" },
  ],
  stations: [
    {
      at: ["vilosidade", 0.05],
      title: "A água entra no sangue",
      text: "O intestino delgado absorve cerca de 90% da água que você bebe. Ela atravessa a parede da vilosidade por osmose (a água vai para o lado mais concentrado) e entra nos capilares, os vasos de sangue mais finos, que há dentro dela.",
      observe: "A vista encolhe e passa para dentro de um capilar da vilosidade.",
      sourceId: "openstaxIntestines",
    },
    { at: ["porta", 0.08], title: "Veia porta", text: "O sangue que sai do intestino passa primeiro pelo fígado. Quem o leva até lá é a veia porta hepática.", observe: "Agora você viaja junto com as hemácias, os glóbulos vermelhos do sangue.", sourceId: "openstaxIntestines" },
    { at: ["sinusoide", 0.1], title: "Dentro do fígado", text: "O sinusoide é um capilar largo e cheio de furinhos. Por eles sai a parte líquida do sangue, o plasma, que encosta nas células do fígado. As hemácias continuam no vaso.", observe: "Os furinhos na parede são os poros do sinusoide.", sourceId: "openstaxLiver" },
    { at: ["veia-hepatica", 0.1], title: "Para a veia cava inferior", text: "Do fígado o sangue sai pela veia hepática e entra na veia cava inferior, que o leva ao coração.", observe: "O tubo alarga de repente quando encontra a veia cava.", sourceId: "openstaxLiver" },
  ],
  landmarks: [{ name: "Poros da parede", at: ["sinusoide", 0.5], toward: { anterior: 1 } }],
};

/** O coração, para quem chega por baixo: pela veia cava inferior, e não pela superior. */
const heart: Piece = (() => {
  const whole = piece(circuit, circuit.regions.map((r) => r.id).filter((id) => id !== "vcs"));
  const atrium = whole.regions[0];
  const features = (atrium.features ?? []).filter((f) => !(f.kind === "bore" && f.at === 0.55));
  const blood: Partial<Region> = { mode: "blood" };
  const here = dress({ ...whole, knots: whole.knots.filter((k) => k.region !== "atrio-direito") }, Object.fromEntries(whole.regions.map((r) => [r.id, blood])));
  return piece(
    dress(
      {
        ...here,
        knots: [
          // Sobe por trás e dá a volta larga por cima até a valva: curva fechada dobraria a parede.
          { p: [-3.66, 0.88, -2.28], r: 1.05, region: "atrio-direito" },
          { p: [-3.54, 1.9, -1.27], r: 1.15, region: "atrio-direito" },
          { p: [-3.22, 2.17, 0.07], r: 1.15, region: "atrio-direito" },
          ...here.knots,
        ],
        stations: here.stations.map((st) => (st.at[0] === "atrio-direito" ? { ...st, observe: "Arraste para olhar em volta: a área clara é a fossa oval. No alto fica a chegada da veia cava superior e, perto da valva, a do seio coronário." } : st)),
        landmarks: here.landmarks.map((m) => (m.name === "Óstio da veia cava inferior" ? { ...m, name: "Óstio da veia cava superior", toward: { superior: 1, posterior: 0.3 } } : m)),
      },
      { "atrio-direito": { ...blood, features: [...features, { kind: "bore", at: 0.55, toward: { superior: 1, posterior: 0.3 }, radius: 0.6, length: 7, bend: { superior: 1 }, color: "#b5686a" }] } },
    ),
    undefined,
    HEART,
  );
})();

const filtered: Piece = {
  regions: [
    { id: "aorta-abdominal", name: "Aorta abdominal", color: "#d1857b", up: "anterior", mode: "blood", tint: bright, speed: 3 },
    { id: "arteria-renal", name: "Artéria renal", color: "#d1857b", up: "anterior", mode: "blood", tint: bright, speed: 2.2 },
    { id: "arteriola-aferente", name: "Arteríola aferente", color: "#d28a7f", up: "anterior", scale: zoom, mode: "blood", tint: bright, speed: 1.4 },
    { id: "glomerulo", name: "Capilar do glomérulo", color: "#d48b80", up: "superior", scale: zoom, mode: "blood", tint: bright, speed: 0.8, features: [{ kind: "alveoli", around: 9, spacing: 0.24, depth: 0.05 }] },
  ],
  knots: [
    { p: [1.7, -31.0, -0.8], r: 1.0, region: "aorta-abdominal" },
    { p: [1.8, -34.0, -1.4], r: 0.95, region: "aorta-abdominal" },
    { p: [3.6, -35.4, -2.2], r: 0.55, region: "arteria-renal" },
    { p: [7.0, -33.4, -2.8], r: 0.48, region: "arteria-renal" },
    { p: [10.6, -29.2, -1.4], r: 0.38, region: "arteria-renal" },
    { p: [12.4, -25.0, 1.4], r: 0.3, region: "arteriola-aferente" },
    { p: [11.8, -23.4, 3.8], r: 0.28, region: "arteriola-aferente" },
    { p: [10.8, -24.6, 5.3], r: 0.26, region: "glomerulo" },
    { p: [10.1, -26.0, 5.2], r: 0.25, region: "glomerulo" },
    { p: [10.6, -27.0, 5.7], r: 0.25, region: "glomerulo" },
    { p: [11.4, -26.9, 6.0], r: 0.25, region: "glomerulo" },
  ],
  stations: [
    { at: ["aorta-abdominal", 0.1], title: "Da aorta para o rim", text: "A aorta desce até o abdome, e dela saem as artérias renais, uma para cada rim.", observe: "O sangue aqui é claro, cheio de oxigênio.", sourceId: "openstaxCirculatoryPathways" },
    { at: ["arteria-renal", 0.25], title: "Artéria renal", text: "Dentro do rim ela se divide em ramos cada vez menores. Os últimos, as arteríolas aferentes, levam o sangue aos néfrons, os filtros do rim. São cerca de 1,3 milhão em cada rim.", observe: "O tubo vai afinando.", sourceId: "openstaxKidneyAnatomy" },
    { at: ["glomerulo", 0.08], title: "Dentro do glomérulo", text: "São capilares com furinhos na parede, as janelas, e a pressão do sangue aqui é alta. De 10 a 20% do plasma, a parte líquida, atravessa o filtro. As células do sangue ficam.", observe: "No fim, a água sai do capilar e cai na cápsula de Bowman.", sourceId: "openstaxKidney" },
  ],
  landmarks: [{ name: "Janelas do capilar", at: ["glomerulo", 0.5], toward: { superior: 1 } }],
};

const kidneyDown = (woman: boolean): Piece => {
  const part = piece(urinary(woman), undefined, KIDNEY);
  return { ...part, regions: part.regions.map((r) => ({ ...r, mode: "urine" as const })) };
};

const route = (woman: boolean): LumenRoute => ({
  id: woman ? "agua-feminina" : "agua",
  listed: "agua",
  title: "Água · do gole ao xixi",
  short: "Água",
  mode: "chyme",
  outside: true,
  opensOut: true,
  ...weld(water, absorbed, heart, filtered, kidneyDown(woman)),
  annexes: [nasoAnnex],
  stop: ["meato", 0.95],
  glances: [...swallowing.glances, tuftGlance, ...(woman ? [] : [colliculusGlance])],
  holds: swallowing.holds,
  switches: [bodySwitch("agua", "agua-feminina", woman)],
});
export const waterRoutes = { agua: route(false), "agua-feminina": route(true) };
