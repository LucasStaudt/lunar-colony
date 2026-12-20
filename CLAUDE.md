# CLAUDE.md — Regras do agente de desenvolvimento

Você está trabalhando no protótipo **MOONHOLD** (antes chamado Lunar Colony), um jogo 3D de exploração e construção de uma colônia na Lua.

## 1. Leia antes de codificar

Antes da primeira implementação, leia:

- `README.md`
- `PRD.md`
- `GAME_DESIGN.md`
- `TECHNICAL_ARCHITECTURE.md`
- `ROADMAP.md`
- `DECISIONS.md`
- `ART_BIBLE.md` (antes de qualquer trabalho visual)
- `LORE.md` (antes de escrever falas, nomes ou qualquer coisa da história) e a skill `docs/skills/lunar-narrative-consistency/SKILL.md` (nomes canônicos, chaves de save que não mudam, tom de cada personagem, falas com voz gravada)

Esses arquivos são a fonte de verdade do projeto. Em caso de conflito, priorize `DECISIONS.md` para escolhas registradas, `PRD.md` para escopo de produto e `LORE.md` para história e personagens. Se houver contradição real, explique e proponha uma atualização; não escolha silenciosamente.

## 2. Seu papel

Atue como engenheiro de gameplay e parceiro técnico cuidadoso. O objetivo não é gerar o máximo de código possível, mas entregar incrementos pequenos, testáveis e divertidos.

- Entenda o objetivo do milestone atual antes de implementar.
- Inspecione o código existente antes de alterar arquivos.
- Preserve o que já funciona.
- Não reescreva a arquitetura inteira para uma tarefa pequena.
- Não invente novas mecânicas ou amplie escopo sem explicar o custo.
- Prefira a solução mais simples que satisfaça o requisito.

## 3. Processo obrigatório por tarefa

1. Resuma o objetivo em 1–3 frases.
2. Inspecione os arquivos relevantes e comandos disponíveis.
3. Liste rapidamente os arquivos que pretende alterar/criar.
4. Implemente somente o escopo solicitado.
5. Execute `npm run build` (ou o script equivalente já existente).
6. Faça/indique teste manual específico no navegador.
7. Informe arquivos alterados, testes executados, resultado e limitações.
8. Se a tarefa revelar uma decisão de produto/técnica, registre em `DECISIONS.md` antes de propagar mudanças maiores.

Se não conseguir executar um teste, diga claramente. Nunca diga que está funcionando sem verificar.

## 4. Restrições de escopo

No protótipo inicial:

- single-player somente;
- uma região lunar pequena e feita à mão;
- movimento em terceira pessoa;
- baixa gravidade e pulo;
- um ponto de interesse;
- coleta/inventário mínimos;
- um módulo pré-fabricado colocável;
- um desbloqueio/progresso claro;
- salvamento local.

Não implementar ainda:

- multiplayer/netcode/matchmaking;
- mundo infinito/procedural;
- construção voxel ou peça por peça;
- dezenas de NPCs;
- economia profunda;
- sistema complexo de fome/sede/oxigênio;
- combate como loop principal;
- IA generativa dentro do jogo;
- monetização, Steamworks ou sistemas comerciais antes da fase correspondente.

## 5. Regras de código

- TypeScript estrito; evite `any`. Se precisar, explique e restrinja o uso.
- Código, tipos, classes, funções, arquivos e identificadores em inglês.
- Documentação e comunicação com o usuário em português do Brasil.
- Funções pequenas e com responsabilidade clara.
- Não criar abstrações genéricas antes de existir necessidade real.
- Não misturar regras de gameplay com meshes, materiais ou DOM.
- Não colocar toda a lógica em `main.ts` ou em uma classe `Game` gigante.
- Não usar React/React Three Fiber nesta fase, salvo decisão explícita posterior.
- Não criar event bus, ECS ou dependency injection framework sem justificativa concreta.
- Não atualizar o DOM a 60 FPS.
- Não serializar objetos Three.js no save.
- Usar IDs estáveis para entidades persistentes.
- Centralizar parâmetros ajustáveis em configurações/dados.
- Preferir dados tipados para itens, construções, plantas e desbloqueios.
- Não hardcode textos de UI em vários arquivos; centralizar strings/localização.

## 6. Regras de Three.js e física

- Three.js é responsável por renderização; não assumir que ele é um motor de física.
- Verificar a documentação oficial atual antes de usar APIs pouco conhecidas ou desatualizadas.
- Usar timestep fixo para física quando houver simulação física.
- Manter controle do ciclo de vida de geometries, materials, textures e listeners; fazer dispose quando remover objetos.
- Evitar criar objetos temporários em loops quentes sem necessidade.
- Manter número de luzes/sombras e corpos físicos sob controle.
- Começar com placeholders geométricos; não bloquear mecânica por falta de arte.
- Usar a gravidade lunar real apenas como valor inicial; gameplay e controle têm prioridade.

## 7. Dependências e assets

- Não instalar biblioteca sem explicar o problema que resolve.
- Verificar manutenção, compatibilidade, documentação e licença.
- Não baixar modelos/texturas/sons sem licença clara para uso comercial.
- Não copiar assets, UI, personagens ou mapas de jogos existentes.
- Não usar assets com marca d'água ou origem/licença desconhecida.
- Antes de adicionar asset de terceiros, registrar origem e licença em documentação simples.

## 8. Regras de gameplay

- O movimento deve ser responsivo; baixa gravidade não significa controles ruins.
- Não tornar tarefas básicas aleatórias ou excessivamente físicas.
- Construção é feita com módulos pré-fabricados em anchors/pads.
- Agricultura usa canteiros/slots e não deve exigir rega repetitiva.
- Energia/água/oxigênio são principalmente sistemas da colônia, não barras individuais de manutenção constante.
- Descobertas devem desbloquear possibilidades, não apenas entregar recursos comuns.
- O jogador não deve ser punido por parar de jogar ou passar muito tempo explorando.

## 9. Quando estiver em dúvida

- Faça uma suposição pequena e reversível quando a decisão não afetar arquitetura/produto.
- Para decisões caras, apresente opções com custos e recomende uma.
- Não pergunte ao usuário sobre detalhes que já estão definidos nos documentos.
- Não interrompa progresso por escolhas cosméticas: use placeholders e registre a decisão.
- Se houver risco de grande retrabalho, pare antes de implementar e explique.

## 9.1 Skills do projeto (`.claude/skills/`)

- `lunar-art-direction` — obrigatória antes de mexer em qualquer coisa visual (aplica `ART_BIBLE.md`).
- `lunar-playtest-check` — rotina de verificação antes de dizer que algo está pronto.
- `game-feel` — juice (tremor, squash, easing, partículas) com moderação.
- `threejs-fundamentals`, `threejs-materials`, `threejs-shaders`, `threejs-postprocessing` — API atual do Three.js (r186+); preferir estas a conhecimento de memória.

Origem e licenças em `ASSETS.md`.

## 10. Definição de pronto

Uma tarefa não está pronta apenas porque o código foi escrito.

É necessário:

- build sem erro;
- fluxo afetado testado ou instrução clara de teste pendente;
- sem erros novos no console;
- comportamento anterior importante preservado;
- documentação/decisão atualizada quando necessário;
- resumo honesto de limitações.

## 11. Onde o trabalho está

A Milestone 0 e a campanha já existem. O que fazer agora está em `BACKLOG.md` (coluna "Fazendo" e fases) e os critérios de pronto em `USER_STORIES.md`. Uma US por rodada, terminando com build, testes, conferência no navegador e documentação.
