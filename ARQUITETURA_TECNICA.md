# Arquitetura técnica

## Caminho dos dados

React, TypeScript e Vite compõem o cliente. App.tsx resolve sessão e rotas. A área geral agora é carregada sob demanda. A raiz abre o painel geral e ignora a antiga preferência de início médico. Os acessos a Medicina abrem outra aba com título próprio e sem acesso à janela de origem. As rotas antigas continuam disponíveis.

MedicineWorkspace é remontado ao mudar a conta. O repositório medicineStorage cria chaves por usuário para progresso, camada do atlas, caso, semiologia, preferências e agenda. As chaves antigas sem titular ficam intactas e não são associadas automaticamente. O isolamento por prefixo evita mistura pela interface, mas não cifra o conteúdo. Num dispositivo compartilhado, pessoas com acesso ao navegador podem ler dados locais.

AcademicHome calcula a semana a partir das durações previstas dos estudos concluídos na agenda do semestre selecionado, agrupados pela data agendada. O cronômetro geral é independente. A meta vem de medicine_progress.study_hours, com padrão inicial de 8 horas editável no Plano semanal. O desempenho é a média simples das taxas por atividade, agrupada por competência, em todos os níveis.

AcademicDialogs trata edição e restauração. O esquema de academicPlan valida UUID, referência de disciplina, data, horário, duração, quantidade e semestre. Limites locais de 300 disciplinas, 5 mil atividades e 4 MB para importação. A gravação compara o estado lido com a última versão local para reduzir sobrescritas entre abas. Não há transação atômica. Uma cópia JSON substitui a agenda somente após confirmação e não inclui outros dados.

## Regras de decisão

1. Destacar erros pendentes. Na ausência deles, escolher estudo do dia, prova próxima, última seção ou atlas.
2. Para atrasos, repartir os minutos que faltam para a meta pelos dias restantes da semana. Descontar atividades em aberto do dia e reservar até 20 minutos para erros.
3. Sugerir um estudo atrasado que caiba nessa estimativa. Priorizar prova nos próximos dias e dificuldade declarada. A estudante escolhe o novo horário. O algoritmo ainda não verifica colisões nem mede disponibilidade por turno.
4. Os sete modos da Flora preparam texto editável com semestre, nível e dificuldade observada quando houver. O envio depende da estudante. Não foi implementado um verificador automático de evidências.

## Servidor e limites de confiança

A nova migração 20261215010100_flora_access.sql acrescenta proteção do campo administrativo e uma consulta de inventário com autorização no banco. A função do painel valida a sessão, consulta o papel e solicita apenas metadados. O cliente valida a resposta. A migração SQL fica restrita a serviço e continua privilegiada. Recomenda-se retirar esse caminho da infraestrutura pública após a transição. O mecanismo de imagens exige usuário e o motor encaminha a sessão. A compatibilidade com o gateway real está pendente.

O progresso médico ainda usa uma linha por usuário e gravações agrupadas com atraso de 650 ms. Falha na leitura bloqueia a escrita automática. Há risco de concorrência entre dispositivos e de perder a última atualização ao fechar a janela antes da gravação. Para sincronizar a nova agenda, criar entidades por usuário com revisão crescente, RLS por proprietário, identificador de operação, registro de exclusões e fila local. Testar reconciliação antes da migração. A agenda atual não depende de mudança no banco.

## Atlas imersivo

ImmersiveAtlas coordena a interface, atlasLayers define os estados de visibilidade e atlasRenderer controla WebGL 2, OrbitControls e a leitura dos GLBs com decodificação Draco local. A cena usa o referencial comum das cinco exportações Z-Anatomy HD v2. Músculos e ossos compartilham um arquivo. Pele e sistema nervoso são solicitados quando ativados. O renderizador usa quadros sob demanda, exceto durante giro ou transição, e desativa sombras em renderizadores por software identificáveis. A seleção filtra interseções ocultas pelo plano de recorte. Não há novo serviço nem gravação remota.

