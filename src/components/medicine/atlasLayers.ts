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

/** Folhas que cobrem o resto: ficam escondidas até a pessoa pedir. */
export const isCover = (raw: string) => /\bfascia\b|aponeuros|rectus sheath|^pleura$|omentum/i.test(raw);
export const views = {
  // Da cabeça ao quadril: é a primeira vista do corpo, e um rosto cortado na boca parecia defeito.
  Tronco: [0,1.305,.9,.58],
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
export const quizTopics = [
  { id: "bones", label: "Ossos", layer: "skeletal" },
  { id: "muscles", label: "Músculos", layer: "muscular" },
  { id: "organs", label: "Órgãos", layer: "organs" },
  { id: "vessels", label: "Vasos", layer: "vascular" },
] as const;
export type QuizTopic = typeof quizTopics[number]["id"];

export const quizChallenges = [
  { topic:"bones", name:"Osso frontal", pattern:/^frontal bone\b/i, region:"Cabeça", layer:"skeletal" },
  { topic:"bones", name:"Mandíbula", pattern:/^mandible\b/i, region:"Cabeça", layer:"skeletal" },
  { topic:"bones", name:"Clavícula", pattern:/^clavicle\b/i, region:"Tórax", layer:"skeletal" },
  { topic:"bones", name:"Escápula", pattern:/^scapula\b/i, region:"Tórax", layer:"skeletal" },
  { topic:"bones", name:"Úmero", pattern:/^humerus\b/i, region:"Braço", layer:"skeletal" },
  { topic:"bones", name:"Rádio", pattern:/^radius\b/i, region:"Braço", layer:"skeletal" },
  { topic:"bones", name:"Ulna", pattern:/^ulna(?:\.|$)/i, region:"Braço", layer:"skeletal" },
  { topic:"bones", name:"Esterno", pattern:/^body of sternum$/i, region:"Tórax", layer:"skeletal" },
  { topic:"bones", name:"Sacro", pattern:/^sacrum$/i, region:"Pelve", layer:"skeletal" },
  { topic:"bones", name:"Fêmur", pattern:/^femur\b/i, region:"Perna", layer:"skeletal" },
  { topic:"bones", name:"Patela", pattern:/^patella\b/i, region:"Perna", layer:"skeletal" },
  { topic:"bones", name:"Tíbia", pattern:/^tibia\b/i, region:"Perna", layer:"skeletal" },
  { topic:"bones", name:"Fíbula", pattern:/^fibula\b/i, region:"Perna", layer:"skeletal" },
  { topic:"bones", name:"Calcâneo", pattern:/^calcaneus\b/i, region:"Perna", layer:"skeletal" },
  { topic:"muscles", name:"Bíceps braquial", pattern:/biceps brachii/i, region:"Braço", layer:"muscular" },
  { topic:"muscles", name:"Deltoide", pattern:/part of deltoid muscle\b/i, region:"Tórax", layer:"muscular" },
  { topic:"muscles", name:"Peitoral maior", pattern:/pectoralis major/i, region:"Tórax", layer:"muscular" },
  { topic:"muscles", name:"Esternocleidomastoideo", pattern:/^sternocleidomastoid muscle\b/i, region:"Cabeça", layer:"muscular" },
  { topic:"muscles", name:"Masseter", pattern:/^superficial part of masseter\b/i, region:"Cabeça", layer:"muscular" },
  { topic:"muscles", name:"Oblíquo externo do abdome", pattern:/^external abdominal oblique muscle\b/i, region:"Abdome", layer:"muscular" },
  { topic:"muscles", name:"Latíssimo do dorso", pattern:/^latissimus dorsi muscle\b/i, region:"Tronco", layer:"muscular" },
  { topic:"muscles", name:"Sartório", pattern:/^sartorius muscle\b/i, region:"Perna", layer:"muscular" },
  { topic:"muscles", name:"Tibial anterior", pattern:/^tibialis anterior muscle\b/i, region:"Perna", layer:"muscular" },
  { topic:"muscles", name:"Reto abdominal", pattern:/^rectus abdominis muscle\b/i, region:"Abdome", layer:"muscular" },
  { topic:"muscles", name:"Reto femoral", pattern:/^rectus femoris muscle\b/i, region:"Perna", layer:"muscular" },
  { topic:"muscles", name:"Gastrocnêmio", pattern:/head of gastrocnemius\b/i, region:"Perna", layer:"muscular" },
  { topic:"muscles", name:"Tríceps braquial", pattern:/head of triceps brachii\b/i, region:"Braço", layer:"muscular" },
  { topic:"muscles", name:"Trapézio", pattern:/part of trapezius muscle\b/i, region:"Tórax", layer:"muscular" },
  { topic:"muscles", name:"Glúteo máximo", pattern:/^gluteus maximus\b/i, region:"Pelve", layer:"muscular" },
  { topic:"muscles", name:"Sóleo", pattern:/^soleus\b/i, region:"Perna", layer:"muscular" },
  { topic:"organs", name:"Coração", pattern:/^(left|right) (atrium|ventricle)$/i, region:"Tórax", layer:"vascular" },
  { topic:"organs", name:"Pulmão", pattern:/^(superior|middle|inferior) lobe of (left|right) lung$/i, region:"Tórax", layer:"organs" },
  { topic:"organs", name:"Fígado", pattern:/^liver$/i, region:"Abdome", layer:"organs" },
  { topic:"organs", name:"Estômago", pattern:/^stomach$/i, region:"Abdome", layer:"organs" },
  { topic:"organs", name:"Baço", pattern:/^spleen$/i, region:"Abdome", layer:"organs" },
  { topic:"organs", name:"Rim", pattern:/^kidney\.[lr]$/i, region:"Abdome", layer:"organs" },
  { topic:"organs", name:"Bexiga", pattern:/^urinary bladder$/i, region:"Pelve", layer:"organs" },
  { topic:"organs", name:"Pâncreas", pattern:/^pancreas$/i, region:"Abdome", layer:"organs" },
  { topic:"organs", name:"Esôfago", pattern:/^oesophagus$/i, region:"Tórax", layer:"organs" },
  { topic:"organs", name:"Tireoide", pattern:/^thyroid gland\b/i, region:"Cabeça", layer:"organs" },
  { topic:"organs", name:"Vesícula biliar", pattern:/^gallbladder$/i, region:"Abdome", layer:"organs" },
  { topic:"organs", name:"Duodeno", pattern:/^duodenum\b/i, region:"Abdome", layer:"organs" },
  { topic:"vessels", name:"Aorta", pattern:/^(ascending|thoracic|abdominal) aorta$/i, region:"Tronco", layer:"vascular" },
  { topic:"vessels", name:"Tronco pulmonar", pattern:/^pulmonary trunk\b/i, region:"Tórax", layer:"vascular" },
  { topic:"vessels", name:"Veia cefálica", pattern:/^cephalic vein\b/i, region:"Braço", layer:"vascular" },
  { topic:"vessels", name:"Veia basílica", pattern:/^basilic vein\b/i, region:"Braço", layer:"vascular" },
  { topic:"vessels", name:"Veia safena magna", pattern:/^great saphenous vein\b/i, region:"Perna", layer:"vascular" },
  { topic:"vessels", name:"Veia jugular externa", pattern:/^external jugular vein\b/i, region:"Cabeça", layer:"vascular" },
  { topic:"vessels", name:"Artéria facial", pattern:/^facial artery\b/i, region:"Cabeça", layer:"vascular" },
  { topic:"vessels", name:"Artéria temporal superficial", pattern:/^superficial temporal artery\b/i, region:"Cabeça", layer:"vascular" },
  { topic:"vessels", name:"Artéria braquial", pattern:/^brachial artery\b/i, region:"Braço", layer:"vascular" },
  { topic:"vessels", name:"Artéria femoral", pattern:/^femoral artery\b/i, region:"Perna", layer:"vascular" },
  { topic:"vessels", name:"Artéria radial", pattern:/^radial artery\b/i, region:"Braço", layer:"vascular" },
  { topic:"vessels", name:"Veia jugular interna", pattern:/^internal jugular vein\b/i, region:"Cabeça", layer:"vascular" },
] as const;
export const challenges = quizChallenges.filter(challenge=>challenge.topic==="bones");
