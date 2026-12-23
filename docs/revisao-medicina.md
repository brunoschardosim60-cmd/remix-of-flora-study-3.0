# Revisão de Medicina

Esta revisão cobre os módulos e dados do código. Os testes de navegador se concentraram na passagem entre Biblioteca, Patologia, Semiologia e revisão de erros. As prioridades abaixo são propostas de desenvolvimento. A validação clínica do conteúdo segue pendente.

## O que mudou

Os seis casos em `src/lib/diagnosticCases.ts` alimentam a Biblioteca, a aba Laudos clínicos da Semiologia e 18 das 53 questões do banco geral. Os intervalos e pacientes são fictícios. A primeira decisão trabalha a história sem mostrar o laudo. As seguintes avaliam interpretação e limites da conclusão. As questões isoladas do simulado incluem os dados necessários para responder.

Para verificar o fluxo, abra a ficha de espirometria, pratique o caso, erre uma decisão e use Revisar no caderno de erros. O caso respiratório deve reabrir desde a história. O seletor de casos preserva as respostas enquanto a atividade está aberta. O registro de acertos e erros usa o histórico de Medicina.

## Anatomia em duas telas

A área de Anatomia tem duas abas. **Corpo** reúne as pranchas por camadas, os sistemas e a gestação. **Explorar 3D** reúne o atlas tridimensional, o Flora Lab, o microscópio e a patologia. As rotas antigas continuam válidas, e a revisão de erros abre cada módulo no mesmo endereço.

No Explorar, a régua de zoom liga cinco níveis do mesmo órgão: corpo, órgão, tecido, célula e molécula. As teclas 1 a 5 também mudam de nível. O parâmetro `orgao` da URL mantém o órgão ao subir e descer. Ao voltar ao corpo, o atlas mostra as vísceras com uma estrutura grande do órgão selecionada. Os dados ficam em `src/components/medicine/zoomPath.ts`. Quando o nível usa um modelo geral, por exemplo a célula humana genérica do fígado, a tela mostra o aviso "modelo geral".

Para testar sem conta, crie `.env.development.local` com `VITE_DEV_GUEST=true` e rode `npm run dev`. O modo visitante só existe no servidor de desenvolvimento e não acessa dados do Supabase.

### Unidades dos órgãos e "Separar com nomes"

No Flora Lab, o botão **Separar com nomes** afasta as peças do modelo, liga os rótulos e recua a câmera para manter tudo no quadro. **Juntar peças** desfaz o afastamento. O botão aparece em qualquer modelo com mais de duas partes, inclusive no coração batendo.

A coleção **Unidades dos órgãos** traz cinco modelos procedurais, sem escala, feitos em `src/components/medicine/unitModels.ts`:

- Cardiomiócito: sarcômeros, discos intercalares, túbulos T e mitocôndrias.
- Alvéolos: pneumócitos tipo I e II, macrófago e rede capilar.
- Lóbulo hepático: veia central, espaço porta, lâminas de hepatócitos, sinusoides e canalículos.
- Néfron: glomérulo, cápsula, túbulos, alça, mácula densa e ducto coletor.
- Neurônio: corpo celular, dendritos, cone de implantação, mielina, nós de Ranvier e terminais.

A régua de zoom usa essas unidades no nível de tecido ou de célula do órgão correspondente. Cada unidade tem um link para comparar com a lâmina no microscópio.

### Por dentro

`?lumen=` abre uma endoscopia virtual. Cada viagem é um tubo só, que toca sozinho do começo ao fim:

| Viagem | Do início ao fim | Escolhas no caminho |
| --- | --- | --- |
| Respiração | Do nariz (ou da boca) ao alvéolo, passando por conchas, faringe, laringe, traqueia, carina, brônquios, bronquíolos e ducto alveolar. No alvéolo a câmera dá meia-volta e sai com o ar | Nariz ou boca, pulmão direito ou esquerdo, lobo |
| Digestão | Da boca ao canal anal, sem trocar de cena: esôfago, estômago, duodeno, jejuno, íleo, ceco, colos, reto. O conteúdo muda de bolo para quimo e fezes | |
| Xixi | Do glomérulo à saída: túbulos, cálices, pelve, ureter, bexiga e uretra | Uretra masculina ou feminina |
| Sangue | Coração direito, pulmão, coração esquerdo e aorta | |
| Água | Do gole ao xixi | Uretra masculina ou feminina |
| Vias biliares | Ductos hepáticos, ducto cístico, colédoco, ampola hepatopancreática e duodeno | Refeição ou jejum |
| Ventrículos do encéfalo | Ventrículo lateral, forame interventricular, terceiro ventrículo, aqueduto, quarto ventrículo e espaço subaracnóideo | |