## 16/12 · Módulos médicos
As rotas MedicalCards, PracticeLab, MedicalLibrary e StudyDesk são carregadas sob demanda. O pacote ts-fsrs 6.0.1 requer Node 24 e usa o registro fsrs-medical-v1. PracticeLab salva até 40 resultados em cada um dos registros exams-v1 e stations-v1 e encaminha tentativas à central de revisão. O prazo é absoluto. Tiptap com extensão de tabela 3.35.2 armazena JSON em desk-v1. O PDF só permanece em memória durante a sessão. As chaves são prefixadas com a conta via medicineStorage. Sem migração do banco.

O laboratório mantém uma superfície de referência por gesto. A malha provisória é substituída no próximo quadro com movimento e descartada ao cancelar. O histórico mantém uma operação por traço. A interpolação de deslocamentos preserva contribuições de suturas anteriores. labNeedle usa projeção da posição animada, tração contínua e acúmulo angular em ambos os sentidos. A cena libera a geometria, o material e as instâncias ao encerrar.

## Evolução por camadas · 18 de dezembro de 2026

PracticeLab usa sessionStorage por conta e modalidade para guardar a tentativa na aba. O esquema Zod valida a recuperação e o prazo absoluto continua valendo durante a navegação. A correção de tentativas vencidas ocorre ao reabrir a tela. É uma atividade de autoestudo com gabarito no cliente. A biblioteca e os cartões pessoais usam medicineStorage com chaves library-stars-v1 e desk-cards-v1. O baralho de erros deriva dos IDs presentes nos 40 simulados recentes. Os estados FSRS têm IDs separados por origem.

## Cirurgia, cartões e acervo · 18 de dezembro de 2026

O módulo labScalpel posiciona o instrumento pelo ponto de interseção do raio. A pinça reduz a força sobre vértices já aproximados pela sutura. O trajeto de cada corte usa a superfície de referência do início do arrasto. A parede interna tem três faixas de vértices e acompanha os deslocamentos. O limite de 24 aberturas por modelo continua ativo.

A cópia de cartões pessoais é JSON v1 com agendamento FSRS. O arquivo é privado e contém texto em claro. O importador valida e mostra a quantidade de cartões novos antes de mesclar. A migração 20261218000100_personal_decks.sql cria uma linha por conta com RLS e revisão UUID. Após aplicar em homologação, definir VITE_PERSONAL_DECK_SYNC=true no build habilita o envio manual por Meus cartões. Um conflito de revisão exige nova leitura. A última revisão por data prevalece e um mesmo identificador com texto diferente bloqueia a mesclagem. Não inclui PDFs, anotações do OSCE ou outros baralhos. A prévia local funciona com arquivos sem essa variável.

## Hospital virtual e exploração por camadas

BedsideExam fornece ao LabViewer o perfil do caso e sua frequência respiratória. O modo cirúrgico troca a apresentação do mesmo canvas. A volta preserva a conversa, as medidas e o formulário SOAP durante a consulta. O estado da consulta é temporário. A troca do paciente reinicia os campos. CaseRecord também é usado na oficina de semiologia. labBed carrega os GLBs locais com Draco, acrescenta maca, campo e dois planos derivados dos triângulos anteriores do tronco. Cada plano tem sua própria malha para cortes e suturas. Os eventos da agulha atualizam o marcador antes do quadro seguinte.

## Seleção de sutura e comparação de tecidos

O motor do laboratório mantém o histórico de feridas por identificador de malha. A seleção opcional threadPart filtra os pontos durante a sutura e muda temporariamente a visibilidade. A troca de ferramenta restaura a seleção anatômica. Cortes distintos na mesma malha pertencem ao mesmo grupo.

PathologyCompare usa uma câmera e duas cenas com recortes de viewport em um canvas WebGL. O módulo pathologyPairs gera as geometrias localmente, sem alterar os modelos de referência. O ciclo de animação começa por ação do estudante. A troca de órgão desmonta a comparação anterior e libera geometrias, materiais, controles e renderizador.

## Geometria local e setas

labVolume deriva prismas triangulares na vizinhança das incisões a partir da malha dividida pelo bisturi. A espessura varia com a razão entre as áreas inicial e deformada, limitada para evitar instabilidade em triângulos estreitos. Os nós profundos resistem a parte do deslocamento lateral. A incisão de outro plano usa a superfície de referência do gesto e verifica as camadas anteriores visíveis. A troca de geometria descarta o volume anterior e refaz as faces de contorno. labRefine subdivide arestas compartilhadas da cabeça da maca e suaviza as novas posições.

