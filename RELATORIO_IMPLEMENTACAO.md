# Flora Study · Entrega de 15/12/2026

Branch local **codex/flora-central-medica**, criada a partir da main b50f645 do repositório indicado. A cópia anterior em Playground não foi alterada. Sem push, implantação, escrita no banco real, envio à IA ou contratação de serviços.

## O que mudou

A área **Medicina** abre uma central de estudo no lugar do antigo banner. É possível escolher até 12 semestres, criar e editar disciplinas, módulos em texto e atividades, incluir provas, concluir e reabrir estudos, consultar a semana, retomar a última seção e preparar uma sessão com a Flora em sete modos. A opção no rodapé permite iniciar diretamente em Medicina. A grade e a agenda ficam neste navegador por conta, com exportação e restauração JSON.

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