Trechos encurtados ou ampliados trazem o aviso de escala no cartão. Os endereços antigos (`?lumen=rim`, `?viagem=ar`) levam ao trecho certo da viagem inteira.

`&trecho=` começa num segmento, por exemplo `traqueia`, `tricuspide` ou `aqueduto`.

Ao percorrer o trajeto:

- **Respirar** abre e fecha a glote a 15 ciclos por minuto e move o ar.
- **Micção** relaxa os esfíncteres e faz a urina descer. Os ureteres lançam jatos em ondas.
- **Batendo** segue o ciclo de OpenStax 19.3 a 75 batimentos por minuto, com sístole atrial de cerca de 100 ms e ventricular de cerca de 270 ms. As câmaras contraem e as valvas abrem e fecham. As hemácias param diante de uma valva fechada. As cordas tendíneas ligam os folhetos aos músculos papilares. **Lento** mostra o ciclo a 0,3 da velocidade real.
- **Peristaltismo** faz ondas de contração descerem o ureter. A urina viaja em bolos entre elas.
- **Jejum** fecha o esfíncter da ampola e a bile se acumula; **Refeição** o relaxa.
- **Motilidade** faz o quimo ir e voltar (segmentação) e avançar aos poucos (peristaltismo).
- No intestino, vilosidades de 0,5 a 1 mm cobrem as pregas circulares. Elas são instanciadas só perto da câmera, cerca de 13 mil por vez, e as pregas terminam antes do íleo distal.
- Os nomes só aparecem quando o ponto está visível para a câmera.

A geometria e as medidas ficam em `lumenRoutes.ts` e num arquivo por viagem (`lumenAirway.ts`, `lumenDigestion.ts`, `lumenUrinary.ts`, `lumenBlood.ts`, `lumenWater.ts`, `lumenRoutesBody.ts`):

- A uretra masculina tem cerca de 20 cm, a feminina cerca de 4 cm e o ureter entre 26 e 32 cm.
- A traqueia tem cerca de 11 cm, com 16 a 20 anéis. O brônquio direito é mais curto, mais largo e mais vertical que o esquerdo.
- A tricúspide fecha em três linhas de contato e a mitral em duas. As valvas atrioventriculares e as semilunares nunca ficam abertas ao mesmo tempo.
- O aqueduto é o trecho mais estreito do caminho do líquor.

O renderizador fica em `lumenScene.ts`.

As entradas para o Por dentro são:

- O painel Órgãos do atlas.
- O botão **Ver por dentro**, que aparece ao selecionar via aérea, bronquíolos, câmaras e valvas do coração, veias cavas, aorta, tronco pulmonar, ventrículos do encéfalo, ductos biliares, vesícula, ureter, uretra ou bexiga.
- O Flora Lab, a partir de coração, cardiomiócito, pulmão, alvéolo, encéfalo, neurônio, fígado, lóbulo, rins e néfron.

Os textos citam o OpenStax Anatomy and Physiology 2e (13.3, 19.1, 19.3, 20.5, 22.1, 23.5, 23.6, 25.2 e 25.3) e os capítulos do StatPearls sobre brônquios e cistoscopia.

### Olho em corte

`?lab=eye` abre um olho direito procedural, visto pelo lado e já cortado ao meio. Ele tem 20 estruturas:

- As três túnicas: esclera e córnea, coroide, corpo ciliar e íris, e retina com fóvea, disco óptico e vasos.
- O cristalino com as fibras da zônula, os humores aquoso e vítreo e o nervo óptico.
- Os seis músculos extraoculares.

**Olhar de perto** engrossa o cristalino. Enquanto ele muda, o foco cai atrás da retina; depois volta a ela. **Luz forte** fecha a pupila. Os raios do topo e da base do objeto cruzam no eixo e formam na retina uma imagem real e invertida. As fontes são OpenStax 14.1 e College Physics 2e 26.1. O modelo não usa o termo "mácula", porque as fontes conferidas não o citam.

O motor do laboratório aceita duas extensões por peça:

- `userData.tick(dt, t)` anima a peça e pede novos quadros.
- `userData.glass` define uma opacidade própria. Um clique atravessa as partes transparentes.

### Gestação

A pele do feto usa material físico:

- Brilho úmido.
- Lanugo como um véu claro, das semanas 17 a 20, mais fraco perto do termo.
- Placas de verniz caseoso a partir da semana 19.
- Tom mais rosado com a gordura subcutânea, a partir da semana 31.

As semanas seguem OpenStax 28.3, e o movimento do feto continua igual.

### Revisão dos modelos

| Modelo | Estado | Nesta camada | Próximo passo |
| --- | --- | --- | --- |
| Órgãos do Human Reference Atlas (coração, pulmão, encéfalo, fígado e rins) | Segmentados e com nomes | Cada um leva ao trajeto por dentro correspondente | Animar as valvas no modelo externo do coração com o mesmo ciclo do Por dentro |
| Unidades dos órgãos | Procedurais desde a camada 2 | Alvéolo e néfron ganharam saídas para os trajetos | Mostrar a troca de gases no alvéolo do laboratório |
| Olho | Novo | Corte, foco, pupila e imagem na retina | Pálpebras, glândula lacrimal e caminho até o córtex visual |
| Gestação | O útero ainda é feito de ovais translúcidos | Pele com lanugo, verniz e gordura | Camadas do útero (endométrio, miométrio e perimétrio) e o líquido amniótico com volume |
| Célula | Camada 4: 19 estruturas | Envoltório nuclear duplo com 70 poros, mitocôndrias com duas membranas, peroxissomos, microtúbulos, filamentos intermediários, microfilamentos, centríolos e vesículas de secreção animadas (OpenStax 3.2 e 3.3) | Mitose passo a passo com os mesmos centríolos e microtúbulos |
| Sangue, ribossomo e vírus | Ainda os modelos mais simples | Sem mudança | Hemácias bicôncavas em fluxo e um capsídeo com simetria real |
| Corpo, regiões e moléculas | Vêm de BodyParts3D, Z-Anatomy e PDB | Sem mudança | Ampliar os testes de contato para mais regiões |
| Trajetos por dentro | Sete viagens inteiras | Cada viagem virou um tubo só, da entrada à saída | Revisão das escalas por especialista |

## Ajustes de 21/12

- Atlas 3D: órgão isolado no lugar (coração com vasos da parede e sem pericárdio; pulmões com traqueia e sem pleura; rins sem ureter e sem vasos), movimento do coração (75 bpm, átrios antes dos ventrículos, `cardiac` em lumenRoutes.ts) e da respiração (12 por minuto, inspiração de 2 s e expiração de 3 s; OpenStax A&P 2e, 22.3).
- Nomes corrigidos: "????????" → Ramos da artéria coronária direita (malha sobre o ventrículo direito, encostada na artéria coronária direita; OpenStax 19.1); "?x.l/.r" → Rede arterial do septo nasal (une os ramos septais das etmoidais anterior e posterior).
- Cabeça do laboratório: olhos com as medidas do próprio Z-Anatomy (bulbo de ~26 mm, íris de ~12 mm, pupila de ~3,4 mm, córnea com raio de 7,8 mm).
- Saíram do menu: Histologia e sentidos, Desenvolvimento 2D, Patologia (agora no atlas), Semiologia, Consulta 3D, Casos clínicos e Cirurgia. O nível "tecido" da régua abre o modelo 3D da unidade.

## Camada 5 (21/12)

- **Esôfago e estômago por dentro:** esôfago de cerca de 25 cm com a onda de peristaltismo, esfíncteres superior e inferior, cárdia com o fundo acima e à esquerda, pregas gástricas ao longo da curvatura maior, antro com ondas de mistura a cada 20 segundos e esfíncter pilórico. Segue direto para o intestino delgado (OpenStax 23.3 e 23.4).
- **Intestino grosso por dentro:** do ceco ao canal anal, com o óstio do apêndice, a válvula ileocecal, haustros entre as três tênias (luz quase triangular no colo transverso), flexuras, três válvulas retais, colunas anais e os dois esfíncteres. Reto e canal anal sem haustros, como na fonte (OpenStax 23.5).
- **Sangue de perto:** as cinco classes de leucócitos, hemácias e plaquetas na mesma escala, com tamanho, proporção e função de cada uma (OpenStax 18.3 e 18.4). A contagem de plaquetas não aparece porque a fonte dá uma faixa diferente da usada na clínica.
- **Mitose:** intérfase, prófase, prometáfase, metáfase, anáfase, telófase e citocinese animadas, com 4 dos 46 cromossomos, fuso, cinetócoros, envoltório nuclear que se desfaz e se refaz e o sulco de clivagem (OpenStax 3.5).

