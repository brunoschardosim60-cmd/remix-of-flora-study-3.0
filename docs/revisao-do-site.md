# Revisão do site — como funciona e o que juntar, tirar e melhorar

Revisão feita em 21/12/2026 no ramo `medicina/atlas-unificado`, depois da camada 4. Abri as telas de Medicina no navegador, no computador e no celular, em modo visitante. A plataforma principal foi lida pelo código, porque no modo visitante ela fica sem dados do Supabase.

## 1. Como o site funciona hoje

### Plataforma principal

| Etapa | Tela | O que faz |
| --- | --- | --- |
| Entrada | `/auth`, `/onboarding` | Login e perfil de estudo: ENEM ou concurso. A barra inferior muda conforme o perfil. |
| Início | `/` | Cronograma, revisões do dia e atrasadas, metas e resumo da semana. `/cronograma` só redireciona para cá. |
| Estudar | `/notebooks` | Cadernos com editor, compartilhamento e mesa de estudo. O "Caderno médico" e a "Mesa" de Medicina abrem estas mesmas telas. |
| Tutora | `/flora` e o painel lateral da Flora | Conversa com a IA. O painel lateral já lê fotos (OCR) e explica passo a passo. |
| Treinar | `/banco`, `/banco-concurso`, `/simulado-semanal`, `/simulado-enem`, `/quiz-battle`, `/redacao` | Banco de questões ENEM, banco de concurso, simulado adaptativo de 10 questões, simulado ENEM com tempo fixo, batalha ao vivo e redação. |
| Acompanhar | `/analise`, `/settings` | Desempenho e configurações. `/metas` só redireciona para Configurações. |
| Medicina | `/medicina` | Abre em outra aba, com menu próprio. |

### Medicina

O menu tem 5 grupos e 21 telas.

| Grupo | Telas | O que existe |
| --- | --- | --- |
| Meu semestre | Agenda e desempenho, Plano semanal | Agenda, disciplinas, provas e horas da semana. |
| Anatomia · Corpo | Órgãos e camadas, Sistemas, Gestação e desenvolvimento | Atlas 2D com 465 estruturas em 6 camadas. 11 sistemas em abas (visão, anatomia, fisiologia, treino). 11 fases da fecundação ao envelhecimento. |
| Anatomia · Explorar 3D | Flora Atlas, Histologia e sentidos, Patologia | Corpo 3D por regiões e camadas, 12 sistemas em ação, viagem pelo sangue, gestação 3D, Flora Lab com 28 modelos, 13 trajetos "Por dentro" e o "Estúdio" antigo. Microscópio com olho, boca e tecidos. 5 casos de patologia. |
| Prática e revisão | Flashcards, Simulado cronometrado, Identificação, Questões, Erros | Flashcards com o algoritmo FSRS (atlas, patologia e instrumentos). Simulado com as 53 questões do banco. Identificação digitando o nome. Caderno de erros. |
| Hospital virtual | Consulta 3D, Semiologia, Casos clínicos, Estação OSCE, Instrumentos, Cenários cirúrgicos | 4 pacientes na consulta com exame no corpo 3D. 12 módulos de semiologia com ausculta, 6 laudos e prontuário SOAP. 5 casos clínicos. OSCE com os mesmos 5 casos. 38 instrumentos. 4 cenários cirúrgicos com 7 etapas. |
| Biblioteca médica | Biblioteca, Fontes e segurança | Fichas e links para fontes. 117 fontes cadastradas. |

## 2. O que dá para juntar

Cada item lista o que existe hoje e a proposta de uma função única e mais completa.

