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
