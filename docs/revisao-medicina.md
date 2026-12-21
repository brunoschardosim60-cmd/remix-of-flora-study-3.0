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

`?lumen=` abre uma endoscopia virtual. Há cinco trajetos:

| Trajeto | Do início ao fim |
| --- | --- |
| Via aérea | Do vestíbulo nasal, com pelos, até a carina, passando por conchas, nasofaringe, epiglote, pregas vocais e 18 anéis traqueais |
| Brônquio direito e brônquio esquerdo | Até a divisão lobar |
| Uretra masculina | Do óstio externo à bexiga, passando pelo esfíncter externo, o colículo seminal e o trígono, com os óstios ureterais |
| Uretra feminina | Até a bexiga |

`&trecho=` começa num segmento, por exemplo `traqueia` ou `bexiga`.

Ao percorrer o trajeto:

- **Respirar** abre e fecha a glote a 15 ciclos por minuto e move o ar.
- **Micção** relaxa os esfíncteres e faz a urina descer.
- Os ureteres lançam jatos em ondas.
- Os nomes só aparecem quando o ponto está visível para a câmera.

A geometria e as medidas ficam em `lumenRoutes.ts` e são testadas: a uretra masculina tem cerca de 20 cm e a feminina cerca de 4 cm. A traqueia tem cerca de 11 cm, com 16 a 20 anéis. O brônquio direito é mais curto, mais largo e mais vertical que o esquerdo. O renderizador fica em `lumenScene.ts`.

As entradas para o Por dentro são:

- O painel Órgãos do atlas.
- O botão **Ver por dentro**, que aparece ao selecionar traqueia, laringe, faringe, cavidade nasal, brônquios, uretra ou bexiga.
- O Flora Lab, a partir de pulmão, alvéolos, rins e néfron.

Os textos citam o OpenStax Anatomy and Physiology 2e e os capítulos do StatPearls sobre brônquios e cistoscopia.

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
