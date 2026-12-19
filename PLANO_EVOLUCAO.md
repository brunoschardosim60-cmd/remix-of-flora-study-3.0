# Plano de evolução

| Ordem | Entrega | Critério de saída |
|---|---|---|
| P0 · contenção | Responsável pelo Supabase deve verificar se a versão vulnerável foi implantada, restringir as funções de migração e preservar registros. Revisar acessos, substituir segredos potencialmente expostos, revisar a conta administrativa e invalidar sessões afetadas. | Inventário de exposição e registro das trocas. Sem credencial em respostas ou artefatos públicos. Avaliação do incidente pelo responsável por privacidade. |
| P0 · homologação | Restaurar backup em ambiente isolado. Conferir permissões de perfis, relatórios, anexos, dados de estudo e armazenamento com duas contas, administrador e visitante. Aplicar a nova migração, publicar funções em conjunto e depois o cliente. | Testes negativos por papel, restauração medida, compatibilidade de JWT e funções antigas desativadas ou restritas. |
| P1 · uso diário | Central, grade de 12 semestres, agenda, tutoria e retomada implementadas localmente. Testar com alunas dos ciclos básico, clínico e internato. | Cada participante consegue cadastrar uma prova, retomar um erro e explicar o cálculo semanal sem instruções. |
| P1 · dados | Sincronizar agenda com versão por registro, fila offline, exclusão recuperável e resolução explícita de conflitos. Mapear os estudos antigos por confirmação de titularidade. | Repetir criação e edição em dois dispositivos, queda de rede e recuperação sem perda ou duplicação. |
| P1 · engenharia | Atualizar Zod, Vitest e cadeia matemática separadamente. Consolidar gerenciador de pacotes. Corrigir lint por pasta. | Build reproduzível, sem alertas críticos, sem regressões em PDF, editor, fórmulas e visualização 3D. |
| P2 · formação | Seguir o [roadmap médico](ROADMAP_MEDICINA.md), com validação editorial por especialidade. | Conteúdo rastreável e revisão humana registrada antes do uso institucional. |

## Operação e reversão

A branch de desenvolvimento é local. Não executar migrações na instância real sem comparar o histórico aplicado. A migração histórica neutralizada não redefine contas existentes. A nova regra de privilégios pode exigir ajuste para fluxos administrativos legítimos. Testar primeiro em cópia restaurada. Para reverter a interface, manter os controles de segurança e os dados locais e restaurar apenas o componente afetado. Nunca reativar o antigo exportador de credenciais.

Antes da publicação, definir política de retenção, exportação, exclusão, acesso ao histórico, destino dos anexos enviados à IA e resposta a incidentes. O produto ainda não tem validação de conformidade com a LGPD. Não há serviço novo pago nesta etapa.

O primeiro incremento do atlas imersivo está na branch. Revisar as estruturas com docentes e medir fluidez em dispositivos reais antes de ampliar os modelos.

## 16/12 · Etapa local
A revisão visual com FSRS, o simulado, a estação objetiva, a biblioteca, a mesa com PDF e a sutura manual estão disponíveis na área médica. A próxima etapa deve validar rubricas e alvos anatômicos, medir a interação 3D em aparelhos físicos, incorporar recuperação de tentativas interrompidas e oferecer exportação e sincronização dos novos históricos. Manter a agenda existente e o baralho geral independentes até uma migração testada.

## Evolução por camadas · 18 de dezembro de 2026

Concluídas as etapas de navegação compartilhada, retomada de tentativas, cartões pessoais, favoritos e prática direta no modelo. Próximas prioridades em ordem de dependência são validar permissões com contas de teste, definir resolução de conflitos na sincronização de cartões, revisar o acervo com docentes e medir a simulação 3D em celulares reais.

## Cirurgia, cartões e acervo · 18 de dezembro de 2026

A etapa local cobre bisturi, tração, aspiração, sutura manual, transferência de cartões e busca por instrumentos e anatomia. Antes da ativação da sincronização em produção, aplicar a migração em homologação e verificar duas contas em dois navegadores. Continuam pendentes a validação com a IA remota, avaliação de material didático por docentes e testes em aparelhos físicos com GPU móvel.

## Hospital virtual e exploração por camadas

A consulta integrada à maca, a oficina SOAP compartilhada, a exploração celular e os exercícios de patologia estão implementados localmente. Para avançar em fidelidade, priorizar modelos independentes para anatomias masculina e feminina, validação dos planos por região, áudio de ausculta com procedência, modelos patológicos segmentados e medições de desempenho em aparelhos físicos.
