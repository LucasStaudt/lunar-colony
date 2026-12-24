# DECISIONS — MOONHOLD

Este arquivo registra decisões já tomadas, suas razões e o que ainda deve ser validado. Não tratar hipóteses como fatos definitivos.

## Decisões aprovadas para o protótipo

| Tema | Decisão | Razão |
|---|---|---|
| Fantasia | reconstruir uma comunidade humana na Lua | objetivo emocional mais forte que apenas minerar/sobreviver |
| Tom | acolhedor com mistério e aventura | mistura esperança, curiosidade e narrativa sem tornar o jogo sombrio |
| Experiência prioritária | descobrir coisas e desbloquear novas atividades | responde ao desejo de “sempre ter algo para descobrir/fazer” |
| Modo | single-player primeiro e plenamente suportado | reduz risco técnico e permite validar o loop central |
| Coop futuro | considerar até 4 jogadores | tamanho controlável para uma equipe pequena; não faz parte do protótipo |
| Movimento | saltos altos e queda lenta; deslizar em encostas; **Pulsador** (pulso-salto) cedo, jetpack como upgrade dele *(revisado 2026-11-28)* | mobilidade é o melhor brinquedo; não deve chegar tarde |
| Física | objetos podem ter alguma inércia/caos, mas o personagem deve ser controlável | diversão sem sacrificar precisão |
| Construção | módulos pré-fabricados colocados em pads/anchors; **primeiro módulo = torre de relé** *(2026-11-28)* | reduz escopo; a primeira construção alimenta a exploração |
| Agricultura | estufas/canteiros com slots; automação gradual | mantém a fantasia de fazenda sem rotina repetitiva |
| Mundo | regiões conectadas desbloqueadas gradualmente | sensação de expansão sem exigir mapa infinito |
| NPCs | sobreviventes com profissão, personalidade e função útil | resgates mudam o que a colônia consegue fazer |
| Destroços | naves/cápsulas liberam pessoas, funções e tecnologias | conecta exploração e progressão de maneira temática |
| Criaturas | formas de vida descobríveis; algumas ajudam a colônia | acrescenta identidade e curiosidade; sistema completo fica para depois |
| Sobrevivência | leve, voltada à infraestrutura da colônia; integridade do traje em 3 segmentos diegéticos (P1) | evitar barras pessoais e tarefas constantes, mas ter alguma consequência |
| Espinha do jogo | **resgate** de sobreviventes de naves caídas *(2026-11-28)* | uma promessa clara vende; os outros sistemas servem a ela |
| Confronto | sem armas e sem combate letal; Pulsador + leitura de comportamento + perigos avisados *(2026-11-28)* | mantém o tom acolhedor e o escopo; física lunar torna empurrar mais divertido que atirar |
| Engajamento | antecipação (sinais, pistas), domínio (movimento) e transformação visível; sem dark patterns *(2026-11-28)* | ético e coerente com compra única |
| Tempo | ciclo lunar comprimido, não literal | preservar tema sem esperar semanas por dia/noite |
| Câmera | terceira pessoa, levemente elevada/afastada | serve exploração, saltos e visual dos astronautas |
| Arte | 3D estilizado low-poly, colorido e legível | custo de produção compatível com protótipo indie e identidade acolhedora |
| Stack de protótipo | Three.js + TypeScript + Vite | iteração rápida no navegador e familiaridade com TS |
| UI | HTML/CSS sobre canvas, sem React inicialmente | manter renderização 3D e interface desacopladas |
| Vibe coding | Claude Code como agente direto no repositório, se disponível | permite iterar em tarefas pequenas e testar o código real |

## Decisões técnicas provisórias

- Rapier é candidato para física; confirmar documentação, pacote e compatibilidade antes de instalar.
- Um metro por unidade Three.js como convenção inicial.
- Gravidade de referência próxima a 1,62 m/s², sempre ajustável para diversão.
- Render via `requestAnimationFrame`; física em timestep fixo.
- Save local JSON versionado; escolher localStorage/IndexedDB conforme tamanho.
- Área inicial artesanal com escala limitada; sem mundo procedural no começo.

## Tempo lunar: nota de realidade e decisão de jogo

Um ciclo de dia/noite lunar tem aproximadamente 29,5 dias terrestres; em muitas áreas, há períodos próximos de duas semanas de luz seguidos por duas semanas de escuridão. Isso é interessante como referência visual/narrativa, mas seria ruim reproduzir literalmente em tempo de jogo.

**Decisão:** ciclo estilizado comprimido, inicialmente em torno de 30 minutos por ciclo completo, sujeito a playtest. Noite não deve bloquear atividades ou punir o jogador.

Fonte: NASA — https://science.nasa.gov/moon/moonlight/ e https://ntrs.nasa.gov/citations/20170007365

## Mercado: hipóteses, não garantias

- Stardew Valley demonstra apelo de longo prazo para agricultura, comunidade e progressão; sua página oficial de imprensa informou mais de 41 milhões de cópias em dezembro de 2024. Isso não implica que um novo jogo semelhante venderá da mesma forma.
- Terraria demonstra demanda por sandbox com exploração e progressão, mas seu número de avaliações na Steam não deve ser confundido com unidades vendidas.
- Lightyear Frontier é um comparável moderno que combina agricultura, exploração, base building e coop em ambiente alienígena.
- Estudos independentes sobre dados Steam sugerem sinais positivos para tags como cozy, base building e colony sim, mas há forte concorrência e grande concentração de atenção nos maiores lançamentos. Usar isso para orientar posicionamento e divulgação, não como fórmula de vendas.

Fontes de referência:
- https://www.stardewvalley.net/press/
- https://store.steampowered.com/app/105600/Terraria/
- https://store.steampowered.com/app/1677110/Lightyear_Frontier/
- https://manalens.dev/blog/state-of-indie-steam-launches-2026
- https://www.steamrankings.com/genres/

## Preço e monetização

- Hipótese preliminar de preço-base: US$ 12,99.
- Revisar quando o escopo e a qualidade visual estiverem definidos.
- Modelo preferido: compra única, sem microtransações.
- Não decidir ainda se será Early Access.

## Decisões ainda abertas (não bloquear o protótipo)

1. Título/branding final e nome dos personagens.
2. Causa da destruição da Terra.
3. Quantidade final de regiões e espécies.
4. Tamanho de conteúdo e duração da campanha principal.
5. Engine/plataforma definitiva para Steam.
6. Se coop online entra no lançamento.
7. Preço final e estratégia de Early Access.
8. Tamanho e comportamento final do ciclo lunar após testes.

## Regra para novas decisões

Quando uma decisão nova afetar escopo, arquitetura ou promessa comercial:

1. explicar o benefício esperado;
2. explicar custo e riscos;
3. identificar quais partes do PRD/GDD/Roadmap mudam;
4. atualizar este arquivo;
5. só então implementar.

## Registro — Milestone 0 (2026-11-27)

- **Versões:** Three.js r187 (`three@^0.187.0`), Vite 8.4, TypeScript 7.0 — as mesmas do template oficial `create-vite` (vanilla-ts) nesta data. Sem outras dependências.
- **TypeScript:** `strict` + `noUncheckedIndexedAccess` + `noImplicitOverride` ligados desde o início.
- **Loop:** passo fixo de 60 Hz com accumulator; delta máximo de 0,25 s por frame; render recebe `alpha` para interpolação.
- **Sombras:** `PCFShadowMap` (o `PCFSoftShadowMap` foi removido no Three r187). Só o sol projeta sombra.
- **Câmera:** fixa na Milestone 0; o `CameraRig` de terceira pessoa entra na Milestone 1.
- **Física:** Rapier ainda **não** instalado; a avaliação fica para a Milestone 1, quando houver personagem e colisão.
- **Localização:** não existe texto de UI ainda; o arquivo de strings será criado junto com o primeiro texto de HUD.
- **Aviso de bundle > 500 kB no build:** esperado (Three.js); não otimizar agora.

## Registro — Milestone 1 + visual lunar (2026-11-28)

- **Física sem Rapier por enquanto.** O personagem usa um controller cinemático próprio: integração explícita de velocidade, colisão analítica com o heightfield do terreno e com rochas aproximadas por esferas (corpo = 2 esferas). Motivo: a Milestone 1 só precisa de chão e obstáculos estáticos; isso é mais simples, determinístico e testável sem navegador. **Reavaliar Rapier** quando entrarem objetos dinâmicos (caixas/sucata empurráveis) ou geometria de colisão complexa (destroço da nave, Milestone 2).
- **Terreno = função de altura única** (`terrainHeight`) usada pela malha e pela colisão — uma fonte de verdade. Crateras e rochas grandes são feitas à mão em `worldData.ts`; pedras pequenas são espalhadas com seed fixa (determinístico, não é mundo procedural).
- **Área jogável:** dentro de uma cratera-hub de ~58 m de raio; limite circular de 62 m. Colinas além disso são só cenário.
- **Pulo (valores iniciais, sujeitos a playtest):** gravidade 1,62 m/s² subindo e ×1,8 caindo; velocidade de pulo 3,0 m/s → ~2,75 m de altura e ~3,2 s no ar; ~15 m andando e ~24 m correndo. Pulo variável (soltar Espaço corta a subida), coyote time 0,12 s e buffer de pulo 0,15 s.
- **Câmera:** segue suave na horizontal e mais lenta na vertical para pulos não sacudirem a tela; nunca entra no terreno. Ainda não desvia de rochas.
- **Visual:** Sol baixo com sombras longas, céu preto com estrelas e disco solar, luz de preenchimento fraca e levemente fria. Sombra só do sol, com caixa de sombra que segue o jogador.
- **Strings de UI** centralizadas em `src/ui/strings.ts` (pt-BR e en).

## Registro — Milestone 2: primeiro trecho explorável (2026-11-28)

- **Layout:** base inicial ao sul da cratera-hub (plataforma achatada no terreno) e destroço de nave de transporte a ~60 m a noroeste, no fim de um sulco de impacto de ~34 m. Porta da base e câmera inicial voltadas para o destroço. Nomes/IDs: `base-starter`, `wreck-transport-01`, `poi-base-starter`, `poi-wreck-transport-01`.
- **Colisão ainda sem Rapier:** o colisor genérico passou a ser **cápsula** (segmento + raio); esfera é cápsula degenerada. Cobre rochas, habitat (cápsula vertical, topo arredondado = cúpula), postes, caixas e seções do casco. Continua estático e analítico. Reavaliar Rapier quando houver objetos dinâmicos.
- **Formas compartilhadas:** `structureLayout.ts` define posições/tamanhos usados tanto pelos visuais quanto pela colisão, para não divergirem.
- **Câmera:** encurta instantaneamente quando uma estrutura/rocha fica entre ela e o jogador e volta suavemente depois.
- **Luzes:** uma única `PointLight` (lâmpada da porta, sem sombra). Faróis são sprites aditivos com textura gerada em código (sem assets externos).
- **Paleta inicial:** regolito cinza; estruturas brancas com detalhes âmbar (base) e laranja (nave); teal para janelas/luz de habitat; vermelho só no farol de socorro.

## Registro — Milestone 3: interação, coleta e inventário (2026-11-28)

- **Recursos do primeiro loop:** Sucata (`item-scrap`, perto da nave) e Regolito (`item-regolith`, depósitos na cratera). Só dois, como pede o GDD. Uso previsto: custo do primeiro módulo pré-fabricado na Milestone 4.
- **Inventário:** 8 espaços, até 20 por espaço, sem peso. Coleta parcial: entra só o que cabe e o resto fica no nó (nada se duplica nem se perde). Remover é tudo-ou-nada.
- **Nós de recurso:** IDs estáveis feitos à mão; quantidade restante guardada em `GameState` (dados puros, pronto para o save da Milestone 8). Sem respawn por enquanto.
- **Interação:** um alvo por vez; o mais próximo dentro do alcance (2,4 m), preferindo o que está à frente da câmera e ignorando coisas muito acima/abaixo. Linguagem visual: anel teal no chão = coletável.
- **HUD:** DOM atualizado só quando algo muda (foco, inventário, aviso), nunca a cada frame.
- **Testes:** `npm test` usa `node:test` com `--experimental-strip-types` (Node 22.6+). Nenhuma dependência nova; Vitest continua adiado.
- **Personagem:** novo astronauta de primitivas com visor frontal largo, joelhos/cotovelos articulados, botas, luvas, mochila com tanques e luz de status; animações procedurais de respirar, andar, correr (inclinação), subir/cair e pouso.

## Registro — Direção de arte e skills (2026-11-28)

- **Direção de arte aprovada:** "A — Retrofuturismo de manual técnico". Documento: `ART_BIBLE.md` (9 seções). Motivo: o protótipo parecia "genérico de IA" (UI de pílulas escuras com borda teal, primitivas limpas, sem história no cenário, sem juice).
- **Implementação:** `MeshToonMaterial` com mapa de 3 faixas compartilhado; pós-processamento próprio (`StylizePass`: contorno por Laplaciano de 1/z, gradação, grão, vinheta) entre `RenderPass` e `OutputPass`, com MSAA 4× e depth texture no composer; tone mapping Neutral (preserva matizes da paleta); texturas pintadas em canvas; teal removido do jogo.
- **Fonte:** Barlow Condensed (OFL) incluída no projeto em `src/ui/fonts/` — sem dependência npm nova. Registro em `ASSETS.md`.
- **Juice (skill game-feel):** tremor por trauma (só pousos > 2,5 m/s; força 0,8 configurável), FOV +4° na corrida, poeira balística pooled (400 grãos, 1 draw call), pegadas instanciadas que não somem (300, recicladas).
- **Storytelling:** trilha antiga de pegadas da nave até a base; trilhas de rover saindo da base, sem rover (gancho para futuro hangar/veículo); bandeira com emblema original da colônia; placa "ARCA-7 →"; números de série e remendos. A nave passa a se chamar **ARCA-7** (nome provisório; título/branding seguem abertos).
- **Skills instaladas em `.claude/skills/`:** `game-feel` (Apache-2.0), `threejs-fundamentals|materials|shaders|postprocessing` (MIT, CloudAI-X; alvo r186). Próprias: `lunar-art-direction` (estrutura adaptada de `art-bible`, MIT) e `lunar-playtest-check`.
- **Não instaladas:** `art-bible` original (executa um script `!bash` ao carregar e depende da infraestrutura completa do Claude-Code-Game-Studios) e o pacote `threejs` de secondsky (referências vazias e API de 2024 com `PCFSoftShadowMap`, removido no r187).


## Registro — Avaliação de design e nova direção (2026-11-28)

Aprovado pelo usuário em bloco após avaliação de engajamento, venda e combate.

| Mudança | Benefício esperado | Custo/risco | Documentos alterados |
|---|---|---|---|
| Espinha de resgate e pitch "Salte pela Lua, abra naves caídas e traga cada sobrevivente para casa." | promessa clara e vendável; foco de escopo | outros sistemas ficam secundários | PRD §1, §2; GDD §1.1 |
| Pulsador como 1º desbloqueio (empurrar, pulso-salto, desenterrar, atordoar) | mobilidade cedo, física "streamável", ferramenta única para exploração e confronto | precisa de tuning cuidadoso (M5) | PRD §3, §6; GDD §4 |
| Confronto sem armas | tom acolhedor, escopo controlado | criaturas exigem IA de estados (P1) | PRD §8; GDD §13 |
| Scanner de sinais, diário de campo, cerimônia de descoberta, relatório de expedição | antecipação constante, fechamento de sessão com gancho | UI extra (M6) | PRD §6; GDD §2 |
| Torre de relé como primeiro módulo; capta sinal da ARCA-7 | construção alimenta exploração | — | GDD §7; ROADMAP M4 |
| Integridade do traje + retorno de emergência sem perda de progresso | consequência sem punição | P1, após playtest | GDD §9 |
| Agricultura e criaturas depois do playtest | foco no gancho do trailer | — | ROADMAP M10–M11 |
| Engajamento ético (sem login diário, FOMO, loot box) | coerência com compra única e avaliações | — | PRD §8.1 |
| Marketing: página Steam cedo, demo depois, gancho de 5 s | wishlists antes da Next Fest predizem o resultado | — | PRD §11; ROADMAP M12 |

**Ordem nova:** M4 torre de relé → M5 ARCA-7/Pulsador → M6 antecipação → M7 sobrevivente → M8 save → M9 playtest → M10 tensão leve → M11 agricultura → M12 Steam.

## Registro — Milestone 4: torre de relé (2026-11-28)

- **Pads:** dois (`pad-relay-01`, `pad-relay-02`) perto da base; o terreno é aplainado sob cada um (como na plataforma da base) para o pad não flutuar em encosta.
- **Custo:** 6 sucata + 6 regolito (o mundo tem 15 de cada). Consumo atômico: valida tudo antes, remove depois.
- **Validação, nesta ordem:** pad ocupado → bloqueado por desbloqueio → falta material → jogador em cima do pad.
- **Prévia:** mostarda translúcida = válido; tinta escura = inválido (vermelho reservado a perigo, `ART_BIBLE.md`). Anel tracejado mostra a área.
- **Rotação:** 90° com R; guardada em `PlacedBuilding.rotation`.
- **Torre:** colisão por cápsulas definidas nos dados do prédio e transformadas para o mundo; entra na mesma lista que jogador e câmera usam.
- **Objetivo atual:** cadeia curta e pura (`progression/objectives.ts`) com flags estáveis (`flag-reached-arca7`, `flag-signal-arca7`).
- **Gancho:** ao terminar de erguer, a torre capta a transmissão da ARCA-7 ("compartimento de carga selado… ainda temos ar…"), que leva à Milestone 5.

## Registro — Milestone 5: ARCA-7, Pulsador e pista (2026-11-28)

