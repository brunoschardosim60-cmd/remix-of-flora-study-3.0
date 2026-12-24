import { repairAnatomyName } from "./anatomyNameRepair";
import type { Finish } from "./labTissue";

type Vessel = "artery" | "vein";
type CardiacPart = { name: string; vessel?: Vessel; color: string; finish: Finish; note: string };
export const cardiacFilters = [
  ["all", "Coração inteiro"], ["vessels", "Só vasos"], ["artery", "Artérias"], ["vein", "Veias"], ["coronary", "Rede coronária"],
] as const;
export type CardiacFilter = typeof cardiacFilters[number][0];
export const cardiacLegend = "O vermelho indica mais oxigênio e o azul, menos. Por isso, as veias pulmonares aparecem em vermelho.";

const parts = new Map<string, CardiacPart>();
function vesselGroup(vessel: Vessel, oxygenated: boolean, note: string, names: Record<string,string>) {
  for (const [raw, name] of Object.entries(names)) {
    parts.set(raw, { name, vessel, color: oxygenated ? "#e53832" : "#326bca", finish: "vessel", note });
  }
}
vesselGroup("artery", true, "Leva o sangue do ventrículo esquerdo para o corpo todo.", {
  "Ascending aorta": "Aorta ascendente", "Aortic arch": "Arco da aorta",
});
vesselGroup("artery", false, "Leva o sangue do ventrículo direito para os pulmões, para buscar oxigênio.", {
  "Pulmonary trunk": "Tronco pulmonar",
  "Bifurcation of pulmonary trunk": "Bifurcação do tronco pulmonar",
  "Left pulmonary artery": "Artéria pulmonar esquerda",
  "Right pulmonary artery": "Artéria pulmonar direita",
});
vesselGroup("vein", true, "Traz do pulmão para o átrio esquerdo o sangue cheio de oxigênio.", {
  "Left superior pulmonary vein": "Veia pulmonar superior esquerda",
  "Left inferior pulmonary vein": "Veia pulmonar inferior esquerda",
  "Right superior pulmonary vein": "Veia pulmonar superior direita",
  "Right inferior pulmonary vein": "Veia pulmonar inferior direita",
});
vesselGroup("vein", false, "Traz de volta ao átrio direito o sangue que passou pelo corpo.", {
  "Superior vena cava": "Veia cava superior",
  "Inferior vena cava (thoracic part)": "Veia cava inferior · porção torácica",
});
vesselGroup("artery", true, "Faz parte das coronárias, que levam oxigênio ao próprio músculo do coração.", {
  "Right coronary artery": "Artéria coronária direita",
  "Left coronary artery": "Artéria coronária esquerda",
  "Circumflex artery of heart": "Ramo circunflexo",
  "Anterior interventricular artery": "Ramo interventricular anterior",
  "Right inferolateral branch of right coronary artery": "Ramo posterolateral da coronária direita",
  "Septal branches of anterior interventricular artery": "Ramos septais do interventricular anterior",
  "Branches of right coronary artery": "Ramos da coronária direita",
  "Posterior interventricular artery": "Ramo interventricular posterior",
});
vesselGroup("vein", false, "Recolhe o sangue do músculo do coração e o leva ao seio coronário, na parte de trás do coração.", {
  "Great cardiac vein": "Veia cardíaca magna",
  "Middle cardiac vein": "Veia cardíaca média",
  "Inferior vein of left ventricle (//Posterior '')": "Veia posterior do ventrículo esquerdo",
  "Inferior vein of left ventricle": "Veia inferior do ventrículo esquerdo",
  "Small cardiac vein": "Veia cardíaca parva",
});
vesselGroup("vein", false, "Recolhe o sangue da parede da frente do ventrículo direito e entra direto no átrio direito.", {
  "Anterior cardiac veins": "Veias cardíacas anteriores",
});
vesselGroup("vein", false, "Junta a maior parte do sangue que alimentou o músculo do coração e o despeja no átrio direito.", {
  "Coronary sinus": "Seio coronário",
});
for (const [raw, name] of Object.entries({
  "Right atrium": "Átrio direito", "Left atrium": "Átrio esquerdo",
  "Right ventricle": "Ventrículo direito", "Left ventricle": "Ventrículo esquerdo",
  "Inferior papillary muscle of right ventricle": "Músculo papilar inferior do ventrículo direito",
  "Anterior papillary muscle of right ventricle": "Músculo papilar anterior do ventrículo direito",
  "Septal papillary muscle of right ventricle": "Músculo papilar septal do ventrículo direito",
  "Inferior papillary muscle of left ventricle": "Músculo papilar inferior do ventrículo esquerdo",
  "Inferior leaflet of right atrioventricular valve": "Cúspide inferior da tricúspide",
  "Septal leaflet of right atrioventricular valve": "Cúspide septal da tricúspide",
  "Posterior leaflet of left atrioventricular valve": "Cúspide posterior da mitral",
  "Left coronary leaflet": "Cúspide coronária esquerda da valva aórtica",
  "Non-coronary leaflet": "Cúspide não coronária da valva aórtica",
  "Right coronary leaflet": "Cúspide coronária direita da valva aórtica",
  "Anterior semilunar leaflet of pulmonary valve": "Cúspide anterior da valva pulmonar",
  "Left semilunar leaflet of pulmonary valve": "Cúspide esquerda da valva pulmonar",
  "Right semilunar leaflet of pulmonary valve": "Cúspide direita da valva pulmonar",
})) {
  const valve = raw.includes("leaflet");
  parts.set(raw, { name, color: valve ? "#ead0a3" : "#943d36", finish: valve ? "valve" : "muscle", note: "" });
}

export function cardiacPart(raw: string) {
  return parts.get(repairAnatomyName(raw));
}

export function showCardiacPart(raw: string, filter: CardiacFilter) {
  if (filter === "all") return true;
  const type = cardiacPart(raw)?.vessel;
  if (filter === "coronary") return !!type && !/pulmonary|vena cava|aorta|aortic arch/i.test(raw);
  return filter === "vessels" ? !!type : type === filter;
}