## Camada 6 (21/12)

- **Viagens completas por dentro:** alimento da boca ao canal anal, água até a urina e ar entrando até os alvéolos e saindo. A epiglote fica parada na respiração e só se dobra ao engolir. A via aérea continua pelos brônquios até o pulmão; o sangue chega aos capilares em volta dos alvéolos, não dentro deles. Uretra masculina sem saltos, cálice renal e ducto pancreático com abertura, intestinos que se encaixam. O canal anal fica fechado e vazio em repouso.
- **Atlas:** com fáscia, pleura e omento ligados, as veias superficiais continuam por cima (é normal); os vasos profundos ficam escondidos. "Ver só…" e "Separar peças" por região (crânio, braço, costelas). O número de estruturas é o de peças do modelo, não de estruturas do corpo (206 ossos, mais de 600 músculos, 12 pares de nervos cranianos e 31 espinhais).
- **Patologia:** o órgão sadio e a mesma peça com a doença lado a lado no 3D (coração com cicatriz de infarto, pulmão com enfisema, fígado com cirrose, rim com hidronefrose, encéfalo com AVC isquêmico). As comparações de tecido continuam abaixo. Representação ilustrativa.
- **Corpo em ação:** abas Etapas, Estruturas e Ajustes, menos texto na tela e escolha de órgão sem trocar de tela. "Em movimento" voltou ao topo do atlas.
- **Instrumentos:** "Montar a mesa cirúrgica" pelos tempos cirúrgicos (diérese, hemostasia, síntese e auxiliares; Moriya, Vicente e Tazima, Medicina Ribeirão Preto, 2011) e "Não confunda com" para pares parecidos.
- **Olho:** íris com colarete, criptas e sulcos que acompanham a pupila, córnea mais transparente e vasos episclerais.
- **Coração e rins isolados:** o coração vem com veia cava superior, arco da aorta, veias pulmonares, interventricular anterior e circunflexa, músculo vermelho-escuro e grandes artérias de parede clara. Os rins vêm com aorta, veia cava, artérias e veias renais e suprarrenais.
- **Plataforma:** a batalha de quiz saiu; cronograma semanal com "Hoje", pincel, horas por matéria e nova semana; caderno no estilo Samsung Notes (nota na hora, escrita à mão na prévia, seleção de várias notas, caneta que escreve direto e dedo que rola a página).

## Atlas e Corpo em ação numa tela só (21/12)

- **Um corpo, dois modos:** o atlas ganhou no topo o botão "Explorar | Em movimento". O corpo 3D é o mesmo: trocar de modo não recarrega nada e a câmera voa até o sistema escolhido. Em Explorar ficam camadas, busca, órgãos, patologia e o teste prático. Em movimento ficam os sistemas funcionando, com o perfil Mulher ou Homem.
- **Em movimento:** à esquerda, Estruturas (a lista, a estrutura em destaque, "Estudo detalhado" e "Praticar: qual é a estrutura?") ou Ajustes (fluxo do sangue, opacidade, corte frontal e órgãos vizinhos). À direita, as Etapas com Fisiologia ou Desenvolvimento, "Teste seu raciocínio" e a referência. Embaixo, a linha do tempo. As vistas Corpo, Região, Ampliar, Isolar e Esquema ficam no alto da cena.
- **A câmera enquadra o espaço livre** entre os painéis, e as etiquetas com nome ficam nesse espaço. No celular abre um painel por vez.
- **Saiu o que repetia:** o segundo botão "Ver o corpo em movimento" no painel de camadas; o coração batendo isolado no cartão do órgão (agora o cartão abre o sistema do órgão em movimento); o segundo corpo 3D do modo esquema; a lista de estruturas repetida num seletor; os botões de zoom próprios; o menu "Mais" (Viajar pelo sangue, Microscopia e Gestação 3D foram para o fim das Etapas).
- **Links antigos** (`?sistema=heart`, `?sistema=kidney&fase=desenvolvimento`…) abrem direto o modo em movimento. Viagem do sangue e gestação continuam em telas próprias.