labRegions seleciona peças dos GLBs locais do Z-Anatomy pelos nomes originais e pelo tipo de tecido. labLabels renderiza identificadores em um alvo WebGL de baixa resolução com a mesma câmera. Os pontos de seta usam os pixels visíveis de cada peça e priorizam a seleção. O limite de marcadores depende da área da tela. Os nomes revelados são associados ao identificador da peça e persistem ao girar o modelo. A renderização extra fica inativa com as setas desligadas ou durante a cirurgia.

## Plano de hoje e histórico de respostas

A chave flora.dayplan.v1 por usuário guarda a data local do plano e identificadores de temas, duração e conclusão dos blocos. O cliente ignora datas anteriores e temas ausentes. Alterações em outra aba atualizam a lista. A sugestão pondera revisões vencidas, revisões de hoje, desempenho abaixo de 70% no último quiz e dificuldade declarada. O limite inicial de 25 minutos por bloco é uma referência para repartir o tempo entre os temas disponíveis.

PracticeLab continua usando sessionStorage para rascunhos e o armazenamento local de Medicina para as 40 entregas mais recentes de cada modalidade. Somente as tentativas com respostas detalhadas contam para a comparação por item. A primeira resposta encontrada em ordem cronológica inversa define a pendência. Uma resposta correta sem dúvida limpa a pendência daquela questão. Os históricos antigos permanecem legíveis. InterviewReview e as colunas de comparação da biblioteca mantêm o estado apenas no componente.

## Laboratórios interativos de Medicina

SignalLab usa signals.ts para gerar a curva SVG e as amostras de áudio localmente. O avaliador associa cada marca a um único ciclo, com tolerância temporal por modalidade. PathRound usa medicalPathologies, a segunda imagem de cada item e os estágios na ordem editorial. A rodada fica em memória e registra o resultado após a correção da sequência. NeuralLab extruda perfis de um segmento transversal em Three.js e usa raycasting e botões equivalentes. Descarta malhas substituídas e libera o renderer ao sair. Os três módulos usam onLearningEvent do fluxo existente. Apenas os resultados entram nesse fluxo, sem gravação de áudio ou transmissão de interações brutas.

## Vista corporal vertical

O carregador labBed preserva o sistema de coordenadas local do BodyParts3D. A orientação vertical vem da câmera frontal em labEngine. O modelo corporal é identificado por isBody, sem dependência da geometria da maca. bodyRegions centraliza os enquadramentos. O vestuário adicional é filho da superfície, fora da seleção por raio e oculto ao usar o bisturi, com a cobertura de base mantida pelo material.

## Dissecção por sistemas

O comando node scripts/buildDissection.mjs recompõe o GLB a partir do acervo local, usando draco3d e meshoptimizer já presentes no lockfile. O arquivo pronto é distribuído em public/medicine/models. Em labBed a superfície e o subcutâneo ocupam os índices 0 e 1. Os elementos seguintes têm a propriedade system e a interface usa bodyMask para alternar visibilidade sem remontar o modelo. O teste de profundidade e o stencil separam as coberturas do conteúdo profundo. A renderização pula as malhas sob uma cobertura íntegra. A espessura e o afastamento são parâmetros visuais, sem unidades clínicas.

## Ajuste multiescala e vasos

O gerador aplica uma grade compartilhada às malhas profundas usando a superfície da pele e a busca de vizinhança do three-mesh-bvh. Os passos da grade são 0,15, 0,09 e 0,055. O gerador verifica a redução da soma de distâncias externas em uma amostra a cada cinco vértices por grupo antes de gravar o GLB. Os dados permanecem locais.

labVessel ancora cada abertura com coordenadas baricêntricas, acompanha a respiração e associa a pinça a uma entrada do histórico. A abertura usa o descarte de fragmentos compartilhado com a ferramenta Janela. Há até 48 partículas instanciadas por lesão e até 24 entradas no histórico. A pausa do fluxo e a pinça local interrompem a emissão, preservando a queda das gotas existentes. As partículas são visuais e não simulam dinâmica de fluido em superfícies. O descarte de recursos acompanha a reversão do histórico e a desmontagem do visualizador.
