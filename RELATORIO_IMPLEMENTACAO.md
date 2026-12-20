# Flora Study · Entrega de 15/12/2026

Branch local **codex/flora-central-medica**, criada a partir da main b50f645 do repositório indicado. A cópia anterior em Playground não foi alterada. Sem push, implantação, escrita no banco real, envio à IA ou contratação de serviços.

## O que mudou

A área **Medicina** abre uma central de estudo no lugar do antigo banner. É possível escolher até 12 semestres, criar e editar disciplinas, módulos em texto e atividades, incluir provas, concluir e reabrir estudos, consultar a semana, retomar a última seção e preparar uma sessão com a Flora em sete modos. A área abre em outra aba a partir do painel geral. A grade e a agenda ficam neste navegador por conta, com exportação e restauração JSON.

O painel de migração passou a mostrar apenas inventário autorizado. A criação administrativa com senha fixa foi neutralizada no checkout. Foram ajustados o acesso às funções, o cache de sessão, a leitura de progresso e a revisão de erros. A página administrativa lida com lista inválida e a sala de quiz ausente oferece retorno.

**Atenção imediata.** Se a versão anterior foi implantada, tratar as credenciais como potencialmente expostas. O código local não protege uma implantação já existente. Revisar registros, restringir funções, substituir segredos e avaliar a conta administrativa. O histórico Git ainda contém material sensível. Não divulgar o histórico nem reverter essas proteções.

## Comparação visual

[Antes](docs/evidence/central/antes.jpg) · [Central vazia](docs/evidence/central/central.jpg) · [Com dados sintéticos](docs/evidence/central/agenda-teste.jpg) · [Tema escuro](docs/evidence/central/escuro.jpg) · [Tablet](docs/evidence/central/agenda-820.jpg) · [Celular](docs/evidence/central/agenda-390.jpg) · [320 px](docs/evidence/central/agenda-320.jpg)

[Mosaico inicial](docs/evidence/central/antes-geral.jpg) · [Mosaico final](docs/evidence/central/depois-geral.jpg). As capturas mostram contextos de teste, sem dados de estudantes reais. Antes, a ilustração ocupava aproximadamente 580 px de altura. Na captura preenchida, ocupa cerca de 215 px, deixando os compromissos e as provas visíveis.

## Verificação

| Verificação | Resultado |
|---|---|
| Vitest | 280 testes na base. 288 aprovados em 46 arquivos na versão final. |
| TypeScript | tsc -p tsconfig.app.json --noEmit concluiu sem erros. |
| Produção | npm run build passou. Ainda há pacotes acima de 600 kB. O JavaScript do painel de migração caiu de 443,28 para 2,49 kB e o arquivo de entrada de 631,66 para 569,28 kB, antes da compressão. |
| Chromium | 56 destinos na comparação, incluindo aliases e 18 seções médicas. Na última rodada, nenhum erro de página não tratado. Rotas dinâmicas usam identificadores sintéticos. |
| Fluxo de ponta a ponta com backend simulado | Cadastro no 12º período, edição de estado, recarga, separação entre semestres, prova, exportação e restauração, tutoria, preferência, bloqueio do painel e ausência de escrita após falha de leitura. Larguras de 320, 390, 820, 1320 e 1440 px. |
| SQL | PGlite local com esquema mínimo e identidade simulada. Leitura de inventário negada ao visitante, vazia para estudante e permitida para administrador. Alteração normal de perfil permitida e promoção indevida rejeitada em inserção e atualização. |
| Dependências | npm audit --omit=dev passou de 20 para 6 alertas. Restam 1 alto e 5 baixos. Tiptap alinhado em 3.35.2 após falha de integração. |
| Lint global | Ainda falha. 512 erros e 41 avisos na base, 511 erros e 41 avisos ao final. |

Para repetir o teste de navegador, execute npm run preview -- --host 127.0.0.1 --port 5187 --strictPort após o build. Em outro terminal, execute node scripts/qa/academic.mjs com playwright-core disponível em NODE_PATH e CHROMIUM_PATH apontando para Chromium. FLORA_QA_DIR é opcional para capturas.

## Limites