1. **Dois visualizadores 3D do mesmo corpo.** O Flora Atlas e o "Estúdio" ("Corpo humano em 360°", cerca de 2.700 linhas em `Anatomy3DStudio.tsx`) mostram o mesmo corpo. **Proposta:** levar para o Flora Atlas o que só o Estúdio tem (índice de estruturas por nível e busca) e tirar o Estúdio.
2. **Sistemas em 2D e em 3D.** "Sistemas" (11, em abas) e "Corpo em ação" (12, em 3D) explicam a mesma coisa em lugares diferentes. **Proposta:** uma tela só, com o 3D no centro e as abas de fisiologia e treino ao lado.
3. **Gestação em três lugares.** A linha do tempo 2D, o laboratório da primeira semana e da neurulação e a gestação 3D por semana. **Proposta:** uma linha do tempo única, da fecundação ao parto, em que cada fase abre o 3D certo.
4. **Sangue por fora e por dentro.** "Viajar pelo sangue" segue uma hemácia por fora até um órgão. Os trajetos "Por dentro" do coração mostram o caminho por dentro. **Proposta:** um circuito contínuo pelos trajetos que já existem: coração direito, alvéolos, coração esquerdo, aorta e rim. Faltam só as ligações.
5. **Três jeitos de identificar estruturas.** "Identificação" (digitar o nome no atlas 2D), o baralho "Anatomia" dos flashcards (imagem coberta no mesmo atlas) e "Praticar no modelo" no 3D. **Proposta:** um treino único, com a revisão espaçada (FSRS) dos flashcards, que sorteia peças do 2D, do 3D e dos trajetos.
6. **Questões e Simulado.** Os dois usam o mesmo banco de 53 questões. **Proposta:** uma tela "Questões" com um botão "Modo prova" que liga o cronômetro.
7. **Casos clínicos e OSCE.** Usam os mesmos 5 casos; o OSCE só acrescenta o tempo. **Proposta:** uma tela "Casos" com um botão "Modo estação".
8. **Pacientes diferentes em cada etapa.** Consulta 3D (4 pacientes), Laudos (6), Casos (5) e OSCE trazem pessoas diferentes. **Proposta:** o mesmo paciente percorre entrevista, exame físico, laudos, decisões e síntese. A prioridade "Hospital, anamnese e OSCE" de `revisao-medicina.md` já pede isso.
9. **Cirurgia em três lugares.** Instrumentos (38), Cenários cirúrgicos (etapas em 2D) e Cirurgia 3D no Lab (bisturi, pinça, agulha e sutura, aberta a partir da consulta). **Proposta:** um "Centro cirúrgico" em sequência: reconhecer os instrumentos, fazer o checklist da OMS e operar no 3D.
10. **Histologia e o Lab.** "Olho e visão" e "Célula, tecidos e órgãos" do microscópio têm hoje o olho em corte e a célula em 3D no Lab, sem ligação entre eles. **Proposta:** botões nos dois sentidos, lâmina ↔ modelo 3D.
11. **Biblioteca e Fontes.** São duas entradas no mesmo grupo. **Proposta:** uma Biblioteca com a aba "Fontes e segurança".
12. **Agenda e Plano semanal.** O plano semanal é um formulário curto. **Proposta:** colocá-lo dentro da Agenda.

Na plataforma principal:

13. **Simulado semanal e Simulado ENEM.** São duas telas de prova com tempo. **Proposta:** "Simulados" com dois modos.
14. **Banco ENEM e Banco concurso.** São duas telas de cerca de 1.900 linhas cada, com a mesma função e quase nenhum código em comum (só o painel de alternativas). **Proposta:** um motor de banco de questões com filtro por objetivo. É a maior economia de código do site, mas também a mudança mais arriscada. Faça com testes antes.
15. **Dois algoritmos de revisão espaçada.** A plataforma usa SM-2 (`flashcardScheduler`) e a Medicina usa FSRS, mais moderno. **Proposta:** usar o mesmo código FSRS nas duas, com os dados de cada uma separados, para manter a Medicina à parte como pede o brief.

## 3. O que dá para tirar

- **O Estúdio 3D antigo**, depois de levar o índice e a busca para o Flora Atlas (item 1).
- **"Simulado cronometrado" e "Estação OSCE" como itens do menu.** Viram modos de Questões e de Casos (itens 6 e 7).
- **"Plano semanal" e "Fontes e segurança" como itens do menu** (itens 11 e 12).
- **A página "Explicar foto" (`/explica-foto`).** O painel da Flora já lê a foto e explica passo a passo. O item do menu pode abrir o painel direto na câmera.
- **"Minhas metas" no menu principal.** A página só redireciona para Configurações. Ou o item aponta direto para lá, ou as metas voltam a ter tela própria.

