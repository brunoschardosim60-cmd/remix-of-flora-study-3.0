/**
 * Três malhas do Z-Anatomy chegaram com o nome corrompido no arquivo ("????????", "?x.l" e "?x.r").
 * Os nomes abaixo foram definidos pela posição de cada malha no próprio modelo:
 * - "????????" é uma árvore de vasos sobre a face anterior do ventrículo direito, encostada na
 *   artéria coronária direita (ramos que irrigam a parede do ventrículo direito; OpenStax A&P 2e, 19.1).
 * - "?x.l" e "?x.r" ficam nas duas faces do septo nasal e unem os ramos septais das artérias
 *   etmoidais anterior e posterior, formando a rede arterial do septo.
 * O arquivo continua igual; só o nome exibido é corrigido.
 */
const repaired: Record<string, string> = {
  "????????": "Branches of right coronary artery",
  "?x.l": "Nasal septal arterial network.l",
  "?x.r": "Nasal septal arterial network.r",
};

export const repairAnatomyName = (raw: string) => repaired[raw] ?? raw;

/** Peças do arquivo que o boneco separa ao abrir, com os nomes das partes na ordem do caminho (ver gutParts.ts). */
export const gutNames: Record<string, string[]> = {
  Jejunum: ["Jejunum", "Ileum"],
  "Ascending colon": ["Caecum", "Ascending colon"],
  "Descending colon": ["Descending colon", "Sigmoid colon"],
  "Sigmoid colon": ["Rectum and anal canal"],
};
/** No arquivo a pelve renal é o alto do ureter: ela vira peça própria (ver renalParts.ts). */
export const pelvisNames: Record<string, string> = { "Ureter.l": "Renal pelvis.l", "Ureter.r": "Renal pelvis.r" };
/** Os nomes com que uma peça do arquivo aparece no boneco. */
export const pieceNames = (raw: string) => gutNames[raw] ?? (pelvisNames[raw] ? [raw, pelvisNames[raw]] : [repairAnatomyName(raw)]);
