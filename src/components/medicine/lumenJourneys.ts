import type { RouteId } from "./lumenRoutes";
import { airwayIds } from "./lumenAirway";

/**
 * Viagens completas: trajetos por dentro encadeados de ponta a ponta (o alimento da boca ao ânus,
 * a água de um gole até a urina, o ar na ida e na volta, o sangue pelos pulmões).
 * Cada etapa é um trajeto; `reverse` percorre o trajeto do fim para o começo.
 * Na tela é um caminho só: ao fim de uma etapa a câmera passa sozinha para a próxima, e o que acontece
 * no caminho aparece como legenda, com a fonte.
 */
export type JourneyId = "alimento" | "agua" | "ar" | "sangue";
export type JourneyNote = { text: string; sourceId: string };
export type JourneyLeg = {
  route: RouteId;
  /** Outros caminhos para a mesma etapa: uretra masculina ou feminina, nariz ou boca, brônquio direito ou esquerdo. */
  variants?: RouteId[];
  /** Trecho onde a etapa começa ("regiao" ou "regiao:fração"). */
  from?: string;
  reverse?: boolean;
  /** O que acontece no caminho até a próxima etapa, ou o fim da viagem. */
  then: JourneyNote[];
};
export type Journey = { id: JourneyId; title: string; short: string; legs: JourneyLeg[] };

export const journeys: Record<JourneyId, Journey> = {
  alimento: {
    id: "alimento",
    title: "Viagem do alimento · da boca ao ânus",
    short: "Viagem do alimento",
    legs: [
      {
        route: "boca-faringe",
        then: [{ text: "O bolo passa pelo esfíncter esofágico superior e desce pelo esôfago em ondas de peristaltismo.", sourceId: "openstaxEsophagus" }],
      },
      {
        route: "esofago-estomago",
        from: "esofago",
        then: [{ text: "No estômago o alimento vira quimo e sai aos poucos pelo piloro para o duodeno. O estômago esvazia em 2 a 4 horas.", sourceId: "openstaxStomach" }],
      },
      {
        route: "intestino-delgado",
        then: [
          {
            text: "No intestino delgado acontece praticamente toda a absorção. Açúcares e aminoácidos entram no sangue pelos capilares das vilosidades; as gorduras vão pelos vasos linfáticos. O que sobra passa pela válvula ileocecal.",
            sourceId: "openstaxIntestines",
          },
        ],
      },
      {
        route: "intestino-grosso",
        from: "ceco:0.6",
        then: [
          {
            text: "O intestino grosso absorve a água que restou. Os resíduos ficam nele de 12 a 24 horas: de cerca de 500 mL que entram por dia, uns 150 mL saem como fezes.",
            sourceId: "openstaxIntestines",
          },
        ],
      },
    ],
  },
  agua: {
    id: "agua",
    title: "Viagem da água · de um gole até a urina",
    short: "Viagem da água",
    legs: [
      { route: "boca-faringe", then: [{ text: "Engolida, a água desce pelo esôfago até o estômago.", sourceId: "openstaxEsophagus" }] },
      { route: "esofago-estomago", from: "esofago", then: [{ text: "Do estômago a água segue pelo piloro para o intestino delgado.", sourceId: "openstaxStomach" }] },
      {
        route: "intestino-delgado",
        then: [
          { text: "O intestino delgado absorve cerca de 90% da água ingerida, por osmose. Pela veia porta ela passa pelo fígado e o sangue a leva até os rins.", sourceId: "openstaxIntestines" },
          { text: "Os glomérulos filtram cerca de 200 litros por dia, e menos de 2 litros viram urina. A urina pronta sai pela papila renal.", sourceId: "openstaxUrine" },
        ],
      },
      {
        route: "rim",
        reverse: true,
        then: [{ text: "Dos cálices a urina passa à pelve renal e desce pelo ureter, de cerca de 30 cm, até a bexiga.", sourceId: "openstaxUrineTransport" }],
      },
      {
        route: "ureter",
        then: [
          {
            text: "A bexiga guarda a urina. A vontade de urinar aparece por volta de 150 mL. Na micção o músculo detrusor contrai, o esfíncter interno relaxa por reflexo e o externo, voluntário, também relaxa.",
            sourceId: "openstaxUrineTransport",
          },
        ],
      },
      {
        route: "uretra-masculina",
        variants: ["uretra-feminina"],
        reverse: true,
        then: [{ text: "Fim da viagem. Por dia saem de 1 a 2 litros de urina.", sourceId: "openstaxUrine" }],
      },
    ],
  },
  ar: {
    id: "ar",
    title: "Viagem do ar · ida e volta",
    short: "Viagem do ar",
    legs: [
      {
        route: "via-aerea",
        variants: airwayIds,
        then: [{ text: "Os brônquios continuam se dividindo até os bronquíolos e os alvéolos.", sourceId: "openstaxRespiratoryAnatomy" }],
      },
      {
        route: "alveolos",
        then: [
          { text: "Nos alvéolos o oxigênio passa para o sangue dos capilares em volta deles, e o gás carbônico sai do sangue.", sourceId: "openstaxCirculatoryPathways" },
          {
            text: "Agora a expiração. Em repouso ela é passiva: o diafragma e os intercostais relaxam e a retração elástica do pulmão empurra o ar para fora. Numa respiração tranquila entram e saem cerca de 500 mL.",
            sourceId: "openstaxBreathing",
          },
        ],
      },
      {
        route: "alveolos",
        reverse: true,
        then: [{ text: "O ar volta pelos bronquíolos até os brônquios e daí sobe pela traqueia.", sourceId: "openstaxRespiratoryAnatomy" }],
      },
      {
        route: "via-aerea",
        variants: airwayIds,
        reverse: true,
        then: [{ text: "Fim da viagem: o ar saiu, e a próxima inspiração começa tudo de novo.", sourceId: "openstaxBreathing" }],
      },
    ],
  },
  sangue: {
    id: "sangue",
    title: "Viagem do sangue · pelos pulmões",
    short: "Viagem do sangue",
    legs: [
      {
        route: "coracao-direito",
        then: [
          {
            text: "As artérias pulmonares se ramificam até os capilares que envolvem os alvéolos. O sangue não entra no alvéolo: troca gases através da parede, recebendo oxigênio e liberando gás carbônico. Depois volta pelas quatro veias pulmonares, duas de cada lado, ao átrio esquerdo.",
            sourceId: "openstaxCirculatoryPathways",
          },
        ],
      },
      { route: "coracao-esquerdo", then: [{ text: "Fim da viagem: a aorta leva o sangue oxigenado para o corpo todo.", sourceId: "openstaxCirculatoryPathways" }] },
    ],
  },
};

export const journeyIds = Object.keys(journeys) as JourneyId[];
export const isJourneyId = (value: string | null | undefined): value is JourneyId => !!value && value in journeys;
/** Endereço de uma etapa. `via` guarda o caminho escolhido (boca, brônquio esquerdo) e vale para as etapas que o têm. */
export const journeyHref = (id: JourneyId, leg = 0, via?: string | null) => `/medicina/anatomia/3d?viagem=${id}&etapa=${leg + 1}${via ? `&via=${via}` : ""}`;
export const legRoute = (leg: JourneyLeg, via?: string | null): RouteId => leg.variants?.find((r) => r === via) ?? leg.route;
