import { lumenHref, lumenRoutes, type RouteId } from "./lumenRoutes";

/**
 * Onde olhar em cada etapa da fisiologia, pelo nome da estrutura na lista do sistema.
 * Só aparece o que o perfil mostrado tem.
 * Etapa vazia acontece em algo que o corpo 3D não mostra (capilares, músculo e gordura): nada recebe destaque.
 */
export const stepFocus: Record<string, [string[], string[], string[], string[]]> = {
  gut: [["Língua", "Faringe", "Esôfago"], ["Estômago"], ["Duodeno", "Jejuno", "Íleo"], ["Ceco", "Cólon", "Reto"]],
  heart: [
    ["Átrio direito", "Átrio esquerdo", "Ventrículo direito", "Ventrículo esquerdo"],
    ["Ventrículo direito", "Ventrículo esquerdo", "Folhetos valvares"],
    ["Ventrículo direito", "Ventrículo esquerdo", "Tronco pulmonar", "Aorta"],
    ["Ventrículo direito", "Ventrículo esquerdo", "Folhetos valvares"],
  ],
  lung: [
    ["Diafragma", "Pulmão direito", "Pulmão esquerdo"],
    ["Cavidade nasal", "Faringe", "Laringe", "Traqueia", "Brônquios"],
    ["Diafragma", "Pulmão direito", "Pulmão esquerdo"],
    ["Pulmão direito", "Pulmão esquerdo"],
  ],
  kidney: [["Córtex renal"], ["Córtex renal"], ["Pirâmides renais"], ["Papilas renais", "Cálices menores", "Cálices maiores", "Pelves renais"]],
  nerve: [["Córtex motor"], ["Córtex motor", "Trato corticoespinal", "Bulbo"], ["Medula espinal", "Plexo braquial", "Nervo mediano", "Nervo ciático"], ["Nervo mediano", "Nervo ciático"]],
  vision: [["Córnea"], ["Pupila", "Íris"], ["Cristalino"], ["Retina", "Nervo óptico"]],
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

/** O mesmo sistema visto por dentro, quando existe um caminho. */
export function insideOf(key: string, female: boolean): { label: string; href: string } | null {
  const route = ({ gut: "digestao", lung: "via-aerea", heart: "sangue", kidney: female ? "urina-feminina" : "urina", liver: "vias-biliares" } as Record<string, RouteId>)[key];
  return route ? { label: lumenRoutes[route].short, href: lumenHref(route) } : null;
}

/** Folga para a etapa não errar por arredondamento. */
const tiny = 1e-6;
export const phaseOf = (t: number) => Math.min(3, Math.floor(t * 4 + tiny));
/** Momento de cada etapa em que a cena mostra melhor o que o texto explica. */
export const holdAt = (step: number) => (step + 0.65) / 4;