Esta etapa não homologa produção. A agenda é local, o replanejamento é uma sugestão e os modos de tutoria preparam instruções editáveis. Login externo, respostas reais da IA, permissões da instalação publicada, restauração de backup completo, WebGL em dispositivos reais e revisão científica não foram validados. As funções atualizadas precisam ser publicadas de forma coordenada. O redesenho do restante do aplicativo, FSRS, OSCE, biblioteca editorial e simulados médicos completos permanecem no plano.

[Auditoria](AUDITORIA_PROJETO.md) · [Plano](PLANO_EVOLUCAO.md) · [Design](DESIGN_SYSTEM.md) · [Arquitetura](ARQUITETURA_TECNICA.md) · [Roadmap](ROADMAP_MEDICINA.md)

## Segunda etapa · Atlas 3D imersivo

O endereço /medicina/anatomia/3d abre diretamente o explorador. A tela de estudo anterior continua em Estúdio, inclusive para links diretos de órgãos e trilhas existentes. Use Vista imersiva para retornar.

- A cena permite combinar seis sistemas, mover um recorte lateral progressivo da pele às vísceras, alternar coberturas de tecido, buscar nas malhas carregadas, identificar pelo clique, isolar, ocultar e desfazer ocultações.
- O teste prático tem cinco alvos ósseos. Conta a primeira tentativa de cada questão respondida durante a sessão. Não grava no perfil e não atribui domínio acadêmico.
- A comparação de patologias usa o módulo anterior. Não há pares de malhas 3D normal/patológica. A cobertura é a do acervo existente. Traduções, estruturas, proporções e nomenclatura precisam de revisão docente. A superfície tem acabamento didático. O recorte não reconstrói superfícies internas nem equivale a uma tomografia.
- [Vista inicial](docs/evidence/atlas-imersivo/atlas-start.jpg) · [Tórax e vísceras](docs/evidence/atlas-imersivo/atlas-cut.jpg) · [Estrutura isolada](docs/evidence/atlas-imersivo/atlas-solo.jpg) · [Celular](docs/evidence/atlas-imersivo/atlas-mobile.jpg) · [Identificação](docs/evidence/atlas-imersivo/atlas-quiz.jpg).
- Validação local com WebGL 2 em Chromium por software, largura de 1360 e 390 px. Seleção do peitoral, isolamento, deslocamento do recorte, identificação correta da clavícula e avanço para o fêmur. Build, TypeScript, lint dos arquivos novos e 291 testes em 47 arquivos passaram. Desempenho de GPU e toque em aparelho físico não medidos.
- Modelos Z-Anatomy / Gauthier Kervyn e colaboradores, base BodyParts3D / DBCLS. [Créditos e alterações do acervo](public/medicine/models/ATTRIBUTION.md). As vistas adaptadas dos modelos mantêm a licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Aplicados materiais, iluminação e recortes em tempo real.

## Flora Lab — exploração interna no atlas 3D

Na rota /medicina/anatomia/3d, abra Laboratório. O parâmetro lab aceita heart, lung, brain, liver, left, right, bacillus, coccus, dna ou hb. O acesso sem login pertence somente à prévia local. O laboratório roda em WebGL 2 com recursos locais.