- **Entradas do Pulsador (muda o GDD):** pulso-salto = **Espaço no ar** (depois do tempo de coyote); empurrar = **clique esquerdo ou F**. "Mirar para baixo" foi descartado: exige mira vertical que a câmera em 3ª pessoa não tem, e Espaço no ar é o padrão que jogadores já conhecem (salto duplo). O primeiro clique continua só capturando o mouse.
- **Cargas:** 2 para o pulso-salto, recarregam só no chão (0,5 s cada). Empurrar não gasta carga; intervalo de 0,55 s. Um aperto de Espaço logo antes de pousar continua sendo pulo normal (não queima carga).
- **Empurrão ajustado no navegador:** força 5,5 e elevação 1,2 → uma caixa voa ~5–8 m. Com os valores iniciais (7 / 2,5) ela voava 18 m e sumia da área.
- **Física das caixas sem motor:** esferas balísticas em 1/6 g com quique, atrito, colisão com o mundo estático, entre si e com o rochedo; dormem quando param. O visual gira com o movimento e, parado, assenta na face mais próxima (nada equilibrado na quina). Pegar/carregar objetos fica fora do escopo.
- **Rochedo ("mesa"):** novo colisor `ColumnCollider` de topo plano (cápsulas têm topo redondo e afundariam na borda). Raio 3 m; topo 4,5 m acima do ponto mais alto do chão em volta (6,4 m do lado mais baixo). Simulado no mundo real: salto normal sobe por 0/16 lados (nem saltando do casco da nave); com 1 pulso, por 12/16; com 2 pulsos, por 16/16.
- **Contêiner de carga** (nova peça ao lado da nave) em vez de abrir uma porta no casco: lê melhor de longe, o interior fica visível com a porta-rampa aberta e não mexe na colisão do casco. A rampa assenta no terreno inclinado.
- **Cerimônia:** câmera lenta curta (0,3× por ~0,6 s, volta em 0,5 s, medida em tempo real), anel de pressão, cartão "DESCOBERTO" com os comandos e a linha nova destacada na lista de controles.
- **Sobrevivente:** nome provisório **Inês Valadares** (engenharia, ARCA-7). O registro aponta para a cápsula de fuga no platô leste, marcada por um farol vermelho com feixe vertical que só acende depois de ouvir o registro (gancho da M7). Vermelho continua significando socorro/perigo.
- **Objetivos:** o sinal captado também conta como "torre construída" na cadeia (protege saves/depuração que definem flags diretamente).
- **Correção visual:** a mancha escura de borda reta na captura de tela do usuário vinha das faixas duras do toon no terreno. O terreno usa agora um gradiente suave próprio (`gradient: 'soft'`); estruturas continuam com 3 faixas.
- **Limitações conhecidas:** poeira e pegadas usam a altura do terreno, então em cima do rochedo a poeira cai "através" dele e as pegadas não aparecem; o rádio/registro ainda é só texto (áudio entra com o pacote de som).

## Registro — Milestone 6: antecipação (2026-11-28)

- **Farol da cápsula refeito** (feedback do usuário: "luz vermelha bem estranha"): o feixe era um cilindro largo e uniforme que, de longe, virava um retângulo rosa, com um halo de 11 m. Agora é uma faixa fina (1,3 m) sempre virada para a câmera, com bordas suaves e que some com a altura; halo de 5 m.
- **Scanner (Q):** mostra só direção e distância (arredondada a 5 m), nunca o que é. Alcance de 120 m (o mapa todo), recarga de 2,5 s, sem custo. O eco volta com atraso proporcional à distância (0,35 s + d/80). Fontes: ARCA-7, o rochedo (até ouvir o registro) e os três achados. A cápsula fica **fora** até a M7, para o eco não levar a um lugar vazio.
- **Diário (J):** derivado das flags (sem dados de save próprios além de "páginas vistas", "pistas a lápis" e "células visitadas", que ficam em `GameState` para a M8). Páginas trocam com 1/2/3. O jogo não pausa; o jogador só fica parado enquanto lê.
- **Mapa:** norte = −Z, leste = +X (a ARCA-7 fica a noroeste e o platô leste a leste, como dizem os textos). Mostra o terreno só nas células de 8 m por onde o jogador passou; o **marco geodésico** revela a cratera inteira. Cada eco ouvido vira um "?" a lápis perto (não em cima) da fonte.
- **Relatório de expedição:** sai da base a 17 m e volta a 10 m (histerese). Compara com o momento da saída: itens a mais (gastar na base não conta), achados novos, registros novos, desbloqueios. Termina com a próxima pista (texto do objetivo atual). Sem novidade, sem ficha.
- **Achados opcionais:** sonda meteorológica TIC-3 (lore: a queda da Terra contada pela telemetria), caixa de suprimentos da ARCA-7 (3 sucata e o manifesto, que planta o mistério de quem estava na cápsula) e o marco LC-01 (mapa completo). Nomes de tripulação provisórios: R. Okafor (comando), T. Brandão (médico), além de I. Valadares.
- **Cerimônia unificada:** chegar à ARCA-7 pela primeira vez agora também tem câmera lenta e carimbo "DESCOBERTO", como o Pulsador e os achados.
- **Deslizar com C, não Ctrl:** Ctrl+W fecha a aba do navegador e a página não consegue impedir. Começa em encostas a partir de ~14° (35% do mapa, sobretudo as paredes das crateras), ganha velocidade com 4,5× a gravidade lunar ao longo da encosta (só a gravidade real era fraca demais), máximo de 13 m/s. No plano, freia mais forte e devolve o controle ao correr. Pular no meio mantém a velocidade no ar (no salto normal, soltar as teclas no ar continua freando).
- **Correção de layout:** a regra CSS `#app canvas` esticava qualquer canvas da interface; agora vale só para o canvas do jogo (`#app > canvas`).

## Registro — Objetivos mais claros + Milestone 7: primeiro sobrevivente (2026-11-28)

- **Pedido do usuário: objetivos mais claros.** O cartão passou de uma frase longa para: título curto (o quê), uma linha de contexto (por quê/onde), checklist de material quando houver, e **seta + distância** até o lugar do objetivo, relativa à câmera. Carimbo "NOVO" quando o passo muda; o mesmo alvo vira bandeirinha no mapa do diário.
- **Sem marcador 3D flutuando no mundo.** O GDD pede objetivos "como pistas/registro/mapa"; a seta no cartão resolve "para onde" sem poluir a cena. Se o playtest mostrar que ainda falta clareza, o próximo passo seria um marcador discreto só a mais de 40 m.
- **Alvos dinâmicos:** "junte material" aponta para o monte mais perto do item que ainda falta; "construa" aponta para o pad livre mais perto; "fale com Inês" segue a própria Inês.
- **Objetivos separados em título/detalhe** (`titleKey`/`detailKey`) e um campo `target` abstrato que o Game converte em coordenadas. As chaves antigas `objective*` foram removidas.
- **Pads genéricos:** cada pad livre recebe "o próximo prédio que a colônia precisa" (`pendingBuilding`): torre de relé primeiro, depois a oficina (quando Inês dá a ideia). Sem pad novo, sem menu de escolha.
- **Inês usa o mesmo `PlayerController` do jogador** (colisão, rampas, pulo), guiado por uma máquina de estados simples: preso → seguindo (para a 3,2 m, corre a mais de 7 m, pula quando trava) → esperando (a mais de 26 m; volta a seguir a 11 m) → andando até um ponto → parada (olha para o jogador). Simulação no mundo real: da cápsula à base em ~8 s com o jogador andando, sem nunca ficar para trás.
- **A laje é um adereço pesado** (massa 4): andar contra ela não move nada; o empurrão comum quase não a mexe. Quando o Pulsador a atinge, ela **rola de lado ao longo da cápsula** (empurrar de frente só a jogaria contra a cápsula e o resgate dependeria do ângulo). Solta quando sai 1,2 m do lugar.
- **A base muda com a chegada:** as luzes do pad começam fracas (energia de emergência) e acendem quando Inês levanta o painel solar caído. Isso deixa a base de início um pouco mais escura — intencional, conta a história.
- **Função concreta da engenheira:** a oficina (6 sucata, 4 regolito — o mapa tem material sobrando depois da torre) e a melhoria do Pulsador para 3 cargas. A terceira lâmpada aparece no braço e a terceira marca no HUD.
- **Escotilha** abre com E só depois da laje; antes, "Emperrada. Uma laje pesada prende a escotilha." A cápsula entrou no scanner (some ao chegar perto).
- **Fim do conteúdo atual:** objetivo "Ainda há gente lá fora — Okafor e Brandão saíram a pé… (em breve)". Os nomes continuam provisórios.
- **Relatório de expedição movido para a esquerda**, abaixo do painel de carga: na chegada com Inês ele aparecia junto do cartão "NOVA MORADORA" e os dois se sobrepunham no centro.
- **Painéis solares com colisão** (o usuário notou que dava para atravessá-los): antes só havia uma cápsula no poste; agora o painel em si (3 m de largura) tem uma cápsula horizontal na altura dele. O painel caído tem uma versão baixa; quando Inês o levanta, o jogo troca pela versão em pé em todas as listas de colisão.

## Registro — Nomes, empurrão e Milestone 8: salvar/carregar (2026-11-28)

- **Nomes de astronautas famosos como homenagem nos lugares, não nos personagens.** O usuário pediu nomes de astronautas famosos. Usei-os como a Lua real faz (crateras com nomes de astronautas): Gagarin (cratera principal), Armstrong, Tereshkova, Aldrin, Ride, Jemison, Leonov; Base Collins, Torre Lovell, Oficina Pontes. Os **personagens** (Inês, Okafor, Brandão) continuam fictícios: colocar pessoas reais como sobreviventes de uma catástrofe inventada, com falas inventadas, é retratar gente real em ficção (e traz questões de direito de imagem num jogo comercial). Os nomes ficam no código como nomes próprios, sem tradução.
- **Primeira entrada numa cratera** mostra o nome e o escreve no mapa (flag `flag-visit-<cratera>`); o marco geodésico revela todos.
- **Empurrão com mais impacto:** 4 anéis em camadas (2,4 → 0,8 m), cada um ~45 ms depois do anterior e mais lento, viajando para a frente; clarão no cano; jato de poeira direcional; soco de FOV (+4°, +6° ao acertar); *hit-stop* de 75 ms (tempo a 6%) quando atinge algo; anel mostarda em cada objeto atingido. O pulso-salto ganhou dois anéis empilhados e um jato para baixo.
- **Save em localStorage, JSON versionado (v1).** O save tem poucos KB; IndexedDB seria complexidade sem ganho. Guarda: inventário, flags, coletas, construções, pistas do scanner, páginas vistas, células do mapa, jogador, Pulsador, Inês e posição dos adereços soltos.
- **Validação:** JSON inválido, formato errado ou versão mais nova → o save é guardado à parte (`lunar-colony.save.broken`), aviso no cartão inicial e jogo novo. Dentro de um save válido, itens/prédios/pads que não existem mais são ignorados, nunca há dois prédios no mesmo pad, e pilhas acima do limite são cortadas. Migrações futuras entram em `parseSave` (v1 → v2…).
- **Carregar não reexecuta cerimônias:** o mundo é reconstruído direto no estado final (porta aberta, rack vazio, escotilha aberta, painel consertado, Inês na base ou na oficina), sem cartões nem toasts.
- **Autosave:** logo após qualquer progresso (com o selo "✓ SALVO"), em silêncio a cada 20 s para guardar a posição, e ao fechar/esconder a aba. Se o navegador recusar (modo privado), avisa uma vez e o jogo segue.
- **Novo jogo** no cartão inicial com confirmação em dois cliques; apaga o save e recarrega a página (o jeito mais limpo de zerar o mundo). O vermelho de perigo é usado só nesse botão.

## Registro — Respostas do autor e Milestone 9: abertura + Terra destruída (2026-11-28)

**Respostas do autor (primeira rodada de playtest, n = 1, não substitui testar com outras pessoas):**
- Mais divertido / quer: **proteger a base de ataque alienígena e capturar um alienígena para ajudar na base**.
- Tédio: **mundo vazio/pequeno**.
- Próximo: quer tudo — além da cratera, perigo e criaturas, fazenda, polimento.
- Momento de trailer imaginado: tripulantes a caminho da Lua → explosão → a nave cai → o protagonista acorda atordoado → olha para cima e vê a Terra destruída por um asteroide → construir uma civilização na Lua, com plantas.

**Decisões:**
- **O que vende primeiro é a abertura.** Implementada exatamente como o autor descreveu (asteroide, não guerra nuclear: cabe no tom e evita política). O LUNA-3 é a nave do jogador; a Base Collins passa a ser uma base de pesquisa abandonada que ele encontra; a ARCA-7 é outra nave de evacuação. A história anterior continua valendo.
- **A Terra destruída fica no céu o jogo inteiro**, ao sul, a ~25° de altura: é a imagem do jogo (capa, página da Steam, trailer). Cores novas só para ela (`scorched`, `ember`, `emberCore` no `palette.ts`). Tamanho exagerado (~13° de diâmetro aparente; a Terra real vista da Lua tem ~2°), escolha artística.
- **Abertura pulável** (Espaço/Enter/Esc/clique) e só em jogo novo; `?skipintro` na URL pula durante o desenvolvimento. O HUD fica escondido durante ela.
- **Poeira dos passos:** chute para trás a partir da bota (contra o movimento), grãos grossos + finos claros, tons variados por grão, e coroa radial ao pousar. Pool de 400 → 700 partículas.
- **Próximo marco = ataque à base + captura** (escolha do autor). Desenho em `GAME_DESIGN.md` §13: ataques avisados e não letais, defesa com o Pulsador, **captura sem bola** (atordoar → cercado → alimentar), evitando a mecânica de arremessar um objeto para capturar.
- **ROADMAP reorganizado:** M9 abertura ✅, M10 ataque e captura, M11 além da cratera (resolve o "mundo pequeno"), M12 agricultura + ajudantes, M13 viabilidade Steam.

### Ajustes pedidos depois da abertura (2026-11-28)
- **Terra mais "explodida":** a esfera agora tem uma mordida irregular (bacia funda com borda serrilhada) mostrando o **núcleo derretido**, e 9 pedaços de crosta saem da ferida em leque, cada um com rastro de brilho. A ferida fica sempre virada para a Lua.
- **Sol:** disco nítido (na Lua não há ar para borrar o sol), coroa quente e raios finos e longos em estrela, que giram devagar.
- **Levantar:** em vez de girar o corpo inteiro como uma tábua, o astronauta passa por poses: deitado de costas → senta apoiado nos braços → ajoelha com a mão no joelho → levanta com as pernas ainda moles, balançando zonzo (~4 s).
- **Fim da abertura sem corte seco:** a câmera desliza do último plano até a posição normal contornando o astronauta (2,4 s; 1,2 s se pulada) e o HUD aparece aos poucos.
- **Pular pede confirmação:** a primeira tecla (Espaço/Enter/Esc/clique) pergunta "Tem certeza que quer pular a abertura?"; Espaço ou clique de novo pula, outra tecla continua assistindo; a pergunta some sozinha em 4 s. As teclas usadas na abertura nunca chegam ao jogo (não faz o astronauta pular).
- **Falas e rádio viraram legendas:** o cartão de transmissão (falas da Inês, rádios) foi para baixo, no centro, e fica por cima do diário e dos cartões. Antes ficava no alto e aparecia atrás do diário de campo.

## Nome do jogador, nomes da tripulação e design de captura (2026-11-29)

- **Nome do personagem:** antes da abertura, um cartão "LUNA-3 · Registro de tripulação" pede o nome (até 16 letras; sem caracteres de controle nem `<>{}`). O nome aparece no registro da abertura ("Tripulante: …", Houston chama você por ele), na primeira fala da Sally, no título do diário e no cartão "De volta à Base Collins, …". Fica no save como campo opcional (`playerName`), então saves antigos continuam carregando sem migração; sem nome, o jogo usa "Tripulante". Os textos usam `{name}`, preenchido automaticamente por `t()`.
- **Tripulação com nomes de astronautas famosos (revisão da decisão anterior):** o autor reforçou que quer nomes de astronautas conhecidos nos personagens. A tripulação da ARCA-7 agora é **Sally** (engenharia, homenagem a Sally Ride), **Yuri** (comando, Yuri Gagarin) e **Valentina** (medicina, Valentina Tereshkova). Usamos só o primeiro nome: a homenagem fica clara sem apresentar a pessoa real como personagem com falas inventadas (o que traria questão de direito de imagem num jogo comercial). Se o autor quiser nome completo, basta trocar `sallyName` em `strings.ts`. Ids salvos (`flag-ines-*`, `log-ines-*`) ficaram iguais para não quebrar saves; só os textos e as chaves de string mudaram.
- **Noite como no Minecraft:** ataques acontecem à noite, com aviso antes, e só depois de a base voltar a ter energia. Detalhes em `GAME_DESIGN.md` §12.
- **Captura em dois caminhos:** confiança de dia (espécies inofensivas) e atordoar + empurrar até o cercado à noite (espécies perigosas). Nenhum objeto arremessado que prende a criatura. Elenco inicial de 5 espécies com funções: Fole (ar), Cavuco (coleta), Lumes (luz), Saltador (carregador/vigia), Couraça (construção). Detalhes em `GAME_DESIGN.md` §13; ordem de entrega em `ROADMAP.md` M10.

## Terra com base científica e ciclo dia/noite (2026-11-29)

Respostas do autor: Terra **horas depois** do impacto; ciclo de **20 min**; dormir para pular a noite **sempre**.

