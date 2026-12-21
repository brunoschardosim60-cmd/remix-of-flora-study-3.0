export const layers = [
  { id: "surface", label: "Pele", tint: "#dfaf8c", file: "surface" },
  { id: "muscular", label: "Músculos", tint: "#e88072", file: "musculoskeletal" },
  { id: "skeletal", label: "Esqueleto", tint: "#efe1bf", file: "musculoskeletal" },
  { id: "organs", label: "Vísceras", tint: "#d88da3", file: "organs" },
  { id: "vascular", label: "Cardiovascular", tint: "#ef5d6c", file: "cardiovascular" },
  { id: "nervous", label: "Nervos e sentidos", tint: "#e9b74b", file: "nervous" },
] as const;
export type LayerId = typeof layers[number]["id"];
export type Part = { id: string; title: string; raw: string; layer: LayerId };
export type Stack = Record<LayerId, number>;
export const emptyStack: Stack = { surface:0, muscular:0, skeletal:0, organs:0, vascular:0, nervous:0 };

export function peel(value: number): Stack {
  const visible = (index: number) => Math.min(1, Math.max(0, 1 + index - value));
  return { ...emptyStack, surface:visible(0), muscular:visible(1), skeletal:visible(2), organs:1, vascular:1 };
}

// The split belongs to the model, so it remains fixed during rotation.
export function cutPosition(amount: number) {
  return .345 * Math.pow(2 * amount - 1, 3) + .028 * (2 * amount - 1);
}
/**
 * Vasos que correm por fora da fáscia profunda, no tecido subcutâneo: veias superficiais dos membros e do pescoço,
 * vasos da face e do couro cabeludo e os ramos superficiais da parede abdominal e do períneo.
 * Com as fáscias à vista, só eles aparecem no lado coberto; os profundos ficam por baixo.
 */
export const superficialVessel =
  /^(cephalic vein|basilic vein|median cubital vein|median antebrachial vein|dorsal venous network of hand|dorsal digital veins of (hand|foot)|dorsal venous arch of foot|dorsal metatarsal veins|great saphenous vein|small saphenous vein|perforating veins|external jugular vein|anterior jugular vein|facial (vein|artery)|angular (vein|artery)|transverse facial artery|superficial temporal (veins|artery)|frontal branch of superficial temporal artery|posterior auricular vein|occipital (vein|artery)|(superior|inferior) labial (veins?|artery)|supra-orbital artery|supratrochlear artery|superficial epigastric (vein|artery)|superficial external pudendal artery|external pudendal veins|superficial dorsal veins of penis)\b/i;
export const isSuperficialVessel = (raw: string) => superficialVessel.test(raw.replace(/[.](l|r)$/i, "").trim());

export const views = {
  Tronco: [0,1.256,.698,.58],
  Corpo: [0,.853,1.36,.8],
  Cabeça: [0,1.573,.343,.32],
  Tórax: [0,1.311,.382,.48],
  Abdome: [0,1.066,.28,.4],
  Pelve: [0,.89,.27,.4],
  Braço: [.213,1.14,.48,.3],
  Perna: [.093,.468,.68,.38],
} as const;
export type Region = keyof typeof views;

/** Nome da região com artigo, para os botões ("Ver só a cabeça"). */
export const regionPhrase: Record<Region, string> = {
  Tronco: "o tronco", Corpo: "o corpo", Cabeça: "a cabeça", Tórax: "o tórax", Abdome: "o abdome", Pelve: "a pelve", Braço: "os braços", Perna: "as pernas",
};

/**
 * A peça pertence à região? Pelo centro da peça no modelo (metros; y para cima, x para o lado).
 * Os limites vêm das posições dos ossos no modelo: mandíbula a 1,54 m, 1ª costela a 1,42 m, 12ª a 1,10 m,
 * L5 a 0,98 m, cóccix a 0,85 m, úmero a 0,20 m do meio. Escápula e clavícula ficam no tórax e no braço.
 */
export function inRegion(region: Region, raw: string, c: { x: number; y: number }) {
  const side = Math.abs(c.x);
  const girdle = /^(scapula|clavicle)\b/i.test(raw);
  switch (region) {
    case "Corpo": return true;
    case "Cabeça": return c.y >= 1.51 && side < 0.15 && !/vertebra|^atlas|^axis/i.test(raw);
    case "Tórax": return c.y >= 1.09 && c.y < 1.48 && side < 0.15;
    case "Abdome": return c.y >= 0.95 && c.y < 1.1 && side < 0.16;
    case "Pelve": return c.y >= 0.8 && c.y < 0.97 && side < 0.17;
    case "Tronco": return c.y >= 0.8 && c.y < 1.48 && side < 0.16;
    case "Braço": return girdle || (side >= 0.15 && c.y >= 0.7);
    case "Perna": return c.y < 0.8 && side < 0.2;
  }
}
export const challenges = [
  { name:"Clavícula", pattern:/^clavicle\./i, region:"Tórax" },
  { name:"Fêmur", pattern:/^femur\./i, region:"Perna" },
  { name:"Úmero", pattern:/^humerus\./i, region:"Braço" },
  { name:"Mandíbula", pattern:/^mandible\b/i, region:"Cabeça" },
  { name:"Tíbia", pattern:/^tibia\./i, region:"Perna" },
] as const;
export function matches(part: Part, query: string) {
  const clean = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return clean(part.title + " " + part.raw).includes(clean(query.trim()));
}
