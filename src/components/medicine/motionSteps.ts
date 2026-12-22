import { journeyHref } from "./lumenJourneys";
import { lumenHref } from "./lumenRoutes";

/**
 * Onde olhar em cada etapa da fisiologia, pelo nome da estrutura na lista do sistema.
 * Só aparece o que o perfil mostrado tem.
 * Etapa vazia acontece em algo que o corpo 3D não mostra (capilares, músculo e gordura): nada recebe destaque.
 */
export const stepFocus: Record<string, [string[], string[], string[], string[]]> = {
  gut: [["Esôfago"], ["Esôfago"], ["Esôfago", "Estômago"], ["Estômago", "Duodeno", "Jejuno", "Íleo", "Cólon"]],
  heart: [
    ["Átrio direito", "Átrio esquerdo", "Ventrículo direito", "Ventrículo esquerdo"],
    ["Ventrículo direito", "Ventrículo esquerdo", "Folhetos valvares"],
    ["Ventrículo direito", "Ventrículo esquerdo", "Tronco pulmonar", "Aorta"],
    ["Ventrículo direito", "Ventrículo esquerdo", "Folhetos valvares"],
  ],
  lung: [
    ["Pulmão direito", "Pulmão esquerdo"],
    ["Cavidade nasal", "Laringe", "Traqueia", "Brônquios"],
    ["Pulmão direito", "Pulmão esquerdo"],
    ["Pulmão direito", "Pulmão esquerdo"],
  ],
  kidney: [["Córtex renal"], ["Córtex renal"], ["Pirâmides renais"], ["Papilas renais", "Cálices menores", "Cálices maiores", "Pelves renais"]],
  nerve: [["Córtex motor"], ["Córtex motor"], ["Medula espinal", "Nervo mediano", "Nervo ciático"], ["Nervo mediano", "Nervo ciático"]],
  vision: [["Córnea"], ["Íris"], ["Cristalino"], ["Retina", "Nervo óptico"]],
  endo: [[], ["Pâncreas"], ["Pâncreas"], []],
  lymph: [[], [], ["Linfonodos poplíteos"], []],
  muscle: [["Bíceps braquial"], ["Bíceps braquial"], ["Bíceps braquial"], ["Bíceps braquial"]],
  bone: [["Fêmur"], ["Fêmur"], ["Fêmur"], ["Fêmur"]],
  // O corpo feminino traz a pele numa peça só.
  skin: [[], ["Testa", "Polpas digitais", "Planta dos dedos", "Superfície corporal"], ["Testa", "Polpas digitais", "Planta dos dedos", "Superfície corporal"], ["Testa", "Tórax", "Superfície corporal"]],
  repro: [["Testículo"], ["Epidídimo"], ["Ducto deferente", "Ducto ejaculatório"], ["Glândulas seminais", "Próstata", "Ducto ejaculatório"]],
  liver: [["Fígado"], ["Fígado", "Ducto biliar"], ["Vesícula biliar"], ["Vesícula biliar", "Ducto biliar", "Duodeno"]],
  ovary: [
    ["Ovário esquerdo", "Ovário direito"],
    ["Ovário esquerdo", "Ovário direito"],
    ["Ovário esquerdo", "Ovário direito", "Fímbrias"],
    ["Ovário esquerdo", "Ovário direito", "Corpo uterino"],
  ],
  placenta: [["Artérias umbilicais"], ["Placa coriônica", "Vasos da placenta"], ["Placa basal", "Vasos da placenta"], ["Veia umbilical"]],
};

/** Ritmo de verdade, para comparar com a animação em câmera lenta (OpenStax A&P 2e, 19.3 e 22.3). */
export const realPace: Record<string, string> = {
  heart: "Em repouso, um ciclo cardíaco dura cerca de 0,8 segundo. Aqui ele está em câmera lenta.",
  lung: "Em repouso, um adulto respira de 12 a 18 vezes por minuto. Aqui a respiração está em câmera lenta.",
};

/** O mesmo sistema visto pela luz dos órgãos, quando existe um trajeto. */
export function insideOf(key: string, female: boolean): { label: string; href: string } | null {
  if (key === "gut") return { label: "Viagem do alimento", href: journeyHref("alimento") };
  if (key === "lung") return { label: "Viagem do ar", href: journeyHref("ar") };
  if (key === "heart") return { label: "Viagem do sangue", href: journeyHref("sangue") };
  if (key === "kidney") return { label: "Viagem da água", href: journeyHref("agua", 0, female ? "uretra-feminina" : undefined) };
  if (key === "liver") return { label: "Vias biliares", href: lumenHref("vias-biliares") };
  return null;
}

/** Folga para o ponto de parada não escapar por arredondamento. */
const tiny = 1e-6;
export const phaseOf = (t: number) => Math.min(3, Math.floor(t * 4 + tiny));
/** Momento de cada etapa em que a cena mostra melhor o que o texto explica. */
export const holdAt = (step: number) => (step + 0.65) / 4;
const passed = (t: number) => Math.floor(t * 4 - 0.65 + tiny);
/** Quanto falta até a próxima parada; depois da última etapa não há parada até a volta recomeçar. */
export function untilHold(t: number) {
  const next = passed(t) + 1;
  return next > 3 ? Infinity : holdAt(next) - t;
}
/** Avança o relógio. Com paradas, ele segura no ponto da explicação de cada etapa. */
export function advance(t: number, by: number, stops: boolean) {
  if (stops && by > 0 && by >= untilHold(t)) return { t: holdAt(passed(t) + 1), held: true };
  const next = t + by;
  return { t: next >= 1 ? next % 1 : next, held: false };
}