## Revisão geral e batimento sem emendas (21/12)

- **Coração batendo sem se separar:** antes, cada peça tinha seu próprio movimento. Na ejeção as coronárias ficavam até cerca de 1 cm fora da parede do ventrículo, e o começo das veias cavas e pulmonares se soltava. Agora coração, valvas, coronárias e o começo dos grandes vasos usam um só movimento, que depende só da posição: o que se toca continua junto (teste: menos de 0,1 mm entre superfícies coladas). Longe do coração os vasos ficam parados.
- **Ordem do batimento:** os átrios contraem no fim do enchimento, antes dos ventrículos (OpenStax 19.3). Antes, eles ficavam contraídos durante todo o enchimento. O sangue que passa perto do coração acompanha a parede.
- **Cores da circulação pulmonar:** como nos livros, as artérias pulmonares (sangue pobre em oxigênio) agora são azuis e as veias pulmonares vermelhas, combinando com o sangue animado.
- **Por dentro:** a parede foi medida anel por anel nos 16 trajetos e, no coração, em 7 momentos do batimento. Os únicos saltos são aberturas de propósito (valvas, entrada do ureter, chegada do ducto hepático esquerdo, fim dos alvéolos). Um teste novo garante a parede do coração inteira fora das valvas.
- **Sistemas (tela Corpo):** a aba Fisiologia mostrava só os nomes dos tópicos, com a mesma pergunta repetida e um "Conecte com" escolhido em sequência, às vezes errado (controle da respiração ligado aos brônquios). Agora mostra as quatro etapas reais do mecanismo, as mesmas do corpo em movimento, com a fonte e o botão "Ver em movimento 3D". O Musculoesquelético mostra músculo e osso. Saíram os cartões que repetiam as listas de estruturas e processos.
- **Biblioteca:** "Praticar com caso clínico" levava à tela do Hospital virtual, que já tinha saído, e caía no início. Agora abre a primeira questão do laudo no banco de questões.
- **Saiu o que não aparecia mais:** o botão "Explorar em 3D" logo abaixo da aba "Explorar 3D"; a trilha integrada sem tela; o seletor de caso clínico; o caso com laudo em etapas (`DiagnosticRound`), sem uso desde o Hospital virtual; e cerca de 660 regras de estilo de telas removidas (Desenvolvimento 2D, Hospital virtual, modelos antigos). A comparação dos estilos, elemento por elemento, em 11 telas (claro, escuro e celular) não mudou nada além do que era de propósito.

## Por dentro num caminho só e Em movimento com legenda (21/12)

- **Viagem contínua:** as viagens (ar, alimento, água e sangue) seguem de um trecho para o outro sem parar, com passagem suave, uma legenda curta e uma barra só. A caixinha "Parar nas explicações" faz a câmera esperar em cada explicação até o "Continuar". A escolha fica guardada e vale também para o Em movimento.
- **Nariz e boca:** as duas cavidades nasais, separadas pelo septo, se juntam na nasofaringe; na volta aparecem as duas aberturas. A orofaringe agora abre para a boca, com língua, dentes, tonsilas palatinas e a úvula em forma de gota (OpenStax 22.1 e 23.3). Dá para trocar a entrada, nariz ou boca, sem sair do lugar. O texto diz que o nariz é a principal entrada do ar.
- **Carina sem beco:** placas nas duas aberturas dizem qual é o brônquio direito (mais largo, curto e vertical) e qual é o esquerdo (mais estreito, longo e inclinado; StatPearls). O caminho segue até os brônquios lobares pelo lado escolhido.
- **Em movimento:** o relógio anda a cada quadro da tela (antes, 20 vezes por segundo) e a volta dura 20 segundos (antes, 14), para dar tempo de ler. A legenda sobre a cena traz a etapa, a explicação e "Onde olhar". O destaque acompanha as estruturas de cada etapa e mantém a cor do tecido. Quando a etapa acontece em algo que o corpo 3D não mostra, nada recebe destaque. Coração e respiração mostram o ritmo real ao lado da câmera lenta (OpenStax 19.3 e 22.3). Há atalho para o mesmo sistema no Por dentro.
- **Testes novos:** as quatro viagens do começo ao fim, a parada nas explicações, a troca nariz e boca, a parede contínua na via aérea, as estruturas de cada etapa nos dois perfis e o relógio sem saltos.
- **Limite:** a via aérea é um modelo feito com medidas de referência. O tamanho da úvula e dos dentes é ilustrativo.