- **A Terra estava cientificamente errada** (apontado pelo autor). Um asteroide não arranca uma "mordida" da Terra: o planeta é grande demais e a gravidade o mantém redondo. Para o estrago ser visível da Lua, o corpo precisa ser do porte de Ceres (~900 km). Nesse caso, a atmosfera é substituída por vapor de rocha incandescente, os oceanos fervem e a superfície derrete. Nova Terra (`BrokenEarth.ts`):
  - esfera intacta;
  - cratera transitória branco-amarela com ~1900 km de raio, cercada por um lençol de rocha fundida laranja;
  - frente de vapor de rocha mosqueada e vermelha avançando ~70° a partir do impacto, com borda irregular;
  - além da frente, oceanos sob vapor (véus claros) e continentes queimados com incêndios;
  - atmosfera de vapor brilhando na borda (shader de rim, mais quente do lado do impacto);
  - pluma de ejeção saindo da cratera e curvando com a rotação (partículas quentes perto, cinza longe);
  - anel de detritos ainda aberto (um arco que se afina).
  As zonas são pintadas por ângulo real a partir do ponto de impacto (círculos verdadeiros no globo, sem distorção do mapa). O tamanho continua exagerado (escolha artística, já registrada). Os fragmentos voando e o núcleo exposto foram removidos.
- **Ciclo dia/noite** (`world/dayCycle.ts`, puro e testado): 13 min de luz (com 30 s de amanhecer e de entardecer) + 7 min de noite. Eventos `warning` (60 s antes), `nightfall` e `dawn`, cada um disparado uma vez mesmo com passos grandes. O relógio não anda durante o cartão de nome, a abertura e o sono. Fica no save como campo opcional `clock` (saves antigos carregam e começam de manhã).
- **Sol em movimento:** nasce de um lado, sobe até ~32° ao meio-dia (sombras longas continuam sendo a cara da Lua) e se põe do outro; o disco, a coroa e os raios seguem o sol. A direção configurada antes vira a do meio-dia, e um jogo novo começa às 4 min do dia (sol a ~26°, perto do enquadramento da abertura).
- **Noite iluminada pela Terra:** a mesma luz direcional passa do sol para o brilho da Terra (laranja, fraco, vindo do sul), com preenchimento azulado. As sombras só mudam de direção enquanto a luz está fraca, no crepúsculo. As estrelas ficam mais fortes e o fundo do céu escurece. A noite fica escura e quente, mas dá para jogar.
- **Luzes da base à noite:** a lâmpada da porta ganha força; com o painel consertado, as lâmpadas do pad e um holofote sobre a base acendem (prepara a regra "Saltadores evitam luz").
- **Dormir:** porta do habitat, do aviso até o amanhecer, sempre permitido. A tela escurece (~4 s), pula para o amanhecer, conta a noite se ela ainda não tinha começado e salva. Quando houver ataques, a regra planejada é só deixar dormir com a base segura.
- **Relógio no HUD:** uma linha no pé do cartão Carga, sem elemento novo competindo no topo da tela.

## Terra bonita e criaturas fofas (2026-11-29, mais tarde)

- **Terra refeita de novo.** O autor achou a versão "científica" estranha e feia: a textura de ruído e a frente de vapor cobrindo tudo tiravam a cara de Terra. A nova versão prioriza **reconhecer o nosso planeta** e só depois mostrar a destruição, no estilo de pôster espacial dos anos 60 (formas chapadas e calmas, sem ruído):
  - oceanos petróleo, continentes oliva com desertos ocre (cores novas só para a Terra: `earthLand`, `earthDry`), calotas e faixas de nuvem creme;
  - uma cratera de impacto brilhante (branco-quente → mostarda → laranja → anel carbonizado → véu de fumaça), medida no globo, com borda levemente irregular;
  - sete rachaduras incandescentes saindo da cratera ao longo de grandes círculos, com dobras secas (rachaduras, não tentáculos) e afinando;
  - pluma de ejeção feita de "baforadas" suaves (sprites), quentes perto da cratera e cinza mais longe;
  - anel de detritos limpo, com faixas (geometria de anel), ainda aberto, mais quente onde começa;
  - atmosfera fina: fria do lado intacto, laranja em volta do impacto.
  Continua plausível no essencial (o planeta segue redondo; impacto gigante racha e derrete a crosta, lança uma pluma e forma um anel), mas a leitura e a beleza vêm primeiro.
- **Criaturas fofas primeiro.** O autor quer seguir a linha de Pokémon, Palworld e Minecraft: nada intimidador no início. Espécies intimidadoras vêm mais tarde, tentam destruir a base, e aí os aliens capturados viram defensores. Registrado em `GAME_DESIGN.md` §13.
- **Saltador, primeiro modelo (`creatures/SaltadorModel.ts`).** Corpo de feijão com barriga creme, olhos grandes com brilho, bochechas laranja, sorriso, antena com bulbo mostarda luminoso (é como você os vê à noite e o motivo de virem atrás da luz), bracinhos, pés grandes de pular e um rabinho. Tem cerca de 0,75 m. A pose é procedural: respirar, agachar, esticar no ar, amassar no pouso; a antena balança e o bicho pisca. Variações de cor pela pele (petróleo é o comum; mostarda pode ser variante rara). A prévia `?preview=saltador` foi removida depois (não tinha colisão; o autor viu os bichos atravessando o personagem).

## Além da cratera e criaturas com status (2026-11-29, tarde)

- **Ajustes pedidos:** o tiro (F) não desenha mais o anel no chão sob o jogador; o pulso-salto ficou só com o anel creme (sem o amarelo); o mastro da luz vermelha ao lado da cápsula de fuga tem colisão desde que acende.
- **Criaturas só fora da cratera, raras, com status, derrotáveis ou capturáveis** (decisão do autor depois de ver a prévia "bugando"). A causa do bug: a prévia não tinha colisão nenhuma. As criaturas de verdade usam o **mesmo controlador cinemático do jogador e da Sally**: colidem com rochas, base, chão e o próprio jogador, e o jogador colide com elas.
- **Passo Komarov:** um corte na borda norte, a rampa entre o fundo da cratera e as planícies (o terreno só é rebaixado, nunca aterrado). O deslizamento tem 4 rochas; sem a melhoria do Pulsador ele só treme e avisa. Com a melhoria, 3 acertos fazem as rochas rolarem para fora; elas voltam a ser sólidas onde param. O passo é largo o bastante para contorná-las. Ao abrir, os limites do jogador, dos objetos soltos e da Sally passam de 62 m para 165 m. O terreno passa a ter 440 m (340 segmentos) e as colinas do horizonte começam em 172 m. As rochas novas têm semente própria, então as da cratera não mudam de lugar.
- **Objetivos novos:** Abra o Passo Komarov → Siga a trilha de Yuri e Valentina (acampamento) → "Ainda há gente lá fora" (continua). A Sally dá o briefing 6 s depois da melhoria e comenta quando o passo abre e no primeiro encontro.
- **Raridade:** um sorteio a cada 20 s nas planícies, com 12% de chance de dia e 18% à noite: dá cerca de um grupo (1–3) a cada ~3 min, com no máximo 4 por perto. Bichos a mais de 70 m somem. O primeiro encontro é garantido a 84 m do centro (2 Saltadores, cartão "Nova espécie", dica de controles). O autor não sabia quanto devia ser raro, então esse é o ponto de partida para ajustar no playtest; tudo está em `encounters.ts`.
- **Status do Saltador:** vida 40 + 10 por nível; nível 1–5 subindo com a distância (±1 de sorte); 8% raro (mostarda, ×1,5 de vida, +2 gel); temperamento curioso (vem olhar de até 18 m, pula em volta de você, foge se você correr para cima dele ou depois de apanhar).
- **Combate sem morte surpresa:** empurrão = 22 de dano. Cair abaixo de 30% sempre atordoa (nunca mata direto), então o jogador sempre escolhe. Atordoado + E com isca (2 sucata) = captura; atordoado + F = derrota (1–2 gel). Sem decisão, ele se recupera em 9 s com metade da vida e foge.
- **Companheiros:** ganham um nome da lista (Pipoca, Bolota, Fubá…), seguem o jogador (se ficarem a mais de 40 m, reaparecem atrás dele), e a 12 m da base viram **moradores** que ficam pulando por ali. O save guarda espécie, nível, raridade, nome e modo (campo opcional `creatures`). Bichos selvagens não são salvos.
- **Etiquetas:** nome · nível · raro, barra de vida e "ATORDOADO", em DOM projetado; menores com a distância e só até 22 m (10 m para companheiros, que mostram só o nome).
- **Gel alienígena:** item novo (amostra). A linha dele no cartão Carga só aparece depois que você tem algum.

## A busca por Yuri e Valentina; criaturas como surpresa (2026-11-29, tarde)

- **Prioridade do autor:** a busca vem antes das funções dos ajudantes. **As criaturas devem ser uma surpresa.** Tiramos os spoilers de antes do primeiro encontro: a Sally não fala mais de "coisas se mexendo" quando o passo abre, e o bilhete do acampamento só diz que a sucata sumiu durante a noite (pista sem revelar). A apresentação continua no cartão "Nova espécie" do primeiro encontro.
- **`?skipintro`:** continua funcionando para um jogo novo. Se já existe um save, o jogo carrega o save (com o cartão "De volta à Base Collins"), e para começar do zero sem abertura basta clicar em "Novo jogo" com `?skipintro` na URL. O `&preview=saltador` não existe mais (prévia removida).
- **Estação Chawla** (`world/ChawlaStation.ts`): fica a ~136 m do centro, perto da cratera Chawla. O módulo é um *column collider* (teto plano em que dá para ficar de pé, 3,3 m). Um pulo normal chega a ~2,8 m, então o teto pede o pulso-salto: é um uso do Pulsador fora de combate. A porta fica voltada para a base, há uma antena tombada (sólida), portinholas que acendem com a energia e um farol mostarda que pisca devagar na bateria e rápido com energia.
- **Células de energia:** item de missão (`item-power-cell`, categoria quest, só aparece no Carga quando você tem). O objetivo mostra checklist 0/3 e aponta para a célula mais próxima; com as três, aponta para a porta.
- **Yuri e Valentina** reutilizam o `Survivor` da Sally, agora com `speedScale`: Valentina anda a 62% por causa do tornozelo, então o jogador precisa esperar por ela (aviso com intervalo de 10 s). Em caminhada longa, quem ficar a mais de 45 m reaparece atrás do jogador, fora de vista, para ninguém ficar preso atrás de uma rocha. Quando os dois chegam a 14 m da base, viram moradores: Yuri perto da torre de rádio e Valentina perto da porta do habitat. Cores de destaque: mostarda (Yuri) e tinta (Valentina). O save guarda a posição dos dois no meio da escolta (campo opcional `expedition`).
- **Trilha:** duas linhas de pegadas (520 marcas) do passo ao acampamento e à estação; a da Valentina tem passo curto e o pé virado para dentro.
- **Objetivos:** … → Siga a trilha → Chegue à estação Chawla → Ache as células → Religue a estação → Leve Yuri e Valentina para a base → "Ainda há gente lá fora" (agora sobre a tripulação do LUNA-3).

## Atalhos de capítulo e primeiro encontro depois do acampamento (2026-11-29, tarde)

- **O que o autor viu:** com `?skipintro&preview=saltador` o jogo começava do zero (base não construída, sem pulo duplo). Isso é o `?skipintro` funcionando: ele só pula a abertura de um jogo novo. O pulo duplo vem do Pulsador, que ainda não existe no começo, e a prévia já tinha sido removida. Faltava um jeito de **testar o conteúdo novo sem rejogar tudo**.
- **`?capitulo=oficina|planicies|chawla`** (`app/chapters.ts`): monta o progresso daquele ponto como um save normal (flags, torre e oficina construídas, Pulsador 3/3, um pouco de sucata, manhã) e carrega pelo mesmo caminho de um save real. O modo desliga o salvamento, avisa no cartão de início e usa o nome do save real, se houver (só leitura). "Novo jogo" nesse modo só recomeça o capítulo e nunca apaga o save real. Testado: o save no `localStorage` fica idêntico depois de usar os atalhos. Há testes de que cada capítulo é um save válido e cai no objetivo certo.
- **Primeiro encontro com os Saltadores só depois do acampamento** e a ≥110 m do centro, a caminho da Chawla. O bilhete ("a sucata sumiu de noite") é a preparação e o encontro é a resposta. Antes disso nenhuma criatura aparece, então a surpresa fica intacta mesmo para quem explora as planícies antes de seguir a trilha.
- **Etiquetas das criaturas abaixo do HUD:** o HUD passou a ter `z-index` próprio, então as etiquetas não cobrem mais cartões e diálogos.

## Publicação no GitHub Pages (2026-11-29)

- O repositório é `LucasStaudt/lunar-colony`. O Pages serve o site em `/lunar-colony/`, então o `vite.config.ts` usa esse `base` no build e no preview; no dev continua `/`. Nenhum asset usa caminho absoluto (fontes e o JS são resolvidos pelo Vite; o favicon é data URI).
- O deploy é feito por GitHub Actions (`.github/workflows/deploy.yml`), não pela branch `gh-pages`: em cada push na `main` ele roda `npm ci`, `npm test` e `npm run build` e publica o `dist`. Usa Node 24 porque os testes rodam TypeScript direto no Node (`--experimental-strip-types`).
- Testado localmente: o build sob `/lunar-colony/` carrega o jogo e os assets sem erro.

## M12a: o sinal do LUNA-3 e a Mae (2026-11-29)

- **Por que a Mae:** o objetivo final do jogo é uma civilização na Lua **com plantas**, e até aqui não havia caminho para isso. Mae (homenagem a Mae Jemison, que também era médica e cientista) é piloto e bióloga do LUNA-3 e traz sementes do banco genético da nave. Ela fecha o arco "achar gente" e abre o da agricultura (estufa + gel dos Saltadores como adubo). É da tripulação do próprio jogador, então a cor de destaque dela é o laranja-escuro da missão.
- **Mecânica nova:** triangulação. O scanner (Q) já existia para sinais próximos; aqui são dois tripés físicos em pontos altos que você precisa alcançar. Um deles fica de propósito no teto da Chawla, reaproveitando o lugar que o jogador já conhece e o pulo com Pulsador. O outro fica na borda da Glenn, que leva a uma região que ainda não tinha uso.
- **Sem repetir o resgate anterior:** a Sally estava presa por uma laje e Yuri e Valentina por falta de energia. A Mae está presa por **falta de ar**: o desafio é buscar e trazer, incluindo subir numa pedra de topo plano (*column collider*, 3,4 m).
- **Escotilha desliza ao longo do casco** em vez de girar: girando, ela entrava na câmera de quem estava parado na frente.
- **Save:** a posição da Mae no meio da escolta vai junto do campo opcional `expedition` (`mae`), sem migração.
- **Atalho:** `?capitulo=luna3`.

## M12b: estufa e ajustes de jogo (2026-11-29)

- **Painel solar que não levantava:** a caixa `prop-crate-05` estava em cima do painel quebrado e prendia a Sally no caminho. A caixa foi movida e o `Survivor` agora se teletransporta para o destino se não chegar em 12 s, para nenhum obstáculo travar uma missão.
- **Cargas do Pulsador:** o jogador ganhava o pulo triplo antes de falar com a Sally. Agora começa com 1 carga (pulo duplo) e a Sally melhora para 2 (pulo triplo). Testado: 1 carga já alcança a mesa (4,5 m), o teto da Chawla (3,3 m) e a pedra da Mae (3,4 m). Ao carregar, as cargas vêm da flag da melhoria, então saves antigos se corrigem sozinhos.
- **Criaturas como surpresa:** o primeiro encontro só acontece com o jogador andando (velocidade > 1,5 m/s), depois do acampamento. Os Saltadores saem da terra 8 m à frente, com tremor de câmera, poeira, e o cartão "Nova espécie" em câmera lenta depois que saem. Enquanto saem, não se mexem nem colidem, e a etiqueta fica escondida.
- **Estufa simples de propósito:** uma planta (batata), um estágio visível de crescimento e floração, sem rega. A ideia do GDD é evitar tarefas repetitivas. O gel dos Saltadores corta o tempo pela metade, para dar uso ao que vem das criaturas. A colheita devolve 1 semente, para o ciclo não acabar. A lógica fica em `colony/farm.ts` (testada) e o estado vai no campo opcional `farm` do save.
- **Atalho:** `?capitulo=estufa`.

## Clean code do `Game.ts` (2026-11-29)

- **Problema:** o `Game.ts` tinha 1.349 linhas e misturava montagem da cena, regras do Pulsador, construção, objetivos, dia/noite, save e abertura. Cada sistema novo exigia mexer nele em vários lugares, e o mesmo código de "adicionar colisor em três listas" estava copiado seis vezes.
- **Agora:** o `Game.ts` (592 linhas) só monta o mundo, cria os sistemas e chama cada um na ordem certa. Cada regra mora num módulo em `src/app/systems/` com uma interface `Host` pequena (o que ele precisa do jogo), como os sistemas de história que já existiam.
- **`ColliderSet`:** um único dono das listas de colisão (estático, jogador, câmera, colunas). `addSolid` põe o mesmo objeto em todas e avisa as criaturas; não dá mais para esquecer uma lista.
- **`InteractionRouter`:** o "E" pergunta a cada sistema se o alvo é dele (`isAvailable` / `use` / `promptFor`). Antes eram duas cadeias de `if` paralelas no `Game`. Sistema novo = implementar a interface e entrar na lista.
- **`GameServices`:** o pacote comum (estado, HUD, cena, poeira, anéis, colisão, itens, cerimônia, tremor) criado uma vez e passado a todos, no lugar de quatro cópias de `giveItems`/`spendItems`.
- **Sem mudar o comportamento:** antes da mudança gravei um teste no navegador com os fluxos principais (novo jogo, coleta, Pulsador, save e load, dormir, abrir o passo, estufa). O resultado depois é idêntico. Também passaram os testes da Chawla, do LUNA-3, da emergência dos Saltadores, do nome e do painel solar.
- **Testes novos:** `tests/colliderSet.test.ts` (listas compartilhadas, troca por prefixo, roteador). 74 testes.

## Áudio: efeitos sintetizados (2026-11-29)

