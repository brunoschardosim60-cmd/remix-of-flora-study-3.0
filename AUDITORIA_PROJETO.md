# Flora Study · Auditoria do projeto

**15 de dezembro de 2026 · base main b50f645 · primeira rodada**

O risco mais urgente é a exposição de segredos pelo código de migração. A melhoria de produto prioritária é orientar o estudo diário. A plataforma já dispõe de uma coleção médica relevante, porém a página inicial de Medicina dedicava quase toda a primeira tela a uma apresentação institucional.

## Alcance e evidências

O inventário da base percorreu 758 arquivos versionados, incluindo 379 em src, 193 em public e 117 em supabase. A leitura detalhada concentrou-se nos caminhos de autenticação, persistência, administração, IA, dados e navegação médica. A inspeção estática de 82 migrações encontrou 59 nomes de tabelas com declaração de RLS e 158 declarações de políticas, incluindo versões substituídas. A contagem não demonstra isolamento efetivo. As políticas, permissões, logs e segredos da instalação publicada não foram inspecionados.

O Chromium abriu as rotas do roteador, aliases, caminhos parametrizados com identificadores sintéticos, página desconhecida e as 18 seções de Medicina. [Mosaico inicial](docs/evidence/central/antes-geral.jpg) e [comparação visual](RELATORIO_IMPLEMENTACAO.md). Os serviços externos foram interceptados. Os resultados cobrem renderização e alguns fluxos interativos. Autenticação externa, correio, vídeo, cobrança, inferência, presença em tempo real e precisão anatômica não foram homologados. Os demais arquivos foram inventariados sem revisão individual linha a linha.

## Achados priorizados

| Prioridade | Evidência na base | Impacto e encaminhamento |
|---|---|---|
| Crítica | painel-migracao, PainelMigracao.tsx e config.toml | A função retornava variáveis de ambiente e credencial privilegiada. A página embutia fontes do servidor. Substituídas por inventário administrativo com campos permitidos. A instalação publicada requer contenção independente. |
| Crítica | Migração de 27/04 com senha administrativa literal | A criação ou redefinição automática foi neutralizada no checkout. O histórico continua sensível. Verificar a conta, revogar sessões, trocar credenciais e revisar acessos antes de distribuir o projeto. |
| Alta | profiles, políticas antigas e concessão ampla de UPDATE | Proteger is_admin contra edição pelo próprio cliente. Nova migração testada em PostgreSQL local com perfis mínimos. Examinar também planos, permissões de suporte, funções privilegiadas e campos de perfis públicos. |
| Alta | migrate-sql e flora-images | A primeira recebia credencial pelo corpo. A segunda não validava a identidade no manipulador. Restrições locais adicionadas. Revalidar clientes e limites por usuário em homologação. |
| Alta | Medicine.tsx e SemiologyAcademy | Progresso local compartilhado entre contas e gravação permitida após erro de leitura. Separação por identificador, remontagem por conta e bloqueio após falha. Conflitos de edição simultânea ainda requerem controle de versão. |
| Alta | public/sw.js | Cache opcional de respostas privadas por URL. Nova versão particiona por sessão. A limpeza ao encerrar a sessão e o ciclo offline completo precisam de teste dedicado. |
| Alta | npm audit --omit=dev | 20 alertas iniciais, inclusive um crítico. Após atualização restam seis, um alto em Zod e cinco baixos ligados a fórmulas. O conjunto de desenvolvimento também tem alertas críticos na cadeia de testes. |
| Média | AdminShell, QuizBattlePlay e AuthCallback | Resposta de usuários incompleta causava exceção e partida ausente mantinha espera. Adicionadas proteções. O retorno OAuth sem token ficou em transição na captura inicial. Validar com provedor de teste. |
| Média | MedicineHome e revisão | Percentuais de 0% apareciam antes de qualquer tentativa e a nota geral misturava níveis. A central separa ausência de evidência e desempenho observado. A revisão de questões podia avançar antes da leitura da explicação. |
| Média | Estudo, ENEM e Medicina | Marcas, cores e objetivos diferentes entre login, onboarding, caderno e área médica. O plano médico anterior dividia horas igualmente. O cadastro inicial ainda privilegia vestibulares e concursos. |
| Média | Carregamento | Modelo pulmonar com 23,25 MB, fotografia de 10,08 MB e CSS médico de aproximadamente 299 kB. Validar dispositivos modestos e carregamento progressivo antes de expandir o atlas. |

## Avaliação acadêmica

O editor já inclui desenho, mídia, fórmulas e PDF. Falta demonstrar recuperação de conflitos, versões, tabelas e relações curriculares persistentes. O algoritmo de cartões é SM-2 com variação aleatória, sem comprovação de FSRS. A prática médica usa um banco local e explicação geral. Uma referência sobre o assunto não prova autoria oficial da questão. A simulação clínica possui etapas e casos predefinidos, sem validação docente ou evidência de OSCE completo. Os dados de tentativas são agregados, insuficientes para calcular retenção longitudinal.

Na base, "Progresso protegido", "domínio" de um nível sem filtro e a classificação de simulado como oficial sem comprovação de proveniência geram confiança excessiva. Não foi demonstrada a fabricação de registros pessoais. Nenhum dado de teste foi inserido no produto.

Referência para revisar permissões e funções privilegiadas no ambiente real em [Supabase, Securing your API](https://supabase.com/docs/guides/api/securing-your-api).

### Verificação complementar do atlas
As malhas segmentadas compartilham referencial, permitindo o recorte progressivo. A fáscia peitoral impedia ver o músculo na apresentação inicial. O novo controle permite ativar as coberturas separadamente. Permanecem limitações de tradução, superfície, cobertura do acervo e validação em aparelhos físicos.

## 16/12 · Revisão interativa
O teste de cortes cruzados reproduziu deslocamento cumulativo e filetes atravessando a abertura. As rotas agora verificam arestas partidas e distância entre extremos. A agenda também recusava dados equivalentes quando os campos estavam em outra ordem. A comparação atual valida e normaliza os dois estados. A revisão visual e a rubrica objetiva dependem de validação docente. Ver [comparação e roteiro](RELATORIO_IMPLEMENTACAO.md).

## Evolução por camadas · 18 de dezembro de 2026

A navegação geral dependia da abertura do menu e o painel exibia muitos relatórios simultâneos. O simulado perdia o progresso na recarga, os erros não geravam revisão espaçada e o isolamento do modelo descartava a seleção de estruturas ocultas. Estas situações foram tratadas. Persistem limitações de armazenamento no dispositivo, tamanho de pacotes e cobertura anatômica.

## Cirurgia, cartões e acervo · 18 de dezembro de 2026

A ponta do fio usava uma origem de tela vazia ao retomar a tração. A troca para aspiração ou pontos também descartava a tração da pinça. As correções preservam a posição do fio e a tração solicitada até tensionar o ponto. Foram adicionadas proteções para perda de captura, saída da janela e toques secundários. Cortes interrompidos por uma lacuna param na borda.

## Hospital virtual e exploração por camadas

A navegação escondia a consulta em submenus separados dos procedimentos. O avatar da entrevista não respondia à exploração do corpo. As áreas agora abrem por tarefa, com cinco entradas principais. A entrevista usa os quatro roteiros fictícios existentes. A animação representa a frequência respiratória disponível e os sons são pulsos sintetizados. As regiões sem achados informam essa limitação.
