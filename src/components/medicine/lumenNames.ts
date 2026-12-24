import type * as T from "three";
import { angleOf, vectorOf, type Combo, type LumenRoute, type Mode, type PreparedRoute, type Region } from "./lumenRoutes";

/** Nome da peça tocada, quando ela tem um. */
export const readName = (o: T.Object3D | null): string | undefined => {
  for (; o; o = o.parent) if (typeof o.userData.name === "string" && o.userData.name) return o.userData.name;
  return undefined;
};

/** Trechos em que o sangue já passou pelo pulmão. */
const fresh = /^(venula|veia-pulmonar|atrio-esquerdo|mitral|ventriculo-esquerdo|valva-aortica|aorta|arco|arteria-renal|arteriola-aferente|glomerulo)/;
/** O que passa dentro do tubo, pelo tipo de fluxo e pelo trecho. */
export function contentName(kind: string, region: Region): string {
  if (kind === "air") return "Ar";
  if (kind === "bile") return "Bile";
  if (kind === "csf") return "Líquor";
  if (kind === "gas") return "Oxigênio e gás carbônico";
  if (kind === "blood") return region.id === "capilar" ? "Sangue trocando os gases" : fresh.test(region.id) ? "Sangue com oxigênio" : "Sangue com pouco oxigênio";
  if (kind === "urine") return /^(capsula|proximal|alca|distal)/.test(region.id) ? "Filtrado" : "Urina";
  if (kind === "residue") return "Resquícios na parede";
  if (kind === "juice" && !region.cargo?.clear) return /^(labios|cavidade-oral|istmo|orofaringe|laringofaringe|esfincter-superior|esofago|esfincter-inferior)$/.test(region.id) ? "Saliva" : /^(ceco|ascendente|flexura|transverso|descendente|sigmoide|reto|canal-anal)/.test(region.id) ? "Fezes se formando" : "Quimo";
  // Alimento: a água segue água até ser absorvida; a comida muda de nome no caminho.
  if (region.cargo?.clear) return "Água";
  if (/^(labios|cavidade-oral)$/.test(region.id)) return "Comida sendo mastigada";
  if (/^(labios|cavidade-oral|istmo|orofaringe|laringofaringe|esfincter-superior|esofago|esfincter-inferior)$/.test(region.id)) return "Bolo alimentar";
  if (/^(ceco|ascendente|flexura|transverso)/.test(region.id)) return "Fezes se formando";
  if (/^(descendente|sigmoide|reto|canal-anal)$/.test(region.id)) return "Fezes";
  return "Quimo";
}

/** O que corre no trecho, com a cor que tem ali. */
const flowColor: Record<Mode, string> = { air: "#cfe9f7", urine: "#f2cf5b", blood: "#a3121b", bile: "#9a9a32", csf: "#d6efff", chyme: "#dcb67a" };
export function flowOf(route: LumenRoute, region: Region) {
  const mode = region.mode ?? route.mode;
  return { name: contentName(mode, region), color: mode === "chyme" ? (region.cargo?.color ?? flowColor.chyme) : (region.tint ?? flowColor[mode]) };
}

const wrap = (x: number) => x - Math.PI * 2 * Math.floor((x + Math.PI) / (Math.PI * 2));
/**
 * O que é a parede naquele ponto, pelo relevo do trecho: a pessoa pode tocar em qualquer concha, prega ou anel,
 * e não só no que está com o nome escrito.
 */
export function partAt(P: PreparedRoute, i: number, theta: number): string | undefined {
  const ring = P.rings[i],
    region = P.route.regions[ring.region];
  const off = (toward: Combo) => Math.abs(wrap(theta - angleOf(ring, vectorOf(toward))));
  for (const f of region.features ?? []) {
    if (f.kind === "conchae") {
      if (ring.u < 0.05 || ring.u > 0.96) continue;
      const near = ([["Concha inferior", { right: 1, inferior: 0.8 }], ["Concha média", { right: 1, superior: 0.15 }], ["Concha superior", { right: 1, superior: 0.95 }], ["Septo nasal", { left: 1 }]] as [string, Combo][]).map(([name, to]) => [name, off(to)] as const).sort((a, b) => a[1] - b[1])[0];
      if (near[1] < (near[0] === "Septo nasal" ? 1 : 0.45)) return near[0];
    } else if (f.kind === "haustra") {
      const front = angleOf(ring, vectorOf({ anterior: 1 }));
      for (let k = 0; k < 3; k++) if (Math.abs(wrap(theta - front - (k * 2 * Math.PI) / 3)) < 0.24) return "Tênia do cólon";
      return "Haustro";
    } else if (f.kind === "rings" && region.id === "traqueia") return off({ posterior: 1 }) < 0.9 ? "Parede membranosa · músculo traqueal" : "Cartilagem traqueal";
    else if (f.kind === "rings") return "Placa de cartilagem";
    else if (f.kind === "ridges") {
      if (/^ventriculo/.test(region.id)) return "Trabéculas cárneas";
      if (region.id === "atrio-direito" && off({ anterior: 1 }) < 1.1) return "Músculos pectíneos";
      if (["cardia", "corpo", "antro"].includes(region.id) && f.toward && off(f.toward) < (f.spread ?? 1.2)) return "Pregas gástricas";
    } else if (f.kind === "plicae" && region.id !== "duodeno") return "Prega circular";
    else if (f.kind === "villi" && region.id === "proximal") return "Borda em escova";
    else if (f.kind === "alveoli" && region.id !== "sinusoide" && region.id !== "glomerulo") return region.id === "saco" ? "Capilares na parede" : "Abertura de alvéolo";
    else if (f.kind === "palate" && off({ superior: 1 }) < 1.1) return "Palato duro";
  }
  return undefined;
}
