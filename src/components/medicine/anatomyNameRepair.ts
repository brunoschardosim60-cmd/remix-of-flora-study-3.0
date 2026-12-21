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
