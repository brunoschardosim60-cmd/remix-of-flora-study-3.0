import type { MedicalQuestion } from "@/lib/medicineData";
type Decision = [prompt: string, answer: number, ...choices: [string, string][]];
export type DiagnosticCase = {
  id: string;
  system: string;
  test: string;
  story: string;
  exam: string;
  result: string;
  concept: string;
  limit: string;
  source: string;
  support?: string;
  decisions: [Decision, Decision, Decision];
};
const med = "https://medlineplus.gov/lab-tests/";
export const casesByExam: DiagnosticCase[] = [
  {
    id: "ferro",
    system: "Hematologia",
    test: "Hemograma e ferritina",
    story: "Lia, 34 anos, refere cansaço ao subir escadas e menstruações mais intensas há seis meses.",
    exam: "Palidez conjuntival. A paciente relata que os sintomas pioraram gradualmente.",
    result: "Hemoglobina 9,6 g/dL (12–16) · VCM 71 fL (80–100) · Ferritina 7 ng/mL (15–150).",
    concept:
      "A hemoglobina transporta oxigênio. O VCM indica o tamanho médio das hemácias e a ferritina ajuda a avaliar a reserva de ferro.",
    limit: "A microcitose tem outras causas. A ferritina pode aumentar com inflamação.",
    source: med + "ferritin-blood-test/",
    support: med + "complete-blood-count-cbc/",
    decisions: [
      [
        "Qual dado ajuda a investigar a perda relatada?",
        1,
        ["Cor da conjuntiva ao longo do dia", "A palidez é uma pista inespecífica e não quantifica uma perda."],
        [
          "Duração, frequência e volume do fluxo",
          "Caracterizar a mudança do fluxo ajuda a dimensionar uma possível perda crônica.",
        ],
        ["Número de lances de escada", "Mede o impacto funcional, sem esclarecer a perda."],
      ],
      [
        "Como integrar as três medidas?",
        2,
        ["Macrocitose com estoque baixo", "Na macrocitose, o VCM estaria elevado."],
        ["Microcitose sem anemia", "A hemoglobina está abaixo do intervalo do laudo."],
        [
          "Anemia microcítica com reserva baixa",
          "Hemoglobina e VCM baixos indicam anemia microcítica. A ferritina baixa favorece deficiência de ferro.",
        ],
      ],
      [
        "Se só o VCM estivesse baixo, o que mudaria?",
        0,
        [
          "Seria necessário investigar a causa da microcitose",
          "O tamanho celular isolado não demonstra deficiência de ferro nem anemia.",
        ],
        ["A deficiência de ferro estaria comprovada", "O VCM não mede reservas de ferro."],
        [
          "A perda menstrual estaria confirmada como causa",
          "Uma característica da hemácia não localiza a origem da perda.",
        ],
      ],
    ],
  },
  {
    id: "fluxo",
    system: "Respiratório",
    test: "Espirometria",
    story: "Rui, 43 anos, tem tosse e episódios de chiado há meses. Os sintomas variam durante o dia.",
    exam: "Sibilos expiratórios em ambos os campos. Manobras de espirometria aceitáveis e repetíveis.",
    result: "VEF₁ 1,8 L · CVF 3,0 L · Limite inferior da relação VEF₁/CVF para este paciente 0,72.",
    concept:
      "O VEF₁ mede o volume expirado no primeiro segundo. A CVF mede o volume total expirado na manobra forçada.",
    limit:
      "A relação reduzida indica obstrução ao fluxo. A confirmação de restrição exige avaliar a capacidade pulmonar total.",
    source:
      "https://www.msdmanuals.com/professional/pulmonary-disorders/tests-of-pulmonary-function-pft/airflow-lung-volumes-and-flow-volume-loop",
    support: "https://medlineplus.gov/ency/article/003853.htm",
    decisions: [
      [
        "Qual pergunta esclarece a variabilidade?",
        2,
        ["Qual foi o maior volume expirado?", "Volume isolado não descreve o padrão temporal dos sintomas."],
        ["O chiado é sempre bilateral?", "A distribuição espacial não esclarece quando ocorre."],
        [
          "Em quais horários ou exposições aparece o chiado?",
          "Cruzar horários, exposições e intervalos sem sintomas ajuda a identificar um padrão.",
        ],
      ],
      [
        "Qual é a relação e como interpretá-la?",
        1,
        ["1,67, acima do limite", "Essa conta inverte o numerador e o denominador."],
        [
          "0,60, compatível com obstrução",
          "Dividir 1,8 por 3,0 resulta em 0,60, abaixo do limite individual de 0,72.",
        ],
        ["0,60, confirma restrição", "A relação baixa aponta para limitação ao fluxo expiratório."],
      ],
      [
        "Se a CVF fosse baixa com relação preservada, como testar a hipótese de restrição?",
        0,
        [
          "Avaliar a capacidade pulmonar total",
          "A capacidade pulmonar total abaixo do limite inferior confirma o padrão restritivo.",
        ],
        ["Usar apenas a CVF", "A CVF pode diminuir por outras razões, inclusive esforço insuficiente."],
        ["Contar sibilos na expiração", "A ausculta não mede os volumes pulmonares."],
      ],
    ],
  },
  {
    id: "bnp",
    system: "Cardiovascular",
    test: "Peptídeo natriurético BNP",
    story:
      "Rosa, 69 anos, relata falta de ar aos esforços e tornozelos inchados. Passou a dormir com três travesseiros.",
    exam: "Edema bilateral com depressão à pressão e crepitações nas bases pulmonares.",
    result: "BNP acima da referência do laboratório · Função renal reduzida em exames prévios.",
    concept:
      "O coração libera mais peptídeos natriuréticos quando aumenta a tensão nas paredes das câmaras. O resultado ajuda a investigar dispneia.",
    limit: "Idade e função renal influenciam o resultado. O BNP isolado não define a fração de ejeção.",
    source: med + "natriuretic-peptide-tests-bnp-nt-probnp/",
    decisions: [
      [
        "Qual pergunta caracteriza ortopneia?",
        0,
        [
          "Falta ar ao deitar e melhora ao sentar?",
          "A relação com o decúbito e o alívio ao elevar o tronco caracteriza ortopneia.",
        ],
        ["Quantos degraus consegue subir?", "Avalia dispneia aos esforços, sem testar a relação com a posição."],
        ["O edema melhora de manhã?", "Caracteriza o edema e sua variação diária."],
      ],
      [
        "Como interpretar o BNP no contexto apresentado?",
        2,
        ["Demonstra fração de ejeção reduzida", "O BNP não mede a fração de ejeção."],
        ["A alteração renal exclui causa cardíaca", "As duas condições podem coexistir."],
        [
          "Reforça a hipótese de sobrecarga cardíaca",
          "Dispneia, edema e BNP elevado justificam investigar insuficiência cardíaca. A função renal reduzida também pode elevar o marcador.",
        ],
      ],
      [
        "Qual dado ajudaria a caracterizar a função de bombeamento?",
        1,
        ["Número de travesseiros", "A intensidade do sintoma não quantifica o volume ejetado."],
        [
          "Ecocardiograma com fração de ejeção",
          "O ecocardiograma permite avaliar a estrutura e estimar a fração de ejeção.",
        ],
        [
          "Uma segunda medida isolada de BNP",
          "A tendência pode informar a evolução, mas não mede volumes ventriculares.",
        ],
      ],
    ],
  },
  {
    id: "rim",
    system: "Urinário",
    test: "Creatinina sérica",
    story: "Paulo, 48 anos, relata redução da urina após dois dias de diarreia e pouca ingestão de líquidos.",
    exam: "Mucosa oral seca. Relata que as roupas ficaram mais largas nesta semana.",
    result: "Creatinina atual 1,6 mg/dL (0,7–1,3) · Há um mês 0,9 mg/dL.",
    concept:
      "A creatinina vem do metabolismo muscular e é eliminada pelos rins. Sua concentração depende da produção e da filtração.",
    limit:
      "Massa muscular, alimentação e exercício intenso interferem na leitura. Uma medida alta não estabelece cronicidade.",
    source: med + "creatinine-test/",
    decisions: [
      [
        "Qual informação ajuda a reconstruir a mudança urinária?",
        2,
        ["Somente a cor da última urina", "A cor varia com a concentração e não informa o volume total."],
        ["Número habitual de refeições", "Não quantifica perdas recentes nem a diurese."],
        [
          "Volume de urina, ingestão e perdas ao longo do tempo",
          "Uma linha do tempo permite relacionar a redução da diurese às perdas digestivas.",
        ],
      ],
      [
        "Qual síntese preserva a incerteza clínica?",
        0,
        [
          "Elevação recente possivelmente relacionada à perda de líquidos",
          "A tendência em relação ao basal e as perdas sugerem redução de filtração associada à desidratação. O mecanismo ainda precisa ser avaliado.",
        ],
        ["Doença renal crônica estabelecida", "O intervalo descrito não demonstra persistência crônica."],
        ["Obstrução urinária comprovada", "A creatinina não localiza uma obstrução."],
      ],
      [
        "Se a pessoa tivesse massa muscular muito baixa, qual seria a limitação?",
        1,
        ["A produção de creatinina aumentaria", "Menos tecido muscular tende a reduzir a produção."],
        [
          "Um valor aparentemente normal poderia mascarar menor filtração",
          "Com menor produção muscular, a creatinina pode ser baixa mesmo com filtração comprometida.",
        ],
        [
          "O exame mediria diretamente o volume urinário",
          "Concentração sérica e volume urinário são grandezas distintas.",
        ],
      ],
    ],
  },
  {
    id: "tsh",
    system: "Endócrino",
    test: "TSH e T4 livre",
    story: "Bia, 41 anos, sente cansaço, frio e constipação há quatro meses. O peso aumentou lentamente.",
    exam: "Pele seca. A paciente nega uso de hormônio tireoidiano.",
    result: "TSH 12 mUI/L (0,4–4,0) · T4 livre 0,6 ng/dL (0,8–1,8).",
    concept:
      "O TSH hipofisário estimula a tireoide. Os hormônios tireoidianos exercem retroalimentação negativa sobre a hipófise.",
    limit:
      "O perfil hormonal orienta a investigação funcional. Para investigar uma causa autoimune podem ser úteis anticorpos tireoidianos.",
    source: "https://www.niddk.nih.gov/health-information/diagnostic-tests/thyroid",
    decisions: [
      [
        "Como interpretar os sintomas em conjunto?",
        1,
        ["Comprovam tireoidite autoimune", "Os sintomas não identificam a causa."],
        [
          "Sugerem investigar a função tireoidiana",
          "Frio, constipação e fadiga podem acompanhar hipotireoidismo, mas também têm outras causas.",
        ],
        ["A ausência de dor exclui disfunção", "Alterações hormonais podem ocorrer sem dor cervical."],
      ],
      [
        "Qual mecanismo explica os valores?",
        2,
        ["Excesso de T4 suprime o TSH", "O T4 livre está reduzido e o TSH aumentado."],
        ["Falta de estímulo hipofisário", "O TSH está aumentado, indicando maior estímulo."],
        [
          "Menor produção tireoidiana reduz a inibição da hipófise",
          "T4 livre baixo e TSH alto são compatíveis com hipotireoidismo primário.",
        ],
      ],
      [
        "Se o T4 livre estivesse normal e o TSH continuasse elevado, o que mudaria?",
        0,
        [
          "Seria um padrão subclínico a confirmar",
          "A elevação persistente do TSH com T4 livre normal pode indicar hipotireoidismo subclínico.",
        ],
        ["O TSH elevado deixaria de ter relevância", "Os dois hormônios precisam ser interpretados em conjunto."],
        ["Demonstraria excesso de T4", "O valor alternativo está no intervalo do laboratório."],
      ],
    ],
  },
  {
    id: "bile",
    system: "Digestório",
    test: "Bilirrubina total e frações",
    story: "José, 52 anos, percebe olhos amarelados, urina escura e fezes mais claras há quatro dias.",
    exam: "Escleras ictéricas à luz natural. Há prurido recente.",
    result: "Bilirrubina total 5,0 mg/dL (0,2–1,2) · Direta 4,1 mg/dL (até 0,3).",
    concept:
      "A degradação do heme gera bilirrubina. O fígado a conjuga e a elimina na bile. O exame fracionado ajuda a localizar alterações nesse trajeto.",
    limit:
      "O predomínio direto pode ocorrer em alterações hepáticas ou biliares. O laudo isolado não identifica a causa anatômica.",
    source: med + "bilirubin-blood-test/",
    decisions: [
      [
        "Qual dado reforça a hipótese de alteração no fluxo de bile?",
        0,
        [
          "Fezes mais claras junto com urina escura",
          "Menos pigmentos biliares no intestino pode clarear as fezes. A bilirrubina conjugada pode escurecer a urina.",
        ],
        ["A idade isolada", "A idade influencia o contexto, mas não caracteriza o fluxo biliar."],
        ["Prurido isolado", "O prurido tem diversas causas e precisa ser contextualizado."],
      ],
      [
        "Qual fração predomina e quanto vale a indireta estimada?",
        1,
        ["Indireta, 4,1 mg/dL", "4,1 é o valor medido da fração direta."],
        [
          "Direta, com indireta de 0,9 mg/dL",
          "Subtraindo a direta da total, obtêm-se 0,9 mg/dL de indireta. A direta corresponde a 82% do total.",
        ],
        [
          "Direta, com indireta de 9,1 mg/dL",
          "A direta já faz parte da total. Somá-las conta a mesma fração duas vezes.",
        ],
      ],
      [
        "O laudo permite afirmar que existe um cálculo no ducto biliar?",
        2,
        ["Sim, pela intensidade da icterícia", "A intensidade não mostra a localização de uma lesão."],
        ["Sim, porque a direta predomina", "O padrão também pode ocorrer em doença hepática."],
        [
          "Ainda é preciso distinguir causas hepáticas e biliares",
          "Outros exames de função e lesão hepática e a avaliação por imagem ajudam a esclarecer a causa.",
        ],
      ],
    ],
  },
];
export const examSources = Object.fromEntries(
  casesByExam.map((c) => [
    "laudo-" + c.id,
    {
      title: c.test,
      organization: c.source.includes("niddk")
        ? "NIDDK"
        : c.source.includes("msdmanuals")
          ? "Manual MSD"
          : "MedlinePlus",
      url: c.source,
      reviewedAt: "2026-12-21",
    },
  ]),
);
export const examQuestions: MedicalQuestion[] = casesByExam.flatMap((c) =>
  c.decisions.map(
    ([question, answer, ...options], i): MedicalQuestion => ({
      id: "laudo-" + c.id + "-" + i,
      system: c.system,
      level: i === 0 ? "Ciclo básico" : i === 1 ? "Ciclo clínico" : "Internato",
      type: "Caso clínico",
      prompt: [c.story, i > 0 ? c.exam : "", i > 0 ? c.result : "", question].filter(Boolean).join(" "),
      options: options.map((o) => o[0]),
      answer,
      explanation: options[answer][1] + " " + c.limit,
      sourceId: "laudo-" + c.id,
    }),
  ),
);