- Nos seis modelos de órgãos do [Human Reference Atlas](public/medicine/models/ATTRIBUTION.md), a opção **Janela** do bisturi abre janelas na malha tocada. Ajuste o raio e toque de novo para atingir a próxima superfície visível. Há até 24 aberturas reversíveis por modelo. **Concluir** volta à identificação. Também há corte por plano, separação, ocultação e isolamento.
- **Entrar no modelo** recoloca as estruturas em posição e remove o corte plano. A câmera parte da estrutura selecionada ou de uma vista inicial. No coração, começa no ventrículo esquerdo em direção à valva mitral. Arrastar muda a direção. A roda, WASD e os botões movem a câmera. A luz é ajustável. Trocar de modelo ou restaurar descarta o estado de exploração.
- Foram aplicadas texturas procedurais, variações de brilho e relevo às superfícies. O modelo cardíaco interno é de Kristen Browne e Heidi Schlehlein, via [NIH 3D](https://3d.nih.gov/entries/3DPX-020966), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). As capturas mostram as adaptações visuais e os recortes. O laboratório não interpola estruturas ausentes, não modela volumes histológicos nem simula deformação ou resistência do tecido. A câmera atravessa superfícies e pode mostrar espaços sem correspondência anatômica. O material é didático e requer revisão docente.
- Dois esquemas bacterianos sem escala e dois modelos moleculares experimentais, DNA 1BNA e hemoglobina 2DN2, são cenas independentes. As esferas permitem consultar o elemento, o átomo, o resíduo, a cadeia e as coordenadas originais. [Referências e tratamento dos dados](public/medicine/molecules/REFERENCIAS.md).
- [Abertura localizada](docs/evidence/flora-lab/atlas-opening.jpg) · [Vista interna](docs/evidence/flora-lab/atlas-final-heart.jpg) · [Bacilo](docs/evidence/flora-lab/atlas-bac.jpg) · [DNA](docs/evidence/flora-lab/atlas-dna.jpg) · [Ferro no grupo heme](docs/evidence/flora-lab/atlas-iron.jpg) · [Tela estreita](docs/evidence/flora-lab/atlas-final-mobile.jpg).
- Verificações em Chromium com WebGL 2 por software, larguras de 1360, 390 e 360 px. Foram abertos os dez modelos, testados os seis interiores anatômicos, os cortes sucessivos com desfazer, a seleção molecular, os links diretos e o retorno ao atlas. Não foi medido desempenho em dispositivo móvel físico.

## Flora Lab — movimento e afastamento de tecidos

- Em /medicina/anatomia/3d?lab=heart e /medicina/anatomia/3d?lab=lung, a barra de reprodução permite pausar, mudar a velocidade e percorrer o ciclo. A preferência do navegador por movimento reduzido inicia a cena em pausa. As referências de reprodução a 1× são 72 batimentos ou 15 respirações por minuto.
- O coração combina deformação atrial, encurtamento e torção ventricular e deslocamento das valvas. A câmera interna acompanha o movimento da sua posição de entrada. **Fluxo** exibe hemácias ampliadas em rotas esquemáticas e torna as paredes semitransparentes na vista externa. Os trajetos representam a direção da circulação descrita pelo [NHLBI](https://www.nhlbi.nih.gov/health/heart/blood-flow). A sequência de eventos segue o [ciclo cardíaco](https://openstax.org/books/anatomy-and-physiology-2e/pages/19-3-cardiac-cycle). Nos pulmões a expansão é maior nas bases e o movimento acompanha as [fases respiratórias](https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing).
- **Bisturi** registra um traço sobre uma estrutura. Durante o traçado, o ciclo fica parado para estabilizar a seleção. Ao soltar, a malha ganha bordas independentes e a reprodução anterior é retomada. **Pinça** permite puxar uma borda. O controle **Afastar** ajusta o afastamento conjunto das incisões. O histórico de até 24 operações se limita ao modelo atual e combina incisões e janelas circulares.
- As animações são aproximações didáticas sobre as superfícies do [Human Reference Atlas, CC BY 4.0](public/medicine/models/ATTRIBUTION.md). As amplitudes, trajetos vasculares adicionais e tempos foram escolhidos para visualização. Não há cálculo clínico de fluxo, pressão, contato das valvas, sangramento ou resistência do tecido. Em algumas vistas podem aparecer interseções ou lacunas nas malhas. Não usar para planejamento ou treinamento cirúrgico.
- Validação em Chromium com WebGL 2 por software, em 1360 e 390 px. Incisão em movimento e desfazer, arraste da borda de 60% a 100%, animação interna, mudança de fase, ativação de fluxo e incisão pulmonar. Build, TypeScript, lint dos arquivos envolvidos e 300 testes passaram. Sem medição em celular físico.
- [Bordas afastadas](docs/evidence/flora-lab/atlas-grip.jpg) · [Enchimento com fluxo](docs/evidence/flora-lab/atlas-inside-stream.jpg) · [Ejeção](docs/evidence/flora-lab/atlas-beat-in2.jpg) · [Circulação](docs/evidence/flora-lab/atlas-stream.jpg) · [Pulmões](docs/evidence/flora-lab/atlas-lungcut.jpg) · [Tela estreita](docs/evidence/flora-lab/atlas-cut-mobile.jpg).

## Flora Lab — sangramento visual e tração localizada

**Bisturi** abre a malha e inicia o efeito de sangramento, habilitado por padrão. **Sangue** alterna a visualização das gotas e do brilho nas margens. As gotas seguem caminhos descendentes entre vértices vizinhos. O efeito acompanha as deformações do órgão. **Janela** continua disponível como recorte circular.

**Pinça** aparece após a primeira incisão. Segure o tecido perto da borda e arraste. A tração é distribuída por distância ao longo da superfície conectada, diminuindo conforme se afasta do ponto selecionado. Solte para observar o retorno elástico. Para conservar a posição, ative **Manter tração** antes de puxar e use **Soltar** ao terminar. A pinça segura um ponto de cada vez. O ajuste **Afastar** continua controlando o conjunto dos cortes.

A profundidade da margem, a elasticidade e as gotas são aproximações visuais. O efeito depende da geometria local e não mede perda de sangue, lesão vascular ou forças reais. A incisão interrompe temporariamente a animação do ciclo enquanto se traça a linha. O modelo retoma a reprodução ao soltar. Ao desfazer uma incisão, o laboratório remove os efeitos vinculados a ela.

Capturas do Chromium com WebGL 2 por software, nas larguras de 1360 e 390 px, usando as [superfícies HRA com adaptações visuais](public/medicine/models/ATTRIBUTION.md). [Incisão](docs/evidence/flora-lab/atlas-wetcut.jpg) · [Tração mantida](docs/evidence/flora-lab/atlas-clamped2.jpg) · [Após soltar](docs/evidence/flora-lab/atlas-released.jpg) · [Pulmões](docs/evidence/flora-lab/atlas-blood-lung.jpg) · [Tela estreita](docs/evidence/flora-lab/atlas-wet-mobile.jpg).

## Flora Lab — escoamento, aspiração e fechamento da incisão

No laboratório, arraste **Bisturi** sobre o modelo. O painel da incisão passa a oferecer os controles abaixo.

- **Sangramento** regula a alimentação dos filetes em todos os cortes da cena. **Estancar** interrompe a entrada e mantém o líquido já presente. **Retomar** restaura a intensidade. **Sangue** alterna apenas a exibição.
- **Aspirar** remove o líquido dentro do círculo do aspirador enquanto o botão do mouse ou o toque é mantido. Com a fonte ativa, o sangue volta a se acumular. A animação calcula transferências entre trechos da superfície conforme a inclinação, cria acúmulos locais e desprende gotas que caem.
- **Pontos** usa agulha, tração e nó manuais desde a revisão de 16/12. A sequência abaixo substitui o fechamento automático da primeira versão.
- A intensidade é uma escala gráfica, sem unidade clínica. A simulação utiliza percursos aproximados na superfície, uma fonte ajustável e posições de ponto geradas automaticamente. As gotas livres não simulam colisões com outros órgãos. A geometria fechada preserva a linha da incisão. O modelo não reproduz coagulação, pressão vascular, cicatrização ou técnicas de sutura.

[Escoamento](docs/evidence/flora-lab/atlas-drip.jpg) · [Aspiração](docs/evidence/flora-lab/atlas-vacuum.jpg) · [Primeiro ponto](docs/evidence/flora-lab/atlas-first.jpg) · [Incisão fechada](docs/evidence/flora-lab/atlas-sewn.jpg) · [Tela estreita](docs/evidence/flora-lab/atlas-mobile-stitch.jpg). Modelos do [Human Reference Atlas com adaptações visuais](public/medicine/models/ATTRIBUTION.md).

## 16/12/2026 · Sutura manual e central médica

### Incisão em tempo real

Na rota /medicina/anatomia/3d?lab=heart, escolha Bisturi. Enquanto o ponteiro se move, a malha abre sobre a superfície inicial do gesto. Ao soltar, o simulador registra uma única incisão. O gesto termina quando perde contato, retorna sobre o próprio traço ou alcança uma descontinuidade. Em uma sequência de onze arrastes na mesma vista, a versão anterior registrou nove incisões e a nova registrou sete. A abertura acompanha a parte atingida enquanto o ciclo se move após o gesto.

[Durante o arraste](docs/evidence/medicina-16/after-live.jpg) · [Antes dos ajustes](docs/evidence/medicina-16/before-multi.jpg) · [Após os ajustes](docs/evidence/medicina-16/after-multi.jpg)

Em Pontos, arraste a agulha da marca verde até a dourada. Em seguida, puxe o círculo para longe e veja as bordas se aproximarem. Contorne o anel para fixar o ponto. O contador avança ao concluir a volta. Cancelar solta o ponto em andamento. Desfazer ponto retira o último nó. Os alvos são determinados pela malha. Os gestos são uma interação didática. Não há cálculo de penetração, atrito, resistência real do fio ou lesão vascular.

[Marcas](docs/evidence/medicina-16/man-ready.jpg) · [Agulha](docs/evidence/medicina-16/man-pass.jpg) · [Tensão parcial](docs/evidence/medicina-16/man-half.jpg) · [Nó](docs/evidence/medicina-16/man-circle.jpg) · [Ponto fechado](docs/evidence/medicina-16/man-done.jpg) · [Toque emulado com batimento](docs/evidence/medicina-16/touch-circle.jpg)

### Acesso por área

| Área | Rota | Entrega e limites |
|---|---|---|
| [Central](docs/evidence/medicina-16/night-home.jpg) | /medicina | Menu e temas da área médica, grade clicável, sugestões de sete dias para estudos atrasados. A disponibilidade usa uma janela diária comum. |
| [Instrumentos](docs/evidence/medicina-16/new-lens.jpg) | /medicina/procedimentos/instrumentos | Lupa de 2,5× nas imagens do catálogo existente, com movimento por ponteiro. |
| [Hospital](docs/evidence/medicina-16/night-case.jpg) | /medicina/clinica/osce | Estações com casos fictícios do acervo, dados por etapa, tempo limite, justificativa e comparação final. Só as alternativas têm nota. As justificativas duram a sessão. |
| [Revisão](docs/evidence/medicina-16/cards.jpg) | /medicina/praticar/cartoes | FSRS para anatomia, patologia e instrumentos. Oclusão por coordenadas nas duas primeiras coleções. A autoavaliação é separada da pontuação de prova. |
| [Simulado](docs/evidence/medicina-16/new-score.jpg) | /medicina/praticar/simulado | Banco atual, filtro por sistema, sorteio, relógio, respostas comentadas e erros integrados à revisão. A prova aberta é descartada ao sair. |
| [Mesa de estudo](docs/evidence/medicina-16/new-desk.jpg) | /medicina/mesa | Uma página local por perfil com PDF ao lado, editor, imagens, desenho, fórmulas e tabelas. Até oito versões, sujeitas ao espaço do navegador. Reabra o PDF em nova sessão. |
| Flora IA | /medicina/mesa | Onze modos de preparação de pedido. Inclusão opcional de até 5.000 caracteres extraídos da página atual e 4.500 das anotações. Sem OCR. O conteúdo é apresentado para conferência. A prévia local bloqueia requisições externas. |
| [Biblioteca](docs/evidence/medicina-16/new-library.jpg) | /medicina/biblioteca | Busca local de patologias, achados, exames, referências e acesso a portais externos. A consulta farmacológica continua no [Bulário da Anvisa](https://www.gov.br/anvisa/pt-br/sistemas/bulario-eletronico). Para protocolos, consultar o [Ministério da Saúde](https://www.gov.br/saude/pt-br/assuntos/pcdt). |

### Verificação local

Build de produção, TypeScript, lint dos arquivos alterados e 310 testes em 53 arquivos. O build ainda alerta para pacotes grandes. Chromium com WebGL por software, mouse a 1360 px e toque emulado a 390 px. Verificados fechamento e retirada do ponto, casos cruzados, cartões após recarga, erros do simulado, estação de seis etapas, segunda página de PDF sintético, rascunho no chat, persistência da edição e restauração de versão, tema escuro, troca de semestre e reagendamento. As telas novas foram verificadas a 390 px e o menu a 320 px. As imagens contêm apenas dados de teste.

O trabalho é local. Continuam pendentes a revisão docente de conteúdo e coordenadas, validação em dispositivos físicos, modelos 3D pareados de patologias, IA conectada, sincronização dos novos módulos e adoção do desenho fora da área médica. O acesso de visitante é exclusivo do servidor local de prévia. O controle de acesso da aplicação foi preservado.

## Navegação compartilhada e revisão de erros

O painel geral, Cadernos e Mesa de estudo compartilham a busca de ferramentas. Medicina abre em aba independente, com menu dedicado e agenda própria. A seta no topo permite voltar ao painel.

A criação de cadernos foi unificada em /notebooks. O envio do atlas pode criar uma primeira página com o material escolhido, com ou sem modelo. A mesa de PDF fica em /notebooks/mesa. Os dois endereços médicos anteriores redirecionam para a ferramenta geral e preservam o contexto médico. O rascunho da mesa continua local e separado dos cadernos sincronizados.

Em Simulado, o histórico permite refazer só os itens errados ou em branco. A nova tentativa guarda um resultado separado. No navegador de teste, uma prova com dois erros gerou duas questões de revisão. O percurso do atlas até o formulário de criação foi conferido com a seleção Coração. A gravação remota de um caderno depende de sessão conectada e ficou fora do teste local.

## Evolução por camadas · 18 de dezembro de 2026

O painel passou a destacar a próxima sessão e a manter as ferramentas gerais visíveis. A mesa de estudo transforma trechos em cartões. Simulado e OSCE recuperam respostas, anotações e prazo na mesma aba. O resultado permite preparar uma prova oral com a Flora. A biblioteca guarda favoritos e prepara perguntas de leitura. O laboratório permite repor a última estrutura ocultada, preservar camadas ao isolar e praticar identificação na malha.

Foram conferidos no navegador o painel em computador e celular, os temas claro e escuro, a retomada das duas modalidades, a revisão de erros com FSRS, a seleção de texto para cartão, a persistência de favoritos e a seleção no coração 3D. A suíte de 310 testes passou e três testes adicionais passaram para recuperação, expiração e rascunho inválido. O build foi concluído com alerta de pacotes grandes. A prévia de visitante não valida respostas remotas da IA nem sincronização. Não houve publicação em produção.

## Cirurgia, cartões e acervo · 18 de dezembro de 2026

No coração 3D, foram testados o arrasto com o bisturi antes da soltura, tração com pinça, aspiração, a passagem da agulha, a tensão, o nó e a retirada do ponto. Em navegador com largura de 390 px, o teste fechou 7 de 7 pontos. O ensaio de 11 traços cruzados registrou sete incisões e 18 locais de sutura. Algumas trajetórias encontram espaços vazios ou superfícies já abertas. O foco aproximado e a restauração para 0 de 24 aberturas foram verificados. O teste de geometria também exercita 24 tentativas de incisão sobrepostas e verifica o retorno dos vértices ao fechar.

O teste de transferência exportou um cartão revisado e importou o mesmo arquivo sem duplicá-lo. Em PostgreSQL local via PGlite, duas contas fictícias verificaram leitura, gravação, bloqueio de conta alheia, rejeição de acesso anônimo e controle de revisão. A migração não foi executada em servidor remoto. A pesquisa encontrou Estetoscópio e abriu Coração no atlas. A compilação e a tipagem passaram. O build ainda indica pacotes acima de 600 kB.

A validação final passou em 318 testes distribuídos por 56 arquivos.

## Hospital virtual e exploração por camadas

Hospital virtual reúne consulta 3D, semiologia, casos, OSCE, instrumentos e cenários de cirurgia. O registro SOAP permite selecionar relatos do paciente para S e medidas para O. A revisão verifica preenchimento e não julga a qualidade clínica das respostas. A anatomia mantém pranchas, modo 3D, sistemas, histologia, desenvolvimento e patologia. O teste de desenvolvimento compara marcos de fases próximas. Em patologia é possível justificar a escolha de um estágio e confrontá-la com a descrição de referência. Apenas a seleção do estágio é pontuada.

Testes no navegador cobriram ambas as apresentações da maca em computador e largura móvel simulada, pergunta por texto, oximetria, registro em SOAP, seleção de planos e corte no tórax. Também foram verificados o modelo celular, o exercício de cronologia, a revisão de evolução patológica e a abertura e retorno do modelo pulmonar. A IA conectada e a migração de cartões em servidor remoto continuam fora da prévia.

A suíte completa passou em 322 testes. Depois do ajuste final de transição para a tensão do fio, foram repetidos os seis testes de consulta e cirurgia, a tipagem e o build. No navegador foi possível fechar um dos quatro pontos oferecidos no teste do tórax e retornar à consulta com a oximetria preservada. O dispositivo de teste usa WebGL por software e apresentou lentidão em cenas carregadas.

## Sutura em dois planos e comparação de tecidos

Na consulta da maca, o teste em navegador abriu incisões na superfície e no subcutâneo. Após passagem da agulha, tração e nó, a superfície registrou 1 de 4 pontos e o subcutâneo manteve 0 de 4. A oximetria permaneceu no retorno à consulta. As posições de entrada e saída e o gesto de nó continuam guiados.

Em Patologia, a opção Comparar em 3D abre pares de esquemas de pulmão, coração, fígado, rim e circulação cerebral. Arrastar, aproximar e restaurar a vista afeta ambos os lados. Um toque identifica a estrutura. Pulmão, coração e circulação cerebral permitem pausar e percorrer o movimento. As pranchas com fontes e os modelos anatômicos de referência permanecem separados destes esquemas sem escala clínica.

Validação desta etapa concluída com 327 testes em 58 arquivos, checagem de tipos e build. No navegador, os cinco pares responderam à identificação por clique. A comparação cerebral também foi conferida em largura simulada de 390 px.

## Cirurgia no tronco e atlas regional

Na maca, escolha Tórax e Bisturi. Após a primeira incisão, selecione Pinça, ative Manter tração e arraste uma borda. Ao voltar a Bisturi, a camada afastada permanece presa e o corte pode ser iniciado no tecido exposto. Soltar desfaz a tração. A espessura ilustrativa dos três planos anteriores varia com a deformação local. A malha da cabeça recebeu subdivisão e suavização.

No atlas, Órgãos abre o atalho Regiões com setas e nomes. Os seis modelos regionais usam as malhas já licenciadas do Z-Anatomy. D e E indicam os lados do modelo. Setas liga e desliga as indicações e Ocultar nomes permite testar a memória. Toque nos números para revelar respostas. As peças visíveis mudam com a rotação, o corte e o isolamento.

A suíte passou em 331 testes, inclusive verificações de espessura em cortes cruzados, subdivisão da cabeça, identificadores visíveis e seleção dos modelos. A verificação no Chromium incluiu as seis regiões, a alternância individual de nomes, rotação, a vista móvel simulada e os nomes cardíacos. A simulação é didática e carece de validação biomecânica e clínica.

## Separação dos ambientes e camada torácica

A página inicial mantém o cronograma e as ferramentas gerais. Medicina abre em outra aba pelo menu Cursos, pelos atalhos em telas menores e pela busca de ferramentas. A agenda médica permanece na central médica. O progresso da semana considera as durações planejadas dos estudos concluídos no semestre ativo. A preferência anterior de redirecionamento deixou de ser usada, sem excluir dados existentes.

Na maca, Ossos enquadra a caixa torácica. Ver órgãos oculta as 59 peças torácicas. O posicionamento sobre o manequim é aproximado e o bisturi de tecidos não corta os ossos. Não há esqueleto completo na maca.

## Plano diário e revisão das tentativas

O botão Planejar o dia abre a sequência de estudo do painel geral. O aluno escolhe o tempo disponível, altera a duração, prioriza um tema e conclui ou reabre blocos. O plano de hoje direciona Estudar agora, sem alterar o cronômetro nem quitar revisões automaticamente.

As novas entregas do simulado e das estações OSCE mantêm uma correção local com a escolha, o gabarito, o comentário e a referência. Cada resposta pode receber uma marca de dúvida sem impacto na nota. O simulado permite treinar pendências da última resposta por questão. O OSCE repete a estação inteira. As justificativas livres do OSCE aparecem somente na entrega atual.

A segunda leitura da anamnese usa o roteiro do caso para recuperar perguntas essenciais omitidas e reformular perguntas inadequadas. A pessoa pode registrar argumentos para diferentes hipóteses, revisar a síntese e compará-la com o exemplo. A atividade é uma autoavaliação sem nota. A biblioteca permite comparar duas fichas da mesma categoria entre anatomia, patologias e instrumentos e revelar os campos individualmente.

Validação em navegador com plano, retomada de simulado, repetição de estação, debriefing e comparação em largura móvel. Suíte com 338 testes. A prévia usa visitante local, sem validação da IA remota e sincronização.

## Medicina — monitor, casos e neurulação

- Semiologia → Treinar ausculta. Doze traçados sintéticos em três modalidades. Sons de B1 e B2 com reprodução lenta, contagem de ciclos e classificação da regularidade do pulso. O modo só áudio oculta a curva até a correção. Dez segundos servem apenas para o exercício de cálculo.
- Patologia → Investigar cinco casos. Reutiliza a iconografia licenciada do acervo com ampliação de até 5×, pistas, comparação de hipóteses e reconstrução da evolução. A revisão repete casos com erro em qualquer uma das duas etapas.
- Desenvolvimento → Explorar neurulação em 3D. Modelo esquemático do tronco, com cinco estruturas selecionáveis, controle da dobra e treino de identificação. Não representa a cronologia espacial dos neuroporos nem a migração da crista neural.
- Recursos didáticos sujeitos a revisão docente. Sem dados de pacientes, serviços adicionais ou alteração de autenticação.

## Corpo em pé

O laboratório abre no manequim masculino, com troca para o feminino. A consulta usa a mesma apresentação em pé. O menu de regiões enquadra 13 áreas e permite voltar ao corpo inteiro. A navegação mantém as incisões. A pele volta a ficar visível nas regiões sem malhas profundas próprias. Os planos de treino são ilustrativos no tronco e os ossos correspondem à caixa torácica.

## Dissecção de corpo inteiro

A pele e a camada subcutânea agora envolvem o corpo todo. O laboratório combina osso, músculo, nervos e vasos da cabeça às extremidades. A caixa torácica mantém as 59 peças selecionáveis. O menu regional preserva a camada ativa ao trocar entre membros. A incisão identifica o tecido atingido. A pinça atua na borda do corte. Ossos e nervos são protegidos contra o bisturi. Vasos aceitam aberturas locais. Há grupos de estruturas, simplificação geométrica, proporções compartilhadas e encaixe aproximado. A simulação não reproduz todas as fáscias nem a hemodinâmica de um paciente.

## Registro anatômico e lesões vasculares

O ajuste conjunto das malhas profundas reduziu de 61.733 para 28.715 as amostras classificadas como externas à pele de referência, em 169.641 vértices amostrados. A medição usa a orientação da face mais próxima e tolerância de 0,003 na escala interna. É uma verificação geométrica aproximada. Regiões entre dedos, dobras, limites de malha e estruturas muito finas ainda podem ter discrepâncias.

No laboratório em pé, Artérias e Veias isolam as redes. Vasos mostra ambas. Com o bisturi, um toque em vaso exposto abre uma lesão local. No modo de vasos isolados também é possível iniciar o arraste no fundo e cruzar um vaso. Uma lesão por gesto. A pinça atua no ponto tocado ou na lesão selecionada. Soltar vaso permite retomar o fluxo. Pausar tudo atua no conjunto. O aspirador remove partículas sem fechar a lesão.

Os padrões de cor e pulsatilidade são ilustrativos. Referência educacional [Hemorrhage Control, StatPearls](https://www.ncbi.nlm.nih.gov/sites/books/NBK535393/?report=reader). Não há cálculo de volume sanguíneo, circulação colateral, oclusão anatômica a montante ou transecção com dois cotos independentes.
