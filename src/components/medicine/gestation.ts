export const milestones = [
  [
    "Início da contagem",
    "A idade gestacional começa no primeiro dia da última menstruação. O endométrio descama. Ainda não há embrião.",
  ],
  [
    "Ovulação",
    "Um folículo amadurece. Num ciclo de referência de 28 dias, a ovulação ocorre perto do fim desta semana. O momento real varia.",
  ],
  [
    "Fecundação e divisões",
    "Na tuba, a união dos gametas forma o zigoto. As células se dividem a caminho do útero, sem aumento proporcional do volume total.",
  ],
  [
    "Implantação",
    "O blastocisto se fixa ao endométrio. A camada externa participa da formação da porção fetal da placenta.",
  ],
  [
    "Diferenciação",
    "Começam a se organizar os tecidos do sistema nervoso e do coração. A dobra do corpo modifica a forma do embrião.",
  ],
  [
    "Curvatura embrionária",
    "A região cefálica cresce e o corpo assume uma curva. O coração em formação começa a impulsionar sangue.",
  ],
  [
    "Brotos dos membros",
    "Localize as saliências que darão origem aos membros. Olhos e ouvidos começam a se definir.",
  ],
  [
    "Placas das mãos e pés",
    "As extremidades se alargam. Compare o comprimento dos membros com a semana anterior.",
  ],
  [
    "Cotovelos e dedos",
    "A flexão dos membros torna-se mais evidente. Os raios digitais delimitam os futuros dedos.",
  ],
  [
    "Fim do período embrionário",
    "As pálpebras se desenvolvem e os traços faciais se definem. Os principais sistemas já têm seus primórdios.",
  ],
  [
    "Período fetal",
    "O crescimento e a maturação dos órgãos ganham destaque. Observe a proporção da cabeça em relação ao tronco.",
  ],
  [
    "Mãos em movimento",
    "Os dedos se individualizam e as mãos podem se fechar. A região cefálica ainda ocupa grande parte do comprimento.",
  ],
  ["Perfil facial", "Observe o contorno da face. As pálpebras permanecem fechadas durante boa parte desta fase."],
  [
    "Segundo trimestre",
    "Os membros se alongam e o pescoço fica mais definido. O fígado participa da produção de células sanguíneas.",
  ],
  [
    "Pele fina",
    "Os tecidos sob a pele ainda têm pouca gordura. Compare o volume dos membros com o do terceiro trimestre.",
  ],
  [
    "Músculos e ossos",
    "A ossificação avança e os músculos permitem movimentos mais coordenados. Movimento fetal e percepção materna têm tempos diferentes.",
  ],
  ["Lanugo", "Pelos muito finos começam a revestir o corpo. A pele e seus anexos continuam se diferenciando."],
  [
    "Flexão e extensão",
    "O feto alterna posturas e realiza movimentos de sucção. Observe o espaço entre os membros e a parede uterina.",
  ],
  [
    "Percepção dos movimentos",
    "Algumas gestantes já percebem movimentos suaves. A época da primeira percepção varia.",
  ],
  [
    "Metade do percurso",
    "Compare a proporção da cabeça e dos membros com a semana 11. A deglutição de líquido amniótico participa do desenvolvimento digestivo.",
  ],
  [
    "Audição em desenvolvimento",
    "O sistema auditivo amadurece. A atividade motora alterna com intervalos de repouso.",
  ],
  ["Pele e anexos", "Sobrancelhas e cílios se tornam mais definidos. O intestino acumula mecônio."],
  [
    "Árvore respiratória",
    "As vias aéreas inferiores continuam se ramificando. A placenta realiza as trocas gasosas.",
  ],
  [
    "Superfície de troca",
    "O tecido pulmonar e sua rede capilar se desenvolvem em proximidade. A maturação continua por muitas semanas.",
  ],
  [
    "Reserva de gordura",
    "O tecido adiposo aumenta e a medula óssea amplia sua contribuição à formação do sangue.",
  ],
  ["Respostas sensoriais", "O feto pode reagir a sons. As estruturas dos olhos continuam amadurecendo."],
  [
    "Crescimento cerebral",
    "As conexões nervosas se expandem. Os circuitos de controle corporal continuam em maturação.",
  ],
  [
    "Terceiro trimestre",
    "As pálpebras podem voltar a se abrir. Compare o volume fetal com o espaço ocupado pelo líquido amniótico.",
  ],
  [
    "Surfactante",
    "A produção pulmonar de surfactante aumenta. Ele ajuda a reduzir a tensão superficial nos espaços aéreos.",
  ],
  [
    "Coordenação nervosa",
    "O cérebro cresce rapidamente. O sistema nervoso passa a coordenar mais funções corporais.",
  ],
  [
    "Movimentos respiratórios",
    "O tórax ensaia movimentos respiratórios em meio líquido. O oxigênio ainda vem da placenta.",
  ],
  [
    "Crescimento acelerado",
    "O acúmulo de gordura dá aos membros um contorno mais arredondado. Há menos espaço para grandes mudanças de posição.",
  ],
  [
    "Mineralização",
    "O esqueleto continua se mineralizando. As articulações entre os ossos do crânio permitem acomodação.",
  ],
  [
    "Reservas de ferro",
    "A transferência placentária ajuda a formar reservas de ferro. A maturação pulmonar prossegue.",
  ],
  [
    "Postura fetal",
    "A flexão dos membros acomoda o corpo dentro do útero. A apresentação de cabeça para baixo é uma possibilidade, não uma regra.",
  ],
  [
    "Sono e atividade",
    "Os períodos de sono e atividade se organizam. O tecido subcutâneo torna a pele menos enrugada.",
  ],
  [
    "Termo inicial",
    "A maturação cerebral e pulmonar continua. Observe como o cordão mantém a conexão com a placenta.",
  ],
  [
    "Acomodação na pelve",
    "A cabeça pode descer em direção à pelve em uma apresentação cefálica. O momento varia entre gestações.",
  ],
  [
    "Termo completo",
    "A troca de gases ainda ocorre pela placenta. Depois do nascimento, a expansão pulmonar altera o circuito circulatório.",
  ],
  [
    "Data estimada",
    "Quarenta semanas é uma referência de datação. O parto pode acontecer antes ou depois. Revise o sentido do fluxo nos vasos umbilicais.",
  ],
] as const;

export function stage(week: number) {
  const w = Math.min(40, Math.max(1, Math.round(week) || 1));
  return {
    week: w,
    title: milestones[w - 1][0],
    info: milestones[w - 1][1],
    trimester: w < 14 ? 1 : w < 28 ? 2 : 3,
    flow: w >= 11,
    phase: w < 3 ? "Preparação" : w < 5 ? "Início da gestação" : w <= 10 ? "Embrião" : "Feto",
  };
}
