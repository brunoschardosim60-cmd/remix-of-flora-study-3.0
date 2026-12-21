import type { MedicalQuestion, MedicalSource, MedicineLevel } from "@/lib/medicineData";

/** Uma alternativa: texto exibido e comentário mostrado depois da resposta. */
type Choice = [text: string, feedback: string];
/**
 * Uma decisão do caso. O nível é atribuído pela dificuldade da tarefa,
 * não pela posição da decisão na sequência.
 */
export type Decision = { prompt: string; answer: number; level: MedicineLevel; options: Choice[] };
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
      {
        prompt: "Qual dado ajuda a investigar a perda relatada?",
        answer: 2,
        level: "Ciclo básico",
        options: [
          ["Cor da conjuntiva em diferentes horários do dia", "A palidez é uma pista inespecífica e não quantifica uma perda."],
          ["Número de lances de escada que consegue subir", "Mede o impacto funcional, sem esclarecer a perda."],
          ["Duração, frequência e volume do fluxo", "Caracterizar a mudança do fluxo ajuda a dimensionar uma possível perda crônica."],
          ["Alimentos consumidos no café da manhã", "A dieta influencia a reserva de ferro, mas não caracteriza a perda relatada."],
        ],
      },
      {
        prompt: "Como integrar as três medidas?",
        answer: 0,
        level: "Ciclo clínico",
        options: [
          [
            "Anemia microcítica com reserva baixa",
            "Hemoglobina e VCM baixos indicam anemia microcítica. A ferritina baixa favorece deficiência de ferro.",
          ],
          ["Anemia macrocítica com estoque de ferro baixo", "Na macrocitose, o VCM estaria acima do intervalo de referência."],
          ["Microcitose sem anemia, com ferritina reduzida", "A hemoglobina está abaixo do intervalo do laudo."],
          ["Anemia normocítica com reserva preservada", "O VCM de 71 fL está abaixo do intervalo e a ferritina de 7 ng/mL está baixa."],
        ],
      },
      {
        prompt: "Se só o VCM estivesse baixo, o que mudaria?",
        answer: 3,
        level: "Ciclo clínico",
        options: [
          ["A deficiência de ferro estaria comprovada", "O VCM não mede reservas de ferro."],
          ["A perda menstrual estaria confirmada como causa", "Uma característica da hemácia não localiza a origem da perda."],
          ["Haveria anemia, mesmo com hemoglobina normal", "A anemia é definida pela hemoglobina, não pelo tamanho das hemácias."],
          [
            "Seria preciso investigar a causa da microcitose",
            "O tamanho celular isolado não demonstra deficiência de ferro nem anemia. Traços talassêmicos, por exemplo, também reduzem o VCM.",
          ],
        ],
      },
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
      {
        prompt: "Qual pergunta esclarece a variabilidade?",
        answer: 1,
        level: "Ciclo básico",
        options: [
          ["Qual foi o maior volume que conseguiu expirar?", "Um volume isolado não descreve o padrão temporal dos sintomas."],
          [
            "Em quais horários ou exposições o chiado surge?",
            "Cruzar horários, exposições e intervalos sem sintomas ajuda a identificar um padrão.",
          ],
          ["O chiado é ouvido dos dois lados do tórax?", "A distribuição espacial não esclarece quando o chiado ocorre."],
          [
            "Qual é a cor do escarro ao acordar pela manhã?",
            "O aspecto do escarro pode sugerir infecção ou inflamação, mas não descreve a variação do chiado.",
          ],
        ],
      },
      {
        prompt: "Qual é a relação VEF₁/CVF e como interpretá-la?",
        answer: 2,
        level: "Ciclo clínico",
        options: [
          ["1,67, acima do limite inferior", "Essa conta inverte o numerador e o denominador."],
          ["0,60, compatível com restrição", "A relação baixa aponta para limitação ao fluxo expiratório, não para restrição."],
          [
            "0,60, compatível com obstrução",
            "Dividir 1,8 por 3,0 resulta em 0,60, abaixo do limite inferior individual de 0,72.",
          ],
          ["0,72, no limite da normalidade", "0,72 é o limite inferior informado no laudo, não o valor calculado."],
        ],
      },
      {
        prompt: "Se a CVF fosse baixa com relação preservada, como testar a hipótese de restrição?",
        answer: 0,
        level: "Internato",
        options: [
          [
            "Medir a capacidade pulmonar total",
            "A capacidade pulmonar total abaixo do limite inferior confirma o padrão restritivo.",
          ],
          [
            "Repetir a espirometria e usar só a CVF",
            "A CVF pode diminuir por outras razões, inclusive esforço insuficiente ou aprisionamento de ar.",
          ],
          ["Contar os sibilos durante a expiração", "A ausculta não mede os volumes pulmonares."],
          [
            "Aplicar broncodilatador e comparar a CVF",
            "A resposta ao broncodilatador avalia a reversibilidade da obstrução e não confirma restrição.",
          ],
        ],
      },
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
      {
        prompt: "Qual pergunta caracteriza ortopneia?",
        answer: 3,
        level: "Ciclo básico",
        options: [
          ["Quantos degraus consegue subir sem parar?", "Avalia dispneia aos esforços, sem testar a relação com a posição."],
          ["O inchaço nos tornozelos melhora de manhã?", "Caracteriza o edema e sua variação diária."],
          ["A falta de ar piora em dias frios e úmidos?", "Investiga gatilhos ambientais, sem testar a relação com a posição."],
          [
            "Falta ar ao deitar e melhora ao sentar?",
            "A relação com o decúbito e o alívio ao elevar o tronco caracterizam ortopneia.",
          ],
        ],
      },
      {
        prompt: "Como interpretar o BNP no contexto apresentado?",
        answer: 1,
        level: "Ciclo clínico",
        options: [
          ["Demonstra fração de ejeção reduzida", "O BNP não mede a fração de ejeção."],
          [
            "Reforça a hipótese de sobrecarga cardíaca",
            "Dispneia, edema e BNP elevado justificam investigar insuficiência cardíaca. A função renal reduzida também pode elevar o marcador.",
          ],
          ["A alteração renal exclui uma causa cardíaca", "As duas condições podem coexistir."],
          [
            "Confirma insuficiência cardíaca sem outros exames",
            "O BNP apoia a hipótese, mas a confirmação exige avaliação clínica e exame de imagem.",
          ],
        ],
      },
      {
        prompt: "Qual dado ajudaria a caracterizar a função de bombeamento?",
        answer: 2,
        level: "Ciclo clínico",
        options: [
          ["Número de travesseiros usados para dormir", "A intensidade do sintoma não quantifica o volume ejetado."],
          [
            "Uma segunda dosagem isolada de BNP",
            "A tendência pode informar a evolução, mas não mede volumes ventriculares.",
          ],
          [
            "Ecocardiograma com fração de ejeção",
            "O ecocardiograma permite avaliar a estrutura e estimar a fração de ejeção.",
          ],
          [
            "Radiografia de tórax em incidência lateral",
            "A radiografia pode mostrar congestão ou aumento da área cardíaca, mas não estima a fração de ejeção.",
          ],
        ],
      },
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
      {
        prompt: "Qual informação ajuda a reconstruir a mudança urinária?",
        answer: 0,
        level: "Ciclo básico",
        options: [
          [
            "Volume urinado, ingestão e perdas por dia",
            "Uma linha do tempo permite relacionar a redução da diurese às perdas digestivas.",
          ],
          ["Apenas a cor da última urina eliminada hoje", "A cor varia com a concentração e não informa o volume total."],
          ["Número habitual de refeições durante a semana", "Não quantifica perdas recentes nem a diurese."],
          [
            "Presença de espuma na urina ao ser eliminada",
            "A espuma pode sugerir perda de proteína, mas não reconstrói volume nem perdas recentes.",
          ],
        ],
      },
      {
        prompt: "Qual síntese preserva a incerteza clínica?",
        answer: 3,
        level: "Internato",
        options: [
          ["Doença renal crônica já estabelecida", "O intervalo descrito não demonstra persistência crônica."],
          ["Obstrução urinária comprovada pelo exame", "A creatinina não localiza uma obstrução."],
          [
            "Função preservada, pois o valor está pouco acima",
            "A creatinina passou de 0,9 para 1,6 mg/dL em um mês. A variação em relação ao valor anterior pesa mais que a distância do limite.",
          ],
          [
            "Piora recente, talvez ligada à perda de líquidos",
            "A tendência em relação ao valor anterior e as perdas sugerem redução de filtração associada à desidratação. O mecanismo ainda precisa ser avaliado.",
          ],
        ],
      },
      {
        prompt: "Se a pessoa tivesse massa muscular muito baixa, qual seria a limitação?",
        answer: 1,
        level: "Ciclo clínico",
        options: [
          ["Haveria produção maior de creatinina pelos músculos", "Menos tecido muscular tende a reduzir a produção."],
          [
            "Um valor normal poderia mascarar menor filtração",
            "Com menor produção muscular, a creatinina pode ser baixa mesmo com filtração comprometida.",
          ],
          ["O exame passaria a medir o volume de urina", "Concentração sérica e volume urinário são grandezas distintas."],
          [
            "A creatinina deixaria de depender dos rins",
            "A eliminação continua predominantemente renal. O que muda é a produção.",
          ],
        ],
      },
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
      {
        prompt: "Como interpretar os sintomas em conjunto?",
        answer: 2,
        level: "Ciclo básico",
        options: [
          ["Comprovam uma tireoidite autoimune", "Os sintomas não identificam a causa."],
          ["A ausência de dor exclui disfunção da tireoide", "Alterações hormonais podem ocorrer sem dor cervical."],
          [
            "Justificam avaliar a função tireoidiana",
            "Frio, constipação e fadiga podem acompanhar hipotireoidismo, mas também têm outras causas.",
          ],
          [
            "Indicam um transtorno do humor e dispensam exames",
            "A fadiga também ocorre em transtornos do humor, mas o conjunto de sintomas justifica avaliar a tireoide antes de concluir.",
          ],
        ],
      },
      {
        prompt: "Qual mecanismo explica os valores?",
        answer: 0,
        level: "Ciclo básico",
        options: [
          [
            "A tireoide produz menos e a hipófise compensa",
            "Com menos hormônio tireoidiano, a hipófise recebe menos inibição e secreta mais TSH. T4 livre baixo e TSH alto são compatíveis com hipotireoidismo primário.",
          ],
          ["Excesso de T4 livre suprime a secreção de TSH", "O T4 livre está reduzido e o TSH aumentado."],
          ["Falta de estímulo da hipófise sobre a tireoide", "O TSH está aumentado, o que indica maior estímulo."],
          ["Uso de hormônio tireoidiano em dose excessiva", "A paciente nega o uso, e o excesso reduziria o TSH."],
        ],
      },
      {
        prompt: "Se o T4 livre estivesse normal e o TSH continuasse elevado, o que mudaria?",
        answer: 3,
        level: "Internato",
        options: [
          ["O TSH elevado deixaria de ter relevância", "Os dois hormônios precisam ser interpretados em conjunto."],
          ["Demonstraria excesso de produção de T4", "O valor alternativo está no intervalo do laboratório."],
          ["Indicaria falha da hipófise em produzir TSH", "O TSH elevado mostra que a hipófise continua estimulando a tireoide."],
          [
            "Seria um padrão subclínico a confirmar",
            "A elevação persistente do TSH com T4 livre normal pode indicar hipotireoidismo subclínico.",
          ],
        ],
      },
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
      {
        prompt: "Qual dado reforça a hipótese de alteração no fluxo de bile?",
        answer: 1,
        level: "Ciclo clínico",
        options: [
          ["A idade de 52 anos, considerada isoladamente", "A idade influencia o contexto, mas não caracteriza o fluxo biliar."],
          [
            "Fezes mais claras junto com urina escura",
            "Menos pigmentos biliares no intestino pode clarear as fezes. A bilirrubina conjugada pode escurecer a urina.",
          ],
          ["Prurido recente, sem outros dados", "O prurido tem diversas causas e precisa ser contextualizado."],
          [
            "Escleras amareladas vistas à luz natural",
            "A icterícia confirma bilirrubina elevada, mas não distingue em que ponto do trajeto está a alteração.",
          ],
        ],
      },
      {
        prompt: "Qual fração predomina e quanto vale a indireta estimada?",
        answer: 3,
        level: "Ciclo básico",
        options: [
          ["Indireta, com valor de 4,1 mg/dL", "4,1 é o valor medido da fração direta."],
          ["Direta, com indireta de 9,1 mg/dL", "A direta já faz parte da total. Somá-las conta a mesma fração duas vezes."],
          ["Indireta, com direta de 0,9 mg/dL", "Os valores foram invertidos: 4,1 mg/dL é a direta medida."],
          [
            "Direta, com indireta de 0,9 mg/dL",
            "Subtraindo a direta da total, obtêm-se 0,9 mg/dL de indireta. A direta corresponde a 82% do total.",
          ],
        ],
      },
      {
        prompt: "O laudo permite afirmar que existe um cálculo no ducto biliar?",
        answer: 2,
        level: "Internato",
        options: [
          ["Sim, pela intensidade da icterícia", "A intensidade não mostra a localização de uma lesão."],
          ["Sim, porque a fração direta é predominante", "O padrão também pode ocorrer em doença hepática."],
          [
            "Não; falta distinguir causa hepática e biliar",
            "Outros exames de função e lesão hepática e a avaliação por imagem ajudam a esclarecer a causa.",
          ],
          [
            "Não, pois cálculos biliares não elevam a bilirrubina",
            "Um cálculo que obstrua o ducto pode elevar a fração direta. O problema é que o laudo não localiza a causa.",
          ],
        ],
      },
    ],
  },
];
/**
 * `reviewedAt` registra quando o link da fonte foi conferido pela equipe editorial.
 * Os casos ainda não passaram por revisão médica, por isso não há `clinicalReview`.
 */
export const examSources: Record<string, MedicalSource> = Object.fromEntries(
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
    (d, i): MedicalQuestion => ({
      id: "laudo-" + c.id + "-" + i,
      system: c.system,
      level: d.level,
      type: "Caso clínico",
      prompt: [c.story, i > 0 ? c.exam : "", i > 0 ? c.result : "", d.prompt].filter(Boolean).join(" "),
      options: d.options.map((o) => o[0]),
      answer: d.answer,
      explanation: d.options[d.answer][1] + " " + c.limit,
      sourceId: "laudo-" + c.id,
    }),
  ),
);