- **Sem arquivos de som:** todo efeito é uma pequena receita de síntese (osciladores e ruído filtrado com envelope) em `src/audio/sounds.ts`. O autor pediu cuidado com direitos autorais, e assim não existe nada a licenciar: o som é código nosso. Bônus: o jogo continua sem assets de áudio para baixar.
- **Direção sonora:** não há ar na Lua, então o que se ouve é o que passa pelo traje. Graves e abafados para o corpo (passos, pouso, Pulsador); bipes limpos e um eco curto "de capacete" para a eletrônica (rádio, descoberta, avisos). As criaturas são fofas: pios curtos subindo de tom.
- **Onde o som é disparado:** o HUD avisa o que aconteceu (`onCue`: rádio, descoberta, aviso, coleta, inventário, dormir), então cada mensagem já tem seu som sem espalhar chamadas. Os sistemas de jogo tocam o resto por `services.sound` (Pulsador, passos, construção, portas, estufa, criaturas). Sons com posição (criaturas, impacto) têm volume pela distância e pan pela direção da câmera.
- **Sem mexer no gameplay:** o pio das criaturas usa `Math.random`, não o gerador de números do jogo, para não mudar onde e quando elas aparecem. O teste de regressão no navegador continua idêntico.
- **Volume:** limitador no master (nada clipa quando vários sons se somam), mesmo som repetido em menos de 30 ms é ignorado, M liga/desliga e a escolha fica no `localStorage`. Controles de volume completos entram com o menu de opções (BACKLOG).

## Ajustes da rodada de testes do autor (2026-11-29, noite)

- **Caixa em cima do painel solar (de novo):** num jogo novo a caixa já nascia no lugar certo; o problema era o **save**, que guardava a posição antiga e a recolocava em cima do painel. Agora, ao carregar, uma caixa cuja posição salva fica dentro ou em cima de uma estrutura volta ao ponto de origem (`LooseProps.restore`). Vale para qualquer mudança futura de layout. Teste em `tests/looseProps.test.ts`.
- **Câmera girando sozinha:** o autor descobriu que acontece ao mover o mouse rápido para os lados. É um bug conhecido do Chrome com o mouse travado (pointer lock): às vezes um único evento chega com um salto enorme, muitas vezes ao contrário. `input/lookFilter.ts` descarta um evento muito maior que os recentes (ou acima de 400 px). Movimento rápido de verdade chega em muitos eventos pequenos e passa normalmente. Testado em `tests/lookFilter.test.ts`. Não usei a opção `unadjustedMovement` do Chrome porque ela muda a sensação do mouse (sem a aceleração do sistema).
- **Valentina → Christina Koch:** pedido do autor (homenagem à astronauta recordista de tempo no espaço entre mulheres). Só o texto mudou; a chave interna e o campo do save continuam `valentina`, para os saves antigos valerem.
- **Christina mancando:** `PlayerModel` ganhou a opção `limp`. A perna direita fica dura e dá um passo curto, o corpo afunda e inclina para o lado bom cada vez que ela apoia a perna machucada, o passo acelera para sair logo dela, o braço esquerdo abre para equilibrar e, parada, ela tira o peso da perna. Junto com a velocidade menor que já existia.
- **Saltadores de pedra-da-lua:** o autor achou os bichos feios (bolinhas azuis com antena). Agora são pedaços vivos de rocha lunar facetada (mesmo estilo low-poly das rochas do cenário), com cristais que brilham nas costas, dois olhos redondos brilhando numa fenda escura e pés de pedra. Os raros são de basalto escuro com cristais dourados. Parados, parecem mais uma rocha, o que reforça a surpresa do primeiro encontro. Continuam fofos (linha Pokémon/Minecraft). Cada um tem o próprio material de brilho, para pulsar e apagar (atordoado) sozinho.
- **Batata em 1 minuto** (30 s com gel), pedido do autor: 4 minutos era muito.
- **Dormir faz a estufa crescer:** `sleepToDawn` agora devolve quantos segundos pulou, e esse tempo é aplicado aos canteiros. Antes, dormir pulava a noite mas as plantas ficavam paradas.
- **Timers da estufa:** uma linha no cartão Carga com o tempo de cada canteiro (visível de qualquer lugar) e uma etiqueta em cima de cada canteiro quando você está perto. Formatação pura em `colony/farm.ts` (`timeLeftText`), testada.

## Trilha ambiente e ideias do autor (2026-11-30)

- **Trilha gerada por código** (`audio/composition.ts` + `audio/AmbientMusic.ts`), pelo mesmo motivo dos efeitos: nada a licenciar. Material original: 4 acordes lentos (pad de 4 vozes, 2 osciladores levemente desafinados cada, filtro que "respira") e frases de 1 a 3 notas pentatônicas sorteadas, com eco longo. A composição (acordes, escalas, sorteio) é pura e testada; o `AmbientMusic` só toca.
- **Dia e noite:** de dia, cores de Ré lídio (claro, aberto); à noite, Ré menor, mais grave, filtro mais fechado e frases mais espaçadas e baixas. A troca acontece no próximo acorde (a cada 14 s), nunca no meio de uma nota. Com a aba em segundo plano, a música não tenta "recuperar" notas atrasadas.
- **Controle simples por enquanto:** **M** alterna tudo → só efeitos → mudo (salvo). A música tem um bus próprio para poder ser silenciada sem os efeitos. Sliders de volume ficam para o menu de opções (BACKLOG). Saves de configuração antigos (`muted`) viram `off`/`all`.
- **Recuo do tiro no chão** (ideia do autor: "na Lua o tiro empurra"): `PlayerController.shove` dá um pequeno salto para trás (~0,9 m) com controle aéreo, para o freio de chão não comer o empurrão. Sem coyote jump depois. No ar o recuo subiu de 1,2 para 1,8. Testado em `tests/pulsador.test.ts`.
- **Multiplayer 1–4 e chuva de meteoros:** registrados no BACKLOG e no ROADMAP. O multiplayer fica para o final. Até lá, a regra é não criar dependências novas de "um jogador só" quando evitar for barato.

## Ar do traje (2026-11-30)

- **Por quê:** a análise crítica apontou que o jogo não tinha risco nenhum. O ar dá tensão à exploração e um motivo para voltar à base, ligando a base ao resto do jogo.
- **Regras** (`player/suitAir.ts`, puro e testado): tanque de 300 s andando, 1,5× correndo ou deslizando; recarga de 50/s num lugar pressurizado; avisos em 30% e 10% (uma vez cada, rearmam ao recarregar); desmaio no zero.
- **Desmaio, não morte:** o tom do jogo é acolhedor (Stardew). Você acorda na porta do habitat com o traje cheio e perde metade (arredondada para baixo) de sucata, regolito, gel e batatas. Itens de história nunca. Dói sem apagar uma viagem inteira.
- **Quando começa:** só depois de chegar à base, com uma dica explicando que o habitat recarrega. Antes disso o jogador ainda não sabe onde recarregar, e a abertura não deve punir.
- **Lugares pressurizados:** a base (raio de 11 m) e a Chawla depois de religada (7 m). Reserva de O₂ da base produzida pela estufa e pelo Fole fica para depois (BACKLOG): primeiro validar se o ar é divertido.
- **Save:** campo opcional `suit`. `createSave` passou a receber um objeto `extras` em vez de uma lista crescente de parâmetros.
- **Pegadas:** o bico da bota estava para trás (a textura é desenhada em pé no canvas e vira -Z no chão). Agora o bico aponta para onde se anda, também nas trilhas antigas do cenário.
- **Rastros de rover:** são uma pista de história desde o M7 (rastros saindo da base, nenhum rover). O autor quer um carro, então o mistério vira um cartão no BACKLOG: achar o rover no fim dos rastros.

## Funções dos companheiros: garimpo e carga (2026-11-30)

- **Por quê:** a análise crítica apontou que capturar não servia para nada. Esta é a primeira fatia: duas funções que dão retorno já, com o que existe hoje.
- **Garimpo** (padrão): o Saltador é pedra-da-lua viva que sai do chão, então cavar combina com ele. Cada garimpeiro morando na base acha 2 regolito a cada 90 s, com 25% de chance de 1 sucata. Tudo vai para um monte no pátio da base. O monte para em 12 unidades: renda passiva que pede visitas à base, sem acumular sem fim. Dormir conta como tempo passando (igual à estufa).
- **Carga:** o companheiro segue você e dá +1 a cada recurso coletado perto dele (máx. +2). Recompensa levar companheiros nas viagens. Aparece num toast com o nome dele.
- **Trocar:** E no companheiro alterna a função. Um garimpeiro longe da base segue você até chegar lá. A etiqueta mostra a função ("garimpo" / "carga").
- **Código:** regras puras em `creatures/roles.ts` (testadas); `creatures/CompanionJobs.ts` cuida dos pontos de E (um por companheiro, até 8), do monte (12 pedrinhas que aparecem uma a uma) e do bônus de carga. O `CreatureSystem` só ganhou o campo `role` e a regra "carregadores não viram moradores". Save: `role` em cada companheiro (saves antigos viram garimpo) e o campo opcional `jobs` com o monte.
- **Lugar do monte:** escolhido medindo a distância a todos os colisores, pads e caixas (o primeiro lugar ficou escondido atrás das caixas da base).
- **Fica para depois:** vigia e defensor (com os ataques noturnos), e o Fole como espécie própria, com o O₂ da base.

## Chuva de meteoros e ferro (2026-11-30)

- **Ideia do autor:** chuvas de destroços vindos da Terra deixam materiais que a Lua não tem.
- **Ritmo:** a primeira chuva cai 4 min depois de chegar à base (para ser descoberta cedo); depois uma a cada 10–15 min, de dia ou de noite. Cai **em volta do jogador** (8–42 m), porque é um evento para ser visto, mas nunca a menos de 14 m da base (sem dano à base por enquanto) nem dentro de rochas ou construções.
- **Justa e legível:** aviso no rádio 25 s antes (da Sally, se já foi resgatada); cada impacto mostra um círculo laranja tracejado 1,8 s antes, com o rastro descendo do lado da Terra no céu. Um impacto a menos de 4,5 m arremessa o jogador (usa o `shove` do recuo), sem dano: o risco é de posição, não de vida.
- **Fragmentos:** cratera escura + pedaço de metal com brilho laranja. **E** dá 1–2 ferro e 30% de chance de 1 sucata. No máximo 14 no chão (os mais antigos somem). Ficam salvos.
- **Uso do ferro agora:** a Sally monta um tanque maior por 4 ferros (300 → 480 s de ar). Liga a chuva ao ar do traje e à exploração. Cobre, vidro etc. ficam para as construções de nível 2.
- **Dormir:** se uma chuva estava para cair durante o sono, ela cai em volta da base e os fragmentos ficam esperando (aviso ao acordar), igual à estufa e ao garimpo.
- **Código:** regras puras em `world/meteors.ts` (agendamento, plano dos impactos, fragmentos, sono, save; testadas); `app/systems/MeteorShower.ts` cuida da parte visual e do E. O tanque do traje virou um campo `capacity` no estado do ar. No cartão Carga, só sucata e regolito aparecem zerados; ferro e gel só aparecem quando você tem algum (sem spoiler).
- **Atalho:** `&chuva` em qualquer atalho de capítulo.

## Rover da Base Collins (2026-11-30)

- **Ideia do autor:** um carro. Encaixou com a pista que já existia: os rastros de pneu saindo da base, sem rover nenhum. Os rastros agora continuam além da borda da cratera e terminam exatamente onde ele está (92, −8), na encosta de fora, sem uma roda.
- **Acesso:** fica fora da cratera, então só depois do Passo Komarov. Com o passo aberto, a Sally comenta os rastros. Chegar a 22 m mostra o cartão de descoberta com o custo do conserto.
- **Conserto:** 3 ferro + 4 sucata. O ferro só vem das chuvas de meteoros: os dois sistemas novos se ligam.
- **Direção arcade com gravidade lunar** (`vehicle/roverPhysics.ts`, pura e testada): aceleração e freio, ré mais lenta, direção que depende da velocidade (não gira parado; inverte na ré), arrasto. Subindo, ganha velocidade vertical; numa crista ela sobra e o rover voa (limitada a 7 m/s). Bate em rochas e construções como uma esfera (perde 65% da velocidade). Fica dentro do mundo.
- **Integração:** enquanto dirige, W/S/A/D vão para o rover, pulo e tiro ficam desligados, o jogador "anda junto" (é teleportado para o rover a cada passo, então ar, objetivos, meteoros e criaturas continuam funcionando) e a câmera segue o rover. A cabine conta como lugar pressurizado para o ar do traje. Estacionado, o rover é sólido para o jogador.
- **Visual** (`vehicle/RoverModel.ts`): caixa creme com cabine de vidro petróleo, faixa laranja, rodas gordas, mastro com antena, faróis. Encalhado: inclinado, com a roda solta no chão.
- **Save:** campo opcional `rover` (encalhado/estacionado, posição, direção).
- **Fica para depois (BACKLOG, Rover 2.0):** som de motor contínuo (o motor de áudio só toca sons curtos), câmera que se alinha sozinha atrás do rover, bagageiro para companheiros e carga.

## Tiro só no mouse e análise v2 (2026-11-30)

- **O F saiu:** o autor quer atirar com o mouse. `tool` não tem mais tecla; só o botão esquerdo (com o mouse travado) dispara o Pulsador. Textos, dicas, README e GAME_DESIGN atualizados. Testado: F não faz nada, o clique dispara.
- **Análise v2** em `ANALISE_CRITICA.md`, com dados de mercado (Next Fest 2027, conversão de listas de desejo, concorrentes na Lua). Pontos principais:
  - fechar o ciclo de jogo (comida, construção livre, pedidos dos moradores);
  - noite e criaturas;
  - o básico de produto;
  - um nome próprio;
  - mirar o Next Fest de junho de 2027;
  - fazer um estudo de multiplayer logo depois da demo, para não descobrir tarde demais o custo de pôr rede no jogo.
- O BACKLOG foi reorganizado por mês até a demo.

## Rodada do playtest (2026-12-01)

Pessoas testaram o jogo; o autor trouxe 4 pontos.

- **Pulo duplo/triplo em cima de estruturas:** em cima de um telhado ou rocha, o "no chão" piscava a cada passo da física. Depois de ser empurrado para fora, o corpo ficava exatamente encostado, e "encostado" não contava. Com isso, as cargas do Pulsador nunca recarregavam lá em cima e o jogo "achava que estávamos no ar". Agora uma pele de 2 cm conta como apoio (só no topo, e não logo depois de pular). Teste: `tests/standing.test.ts`. No navegador: 10/10 passos no chão em cima do habitat, recarga e pulo duplo funcionando.
- **A/D do rover invertidos:** o ângulo cresce para +X, que é a **esquerda** de quem olha para +Z. A direita agora diminui o ângulo. O teste foi corrigido para checar o lado de verdade (antes testava só o sinal, e o sinal errado passava).
- **Rastro do rover:** um par de marcas de pneu (a mesma textura dos rastros antigos) a cada 0,5 m, só com as rodas no chão. Não somem (não há vento na Lua). `Footprints` ganhou tamanho configurável.
- **Ar e seta mal explicados.** Três mudanças, uma por causa:
  - "Não vi a seta": um **marcador na tela** (losango laranja + distância) sobre o objetivo, preso à borda com seta quando está fora da vista. É o padrão de jogos de mundo aberto. A matemática está em `ui/waypoint.ts`, testada.
  - "Não sabia para onde voltar": com 30% de ar ou menos, fora de um lugar pressurizado, um **marcador azul "Ar · base 40 m"** aponta a recarga mais próxima (base ou Chawla ligada).
  - "Não entendi o ar": o medidor virou **"Ar do traje · 78% · ~4 min"**. Em vez de um aviso rápido que passava batido, dois **cartões de Dica** (marcador e ar) aparecem uma vez, só quando nenhum outro cartão ou rádio está na tela, com 3 s de folga entre eles (`app/systems/Guidance.ts`). Flags novas `tipWaypoint` e `tipAir`, então saves antigos também veem as dicas. Os atalhos de capítulo já vêm com elas vistas.

## Playtest, 2ª rodada, e o refeitório (2026-12-01)

- **Colisão do rover:** antes ele só via a lista de rochas e prédios, então atravessava pessoas, caixas, criaturas e as mesas de pedra (colunas). Agora usa a mesma lista viva do jogador, separada em duas partes:
  - **Duro (para e perde velocidade):** rochas, prédios, pessoas (Sally, Yuri, Christina, Mae), caixas pesadas e colunas (como paredes até o topo).
  - **Mole (empurrado para o lado):** caixas leves voam um pouco mais rápido que o rover, com um pulinho. Saltadores levam um empurrão e fogem, **sem dano**, porque o rover não é arma (senão viraria a forma mais fácil de caçar).
  - O rover estacionado também é obstáculo para as criaturas.
