# Roadmap de Medicina

## Referências e decisões

| Referência consultada | Aplicação ao Flora |
|---|---|
| [AMBOSS](https://support.amboss.com/hc/en-us/articles/360034825692-Platform-overview) e [UWorld](https://medical.uworld.com/usmle/features/) | Relacionar banco, explicações e consulta. Preservar o item após a resposta e retomar o erro específico. |
| [Osmosis](https://www.osmosis.org/plans) e [Lecturio](https://cdn.lecturio.com/assets/Lecturios-Medical-School-Survival-Guide_US-Edition_05-2024.pdf) | Aproximar calendário, recordação ativa e revisão. Replanejar sem multiplicar tarefas antigas. |
| [Complete Anatomy](https://www.elsevier.com/products/complete-anatomy) e [Kenhub](https://www.kenhub.com/en/get/anatomy-quizzes) | Usar isolamento e relações espaciais para estudo e identificação sem pistas. |
| [Anki](https://docs.ankiweb.net/deck-options.html) | Separar dificuldade, intervalo e retenção. Tratar migração de algoritmo como mudança de dados. |
| [Medscape](https://help.medscape.com/hc/en-us/articles/360001560571-All-Medscape-Drugs-Diseases-editorial-content-is-independent-from-advertising) | Distinguir autoria, revisão editorial, atualização e fontes em cada verbete. |
| [Notion](https://www.notion.com/en-gb/help/relations-and-rollups) | Relacionar disciplina, módulo, tópico e evidência sem duplicar documentos. |

## Sequência de implementação

**1. Da entrada ao internato.** Manter os 12 períodos flexíveis. Tornar a escolha de Medicina parte do onboarding. Criar relação estável entre módulo, assunto, objetivos, material, caderno, cartão, questão e referência. A progressão deve considerar competências observadas, sem presumir que toda faculdade tem o mesmo currículo.

**2. Caderno e memória.** Homologar leitura e escrita de PDF em paralelo, versões recuperáveis, pesquisa global e anexos privados. Permitir converter seleção em cartão com retorno à página original. Armazenar eventos individuais de revisão, avaliar FSRS em paralelo com SM-2, comparar previsões e carga de trabalho antes de migrar. Incluir lacunas, oclusão de imagens autorizadas, comparação e importação com prévia. Medir retenção somente com tentativas posteriores ao estudo.

**3. Avaliação e residência.** Cada questão deve carregar origem, licença, versão, responsável e justificativas por alternativa. Separar IA, autoral e oficial. Exigir conferência antes de publicar. Incorporar filtros, favoritos, imagens, respostas discursivas, blocos cronometrados e revisão pós-prova por objetivo. Evitar previsões de aprovação sem calibração.

**4. Clínica e OSCE.** Usar apenas pacientes fictícios. Preservar fatos internos por caso, revelar achados conforme perguntas e separar o diagnóstico do material inicial. Registrar anamnese, exame, investigação, diferenciais e justificativas. Avaliar com rubrica aprovada por docentes. Antes de OSCE, validar concordância entre avaliadores, omissões e limites da simulação.

**5. Atlas.** O repositório já tem arquivos GLB, modelos HRA e Z-Anatomy, imagens e laboratórios. Revisar inventário por arquivo, estrutura, lateralidade, versão, licença, atribuição e permissão para derivados. Avaliar [Z-Anatomy](https://github.com/Z-Anatomy) e [Human Reference Atlas](https://humanatlas.io/) para modelos e [OpenStax](https://openstax.org/books/anatomy-and-physiology-2e/pages/references) para materiais didáticos. Checar licença da edição e exceções de terceiros antes de redistribuição comercial. Não foi incorporado nenhum novo ativo. Testar seleção, rotação, zoom, isolamento, transparência, camadas e alternativa 2D nos sistemas esquelético, muscular, nervoso, cardiovascular, respiratório, digestório, urinário e reprodutor. Exigir conferência de histologia e escala.

**6. Biblioteca e tutoria.** Catalogar doenças, sintomas, medicamentos, exames laboratoriais, imagem, procedimentos, terminologia, protocolos, artigos e diretrizes. Registrar URL, jurisdição, data de publicação, última consulta, revisão e responsável. Começar por índices externos do [Ministério da Saúde](https://www.gov.br/saude/pt-br), [Anvisa](https://www.gov.br/anvisa/pt-br), [OMS](https://www.who.int/), [PubMed](https://pubmed.ncbi.nlm.nih.gov/) e [SciELO](https://scielo.org/). Incluir sociedades por especialidade. Só disponibilizar resumos de IA como rascunhos identificados. Bloquear atribuição de fonte inexistente e testar abstinência diante de evidência insuficiente.

### Atualização do atlas
A primeira vista imersiva já permite explorar e remover camadas, identificar estruturas e praticar com cinco alvos. A próxima validação deve cobrir lateridade, traduções, qualidade da superfície ocular, desempenho móvel e pares tridimensionais saudáveis e patológicos de procedência compatível.

### 16/12 · Próxima validação
Estão em teste local uma estação cronometrada de múltipla escolha, revisão visual com FSRS, caderno com PDF, simulado e busca bibliográfica. A etapa clínica requer rubricas docentes para justificativas, diferenciais e comunicação. A biblioteca precisa de controle editorial por registro e verificação de links. No atlas, medir custo por quadro em malhas densas, estabilidade de incisões adjacentes e acessibilidade dos gestos. [Estado atual](RELATORIO_IMPLEMENTACAO.md).

## Evolução por camadas · 18 de dezembro de 2026

A prática no modelo sorteia até três nomes das estruturas habilitadas. A pontuação é da sessão e usa a seleção real na malha. Uma estrutura interna pode exigir corte ou separação. Para ampliar a fidelidade, revisar as malhas e sua nomenclatura com especialista, aferir visibilidade dos alvos e testar deformações e oclusão em sequências longas de cortes. A simulação continua sendo ilustrativa e não avalia competência cirúrgica.

## Cirurgia, cartões e acervo · 18 de dezembro de 2026

A biblioteca indexa nomes, sinônimos, termos latinos e fichas das estruturas e instrumentos já cadastrados. Localizar no atlas seleciona a camada e a estrutura. A versão atual ainda depende da curadoria das fontes já presentes. No laboratório, a tração é elástica e os pontos seguem pares predeterminados da malha. A trajetória da agulha e o nó são guiados. A validação pedagógica e a resposta física volumétrica permanecem abertas.

## Hospital virtual e exploração por camadas

Os manequins compartilham uma malha BodyParts3D com proporções visuais diferentes. A base inclui 16 peças de órgãos internos. Os dois planos de treino do tronco têm profundidades ilustrativas e não representam espessuras medidas, anatomia reprodutiva ou dissecção volumétrica. A primeira semana tem modelo celular esquemático em seis estados. As demais fases usam a cronologia, imagens e exercícios. O laboratório de patologia mantém a comparação nas pranchas e abre os modelos 3D de referência de cinco grupos de órgãos.

## Sutura por camada e patologia comparada

A seleção de camada em Pontos separa os alvos, a contagem e a ação de desfazer. A comparação sincronizada de cinco mecanismos em 3D complementa as pranchas. Ainda faltam modelos de órgãos doentes derivados de segmentos anatômicos validados e a revisão dos esquemas por especialistas.

## Profundidade local e modelos regionais

O tronco anterior tem espessura deformável no entorno da incisão na pele, no subcutâneo e no plano muscular. A pinça pode manter uma borda afastada durante o corte de outro plano exposto. A aproximação por prismas locais tem limites de deformação, sem propriedades biomecânicas medidas. Os órgãos isolados continuam usando a incisão superficial. Permanecem em aberto as colisões entre tecidos, a simulação volumétrica integral e modelos independentes para a anatomia feminina na maca.

Regiões disponibiliza peças separadas para crânio, superfície da cabeça, mão direita, pé direito, coluna e caixa torácica. As setas acompanham a vista. Ocultar nomes permite revisar por identificação individual. A superfície da cabeça é segmentada, sem textura fotográfica.