## Viagens num tubo só e corpo que se mexe (23/12)

- **Sem "Continuar":** saíram as paradas, a caixinha "Parar nas explicações" e a troca de cena entre trechos. A câmera entra e segue sozinha; o cartão muda de texto conforme o lugar.
- **Boca:** dentes em arcada, com incisivos, caninos, pré-molares e molares; língua, palato, arcos, tonsilas e úvula presos à parede.
- **Pulmão esquerdo e lobos:** a escolha aparece antes de cada divisão e troca o ramo no mesmo lugar, sem parar. O caminho vai até o saco alveolar e volta.
- **Digestão no corpo:** as etapas são os lugares (esôfago, estômago, intestino delgado, intestino grosso). O alimento anda pelos tubos do próprio corpo 3D, a parede abre em volta dele e aperta atrás (OpenStax 23.2). O tempo é didático.
- **Ar e urina no corpo:** o ar entra e sai com os pulmões; a urina desce os ureteres até a bexiga.
- **Dois cólons sobrepostos:** o corpo mostrava o cólon do Z-Anatomy e o do HRA ao mesmo tempo. Agora aparece só o primeiro.
- **Tela mais limpa:** um painel aberto por vez, e o texto da etapa aparece num lugar só. O corpo ocupa a altura toda.
- **Esquema:** a barra de vistas ficava escondida atrás do esquema e não dava para voltar. Corrigido.

## Prioridades por área

| Área | Limite observado | Próxima entrega verificável |
| --- | --- | --- |
| Patologia e histologia | O catálogo principal de patologia cobre enfisema, cicatriz pós-infarto, cirrose, hidronefrose e AVC isquêmico. Os atalhos de laudos são por sistema e usam pacientes distintos. | Criar pares de diagnósticos diferenciais com lâminas licenciadas e pedir que a estudante marque o achado que favorece cada hipótese. |
| Hospital, anamnese e OSCE | A estação cronometrada pontua escolhas predefinidas. O desempenho na entrevista e a justificativa escrita ainda têm avaliações distintas. | Usar um mesmo paciente em entrevista, exame, laudo e síntese. Exibir os dados que sustentam e contradizem a hipótese e separar omissões críticas da pontuação geral. |
| Semiologia e exames | Seis cenários com três decisões cada. A sequência ainda é fixa. | Acrescentar casos pareados com resultados discordantes. Avaliar a justificativa antes de revelar o comentário e variar os dados na repetição. |
| Biblioteca e farmacologia | Medicamentos e protocolos dependem sobretudo de portais externos. | Criar fichas por classe com mecanismo, eventos adversos, interações, referência oficial, data e responsável pela revisão médica. |
| Atlas, fisiologia e desenvolvimento | Modelos de origens e escalas diferentes exigem ajustes. Os testes geométricos cobrem pontos selecionados. | Ampliar os testes de contato para outros órgãos, documentar as escalas ilustrativas e comparar marcos embrionários com referências revisadas por especialista. |
| Instrumentos e cirurgia | Reconhecimento e sequência guiada avaliam habilidades distintas da prática supervisionada. | Criar cenários de seleção e identificação de falhas, com avaliação separada de reconhecimento e segurança. |
| Central, revisão e residência | O banco geral tem 53 itens e a distribuição por nível e sistema é desigual. | Mostrar cobertura por objetivo e distinguir primeira tentativa de repetição. Testar retenção depois de um intervalo com questão equivalente inédita. |
| Flora IA e cadernos | A transferência de contexto precisa de verificação de ponta a ponta em sessão autenticada. | Testar envio de um caso fictício, preservação das fontes, reabertura da anotação e separação dos dados entre contas. |

## Fontes de apoio

Cada caso traz o link específico usado na atividade. Para revisar os limites de interpretação, consulte [MedlinePlus sobre resultados laboratoriais](https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/), [Manual MSD sobre icterícia](https://www.msdmanuals.com/professional/hepatic-and-biliary-disorders/approach-to-the-patient-with-liver-disease/jaundice) e [NIDDK sobre testes tireoidianos](https://www.niddk.nih.gov/health-information/diagnostic-tests/thyroid).
