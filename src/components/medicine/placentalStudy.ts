import type { BodyProgram } from "./bodySystems";

export const placenta: BodyProgram = {
  key: "placenta",
  title: "Placenta no fim da gravidez",
  layer: "organs",
  phys: "Do bebê à placenta e de volta",
  emb: "",
  growth: [],
  chapter: "",
  origin: "https://www.ncbi.nlm.nih.gov/books/NBK53254/",
  dial: "Força do brilho",
  parts: [
    {
      name: "Artérias umbilicais",
      pattern: "umbilical_artery",
      info: "São os dois vasos azuis do cordão. Levam do bebê até a placenta o sangue com pouco oxigênio.",
    },
    {
      name: "Vasos da placenta",
      pattern: "placenta_vessels",
      info: "São os vasos do bebê que se espalham pela placenta. O modelo mostra juntos os que vão e os que voltam.",
    },
    {
      name: "Placa coriônica",
      pattern: "chorionic_plate",
      info: "É o lado da placenta virado para o bebê, onde o cordão se prende.",
    },
    {
      name: "Placa basal",
      pattern: "basal_plate",
      info: "É o lado da placenta virado para o útero. Por aqui chega e sai o sangue da mãe.",
    },
    {
      name: "Veia umbilical",
      pattern: "umbilical_vein",
      info: "É o vaso vermelho do cordão. Leva ao bebê o sangue com muito oxigênio. É veia porque vai em direção ao coração dele.",
    },
    {
      name: "Cordão umbilical",
      pattern: "umbilical_cord",
      info: "Liga o bebê à placenta. Aqui a capa aparece transparente, para você ver os três vasos.",
    },
    {
      name: "Âmnio",
      pattern: "amnion",
      info: "É a membrana fina que cobre o lado do bebê e forma a bolsa de água.",
    },
  ],
  cycle: [
    {
      name: "Do bebê à placenta",
      info: "O coração do bebê manda sangue com pouco oxigênio pelas duas artérias do cordão.",
    },
    {
      name: "Vasos cada vez mais finos",
      info: "Na placenta, os vasos se dividem até virarem capilares, dentro de dobrinhas chamadas vilosidades. Eles são finos demais para aparecer aqui.",
    },
    {
      name: "As trocas",
      info: "O sangue da mãe banha as vilosidades. O oxigênio e os nutrientes passam para o bebê, e o gás carbônico passa para a mãe. Os dois sangues normalmente não se misturam.",
    },
    {
      name: "De volta ao bebê",
      info: "O sangue, agora com oxigênio, se junta e volta ao bebê pela veia do cordão.",
    },
  ],
  question: "Se a veia do cordão for apertada, o que piora primeiro?",
  right: "A volta do sangue da placenta para o bebê",
  wrong: "A chegada do sangue da mãe à placenta",
  why: "A veia do cordão faz parte do circuito do bebê. O sangue da mãe chega por outro caminho, pelas artérias do útero.",
};
