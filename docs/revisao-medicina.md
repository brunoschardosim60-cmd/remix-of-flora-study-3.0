# Revisão de Medicina

Esta revisão cobre os módulos e dados do código. Os testes de navegador se concentraram na passagem entre Biblioteca, Patologia, Semiologia e revisão de erros. As prioridades abaixo são propostas de desenvolvimento. A validação clínica do conteúdo segue pendente.

## O que mudou

Os seis casos em `src/lib/diagnosticCases.ts` alimentam a Biblioteca, a aba Laudos clínicos da Semiologia e 18 das 53 questões do banco geral. Os intervalos e pacientes são fictícios. A primeira decisão trabalha a história sem mostrar o laudo. As seguintes avaliam interpretação e limites da conclusão. As questões isoladas do simulado incluem os dados necessários para responder.

Para verificar o fluxo, abra a ficha de espirometria, pratique o caso, erre uma decisão e use Revisar no caderno de erros. O caso respiratório deve reabrir desde a história. O seletor de casos preserva as respostas enquanto a atividade está aberta. O registro de acertos e erros usa o histórico de Medicina.

## Anatomia em duas telas

A área de Anatomia tem duas abas. **Corpo** reúne as pranchas por camadas, os sistemas e a gestação. **Explorar 3D** reúne o atlas tridimensional, o Flora Lab, o microscópio e a patologia. As rotas antigas continuam válidas, e a revisão de erros abre cada módulo no mesmo endereço.

No Explorar, a régua de zoom liga cinco níveis do mesmo órgão: corpo, órgão, tecido, célula e molécula. As teclas 1 a 5 também mudam de nível. O parâmetro `orgao` da URL mantém o órgão ao subir e descer. Ao voltar ao corpo, o atlas mostra as vísceras com uma estrutura grande do órgão selecionada. Os dados ficam em `src/components/medicine/zoomPath.ts`. Quando o nível usa um modelo geral, por exemplo a célula humana genérica do fígado, a tela mostra o aviso "modelo geral".

Para testar sem conta, crie `.env.development.local` com `VITE_DEV_GUEST=true` e rode `npm run dev`. O modo visitante só existe no servidor de desenvolvimento e não acessa dados do Supabase.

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