Com isso, o menu de Medicina passa de 21 para 15 telas, sem perder nenhuma função.

## 4. O que colocar e melhorar

### Mais importante

- **Progresso na nuvem.** A tabela `medicine_progress` do Supabase guarda nível, favoritos, respostas, erros e casos. Ficam só no navegador:
  - a revisão espaçada dos flashcards;
  - o histórico de simulados e OSCE;
  - a agenda e o plano;
  - os módulos concluídos de semiologia;
  - as lâminas vistas no microscópio;
  - o progresso do estudo guiado e das camadas dos órgãos.

  Ao trocar de computador ou de celular, ou ao limpar o navegador, isso se perde.
- **Banco de questões pequeno.** São 53 questões: 7 Iniciante, 17 Ciclo básico, 14 Ciclo clínico, 10 Internato e 5 Residência. É pouco para treino real. **Proposta:** crescer por sistema, sempre com fonte, e criar questões respondidas clicando na estrutura do 3D.
- **Patologia com 5 casos.** Faltam pares de diagnóstico diferencial com lâmina, como `revisao-medicina.md` já propõe.

### Expandir o que já existe

- **Flashcards do 3D:** peças do Lab (coração, olho, célula, néfron), pontos dos 13 trajetos e camadas do olho.
- **Erros que voltam ao lugar certo:** errar uma peça do coração reabre o coração 3D com a peça marcada.
- **Próximos candidatos já listados:** estômago e intestino grosso por dentro, mitose, hemácias e vírus mais detalhados, valvas batendo no coração do atlas e camadas do útero.

## 5. Problemas encontrados no teste

1. **Histologia e Patologia não aparecem no menu.** A aba "Explorar 3D" leva sempre ao atlas 3D em tela cheia. As duas telas só abrem por botões dentro do 3D: a régua de zoom no nível "tecido" e "Comparar patologias".
2. **Atlas 2D apertado em telas médias.** Com cerca de 1.000 px de largura, o cartão "Integração estrutura–função" fica numa coluna estreita ao lado do zoom. No celular está certo.
3. **Texto colado na Patologia.** Aparece "Investigar cinco casosImagem ampliável", sem espaço entre o botão e a legenda (`MedicalPathologyLab.tsx:146`).

## 6. Ordem sugerida

1. Corrigir os três problemas acima, que são rápidos.
2. Levar todo o progresso de Medicina para a nuvem.
3. Juntar Questões com Simulado e Casos com OSCE. É pouco risco e reduz o menu.
4. Treino único de identificação com FSRS (2D, 3D e trajetos).
5. Unir os dois visualizadores 3D e tirar o Estúdio.
6. Sistemas e gestação em uma tela cada. Circuito contínuo do sangue.
7. Paciente único da consulta ao OSCE. Centro cirúrgico.
8. Na plataforma principal: Simulados, motor único de banco de questões e FSRS.

## 7. O que já foi feito (21/12)

- **Tela principal:** sem a barra lateral; voltaram o cabeçalho com os botões e o painel com saudação, sequência e semana. Medicina abre na mesma aba.
- **Atlas 3D:** os nomes com "?" foram corrigidos pela posição das malhas ("Ramos da artéria coronária direita" e "Rede arterial do septo nasal"). Tocar num órgão o isola ali mesmo, com coração batendo e pulmão respirando. A patologia abre dentro do atlas. O Estúdio 360° saiu.
- **Menu de Medicina:** ficou com cinco áreas. Histologia, Desenvolvimento 2D, a tela de Patologia e o Hospital virtual saíram; Instrumentos virou aba própria; a Estação OSCE virou um modo do Simulado. Os problemas 1 e 3 da seção 5 deixaram de existir com isso.
- **Laboratório:** corpos sem a bermuda pintada; cabeça com tom de pele único, olhos e as duas metades iguais.

