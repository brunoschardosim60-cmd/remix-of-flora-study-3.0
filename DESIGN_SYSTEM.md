# Flora Medicina · Sistema visual

## Hierarquia

A primeira tela responde a três perguntas. O que estudar agora? O que está marcado? Como estou nesta semana? O próximo passo recebe a única imagem de destaque. A fotografia anatômica existente é decorativa e não serve como evidência clínica. O restante usa texto, ícones Lucide, calendário e barras com valores identificáveis.

| Papel | Claro | Escuro |
|---|---|---|
| Superfície | #FFFFFF | #172622 |
| Texto | #183A33 | #F3F4ED |
| Texto secundário | #526963 | #BCCFC9 |
| Ação | #205647 | #ADDECA |
| Data e tutoria | #90465D | #FFBDCE |
| Divisor | #DCE5DF | #354943 |

Georgia em títulos, tipografia sem serifa do aplicativo em controles e números tabulares para horários. Título principal entre 32 e 46 px. Seções de 24 px, corpo de 14 px, legenda de 12 a 13 px. Intervalos de 4, 8, 12, 16 e 24 px. Cantos de 8 px em controles e 14 px em superfícies. Evitar cartões dentro de cartões e animações contínuas.

## Componentes

- AcademicHome usa duas colunas e passa para uma em até 950 px. A agenda mantém sete dias e usa abreviações. O atalho para adicionar depende da existência de disciplinas.
- AcademicDialogs utiliza o diálogo Radix, campos rotulados, foco visível, mensagens de erro, validação e confirmação para restaurar cópias.
- O gráfico considera a semana local de segunda a domingo. A soma escrita acompanha as barras. Não exibir porcentagem de desempenho para competência sem tentativas.
- Testar teclado, zoom a 200%, tema escuro, tema preto e preferência de movimento reduzido. A revisão com leitor de tela permanece pendente.

Os tokens em src/components/medicine/academic.css têm escopo local. Login, onboarding e páginas legadas ainda usam outros estilos. A próxima migração deve unificar navegação e estados sem sobrescrever os controles dos laboratórios.

## Ambiente de exploração

A vista imersiva ocupa a janela. Fundo petróleo, comandos em verde-menta e cores próprias de cada sistema preservam o contraste do modelo. Os rótulos e ícones de visibilidade acompanham a cor. O eixo inferior revela camadas, a barra superior muda a região e a lateral controla a câmera. No celular, os painéis abrem sob demanda para preservar a área manipulável.

## Medicina · 16/12
A navegação usa rosa para o grupo ativo e verde para o destino. A opção de tema fica no menu lateral. A central oferece quatro acessos rápidos. As telas de estudo usam uma área principal e uma lateral de histórico ou contexto. Em telas estreitas a leitura segue em uma coluna. Na sutura a etapa e a porcentagem acompanham os indicadores de cor e forma. [Tema escuro](docs/evidence/medicina-16/night-home.jpg) · [Celular](docs/evidence/medicina-16/small-home.jpg).

## Evolução por camadas · 18 de dezembro de 2026

Em telas a partir de 1280 px, a navegação geral usa a barra lateral com os mesmos grupos da busca de ferramentas. Em telas menores, os atalhos e a busca continuam acessíveis no cabeçalho. O painel prioriza próxima sessão, metas e cronômetro. Relatórios detalhados ficam em uma região expansível. A área 3D preserva superfície escura e controles próprios para contraste com as malhas.

## Cirurgia, cartões e acervo · 18 de dezembro de 2026

No laboratório, o bisturi 3D marca a posição de contato na superfície. A agulha usa marca verde para entrada, dourada para saída e um anel para o nó. O foco na barra direita aproxima um ponto pendente e Centralizar recupera o enquadramento. Com tração ativa, o comando Soltar permanece disponível durante a aspiração e a passagem da agulha.

## Hospital virtual e exploração por camadas

A lateral de Medicina mantém cinco grupos e os acessos gerais do Flora Study. Cada grupo mostra suas ferramentas em uma faixa horizontal com quebra de linha em telas estreitas. A consulta coloca manequim e entrevista lado a lado, empilhados no celular. O laboratório usa o mesmo componente para exploração, cirurgia e retorno à consulta.