- **Marcador de objetivo:** os testadores não notavam o laranja, porque laranja é a cor de tudo o que é humano no jogo (ART_BIBLE) e se perde na base. Virou um **amarelo-farol** (`--beacon`, #FFD23F), da família da mostarda ("atenção"), que é a cor mais clara da tela e é usada **só** para isso. Também ficou maior, com contorno de tinta, brilho, um anel pulsando e um leve balanço. A distância tem letras maiores, em amarelo sobre tinta. Ciano e roxo continuam proibidos. Com "reduzir movimento" no sistema, a animação para.
- **Deslizamento que não bloqueava:** as rochas ficavam a 57 m do centro, dentro do limite da cratera (62 m), e cobriam só ±4,5 m de um sulco mais largo. Dava para passar pelos lados e andar atrás delas antes de empurrar. Agora:
  - o deslizamento fica a 63,5 m, logo depois do limite, então a frente das rochas é o fim do mundo enquanto o passo está fechado;
  - são 9 pedras de parede a parede (±9,5 m);
  - nada mudou no Pulsador: 3 acertos continuam abrindo.
- **Refeitório (cartão 2):**
  - **Despensa:** 1 batata = 1 refeição.
  - **Café da manhã:** serve todo mundo a cada amanhecer, passando a noite ou dormindo. Ordem fixa (Sally, Christina, Yuri, Mae), para ficar previsível quem passa fome.
  - **"Sem comida ficam lentos"** virou "com fome, não ajudam naquele dia": cada morador alimentado traz uma ajuda pequena (sucata, regolito, semente). Os moradores passam quase todo o tempo parados na base, então andar mais devagar ninguém veria. Perder a ajuda do dia dá um motivo real para manter a despensa cheia, e o laço estufa → comida → material fecha.
  - **Sem morte e sem ninguém indo embora:** a fome custa progresso, nunca pessoas (tom do jogo).
  - **Novo pad `pad-colony-04`** ao norte do habitat. É um lugar sem pedras, escolhido assim para não mexer na lista de pedras sorteadas: uma zona livre nova mudaria os ids das pedras.
  - O pedido vem da Mae por rádio, 4 s depois da primeira colheita, e funciona também em saves antigos.
- **Atalho `?capitulo=refeitorio`** para testar sem jogar tudo.

## Nome Moonhold, tela de título, pausa e opções (2026-12-01)

- **Nome: Moonhold.** O autor aprovou a lista de candidatos e pediu "algo mais legal". Busca rápida na web (01/12/2026):
  - "Regolith" e "Low Tide" já são jogos na Steam, e o primeiro é do mesmo gênero (construção de base).
  - "Moonhold" não apareceu como jogo.
  - Concorrente próximo: **Moonsteader**, colônia lunar acolhedora, ainda sem data. Mais um motivo para o nome e o gancho (pulso-salto, Saltadores, a Terra quebrada) serem nossos.
  - Ainda falta a busca de **marca registrada** (INPI e USPTO) antes de gastar com a página da Steam.
  - "Hold" é abrigo, fortaleza e também "aguentar firme", e combina com o slogan "A Terra se foi. Nós ainda não."
  - Os outros candidatos viraram nomes **dentro** do jogo: Base Collins (a base), Saltadores (as criaturas), regolito (o recurso).
- **O que mudou de nome e o que não mudou:**
  - Mudou: título da aba, abertura, capa do cartão, cabeçalhos dos documentos, `package.json`.
  - Não mudou: as chaves do `localStorage` (`lunar-colony.save`), para ninguém perder o progresso, e o caminho do GitHub Pages (`/lunar-colony/`), que depende do nome do repositório. Quando o repositório for renomeado, é só trocar o `base` no `vite.config.ts`.
  - As skills em `.claude/` ainda dizem "Lunar Colony": essa pasta é protegida para mim.
- **Logo:** desenhado em SVG no código (`ui/logo.ts`), sem arquivo de imagem.
  - Uma lua com uma cúpula laranja e uma bandeirinha no lugar do segundo O de MOONHOLD.
  - Só cores da paleta. O mesmo desenho é o ícone da aba.
  - As crateras foram espalhadas de propósito: na primeira versão, duas crateras lado a lado pareciam olhos.
- **Pausa de verdade:**
  - Antes, soltar o mouse (Esc) só mostrava o cartão, e o mundo seguia: o ar acabava e a noite chegava com o jogador lendo o menu. Agora, sem mouse capturado e sem a abertura tocando, o `GameLoop` fica `paused` e nada avança (nem o tempo de jogo nem o do relógio real). A tela continua sendo desenhada.
  - Ao pausar, o jogo salva.
  - Também pausa antes do primeiro clique: a tela de título mostra o mundo parado.
  - **Risco conhecido:** se o navegador não deixar capturar o mouse (alguns iframes), o jogo fica pausado. O GitHub Pages e o itch.io deixam capturar. Se aparecer em outro lugar, dá para liberar a pausa nesse caso.
- **Opções:** uma página do mesmo cartão. Regras puras em `settings/settings.ts`, testadas.
  - Três volumes, aplicados por camadas de áudio novas: o volume geral, e embaixo dele efeitos e música. O **M** continua por cima, como atalho.
  - A sensibilidade é um multiplicador de 0,25× a 2×, com o padrão (1×) no meio do controle.
  - Inverter câmera vertical.
  - Gráficos: **Alta** é o visual de sempre; **Média** limita a densidade de pixels a 1× e usa sombras de 1024; **Baixa** usa 0,75× e tira as sombras do sol.
  - Fica salvo em `moonhold.settings`. O volume antigo (`lunar-colony.audio`) vira o volume geral na primeira vez.
- O rótulo "E — interagir" some enquanto o cartão está aberto (antes ficava por cima das opções).

## Fila de avisos (2026-12-01)

- **Problema:**
  - Cada `showToast` criava uma fita nova, sem limite. Numa coleta rápida, as fitas desciam por cima dos outros cartões.
  - As fitas começavam numa altura fixa (120 px), que o cartão Carga cobre quando cresce (estufa, relógio).
  - Um cartão grande apagava o anterior na hora: um rádio podia sumir antes de ser lido porque uma descoberta chegou logo depois.
- **Regras** (puras, em `ui/noticeQueue.ts`, testadas):
  - **Fitas:** no máximo 3 na tela, e a fila guarda no máximo 5. Quando a fila enche, sai primeiro um aviso comum antigo, nunca um de perigo.
  - **Prioridade:** perigo (os avisos de alerta) passa na frente e tira o comum mais antigo; o resto segue a ordem de chegada. O cartão do backlog pedia "perigo > história > coleta". As histórias, na prática, vêm em cartões grandes (rádio, descobertas), então a prioridade de história virou a regra dos cartões.
  - **Repetidos:** o mesmo texto vira "×N" e o tempo recomeça.
  - **Cartões grandes** (rádio, descoberta, dica, café da manhã): um de cada vez. O seguinte espera o atual ficar pelo menos 4 s; só depois troca. A dica do marcador e a do ar também esperam a fila esvaziar.
- **Posição:** as fitas ficam 12 px abaixo da borda de baixo do cartão Carga, medida a cada mudança, porque o cartão cresce com a estufa e o relógio.
- O relógio da fila é o real (`performance.now`, 10 vezes por segundo), como antes eram os `setTimeout`. Com o jogo pausado, os avisos terminam de sumir normalmente.

## Playtest, 3ª rodada (2026-12-01)

- **Marcador de objetivo:** o amarelo-farol, com brilho e pulso, ficou feio na tela. O autor pediu para voltar ao losango laranja de antes, já que agora o amarelo está na seta do cartão Objetivo. O amarelo ficou **só** nessa seta.
- **Marcador dentro dos prédios:** ele ficava a 1,6 m do chão no ponto do objetivo, ou seja, dentro da estação Chawla e da torre do LUNA-3. Agora sobe para 1,1 m acima do topo do que estiver ali, medido pelos colisores num raio de 1,2 m (`ColliderSet.topNear`). O resultado fica em cache por ponto.
- **Primeira cena:** ao ganhar o controle (fim da abertura ou `?skipintro`), o astronauta está de frente para a Terra quebrada e a câmera fica baixa, olhando para cima. A primeira coisa que se vê é o que foi perdido. O marcador laranja aponta para a base logo em seguida.
- **"(em breve)":** dois objetivos ainda tinham esse texto. O "Ainda há gente lá fora" é uma espera de ~20 s até o Yuri captar o sinal; o texto agora diz isso.
- **Mae → Peggy** (Peggy Whitson: bioquímica, recordista americana de tempo acumulado no espaço), combinando com a personagem piloto e bióloga. Só o nome mostrado mudou: a chave interna `mae` continua, para os saves antigos valerem. A cratera Jemison continua homenageando a Mae Jemison.
- **Crateras dos meteoros:** são pintadas no chão como as pegadas: um fundo escuro e uma borda clara com raios de material jogado para fora, inclinados conforme a encosta. Saem dois draw calls. Não deformam o terreno, porque o colisor do terreno é uma função de altura e um buraco de verdade exigiria mudá-la. Ficam salvas com a chuva (as 24 mais recentes).
- **Porta da cápsula da Peggy:** atrás da escotilha não havia nada, só o casco. Agora há um batente de metal, uma câmara escura com uma faixa de luz quente, um banco e um degrau, e uma luz que acende quando a escotilha corre.
- **Rover e pedras:** 114 das 139 pedras têm raio de até 0,85 m e paravam o rover. Essas pedrinhas agora são empurradas para o lado, rolando, e o colisor e a instância da malha vão junto (`world/RockPusher.ts`, testado). As grandes continuam parando o rover. As pedras empurradas voltam ao lugar ao recarregar, porque são cenário.
  - O rover perdia 10% da velocidade a cada passo em contato com algo empurrável, o que travava quem atravessava um monte de pedras. Agora perde 3%.
- **Rover com cara de rover lunar:** o modelo segue o rover das missões Apollo:
  - chassi aberto, dois bancos lado a lado, console com o manche em T;
  - rodas de malha com bandas de rodagem, para-lamas laranja;
  - antena guarda-chuva, câmera de TV, palete de ferramentas atrás;
  - dois faróis, que o rover original não tinha, mas aqui há noite.
  - Dirigindo, aparece um astronauta sentado no banco esquerdo.
  - Como não há mais cabine, o texto passou a dizer que o traje fica ligado aos tanques de oxigênio do rover. A regra continua: dirigindo, o traje não gasta ar.
- **Batatas:** o timer maior era a batata **sem** gel, porque o gel cortava o tempo pela metade, e um timer diferente parecia defeito. Agora toda batata leva **25 s**, e o gel passa a dar **+2 batatas** (5 em vez de 3). Continua valendo capturar ou derrotar Saltadores pelo gel.
- **Rochas do passo:** os dois primeiros acertos só tremiam as pedras 6 cm, e no terceiro tudo rolava "do nada". Agora:
  - cada acerto empurra o paredão um passo para o outro lado e o inclina (meio metro no 1º, quase um no 2º), com um tremor maior;
  - **causa escondida:** o coice do tiro jogava o jogador ~1 m para trás e o tiro seguinte errava (5,5 m de alcance). Contra o paredão, o alcance agora é 1,8× o normal e conta a pedra mais próxima dentro do cone, não o centro do paredão. Se ainda assim estiver longe, aparece o aviso "Longe demais: chegue mais perto".
- **Sombras:** apareciam degraus nas paredes iluminadas de lado e listras na cúpula do habitat. O `normalBias` foi de 0,06 para 0,12, contra as listras, e o raio do PCF de 1 para 2, contra os degraus.
- **"Fiquei preso nesse objetivo":** o "Mantenha a despensa cheia" é o fim da história desta versão, mas nada dizia isso. Agora o texto diz que é o último objetivo, e depois do primeiro café da manhã aparece um cartão **"Continua… Fim desta versão"**.

## Histórias de usuário, FPS e `Game.ts` enxuto (2026-12-13)

- **`USER_STORIES.md`:** o autor pediu o que falta separado em US. Cada cartão do BACKLOG virou 1 a 7 histórias, com:
  - o formato "Como… quero… para…";
  - critérios de aceite;
  - prioridade e tamanho.
  - O 👤 marca o que depende do autor (marca registrada, Steam, compositor, playtests).
  - O BACKLOG continua sendo o quadro por mês e aponta para as US.
- **US-01, contador de FPS:** **F3** ou Opções → Gráficos → "Mostrar FPS".
  - Mostra FPS e tempo de quadro (média e pior caso) do último segundo, mais os desenhos e triângulos do quadro. A contagem soma todos os passes (cena, contorno, saída), por isso a contagem automática do three foi desligada e é zerada à mão a cada quadro.
  - A conta é pura (`ui/frameStats.ts`), testada. Desligado, não mede nada.
  - Primeira leitura: ~690 desenhos por quadro na base. Esse é o ponto de partida da US-03.
- **US-02, `Game.ts` enxuto:** de 726 para 478 linhas, só mudando código de lugar, sem mudar regra:
  - `CraterWorld` monta o cenário e os colisores;
  - `GameSaves` cuida de carregar, restaurar e montar o save;
  - `InteractionFlow` cuida do E, do inventário, do som e do modo construção;
  - `OptionsSystem` cuida das opções e do painel de FPS;
  - `moveInput` lê as teclas de movimento;
  - `inventoryOps` dá e gasta itens;
  - o ajuste de FOV foi para `MovementFeedback`.
  - Conferência: os 133 testes passam e o roteiro de regressão no navegador dá o mesmo resultado. A única diferença foi a distância de uma caminhada cronometrada, que já variava entre execuções iguais.

## US-03: menos desenhos por quadro (2026-12-13)

- **O problema que o F3 mostrou:** ~690 desenhos por quadro na base. Todo modelo do jogo é montado com primitivas (o traje tem ~60 caixas, esferas e cápsulas; o rover lunar tinha ~145, só os blocos dos pneus eram 96). Cada peça custava um desenho, e as que fazem sombra custavam dois.
- **Solução (`rendering/mergeStatic.ts`, testada):** no fim da montagem de cada modelo, as peças paradas que estão na mesma articulação viram uma malha só.
  - **Cores diferentes também se juntam:** a cor de cada peça vai para os vértices, e a malha usa um único material toon branco com cor por vértice. As mesmas faixas de luz, o mesmo visual.
  - **Ficam separadas:** peças com brilho próprio (emissivas), transparentes (vidro, brilho do capacete), com textura, e qualquer coisa que o código guarda num campo para mexer depois (braços do Saltador, escotilha, bandeira, luzes). `mergeOwnedStatic` marca esses campos sozinho.
  - **As articulações continuam:** braço, perna e roda ainda giram; só o que está dentro delas foi juntado.
- **Onde foi aplicado:** astronautas (jogador e moradores), Saltadores, rover, nós de coleta, base inicial, nave ARCA-7, sítio da ARCA-7 e destroços do LUNA-3.
- **As construções (relé, oficina, estufa, refeitório) ficaram de fora por enquanto:** a animação delas usa variáveis locais (vapor, antena, luzes) que a marcação automática não enxerga. Juntar exige revisar cada uma, e fica para a próxima etapa se ainda faltar desempenho.
- **Resultado:** base **695 → 389** desenhos (−44%); perto do rover **521 → 287** (−45%). Os triângulos são os mesmos; o ganho está nas trocas de estado da placa de vídeo, que costumam ser o gargalo em gráfico integrado.
- **Conferência:** foto antes e depois lado a lado (iguais), 135 testes, regressão no navegador igual (só as duas leituras que já variam com o tempo).
- **Sombras (US-04):** 24 fotos em 6 horas do dia, perto do refeitório e do habitat. Não apareceu degrau nem listra no navegador de teste. Como ele desenha por software, sem placa de vídeo, o defeito pode depender da placa: segue pendente de um print do autor.


## Playtest 13/12, 2ª parte: desempenho, começo, células e crateras (2026-12-13)

- **Medição do autor (F3, Alta):** 46 FPS no início e 43 FPS depois de 1 minuto; pior quadro 28 ms; 140–192 desenhos; ~260–268 mil triângulos. O teste no navegador sem placa de vídeo mostrou que **231 mil desses triângulos eram o terreno**, desenhado inteiro em todo quadro, inclusive atrás da câmera.
- **Terreno em blocos (`world/Terrain.ts`):** 8 × 8 blocos de 55 m. A câmera descarta os que estão fora da tela. Os blocos além do raio jogável usam metade dos vértices; uma "saia" de 1,5 m para baixo em volta de cada bloco esconde frestas entre blocos com detalhe diferente. As normais vêm da própria função de altura, então não aparece costura nas faixas de luz. Início do jogo: **268 mil → 149 mil triângulos**. Os desenhos sobem ~60 (mesmo material; troca de estado mínima). 10 × 10 blocos davam só 6% a menos de triângulos e 30 desenhos a mais; 6 × 6 cortava menos.
- **Resolução automática (`rendering/dynamicResolution.ts`, testada):** mede 1,5 s de quadros. Média acima de 18,5 ms → 10% menos pixels (mínimo 60%); abaixo de 13,5 ms → 5% a mais (até 100%). Espera 2,5 s entre mudanças para a imagem não "respirar". Quadros acima de 120 ms (pausa, troca de aba) são ignorados. Ligada por padrão, pode desligar em Opções. Motivo: num gráfico integrado o custo maior costuma ser pintar pixels (MSAA 4× em meia precisão + passe de contorno + sombra PCF), e isso não cai juntando malhas.
- **Começo:** o ponto onde o astronauta acorda foi para o lado do LUNA-3. Antes a nave ficava entre a câmera e a Terra: escondia a Terra e a câmera batia no casco. Destroços novos com semente fixa, longe do caminho até a base; só o tanque tem colisor (peças baixas não atrapalham a câmera). A marca de queimado virou textura macia (`scorchTexture`).
- **"Velas" no ar:** eram as células de energia da estação Chawla. A flutuação fazia `y += sin(t)·k` a cada quadro; com o jogo pausado o tempo não anda, o seno fica constante e a soma nunca para: as células subiam ~5 m por minuto de pausa. Agora não há flutuação (só o feixe de luz pulsa), a altura é o ponto mais baixo do chão embaixo da bateria e o desenho é de bateria deitada na poeira.
- **Crateras de meteoro de verdade:** a cratera entra em `terrainHeight` (`setImpactCraters`), então jogador, rover, câmera e pegadas sentem o buraco. `reshapeTerrain` recalcula só os vértices dentro do alcance da cratera, sem refazer o bloco inteiro. O fundo queimado e a borda clara são pintados na cor dos vértices. O decalque antigo (`CraterMarks` com dois planos) saiu. Fragmento redesenhado.
- **Rastro de meteoro preso no céu:** se a chuva acabar sem o impacto (carregar save, apagão do traje), o rastro agora some.
- **Skills `modular-habitat-kit` e `lunar-terrain-and-props`:** escritas para este projeto em `docs/skills/` (a pasta `.claude` é protegida para o Claude). As duas descrições sugeridas foram adaptadas: sem "pivô no pad" (a US-05 acaba com os pads fixos) e com as regras que já valem aqui (`mergeStatic`, `terrainHeight` como fonte única, nada de animação que soma posição).
- **Sombra "acima do chão" na nave inicial (2º print do autor):** era a própria marca de queimado. Ela era um plano reto na altura do centro da nave, e o chão em volta do LUNA-3 varia de −0,9 m a +1,3 m nessa área: onde o chão desce, a marca escura ficava até 0,9 m acima dele e parecia uma sombra no ar. Agora as marcas no chão são subdivididas (~0,7 m) e cada vértice segue `terrainHeight` (`world/groundDecal.ts`, `drapeOnGround`). Aplicado às duas marcas do LUNA-3 e à marca da cápsula de fuga.

## US-47: a Lua acorda e o Pedrisco (2026-12-17)

- **Pedido do autor (13/12):** "tem que aparecer outros monstros quando termina o objetivo". Isso muda uma regra antiga (criaturas só fora da cratera): agora um grupo pode aparecer **dentro** da cratera logo depois de um objetivo, mas como visita. Volta para baixo da terra em ~2,5 min quando você não está a menos de 10 m. Os encontros aleatórios continuam só nas planícies.
- **Quando começa:** depois de achar o acampamento do Yuri, onde a história apresenta os Saltadores. Antes disso nada aparece, para não estragar a surpresa do primeiro encontro. Se você ainda não viu os Saltadores, o primeiro despertar é esse encontro, com o cartão de sempre.
- **Regra (`creatures/awakening.ts`, testada):** cada espécie tem uma marca da história que a libera (Saltador: acampamento; Pedrisco: estação Chawla). A primeira liberada e ainda não vista vem com 3 criaturas e cartão "Nova espécie". Depois, sai uma espécie liberada ao acaso, com 2 ou 3 criaturas. Limite de 6 criaturas soltas por perto (a US pede no máximo ~12 ativas no total, contando os companheiros).
- **Onde:** 12–18 m à frente da câmera, para você ver saírem do chão. Nunca a menos de 10 m da base nem colado em colisores (construções, caixas, rochas).
- **Como o jogo sabe que um objetivo acabou:** o `ObjectiveTracker` compara o objetivo deste quadro com o anterior. Ao carregar um save ou capítulo, ele "esquece" o anterior, para a troca não contar como objetivo concluído.
- **Pedrisco:** pedra-da-lua redonda, da mesma família visual do Saltador (cristais claros, olhos que brilham), mas tímido em vez de curioso. Correr na direção dele a menos de 12 m, ou chegar a menos de 2,5 m, faz ele se fechar numa bola e rolar para longe. O corpo é o mesmo controlador de pulos dos Saltadores, com pulos baixos, então rolar é só visual: a bola gira conforme a distância andada. Isca de captura: 3 regolito (ele come regolito), porque batata só existe depois da estufa. O tamanho foi aumentado para ~0,9 m depois de ver no jogo: com 0,55 m ele sumia ao lado do astronauta.
- **Capítulos de teste** a partir do `luna3` já marcam os Saltadores como vistos.

> Nota (19/12): os números acima foram reajustados pelo autor depois. Valem os de hoje: chance de 25% nas planícies e 8% na cratera, 1–2 criaturas, no máximo 3 soltas, nada a menos de 30 m da base, pausa de 80 s entre grupos e visita de 65 s (`creatures/awakening.ts`).

> **Nota sobre os nomes neste arquivo (19/12/2026):** as entradas acima são o histórico e mantêm os nomes da época. Mapa para os nomes de hoje: Sally / Inês → **Cado**; Yuri → **Guga**; Valentina / Christina Koch → **Lucia**; Mae / Peggy → **Anne**. Ver `LORE.md`.

## Identidade da tripulação, fauna e continuidade da primeira expedição

- O Pedrisco passa a ser um geodo de basalto que fecha as placas sobre os olhos. A variante rara tem uma coroa mineral própria. Acrescentamos a opção de oferecer regolito com calma e preservamos a captura com o Pulsador.
- O traje da equipe identifica a função de cada pessoa, inclusive de costas. Marcas da mochila vêm das conquistas existentes. O piloto reutiliza a roupa em pose sentada. Os módulos ganham sinais próprios.
- A ARCA-7 já estava em trânsito quando o alerta chegou. A cápsula saiu vazia e serviu de abrigo ao Cado. O LUNA-3 se separou na descida. O código de rádio de Anne volta no café. Os nomes visíveis mudam sem renomear as chaves históricas do save.

## Gagarin e leitura do Pulsador
A oficina inclui a bobina de descarga. O Pulsador reforçado dissipa a carga nas pedras de Komarov em três disparos. O estado visual deriva da oficina, da melhoria e da abertura do passo. Os saltos gastam carga. O empurrão mantém o intervalo próprio. C inicia o deslize e um segundo toque freia.

## Nova campanha do autor: Houston, Nári e o fim do jogo (18–19/12/2026)

Mudanças feitas pelo autor nos commits de 18 e 19/12 ("add missions", "new missions", "add initial final boss fight", "fix story", "final battle"). Registradas aqui a partir do código; a história completa está em `LORE.md`.

- **A tripulação deixou de homenagear astronautas reais.** Sally → **Cado** (engenheiro, agora homem), Yuri → **Guga**, Christina Koch → **Lucia**, Peggy → **Anne**. Os lugares continuam com nomes de astronautas. Motivo provável: nomes próprios dão liberdade para escrever personagens sem esbarrar em pessoas reais (a preocupação com direito de imagem já estava registrada em 2026-11-28).
- **Nova premissa:** os três símbolos na Lua são a resposta dos **Nári** aos pulsos de Houston, seis meses antes do impacto. As missões ARCA-7, LUNA-1, LUNA-2 e LUNA-3 foram mandadas por causa disso. O asteroide **2061 QK** atinge o interior do Brasil.
- **Nova abertura (~53 s):** observatório de Houston, depois a tempestade que parte o LUNA-3. A Terra no céu mostra a bacia de impacto na América do Sul.
- **Campanha completa até os créditos:** símbolos → Shepard e subsolo (Henrique e Gabriel) → LUNA-1 (doze pessoas, porto, turnos) → prismas de Yaping, Guardiã, Devorador de Ecos → árvore em Collins. Pós-jogo com mudas, arcos, polos e horizonte (o mapa dá a volta).
- **Chefe sem violência contra o jogador:** a luta contra o Devorador é uma **projeção** da Guardiã; perder não custa a carga. Mantém a regra "sem combate letal" e o tom acolhedor.
- **Áudio com vozes:** falas em português geradas com o modelo de voz **Kokoro v1** (24 kHz, embutidas em `src/audio/*Radio.ts` e `dialogue.ts`). Isso muda a regra antiga "todo áudio é sintetizado no código"; origem e licença precisam ficar em `ASSETS.md`.
- **Modelos do Blender:** traje (`player/SuitMesh.ts`) e fauna (`creatures/FaunaMesh.ts`) agora vêm de malhas do Blender exportadas para código. Também precisam de registro em `ASSETS.md` (autoria).
- **Pedrisco redesenhado** como geodo de basalto; captura alternativa com calma (parar a 3–4 m e oferecer regolito). **Despertar** (US-47) com números menores (ver nota acima).
- **Vida fixa por espécie:** o nível das criaturas saiu da regra (Saltador 40, Pedrisco 30). O teste antigo de níveis ainda espera níveis e falha.
- **Corrida de teste:** `sprintMultiplier = 2` (15 m/s) estava ligado para testar; agora vale só no `npm run dev` (ver abaixo).

### Riscos encontrados na revisão de 19/12

- **Saves antigos:** a troca automática de nomes também mudou **chaves salvas**: `flag-mae-free` / `flag-mae-home` viraram `flag-Anne-free` / `flag-Anne-home`, e os campos de escolta `yuri`, `valentina` e `mae` viraram `Guga`, `Lucia` e `Anne`. Quem tem um save de antes de 18/12, depois do resgate da Peggy, volta a ver o resgate como não feito. A regra do projeto era mudar só o texto mostrado e manter as chaves; a correção é uma migração ao carregar (`SaveSchema`), sem renomear de novo. **Corrigido no mesmo dia (ver abaixo).**
- **6 testes falhando** em 19/12 (`npm test`: 156 passam, 6 falham): Pedrisco (isca/estatísticas), capítulos (`nari` cai em `nari-contact`), pouso (passo `solar` × `port`), reservas de material, carga solar à noite e níveis das criaturas. Parte é teste desatualizado pelas mudanças de design; parte pode ser bug. O build passa. **Corrigido no mesmo dia (ver abaixo).**

### Correções de 19/12/2026 (US-48 a US-51)

- **Nomes confirmados pelo autor:** Cado (masculino), Guga, Lucia, Anne, Henrique, Gabriel e Houston. O texto do jogo já estava certo; os comentários do código que ainda diziam "Sally" (e "ela") passaram a dizer Cado. As chaves de texto (`sallyName`, `objTalkSallyTitle`…) e os ids salvos (`flag-ines-*`, `log-ines-*`) ficam como estão, porque mudar chave salva quebra saves.
- **Migração dos saves (`migrateLegacyKeys`):** ao carregar, `flag-mae-free/home`, `log-mae` e `find-mae` viram as versões `Anne`; os campos de escolta `yuri`, `valentina` e `mae` viram `Guga`, `Lucia` e `Anne`; a lista de quem passou fome no refeitório também. Saves novos passam sem mudança. Teste com um save antigo em `tests/save.test.ts`.
- **Os 6 testes:** todos eram testes do design anterior, não bugs. Níveis de criatura saíram (vida fixa: Saltador 40, raro 60; Pedrisco 30); o pouso agora é porto → torre (antes eram seis etapas, com kit de reserva); a bateria já vem carregada com o porto e uma noite inteira não a esvazia; os cinco capítulos novos ganharam o objetivo esperado (`nari` → conversa com a Guardiã, `devorador` → luta, `prismas` → primeiro prisma, `horizonte` → Asa de Vidro, `polos` → gelo). O teste do kit de reserva foi removido junto com a etapa. Os textos do kit (`kitShort`, `getSupplies`…) ficaram sem uso em `strings.ts`.
- **Corrida de teste só no dev:** `PlayerConfig` usa 15 m/s quando `import.meta.env.DEV` é verdadeiro e 7,5 m/s no build publicado e nos testes.
- **Assets gerados com IA:** malhas do Blender, amostras do cofre e o processo das vozes foram feitos com o ChatGPT. Registrado em `ASSETS.md`, com o lembrete de declarar conteúdo gerado por IA no cadastro da Steam.

## Cânone revisado e reconciliação dos documentos (19/12/2026, 2ª parte)

Pedido do autor. O histórico acima fica como está; esta seção diz o que vale a partir de agora. Detalhes no `LORE.md`.

- **Tempestade eletrostática ligada ao Devorador:** a "tempestade" é poeira lunar carregada que levita (sem vento, porque não há ar). É a presença do Devorador de Ecos acordado. O campo que ele arrasta também desviou o **2061 QK** para a Terra; é isso que a espiral dos Nári mostra. Não contradiz o impacto já decidido; dá a causa.
- **Houston sabia** do asteroide cerca de um ano antes e não divulgou. As missões foram apresentadas como pesquisa. A frase cortada da abertura ("proteja a tripula—") é completada pela gravação final, com a confissão.
- **Sementes:** os Nári carregam sementes das **próprias árvores e flora** (a árvore de Collins e as mudas do pós-jogo são de Orla). As quatro batatas-semente continuam vindo do banco genético do LUNA-3, com Anne. Sai a ideia de que os Nári guardavam sementes humanas.
- **Os símbolos são um aviso** desde o começo, e os Atos 1–2 ganham ganchos pequenos (tremores em três, poeira que sobe, anéis) para o salto de tom não vir do nada.
- **Base Collins** ganha passado: estação de geologia que mediu os tremores de Shepard, abriu o poço C-07 e foi evacuada; Henrique e Gabriel ficaram.
- **Guardiã humanizada:** perdeu o pai e o mundo para uma rocha; a última fala dele foi uma pergunta cortada. No fim, ela responde "Deu tempo." enquanto o jogador responde a Houston.
- **LUNA-1 com três personagens** (nomes propostos: Bia, piloto; Tomás, navegador; Rita, suporte de vida) em vez de doze figurantes. O abrigo pode ter leitos de sobra.
- **Sem data de lançamento:** o Steam Next Fest de jun/2027 deixou de ser meta; BACKLOG e USER_STORIES passaram a fases sem prazo.
- **Reconciliações:** chefe final = projeção sem risco, cujo objetivo é libertar (PRD §8, GDD §13); NPCs com nome, sem figurantes (PRD §13, GDD §10); ar do traje como distância de exploração (PRD §10, GDD §9); voz gerada só com licença comercial gratuita ou gravação própria (`ASSETS.md`).
- **Skill nova:** `docs/skills/lunar-narrative-consistency/` (a pasta `.claude` é protegida para o Claude; mover para `.claude/skills/` para ela carregar sozinha).
- **Nada de código mudou nesta revisão.** O texto do jogo ainda conta a versão anterior em alguns pontos, várias falas com voz gravada; a lista está no `LORE.md` §8 e vira a US-52.


### Collins e Orla · 19/12/2026
O LUNA-1 tem três moradores. O porto conserva doze camas, com nove vagas para futuros resgates. Dois cafés mantêm a produção normal. Os estoques de partidas antigas são limitados à lotação da equipe ao carregar. Os identificadores de progresso foram preservados.
O traje do explorador usa cintura de 49,2 cm para peito de 60,2 cm, com bolsa à esquerda e antena à direita vistas de costas. A montagem agrupa peças estáticas por articulação e mantém o indicador de ar separado.

## Vida na colônia, criaturas que revidam e nomes do LUNA-1 (20/12/2026)

Pedidos do playtest do autor (19/12, noite).

- **Moradores com tarefas (US-53):** eles "mexiam os braços no nada". Agora cada um tem três postos com objeto no mundo e ferramenta na mão (solda, chave, binóculo, peneira, regador, pá, prancheta), troca de posto a cada ~16 s e tem um posto fixo à noite. As ferramentas são caixas toon pequenas, sem malha nova (`HandTools.ts`); os objetos dos postos aparecem só quando a pessoa já está em casa (`CrewStations.ts`). As poses ficam em `PlayerModel.taskPose` e substituem o antigo `dutyPose`. O cartão de turnos do LUNA-1 (`LandingView`) não mudou.
- **Saltadores revidam, sem morte (US-54):** "os monstros pequenos não fazem nada, não matam, não tiram vida". A regra *cozy* (§13) continua: ninguém morre. O custo é **ar do traje**, que já existia e já tinha um fim seguro (desmaio e volta à base). Um Saltador provocado ou de noite avisa (agacha 0,6 s com olhos vermelhos), salta, derruba e tira 20 s de ar. Escolhas: (1) **ar e não "vida"**, para não criar uma barra nova e porque o ar já é a tensão do jogo; (2) **aviso longo e salto reto**, para dar para desviar (num teste parado, cerca de 2 de 3 saltos acertam; andando de lado, nenhum); (3) **calma depois de 3 acertos**, para não virar uma sequência sem saída; (4) **Pedrisco nunca ataca**, para a captura por confiança continuar valendo. Regras puras em `creatures/aggression.ts`, com testes.
- **LUNA-1: Daiana, Ricardo e Luci** (decisão do autor; substitui Bia, Tomás e Rita, propostos no mesmo dia). Nenhum id salvo mudou: os nomes só existem nas falas, em `flightCrew` e nos testes. A fala gravada `orbitRadio.reply` ainda diz os nomes antigos até ser regravada.
- **Henrique e Gabriel com origem:** o autor achou que eles "saíram do nada". O rádio automático de Collins, que o jogador ouve ao chegar à base (e fica no diário), passa a dizer que os dois ficaram no poço C-07 e não respondem. Quando a semente abre o poço, a Anne liga uma coisa à outra. O fim do capítulo diz por que eles ficam lá embaixo: Gabriel mantém o filtro do jardim de Shepard e Henrique escuta o Devorador pelas raízes.
- **Limpeza dos documentos:** `FIRST_PROMPT_FOR_CLAUDE.md` saiu (era o pedido da Milestone 0). O README virou um resumo com links (as regras estão no GAME_DESIGN e a história no LORE). O ROADMAP resume os marcos 0–12 numa tabela. O BACKLOG e as US concluídas ficaram com uma linha cada. Este arquivo não foi encurtado: é o histórico.

### Fim das projeções e aviso do Saltador
O último tiro encerra o perigo. Movimento e gravidade continuam durante a resposta do Pulsador. A projeção termina sozinha em 3,1 s nos arcos e 4,6 s em Yaping. E permite voltar antes. Henrique acompanha as vibrações e Gabriel confirma a liberação de oxigênio nos arcos.
O agachamento do Saltador é uma janela de esquiva, inclusive a curta distância. O dano começa no salto. A perda de ar tem um som próprio.

## Som, vozes e trilha das cutscenes (21/12/2026)

Pedido do autor: melhorar o som do jogo, dos personagens e das cutscenes.

- **Vozes em arquivos, não no código:** as gravações de 8 bits em base64 deram lugar a 87 MP3 em `src/audio/voices/`. Todas têm a mesma altura (-18 LUFS).
- **Personagens falam também durante o jogo**, não só nas cutscenes. Cada um tem timbre próprio: misturas de vozes do Kokoro, em vez de três vozes repetidas.
- **Texto e voz nunca discordam:** o `manifest.json` guarda o texto gravado. Se a fala mudar, ou no inglês, toca um **murmúrio** com o timbre do personagem.
- **O meio muda a voz:** capacete, rádio, fita, sala e raiz Nári têm filtros e ecos diferentes.
- **Tema de Collins com o ritmo do café da Anne** (dois curtos e um longo), que volta nas cutscenes.
- **Silêncio como recurso:** a trilha para no impacto da Terra, e "Deu tempo." é ouvida sem música.
- **Cartões esperam a voz terminar.** Opções ganhou o volume **Vozes**.
- **Limite conhecido:** a conferência foi por medição (volume, distorção, transcrição automática). Atuação e gosto precisam do ouvido do autor. Falas-chave podem ser trocadas por gravação de pessoas, mantendo o nome do arquivo.

## Flores de colheita e hitboxes dos objetos menores (22/12/2026)

- **Robôs das colônias removidos:** o autor achou "estranho e feio", sem saber o que eram. Eram enfeite, sem nome nem função. As **flores de colheita** usam a mesma raiz que forma os abrigos e mostram o estoque (`freight.ts`), que só existia em texto.
- **Colisão conferida por medição:** uma varredura em grade de 20 cm comparou a malha visível na altura do corpo com os colisores, nas duas direções (o que se atravessa e parede invisível).
- **Medidas num lugar só:** `world/propColliders.ts`, dados puros com teste.
- **Móveis da equipe só bloqueiam o jogador** (`addMoving`), porque os moradores sentam neles e passam rente.
- **Ainda aproximado:** as saias irregulares dos três degraus de Gagarin (até ~0,8 m) e o rochedo da ARCA-7. Mudar isso mexe nos saltos; decidir jogando.

## Ambientes e paradas (22/12/2026)

- **Recusado pelo autor no mesmo dia:** Planícies Azuis (chão azul e ondas de lava congeladas) e marcos com placas pintadas. Motivos: feio e estranho, sem sentido na história, e a Lua ainda não tem nada montado. Saíram também o campo de golfe e a pedra que acendia as ondas, pelo mesmo motivo.
- **Setas no chão entre os símbolos:** removidas no mesmo dia, junto com o impulso de corrida. O cartão de objetivo já dá a direção.
- **Flor noturna fora da base:** ficava atrás da oficina e tirava a sensação de Lua logo no começo. Foi para o pico oeste de Gagarin e só existe depois do primeiro encontro com os Saltadores. O id `field-bud` não mudou.
- **Base com cara de Lua:** o habitat fica meio enterrado em regolito, que protege da radiação. O piso pintado virou solo batido com restos de tinta e borda que some na poeira. Os quadrados de construção são solo nivelado com quatro estacas, sem moldura nem código. A placa "ARCA-7" saiu, porque ninguém sinalizaria uma nave que acabou de cair.
- **Caixas de medição removidas:** a G-05 parecia dinamite e a G-04, um detonador, e ninguém as tinha posto ali. Agora é o jogador quem finca uma estaca de amostra ao esgotar cada depósito de regolito. O estado vem do próprio depósito, sem campo novo no save.
- **Morros do gelo:** cor quase cinza no horizonte. O azul fica nas colunas de gelo, vistas de perto.
- **Regra que fica:** antes de pôr algo na Lua, responder quem deixou aquilo ali e por quê. Cor e relevo novos só com causa na história (raiz, cristal, ninho).
- **"Surda" virou mecânica de som:** um filtro tira os agudos dos efeitos e quase toda a música perto do ninho. As vozes não são abafadas.
- **Paradas fora do scanner e da lista de rotas:** dependem do olhar. Ficam nos maiores trechos vazios medidos entre os pontos principais.
- **Ids salvos novos (não renomear):** `region-*`, `way-*`.

## Portais e gravidade dos planetas (22/12/2026)

- **Um arco por mundo** (`gates` em `afterglow.ts`), com cor própria (o globo em cima saiu em 24/12: agora se vê o mundo pelo portal). O portal único escolhia o destino sozinho e a troca por 1 e 2 dentro do planeta confundia. O arco de Véspera manteve o id `nari-transit`; o de Nívea é `nari-transit-nivea`.
- **Gravidade:** Lua 1,62, Véspera 5,5 e Nívea 0,95 m/s². O jato ganha força extra em gravidade alta, senão não segurava uma queda em Véspera. Teste em `tests/planets.test.ts`.
- **Equipe escolhida no lugar:** ao fundar a colônia, ou ao chegar em uma vazia, o cartão "Quem fica aqui?" aparece sozinho. A pessoa chega na hora pelo arco (`settle`). O J continua para cargas e trocas.

## Corte de escopo e Nívea aberta (22/12/2026)

- **Esconder em vez de apagar:** `src/progression/scope.ts` tem uma chave por conteúdo. Trocar `false` por `true` traz de volta. O que já foi ganho em um save continua valendo.
- **Uma parada por região externa:** `glass-1` e `basalt-1` ficaram. O aviso antecipado de Saltadores agora vem só do arco de basalto, e o ar do Vale de Vidro alcança 14 m em volta da agulha.
- **Nívea com 500 m** (`niveaLand.ts` para regras e alturas, `NiveaView.ts` para o visual). O chão da colônia não mudou de lugar.
- **Colisão igual ao desenho:** `terrainGrid.ts` guarda as alturas em grade e interpola os mesmos triângulos da malha. Assim os pés não afundam nas paredes do cânion.
- **Lago em duas camadas:** a altura do chão depende da altura do corpo. Acima vale o gelo, abaixo vale a câmara.
- **Recompensa muda o jogo, não o inventário:** nave (+60% de jato), raiz do lago (+25% de corrida, que antes vinha do contrato de caça) e espelho (água 50% mais rápida em Nívea). As duas primeiras valem em todos os mundos.
- **Ids salvos novos (não renomear):** `nivea-ship`, `nivea-lake`, `nivea-mirror`.

## Véspera aberta (22/12/2026)

- **O contrário de Nívea:** gravidade forte, distância vencida de rover e altura vencida em degraus de jato. Alturas e regras em `vesperLand.ts`, visual em `VesperView.ts`.
- **De onde vem o rover:** o LUNA-1 traz quando a colônia é fundada. Ele espera ao lado do arco a cada visita, então não se perde (`FieldRover.ts`). Usa a mesma física do rover da Lua, com a gravidade do planeta.
- **Rio de Brasa não mata:** joga a pessoa ou o rover de volta para a margem.
- **Paredão é parede:** `steepLimit` impede andar ou dirigir em encostas acima de uns 50°. Vale só nos dois planetas; a Lua não mudou. O fundo do cânion de Nívea ganhou montes a cada 52 m para sair com o primeiro jato.
- **Câmera:** o braço encurta quando há rocha no caminho, em vez de pular para cima do paredão.
- **Recompensas em todos os mundos:** forja (+50% de altura no pulo), roda de vento (jato recarrega no ar em metade do tempo) e ossada (rover 25% mais rápido).
- **Ids salvos novos (não renomear):** `vesper-forge`, `vesper-wind`, `vesper-bones`.

## Borda da Lua com o rover (22/12/2026)

- **Decisão do autor:** Vale de Vidro e Estrada de Basalto abrem quando o rover é consertado, e não só depois da árvore.
- **Motivo na história:** a trava já dizia que o sinal de Collins não alcançava. A antena do rover estica o sinal, e o Cadó avisa pelo rádio uma vez.
- **Duas direções, não o círculo inteiro** (`progression/reach.ts`): as cavernas, os polos e os arcos leste e oeste só fazem sentido depois da árvore. O limite muda aos poucos com a direção, para a borda guiar o rover em vez de jogá-lo.
- **Quem fala:** antes da árvore, o Cadó. O Gabriel pode ainda estar no poço.
- **Recompensas iguais às de antes:** ar em volta da agulha e alarme de Saltadores 12 s antes.
- **Id salvo novo (não renomear):** `outer-signal`.

## A Terra caindo responde à fala (22/12/2026)

- **Problema apontado pelo autor:** o Cadó dizia "Olha pra cima… É a Terra caindo" e o céu ficava vazio por 12 a 17 segundos.
- **Céu imediato:** destroços cruzam o horizonte desde o começo da fala, em toda chuva (`FarRain.ts`). São só visuais, sem círculo nem dano.
- **Primeira chuva:** aviso de 3,2 s e primeiro impacto uns 2 s depois, na direção em que o jogador olha. A câmera sobe sozinha durante a fala e volta; qualquer movimento do mouse cancela.
- **Outras chuvas:** aviso de 8 s (eram 12) para dar tempo de se proteger, e o primeiro círculo aparece assim que ela começa.
- **Rádio ocupado:** a chuva espera a conversa atual acabar, para fala e céu saírem juntos.

## Primeiro café e energia do jato (22/12/2026, retorno de quem jogou)

- **"Espere o café da manhã" era ruim e confusa:** pedia para esperar, sem marcador nem ação, e dormir de dia só levava até a noite. Agora a missão é "Chame todo mundo para o café". O jogador bate o toque da Anne no balcão (E três vezes: curto, curto, longo), a equipe larga o trabalho, vem para a mesa e brinda. A quarta nota treme o chão e abre a missão seguinte.
- **Primeira mesa não gasta a despensa** e todos comem. Os cafés dos dias seguintes continuam no amanhecer, como antes.
- **O amanhecer não resolve a primeira mesa sozinho**, para o jogador não perder a cena.
- **Regra que fica:** missão da história nunca é "espere". Se algo precisa de tempo, o jogador recebe outra coisa para fazer ou um jeito de apressar.
- **Energia do jato visível em todo lugar:** o mesmo medidor na Lua, em Véspera e em Nívea (`JetMeter.ts`), com nome, número e barra grossa. Antes, nos planetas, era só um número pequeno no texto do canto.
- **Porquê de cada mundo dito com todas as letras:** o texto do portal e o da chegada da equipe contam que a água de Nívea vira comida e o âmbar de Véspera vira ferro. A função já existia, mas ninguém percebia. Comidas novas e itens raros ficaram no `BACKLOG.md`.

## Fim do vaivém no mapa (23/12/2026, retorno de quem jogou)

- **O que ouvimos:** deu vontade de parar quando as missões viraram "vá para um lado do mapa apertar 3 botões, vá para o outro lado apertar E em 3 canos em ordem, vá para o outro lado...".
- **Onde era:** depois da árvore, a história encadeava arco leste, arco oeste, polo norte, polo sul, Vale de Vidro, Estrada de Basalto e as duas sondas com suas cavernas. Eram cerca de 3,7 km em linha reta, com pernas de até 560 m entre cantos opostos.
- **A história não manda mais ninguém para longe depois da árvore.** Os objetivos ficam em Collins: escolher um portal, mandar a equipe, atender chamados, receber Iri. O teste `tests/afterTree.test.ts` garante isso.
- **O resto virou escolha** e aparece em J, do mais perto ao mais longe. Terminar um lugar não aponta para outro.
- **Gelo e órgão:** um Q no meio das pedras toca a melodia inteira e o sul responde sozinho. Acabou a repetição em ordem nos tubos.
- **Prismas de Yaping:** um Q no meio (ou E em qualquer prisma) acorda os três. Antes eram seis apertos de E.
- **Cavernas das sondas:** as conchas acendem quando alguém passa. Acabou a ordem das conchas.
- **Regra que fica:** uma ação por lugar. Repetir uma sequência só existe nos sinos de Shepard. Dois objetivos seguidos da história não ficam em cantos opostos do mapa.

## "Eles foram explorar e eu fiquei no chão?" (23/12/2026, retorno de quem jogou)

- **A dúvida:** parecia que Guga, Lucia e Anne tinham saído juntos e largado o jogador. A história tinha resposta (duas naves, e a do jogador partiu ao meio), mas só no `LORE.md`.
- **Agora o jogo diz em cinco momentos curtos:** Anne grita na queda que está na outra metade; o primeiro objetivo repete isso; o objetivo da ARCA-7 diz que é outra nave; Cadó conta que Guga viu a nave partir e achou que ninguém tinha sobrado; Lucia diz "que bom que a gente errou" quando sai de Chawla.
- **Traje:** saiu o brilho pintado sobre o vidro do peito. O vidro é quase invisível e o brilho parecia um ponto branco solto. O reflexo do próprio material continua.

## O rover entrou na história (23/12/2026)

- **O que aconteceu:** o autor jogou tudo e não encontrou o rover. Ele estava a 19 m do tripé de Glenn, mas o jogo dependia de alguém notar.
- **Agora é uma missão** logo depois do bipe do LUNA-3 e antes dos tripés: "Busque o rover da base". Vem antes das pernas longas para leste (Glenn, LUNA-3, Leonov), que passam a ser de carro.
- **Sem espera:** Cadó já guardou o ferro da roda (`flag-rover-kit`), então o conserto pede só 4 sucatas. Quem consertar antes, por conta própria, ainda usa 3 ferros.
- **Saves antigos:** quem já leu os dois tripés não é chamado de volta no meio da missão; o rover vira o último objetivo depois dos portais. Ele continua em J e na tecla V.
- **Falha na fila de avisos:** um cartão de descoberta esperava no máximo 6,5 s. Com duas mensagens na frente ou uma cena de rádio, sumia para sempre. Agora toda descoberta espera a vez dela.

## Segunda análise dos 15 primeiros minutos (23/12/2026)

Um robô jogou do acordar até o acampamento de Guga e Lucia, na velocidade publicada, parando para ler. Levou 4 min 17 s de jogo e andou 488 m.

- **A mesma velocidade para todos:** `npm run dev` corria a 15 m/s e a versão publicada a 7,5 m/s. O autor sentia as caminhadas pela metade. Agora é 7,5 nos dois; `?rapido` no dev devolve a corrida dobrada.
- **Rochedo do gravador:** a parede voltada para a ARCA-7 tem mais de 9 m e o pulso-salto alcança 5,7 m. Só dá para subir por trás, e nada avisava. Agora as pegadas de Cadó dão a volta, o marcador contorna a pedra (`mesaAim`) e o texto aponta as pegadas.
- **Chamar Anne é uma ação:** antes o primeiro objetivo acabava sozinho a 12 m da base, em menos de 10 s. Agora é E na antena de Collins: toca o toque dela, vem estática e só então o rádio automático.
- **Resposta da torre com pausa:** o chamado sai, volta estática e 4 s depois responde Cadó. Antes eram menos de 2 s.
- **Por que ninguém procurou o jogador:** a fala de Cadó sobre Guga ter visto a nave partir só tocava se alguém voltasse a falar com ele. Agora toca na caminhada até a base.
- **Primeira chuva depois da chegada:** ela começava no instante em que Cadó chegava e as luzes voltavam. Agora espera a conversa da oficina.
- **Construir em cima do pad:** o marcador levava o jogador para cima do pad e o jogo recusava. Agora o traje dá um pulinho para trás e constrói.
- **Menos avisos:** saíram "Traje recarregado" com o tanque quase cheio, o aviso do rover ao abrir Komarov e o da poeira para quem já está nas rochas. "WASD · Mouse" aparece só para quem fica parado.
- **Torre mais barata:** 4 sucatas e 3 regolitos (eram 6 e 6). A primeira tarefa depois do fim do mundo era uma lista de compras; agora a resposta de Cadó chega antes.

## Os quatro itens que faltavam nos 15 primeiros minutos (23/12/2026)

A segunda análise deu 7/10 e listou quatro faltas. As quatro foram feitas. A nota que vale é a de quem jogar.

- **Brincar com o Pulsador antes de precisar dele:** cinco garrafas de oxigênio pressurizadas caíram do porão da ARCA-7 entre a nave e a cápsula. Um tiro quebra a válvula e a garrafa voa por 2 a 3 s, quica e acende outra se bater nela. Há quatro caixas juntas no caminho para derrubar. Quem fica na frente é jogado para longe, sem perder ar. Não tem objetivo, marcador, cartão nem prêmio. Cadó comenta pelo rádio uma vez.
- *(Removido em 24/12, ver o fim do arquivo.)* **Algo vivo antes de Komarov:** uma "pedra" abre os olhos, encara o jogador, foge em três saltos e se enterra. Acontece três vezes (indo para a cápsula, levando Cadó para a base e perto do passo) e só quando o jogador está olhando para ela. Ninguém dá nome ao bicho; o cartão dos Saltadores continua depois de Komarov. Na segunda vez Cadó diz "Você viu aquilo? Pedra não pula."
- **Controle:** Xbox e PlayStation pelo navegador, com menus, diário, vibração (Opções) e os botões certos nos textos. O controle vira as mesmas teclas do teclado, então cavernas, arenas e planetas funcionam sem código próprio. Remapear teclas ficou para depois.
- **Collins cheia mais leve:** a equipe usa uma versão leve do traje (9 mil triângulos em vez de 24 mil; a do jogador não mudou), as construções viram uma peça só, cada pad são dois desenhos em vez de seis e coisas pequenas longe do jogador não fazem sombra. Medido na mesma cena: refeitório 623 → 525 chamadas e 398 mil → 274 mil triângulos; colônia 828 → 693 e 549 mil → 344 mil. O FPS real precisa do F3 na máquina do autor.
- **Falha achada no caminho:** as páginas Registros e Achados do diário não rolavam com o mouse preso pelo jogo. Agora W/S rolam.
- **Traje mudou no arquivo original?** Rodar `tools/suit/make_low.py` de novo para refazer a versão leve.

## Velocidade, estaca e destroços no céu (23/12/2026, noite)

- **Velocidade:** andar 4,5 → 5,5 m/s e correr 7,5 → 10 m/s, no dev e no publicado (pedido do autor: "está muito lento mesmo"). Aceleração, freio e deslizar subiram junto; nas câmaras das cavernas, correr foi de 6,2 a 7,4. Quem acompanha o jogador usa os mesmos números. O rover (22 m/s) continua bem mais rápido.
- **Estaca do regolito:** é a marca que o astronauta deixa onde já coletou. A base era uma laje escura de sete lados que parecia um buraco; agora é um montinho de terra da cor do chão.
- **Nada estoura no céu:** os destroços distantes paravam a 11–14° de altura e apagavam com um clarão, contando com um morro na frente. Sem morro, pareciam explodir no ar, e a Lua não tem ar. Agora todos vão até o chão, e o clarão é o do impacto (`farStreak`, com teste).

## Torres, ar e ferro (23/12/2026, noite)

Três retornos do autor jogando de novo: as torres azuis e roxas estavam mal modeladas e não faziam sentido, o ar nunca saía de 80% e o ferro não servia para nada.

- **Vale de Vidro, Estrada de Basalto e Yaping refeitos** (`world/brokenRock.ts`, `OuterRegions.ts`, `SignalLands.ts`). Eram prismas iguais com faixa luminosa, sem causa. Regra nova: a forma conta o que aconteceu ali.
  - **Vale de Vidro:** um impacto antigo quebrou o gelo enterrado. As placas saem do chão inclinadas para longe do mesmo ponto; nele fica o geodo partido, com as bolhas de ar no gelo. Depois do Q, bolhas sobem.
  - **Estrada de Basalto:** um túnel de lava que desabou. Os blocos dos lados são o teto; o arco é o pedaço que ficou. Ao passar, cai poeira dele.
  - **Yaping:** cristais que cresceram do chão, todos inclinados para o cristal do meio, onde o jogador precisa ir. Acendem por dentro quando os três prismas funcionam.
  - Saíram a peça que flutuava no céu, as faixas de luz e o chão roxo.
- **Ar que pesa:** tanque de 300 → 110 s andando (com o tanque de ferro, 480 → 150 s). Correr gasta o dobro; parado, um terço, para a leitura não punir. Ida e volta a Chawla correndo gasta mais da metade. Filtro de Iri e reserva da câmara: +30 s cada.
- **Refúgios** (`player/refuges.ts`): cilindros na ARCA-7 e na cápsula do Cadó, Chawla ligada, Leonov e o rover (agora também do lado de fora). O marcador azul aponta o mais perto e o mapa mostra todos como O₂. O medidor mostra minutos e segundos.
- **Ferro reforça Collins** (`colony/upgrades.ts`, `app/BaseUpgrades.ts`), com E ao lado de cada prédio: torre (4, mostra o ferro no mapa), oficina (6, cilindro de emergência quando o ar acaba), estufa (8, +25 s de ar) e refeitório (8, o dobro de material no café). São umas duas ou três chuvas. Cada reforço aparece no prédio. Cadó explica depois do tanque.
- **Ids salvos novos (não renomear):** `upgrade-relay-tower`, `upgrade-workshop`, `upgrade-greenhouse`, `upgrade-canteen`.
- **Saltador:** o golpe tira 15 s em vez de 20, porque o tanque é menor.
- **Atalho:** `?capitulo=ferro` começa com 26 ferros (20 por pilha) e os quatro prédios de pé.
- **A conferir com pessoas novas:** o robô chega ao acampamento com 66% no pior momento. Quem joga pela primeira vez gasta cerca do dobro. Se muita gente desmaiar antes de achar Cadó, subir `capacity`.

## Peças do mapa no Blender (24/12/2026)

- **O que mudou:** rochas soltas (5 formas em vez de 1), rochedos e mesa da ARCA-7, afloramento da caverna, deslizamento do Komarov, Estação Chawla e as partes rasgadas da ARCA-7. Eram esferas, cilindros e caixas do Three.js empilhados.
- **Como:** um script esculpe no Blender a partir das medidas de colisão do jogo e exporta para `src/world/models/mapModels.ts`. O `.blend` fica no projeto para edição à mão. Passo a passo no `README.md`.
- **Colisões iguais.** Nenhuma medida, posição, id salvo ou missão mudou. As pedras têm um miolo do tamanho da colisão, para o jogador não pisar no vazio.
- **Peso:** uma malha por peça, sem textura.
- **A conferir:** quadros por segundo num computador comum (F3 em `?capitulo=colonia`).

### Segunda leva: Collins, cápsula e cilindros (24/12/2026)

- **Collins:** lanchonete, oficina, estufa, torre de rádio e habitat foram remodelados. A função de cada um aparece na forma: toldo e balcão, porta de correr e guindaste, redomas ligadas por cano, prato com nervuras, cúpula remendada.
- **Cápsula do Cadó:** a escotilha abre de verdade para um interior com banco e cinto. Escudo queimado, bocais e um pé de pouso amassado contam o pouso.
- **Cilindro de oxigênio:** um modelo só em todo o mapa, com a faixa azul-clara acesa quando há ar. Aprendeu um, reconhece todos. O cilindro que voa com o Pulsador é outro modelo, sem faixa.
- **Destroços da ARCA-7:** eram cubos e placas lisas; agora são chapas torcidas e pedaços de estrutura. Nenhum cai mais em cima de um refúgio.
- **Bandeira e parede do habitat:** a sigla era "LC", do nome antigo; agora é "MH", de Moonhold.
- **O que brilha ou se mexe continua no código** (`colony/prefabs.ts`, `EscapePodView.ts`, `StarterBase.ts`): janelas, luzes, ventilador, vidro e porta.
- **Peso com a base inteira:** 678 chamadas de desenho (eram 704) e 489 mil triângulos (eram 426 mil antes desta leva).

## Bichos, começo mais limpo, rover, resgate, raízes e conquistas (24/12/2026, retorno de quem jogou)

- **Saiu o bicho que aparecia antes de Komarov** (`app/Glimpse.ts`). Fugia sempre e não dava para acertar: em vez de curiosidade, dava raiva. O primeiro bicho agora é o do acampamento, que reage ao Pulsador. As flags `glimpse-*` de saves antigos ficam sem uso.
- **O ladrão da ARCA-7 pode ser derrotado** com um empurrão (`arca-thief-beaten`) e deixa gel. **Regra:** todo bicho que o jogador alcança reage ao Pulsador.
- **Saltador e Pedrisco refeitos no Blender.** O Saltador é meio sapo, meio lebre, sob placas de rocha: parado, parece pedra. Os olhos são redondos quando calmo e estreitam com raiva. O Pedrisco é um tatu-geodo, de olho grande com pupila, porque ele tem medo e não persegue. As feras grandes (Devorador e as duas da borda) não mudaram.
- **Meteorito no chão:** pedra de ferro partida ao meio, com a brasa na fenda e lascas em volta.
- **Base no começo:** só a cúpula, os painéis, a antena e a bandeira. As plataformas aparecem uma de cada vez, com o prédio que vai nelas (`colony/openPad.ts`), na ordem em que a equipe trabalha ao lado. As oito luzes de chão só surgem quando a energia volta. Saiu a caixa solta e o entulho da ARCA-7 caiu de 22 para 12 peças.
- **Rover:** gravidade própria (9 m/s²) e suspensão que gruda em ondulações. Em 16 minutos simulados, o tempo no ar caiu de 41% para 8%, e o maior voo de 6,4 s para 1,7 s. No ar, a direção funciona a 80%. O astronauta continua em 1,62. Em Véspera e Nívea os saltos são maiores, porque os mapas foram feitos para eles.
- **Ar acabando:** aviso grande com os segundos e a distância do refúgio, e Cadó avisa no rádio. Ao desmaiar, quem foi buscar aparece ao lado e fala (Cadó, Guga, Lucia e Anne se revezam). Antes do Cadó não há ninguém: o traje volta sozinho.
- **Dentro das raízes** (`world/HollowView.ts`): paredes, chão, raízes, vagens, cristais, cogumelos e bombas refeitos no Blender. O que brilha usa sombra pintada, para não virar mancha lisa.
- **Conquistas** (`progression/achievements.ts`): 32 e a platina, na página 4 do diário (J), com o quanto falta. Saem do que já está salvo, então saves antigos recebem as que já mereceram. Nenhuma se perde no caminho; por isso a caneca da Anne agora pode ser achada a qualquer momento. **Os ids `ach-*` e `feat-*` não mudam nunca.** Para a Steam: ouvir o evento `moonhold:achievement`, que traz o id.

## A luta contra o Devorador refeita (24/12/2026)

- **Motivo (autor):** "fico parado até aparecer um círculo, saio, aperto Q e atiro". Era sempre a mesma sequência, no mesmo lugar. O autor pediu uma segunda parte com o campo magnético, saltos e troca de cenário.
- **Três atos** (tabela em `GAME_DESIGN.md`, "Nári, Devorador e horizonte"). O campo que derruba naves e puxou o 2061 QK já estava na história; agora é a mecânica: ele levanta o chão, arremessa o que puxa e, no fim, repete o que fez com a Terra.
- **Ordem fixa dos ataques**, sem sorteio: dá para aprender. Cada ataque é explicado nas duas primeiras vezes e depois não mais.
- **Mira livre no lugar do Q.** A câmera acompanha o chefe quando o mouse está parado. A tolerância é larga: o desafio é a hora e a posição, não a pontaria. Atirar cedo demais travava a Lança; isso saiu no mesmo dia (ver "O tiro da Lança").
- **Gravidade só desta luta:** 7 m/s². Com a da Lua, um salto dura demais para servir de esquiva.
- **Código:** regras em `progression/duel.ts` (testadas por um robô que joga do começo ao fim), cenário em `world/DuelArena.ts`, controle em `app/Devourer.ts`. `Resonance.ts` ficou só com as duas provas da borda. Saiu `world/EchoVault.ts`. A flag `nari-boss` não mudou.
- **Peças novas no Blender:** chão, paredes, três pedaços flutuantes e a montanha (`duel-*`). O limite de triângulos das peças do mapa subiu de 95 mil para 100 mil.

## Portais refeitos (24/12/2026)

- **Motivo (autor):** melhorar o desenho dos portais e dos portais opcionais. Eram anéis de luz lisa em pedra preta, e os três das câmaras eram o mesmo modelo com outra cor.
- **Um portal é uma janela.** A abertura mostra o lugar do outro lado e muda conforme o jogador anda (`world/PortalVeil.ts`). É calculada por pixel, sem desenhar uma segunda cena.
- **Mesma origem, formas diferentes** (`world/Portals.ts`, peças `gate-*`, `vault-*` e `rim-*` no Blender). A pedra clara é a das naves-semente e a raiz da árvore de Collins segura todas. O que muda conta o que há dentro:

| Portal | Forma | O que ela diz |
|---|---|---|
| Véspera | Arco com âmbar e crista em labareda | Mundo quente, de âmbar |
| Nívea | Arco com neve, pingentes e gelo | Mundo frio, de água |
| Volta à Lua | O mesmo arco, com a Lua e a Terra partida | O caminho de casa |
| Câmara da Inércia | Giroscópio de dois anéis | Movimento que não para |
| Câmara das Marés | Uma onda grande quebrando sobre uma pequena, com duas luas | Peso que vai e vem |
| Câmara do Eixo | Moldura com escada nos quatro lados; a de dentro gira 90° por vez | O chão muda de lugar |
| Asa de Vidro | Penas de vidro | O bicho que espera ali |
| Espinhal | Costela com espinhos | O bicho que espera ali |

- **Portal resolvido apaga** e as peças param. Os dois da borda continuam soltando ar.
- O arco de Nívea foi 1,2 m para o lado: os dois ficaram maiores e encostavam. Os ids não mudaram.
- O limite de triângulos das peças do mapa subiu para 120 mil.

## O tiro da Lança, preso na cápsula e som que some (24/12/2026)

- **O tiro (autor):** "ficou ruim, poderia ter mais efeito" e "se eu fico atirando enquanto não aparece o alvo não acontece nada". Regra nova: **todo tiro tem resposta e serve para algo.**
  - `world/LanceFx.ts`: raio com dois fios de luz, clarão na mão, impacto diferente para couraça, campo, rocha, pedra e acerto. A couraça abre veios de fogo conforme esquenta; o campo racha como vidro.
  - Barra de calor (`heat` em `duel.ts`): atirar com nada aberto também abre a couraça ou derruba o campo. Ninguém é mais punido por atirar cedo.
  - Câmera sobre o ombro da mão que atira. Antes o raio ficava escondido atrás do capacete.
- **Preso na cápsula (retorno de quem jogou):** a cápsula de suprimentos do LUNA-1 pousa no próprio marcador, e quem corre até lá fica embaixo. Não reproduzimos o caso exato, então a correção vale para o jogo inteiro: `player/Unstick.ts` guarda os últimos lugares livres e devolve o jogador se ele ficar dentro de algo por 0,5 s, ou empurrando para todos os lados por 3 s sem sair do lugar. Encostar em uma parede não conta.
- **Som que some do nada (retorno de quem jogou):** duas causas possíveis, as duas tratadas.
  - O navegador pausa ou perde o áudio (fone desconectado, chamada, computador que dormiu). `audio/SoundPulse.ts` confere a cada quadro, acorda o som ou monta de novo.
  - A tecla **M** desliga o som, a escolha fica salva, e nos planetas e nas lutas isso não aparecia. Agora o aviso sai em qualquer tela (`ui/SoundNote.ts`) e um lembrete pequeno fica no canto enquanto estiver sem som.

## Véspera e Nívea remodeladas (24/12/2026)

- **Motivo (autor):** os outros planetas tinham ficado para trás na modelagem (gêiseres, montanhas). Eram cones, cilindros e dodecaedros; a Lua já tinha peças do Blender.
- **O mapa não mudou.** Descobertas, colisões, alturas de pouso, rio, túnel e cânion continuam no lugar. Exceção: o pico do espelho ganhou cristas e vales (os testes garantem que ainda dá para subir a pé).
- **Nívea:** gêiseres com terraços e jato de água de verdade, colunas de gelo em feixe, placas de gelo em volta do cânion, do lago e do pico, serra no horizonte, nave-semente aberta com as sementes dentro, espelho, câmara com cristais e pingentes. A luz do sol ficou fria: a creme deixava a neve com cor de areia.
- **Véspera:** rochas cavadas pelo vento, chaminés de fada, fumarolas com fumaça ao longo do rio, lava com placas, boca do túnel, forja, crânio do colosso, flor de vento, colunas de âmbar e mesas no horizonte.
- **Chão dos dois** (`planetSkin` em `world/planetKit.ts`): camadas das paredes, rachaduras, ondas de areia e grãos são calculados por pixel. Antes a cor era por vértice, a cada 1,7 m, e os paredões mostravam os triângulos.
- **Cópias em lote** (`scatter`): um desenho por modelo e região.
- O limite de triângulos das peças do mapa subiu para 160 mil.

## itch.io antes da Steam, e jogo em inglês (24/12/2026)

- **Decisão (autor):** publicar de graça no itch.io primeiro. A taxa da Steam só é paga se a resposta de desconhecidos for boa. Textos, opções e critérios em `ITCH.md`.
- **Pacote próprio:** `npm run build:itch` usa caminhos relativos e gera `dist-itch/`. O build do GitHub Pages não mudou. Só no pacote do itch.io a pausa pede comentários (`ui/edition.ts`).
- **Idioma:** o texto em inglês já existia, mas não dava para escolher. Navegador em português abre em português; qualquer outro abre em inglês. O botão fica na tela do nome e no cartão inicial (`ui/languageButton.ts`). As vozes continuam só em português; em inglês os personagens murmuram.
- **Pulsador** é o nome nos dois idiomas (o inglês misturava Pulser e Pulsator).
- **Erro corrigido:** sair ou recarregar a página na tela do nome, ou durante a abertura, gravava um save, e o jogo seguinte começava sem nome e sem abertura. Agora nada é salvo até a abertura acabar.

## Mão mexendo e tiro parado na cena do Cadó (24/12/2026)

- **Retorno do autor:** a mão continuava mexendo na cena, e um tiro dado junto com o E ficava na tela.
- **Causa:** a física para durante a cena, mas a velocidade do jogador ficava guardada, e o boneco seguia andando ou recuando no lugar. Os anéis e o clarão do Pulsador só envelheciam no jogo normal.
- **Regra:** toda cena que toma o controle chama `player.hold()`, e os efeitos do tiro são atualizados antes das cenas. O zoom do tiro também volta ao normal (`settleFov`).

## Peças flutuando no teto de Chawla (24/12/2026)

- **Retorno do autor:** barras, meias-luas e palas laranja soltas no ar em cima da estação.
- **Causa:** os portais novos criaram uma segunda função `polar` em `tools/blender/build.py`, que tomou o lugar da primeira. As janelas, nervuras, macacos e baterias de Chawla foram parar no teto. A comparação com o modelo anterior mostrou que só Chawla mudou.
- **Correção:** a função dos portais agora se chama `arc`. Um teste confere o teto livre e proíbe duas funções com o mesmo nome no script.

## A última chuva, e a luta depois de jogada de novo (24/12/2026)

- **Missão nova (ideia do autor):** "com aquela câmera que a gente fala com o LUNA-1 … depois do boss … destruir alguns meteoros". Fica entre o Coração e a árvore porque os três lugares são em Collins: não cria viagem. Os saves que já plantaram a árvore não voltam atrás; o voo aparece no diário como opcional.
- **Nada pode ser perdido para sempre:** quem deixar pedra passar pode voar de novo.
- **"aparece minha vida":** o escudo do jogador dividia o lugar com a barra do chefe. Agora tem um quadro próprio.
- **"o shockwave aparece do nada e é só um amarelo no chão":** aviso no corpo do chefe (mínimo de 0,55 s, com teste) e onda com altura.
- **"apertei R sem querer":** `ui/LeaveGuard.ts` pede R de novo por 3 s. Vale para o Devorador, os dois desafios da borda, as câmaras e a última chuva. Nos planetas R continua direto, porque nada se perde.
- **"o meteoro do final do nada foi para o boss":** antes os tiros enchiam a barra e, perto do fim, um só virava tudo, com um salto de posição. Agora ela para no ar, recua a cada tiro e cai de onde estava.
- **"não dá para usar o scroll no J":** com o mouse preso no jogo a página não recebe a roda. O diário agora lê a roda do próprio jogo: rola as páginas e troca a rota no mapa.
