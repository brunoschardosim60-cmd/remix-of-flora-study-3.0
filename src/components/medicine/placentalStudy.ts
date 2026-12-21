import type { BodyProgram } from "./bodySystems";

export const placenta: BodyProgram = {
  key: "placenta",
  title: "Placenta a termo",
  layer: "organs",
  phys: "Circulação fetoplacentária",
  emb: "",
  growth: [],
  chapter: "",
  origin: "https://www.ncbi.nlm.nih.gov/books/NBK53254/",
  dial: "Intensidade do destaque",
  parts: [
    {
      name: "Artérias umbilicais",
      pattern: "umbilical_artery",
      info: "Procure os dois vasos azuis no cordão. Eles levam sangue do feto até a placenta. Isole o par e gire o modelo para seguir as curvas.",
    },
    {
      name: "Vasos da placenta",
      pattern: "placenta_vessels",
      info: "A rede fetal ramifica-se na superfície coriônica. O modelo reúne vasos de ida e volta numa única malha.",
    },
    {
      name: "Placa coriônica",
      pattern: "chorionic_plate",
      info: "Face voltada para o feto, onde o cordão se insere. Compare a distribuição dos vasos com a placa basal no lado oposto.",
    },
    {
      name: "Placa basal",
      pattern: "basal_plate",
      info: "Face voltada para o útero. O sangue materno chega ao espaço interviloso por artérias espiraladas e retorna por veias uterinas.",
    },
    {
      name: "Veia umbilical",
      pattern: "umbilical_vein",
      info: "Um vaso vermelho retorna ao feto com sangue mais oxigenado. A classificação como veia depende da direção em relação ao coração.",
    },
    {
      name: "Cordão umbilical",
      pattern: "umbilical_cord",
      info: "O envoltório aparece transparente para expor os vasos. Em Isolar, observe o contorno do trecho de cordão presente na peça.",
    },
    {
      name: "Âmnio",
      pattern: "amnion",
      info: "Membrana que recobre a face fetal. Isole e gire para ver como se estende além do disco placentário.",
    },
  ],
  cycle: [
    {
      name: "Do feto à placenta",
      info: "Parta das duas artérias umbilicais. O sangue fetal chega com menos oxigênio que o sangue que voltará ao feto.",
    },
    {
      name: "Ramificação fetal",
      info: "Siga a rede da placa coriônica até os ramos que irrigam as vilosidades. Os capilares microscópicos não aparecem nesta escala.",
    },
    {
      name: "Trocas nas vilosidades",
      info: "O sangue materno banha as vilosidades. O oxigênio atravessa a barreira até os capilares fetais e o CO₂ faz o caminho inverso. A placa basal orienta a face materna.",
    },
    {
      name: "Retorno ao feto",
      info: "O sangue dos capilares converge para veias e retorna pela veia umbilical. Os dois circuitos normalmente permanecem separados.",
    },
  ],
  question: "Se a veia umbilical for comprimida, qual trajeto fica diretamente prejudicado?",
  right: "Retorno de sangue da placenta ao feto",
  wrong: "Entrada de sangue materno pelas artérias espiraladas",
  why: "A veia umbilical integra o circuito fetal. O fluxo materno chega ao espaço interviloso por outra via.",
};
