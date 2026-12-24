# TECHNICAL ARCHITECTURE — PROTÓTIPO THREE.JS

## 1. Objetivo técnico

Construir um protótipo 3D de navegador que valide movimento lunar, exploração, coleta, construção pré-fabricada e progressão local. O projeto deve ser simples o bastante para iterar com Claude Code, mas organizado o bastante para não virar um único arquivo impossível de manter.

**Não é objetivo agora:** implementar a arquitetura de produção da Steam, multiplayer ou um sistema procedural completo.

## 2. Stack escolhida

### Obrigatório

- TypeScript;
- Three.js;
- Vite;
- npm (ou outro gerenciador apenas se o repositório já usar um);
- navegador desktop moderno.

### Física

Avaliar `@dimforge/rapier3d-compat` (ou a distribuição oficial equivalente atual) para colisões, corpos rígidos simples e interação com objetos. Three.js é renderizador, não motor de física completo.

Antes de instalar:

1. verificar a documentação oficial atual;
2. confirmar compatibilidade com a versão instalada de Three.js e Vite;
3. justificar por que a física do protótipo precisa da biblioteca;
4. manter dependências enxutas.

Para o personagem, preferir controller cinemático/controle explícito de movimento com colisões, em vez de deixar um corpo dinâmico descontrolado. Corpos dinâmicos são adequados para caixas, sucata e objetos empurráveis.

### UI

UI simples em HTML/CSS sobreposta ao canvas. Não introduzir React/React Three Fiber nesta fase. A interface não deve controlar o loop de renderização.

### Testes

- testes unitários para lógica pura (inventário, custos, desbloqueios, saves);
- smoke test manual no navegador após cada milestone;
- adicionar Vitest/Playwright somente quando houver valor concreto e sem inflar a configuração inicial.

## 3. Princípios arquiteturais

1. **Separar simulação e renderização:** regras de jogo não devem ficar presas a meshes.
2. **Dados antes de condicionais:** itens, recursos, construções, plantas e desbloqueios em definições tipadas.
3. **Poucas abstrações:** não criar ECS, event bus complexo ou framework próprio sem necessidade demonstrada.
4. **Uma fonte de verdade por estado:** evitar duplicar inventário/recursos em HUD, mundo e save.
5. **Parâmetros ajustáveis:** gravidade, velocidade, altura de salto, aceleração, câmera e ciclo do dia em config.
6. **Passos pequenos:** uma funcionalidade testável por tarefa.
7. **Dependências mínimas:** cada biblioteca precisa ter justificativa.
8. **Sem multiplayer prematuro:** manter sistemas desacoplados, mas não construir netcode agora.

## 4. Estrutura sugerida de pastas

A estrutura é uma proposta inicial; adaptar ao repositório existente em vez de forçar uma migração sem motivo.

```text
src/
  app/
    main.ts
    Game.ts
    gameConfig.ts
  core/
    GameLoop.ts
    GameState.ts
    EventBus.ts          # somente se eventos desacoplados forem realmente necessários
    Time.ts
  rendering/
    Renderer.ts
    SceneSetup.ts
    CameraRig.ts
    Lighting.ts
  input/
    InputManager.ts
    keyBindings.ts
  physics/
    PhysicsWorld.ts
    physicsConfig.ts
  world/
    WorldManager.ts
    Terrain.ts
    PointOfInterest.ts
    WorldData.ts
  player/
    PlayerController.ts
    PlayerModel.ts
    PlayerConfig.ts
  interaction/
    InteractionSystem.ts
    Interactable.ts
  inventory/
    Inventory.ts
    itemDefinitions.ts
  resources/
    ResourceNode.ts
    resourceDefinitions.ts
  colony/
    ColonyState.ts
    BuildPlacementSystem.ts
    Building.ts
    buildingDefinitions.ts
  farming/
    FarmPlot.ts
    cropDefinitions.ts
  progression/
    UnlockSystem.ts
    blueprintDefinitions.ts
  npcs/
    NPC.ts
    npcDefinitions.ts
  creatures/
    Creature.ts
    creatureDefinitions.ts
  persistence/
    SaveManager.ts
    SaveSchema.ts
  ui/
    HUD.ts
    InventoryPanel.ts
    BuildPanel.ts
    styles.css
  audio/
    AudioManager.ts
  utils/
    math.ts
    dispose.ts
  data/
    ... dados estáticos versionados
```

Não criar todos esses arquivos vazios no primeiro commit. Criar pastas e módulos conforme as milestones exigirem.

## 5. Ciclo do jogo

- `requestAnimationFrame` para renderização;
- simulação de física em passo fixo, por exemplo 60 Hz, com accumulator;
- limitar delta acumulado para evitar “spiral of death” quando a aba fica suspensa;
- interpolar estado visual quando necessário;
- input é lido uma vez por frame e consumido pelo controller;
- UI recebe estado resumido/eventos, não executa regras de gameplay.

Fluxo conceitual:

```text
Input → Gameplay systems → Physics step (fixed timestep) → State updates
      → Render interpolation → Three.js render
      → UI updates from state/events
```

## 6. Unidades e física

- Usar uma unidade Three.js como aproximadamente um metro.
- Eixo vertical: Y.
- Gravidade inicial de referência: `9.81 / 6 ≈ 1.635 m/s²`; começar próximo de `1.62 m/s²`.
- Tratar todos os parâmetros como configuráveis; o valor real não é sagrado se a sensação não ficar boa.
- Separar velocidade horizontal, controle aéreo, velocidade vertical e amortecimento.
- Testar altura de salto, tempo no ar, distância horizontal e facilidade de pousar.
- Personagem não pode ficar quicando ou deslizando após pousar.
- Objetos soltos devem ter massa/fricção e impulso controlados.
- Evitar simular centenas de corpos rígidos ativos; dormir/desativar objetos distantes quando apropriado.

## 7. Personagem e câmera

### PlayerController

Responsável por:

- ler intenção de movimento;
- aplicar aceleração horizontal;
- detectar grounded;
- pulo e gravidade;
- controle aéreo;
- interação com controller físico;
- expor estado mínimo (posição, velocidade, grounded) para animação/câmera.

Não colocar lógica de inventário, crafting ou UI dentro do controller.

### CameraRig

- acompanhar um alvo (ponto do personagem);
- suavização configurável;
- rotação mouse;
- limites de pitch;
- colisão/ajuste de distância se a câmera entrar no terreno;
- sensibilidade configurável.

## 8. Mundo e performance

- Começar com uma área artesanal limitada, aproximadamente 60–100 metros de dimensão útil para o slice, ajustando após testes.
- Usar geometria low-poly simples e materiais reutilizáveis.
- Reutilizar geometria/material quando possível.
- Usar instancing para rochas/vegetação repetidas apenas quando necessário.
- Não criar mundo infinito ou terrain streaming no protótipo.
- Preparar pontos de interesse como dados/objetos com identificadores estáveis.
- Não gerar terreno procedural antes de validar a navegação e o loop.
- Manter distância de render e quantidade de luzes sob controle.
- Evitar sombras dinâmicas em todos os objetos; definir um conjunto pequeno de objetos que realmente precisam projetar sombras.

## 9. Sistemas e contratos de dados

### Itens

Uma definição de item deve conter, no mínimo:

- `id` estável;
- nome/loc key;
- categoria;
- descrição/loc key;
- ícone futuro;
- stack limit;
- flags de uso/coleta quando necessário.

### Recursos no mundo

- `id` estável;
- tipo de recurso;
- quantidade disponível;
- tempo/condição de respawn, se houver;
- estado coletado;
- ligação com save.

### Construções

- `id` estável;
- footprint/dimensões;
- custo;
- requisito de blueprint;
- função;
- nível/upgrade;
- sockets/slots quando necessário;
- referência ao prefab visual.

### Plantas

- `id` estável;
- duração de cada estágio (tempo simulado);
- recurso produzido;
- condições (estufa/água/luz);
- estágios visuais.

### Desbloqueios

- `id` estável;
- requisitos explícitos;
- recompensa (blueprint, item, NPC, região, ferramenta);
- mensagem/feedback.

Usar IDs, não nomes exibidos, para persistência. Textos exibidos devem ser localizáveis.

## 10. Interação

- Cada objeto interativo expõe uma ação disponível, distância máxima e texto curto.
- O sistema procura o objeto válido mais próximo dentro do campo de visão/alcance.
- Exibir apenas um prompt de cada vez.
- Tecla `E` executa a ação validada.
- Não usar colisões físicas complexas em tudo que o jogador pode tocar.

## 11. Construção modular

- Construção somente em anchors/pads pré-definidos inicialmente.
- Prévia ghost mostra posição e validade.
- Validar custo, blueprint e colisão antes de confirmar.
- Rotação em incrementos fixos.
- Construção consome recursos e atualiza estado de colônia.
- A apresentação visual deve ser instanciada a partir de um `buildingDefinition`.
- Não construir editor livre de arquitetura.

## 12. Estado e salvamento

### Fonte de verdade

Criar `GameState` tipado ou estado equivalente contendo apenas dados necessários:

- versão do save;
- posição/transformação do jogador;
- inventário;
- recursos e nós já coletados;
- módulos construídos e upgrades;
- progresso de planta;
- desbloqueios;
- NPCs/criaturas resgatados;
- tempo/ciclo simulado.

Meshes, materiais e objetos Three.js não devem ser serializados.

**Chaves salvas são permanentes.** Ids de flags (`flag-…`), ids de objetos e nomes de campos do save não mudam quando um personagem ou lugar é renomeado: muda só o texto em `strings.ts`. Se uma chave precisar mudar, a mudança vem com uma migração ao carregar e um teste com um save antigo. Em 18/12, uma renomeação automática trocou `flag-mae-*`, `log-mae`, `find-mae` e os campos `yuri`/`valentina`/`mae`; `migrateLegacyKeys` em `persistence/SaveSchema.ts` converte saves antigos (US-48). Uma chave nova renomeada entra na tabela `legacyIds` dessa função.

### Persistência inicial

- Local storage ou IndexedDB para protótipo; escolher o mais simples para o tamanho real do save.
- JSON versionado.
- autosave em momentos seguros e salvamento manual se simples.
- mostrar feedback visual quando salvar.
- lidar com JSON inválido/corrompido sem travar o jogo.
- ter botão para reiniciar mundo/dados de teste.

## 13. UI e atualização

- UI em DOM/CSS acessível e separada do canvas.
- Não atualizar todo o DOM a 60 FPS.
- Atualizar HUD somente quando valores relevantes mudarem ou em frequência reduzida.
- Componentes pequenos: HUD, prompt, inventário, construção, pausa.
- Textos centralizados em arquivos de idioma desde cedo, mesmo com só `pt-BR` e `en` no começo.

## 14. NPCs e criaturas

No protótipo, usar comportamento simples:

- NPC pode ter estados `idle`, `walkToAnchor`, `interact`;
- criaturas podem ter `idle`, `wander`, `approach`, `help`;
- comportamento baseado em estados e pontos de interesse, sem IA generativa em runtime;
- nunca colocar LLM no loop de gameplay;
- diálogos e eventos são dados escritos manualmente.

## 15. Áudio

Criar abstração simples para efeitos e música, mas não adicionar sistema complexo antes de ter assets. Sempre respeitar política de autoplay do navegador: iniciar áudio após interação do usuário.

**Como está hoje (21/12/2026):** `audio/AudioEngine.ts` tem barramentos geral, efeitos, música e **vozes**, com três reverberações (interior, caverna, céu) e a música abaixando quando alguém fala.

| Módulo | Papel |
|---|---|
| `speech.ts` | regras puras: quem fala, por qual meio, e o murmúrio (testado em `tests/speech.test.ts`) |
| `VoiceBox.ts` | toca a gravação ou o murmúrio, com o tratamento do meio: sala, capacete, rádio, fita, raiz Nári |
| `voices/` | 87 MP3 (~3,3 MB) e `manifest.json`, que guarda o texto exato de cada gravação |
| `instruments.ts` | instrumentos sintetizados (cordas, piano de feltro, sino, coro, impacto) |
| `cinema.ts`, `OpeningScore.ts` | trilha das cutscenes, presa ao relógio de cada cena |
| `AmbientMusic.ts` | trilha da colônia, da exploração e de tensão com pouco ar |
| `Breath.ts` | respiração depois de correr ou com pouco ar; batimento no nível crítico |
| `sounds.ts` | efeitos sintetizados; o cofre usa `VaultSamples.ts` |

As vozes saíram do JavaScript (antes ~2,4 MB em base64). As da abertura carregam primeiro; as outras, aos poucos. Origem e licença em `ASSETS.md`.

## 15.1 Módulos da campanha (18–19/12/2026)

Cada arco da história tem um sistema em `src/app/`, uma regra pura em `src/progression/` e uma vista em `src/world/` ou `src/rendering/`:

| Arco (`LORE.md`) | Sistema | Regras | Vista |
|---|---|---|---|
| Abertura em Houston | `Intro.ts`, `systems/IntroFlow.ts` | — | `rendering/Houston.ts`, `Telescope.ts`, `Impactor.ts`, `Descent.ts`, `LunarSet.ts` |
| Símbolos e Shepard | `Anticipation.ts`, `Hollow.ts` | `garden.ts`, `hollow.ts` | `world/GardenView.ts`, `ShepardRoots.ts`, `HollowView.ts`, `HeartSeed.ts`, `rendering/glyph.ts` |
| Ambientes e paradas | `Regions.ts` | `wayside.ts` | `world/regions.ts` (dados), `DeafThroat.ts`, `WaysideView.ts` |
| LUNA-1 | `OrbitalSearch.ts`, `Landing.ts`, `Residents.ts` | `orbit.ts`, `landing.ts`, `colony/shifts.ts` | `rendering/OrbitModels.ts`, `world/LunaDebris.ts`, `LandingView.ts` |
| Orla e o Devorador | `Archive.ts`, `NariContact.ts`, `Devourer.ts` (chefe), `Resonance.ts` (as duas provas da borda) | `archive.ts`, `duel.ts` | `world/ArchiveView.ts`, `NariView.ts`, `DuelArena.ts`, `Portals.ts` e `PortalVeil.ts` (portais), `effects/RimStorm.ts`, `Fireball.ts` |
| Pós-jogo | `Archive.ts` | `archive.ts`, `polar.ts` | `world/PolarView.ts` |
| Fauna e traje novos | `creatures/Fauna.ts`, `player/SuitGear.ts`, `SeedSuit.ts` | — | `creatures/FaunaMesh.ts`, `player/SuitMesh.ts` (malhas do Blender) |
| Rotina dos moradores (US-53) | `Residents.ts` | `world/CrewStations.ts` (`crewStations`, `station()`) | `CrewStations` (objetos dos postos e efeitos), `player/HandTools.ts`, `PlayerModel.taskPose` |
| Criaturas que revidam (US-54) | `creatures/CreatureSystem.ts` (acerto do salto), `systems/SuitAirSystem.puncture` | `creatures/aggression.ts` | `SaltadorModel.setRage` (olhos vermelhos) |

## 16. Preparação para multiplayer futuro

Não implementar rede agora.

Decisões que reduzem retrabalho sem overengineering:

- regras de inventário/construção/progressão não dependem diretamente de meshes;
- ações importantes podem ser representadas como comandos de gameplay;
- entidades persistentes têm IDs estáveis;
- não usar relógio do cliente como autoridade para transações críticas;
- separar input, simulação e renderização.

Antes de escolher stack de rede, fazer um spike separado e avaliar latência, autoridade do host, sincronização de construções, reconexão e persistência. Steamworks oferece matchmaking/lobbies e APIs de rede para jogos pequenos, mas isso é uma etapa futura. Ver documentação oficial atual.

## 17. Testes e definição de pronto

Toda tarefa deve terminar com:

1. `npm run build` executado sem erro;
2. teste manual do fluxo afetado no navegador;
3. console sem erros novos;
4. comportamento anterior essencial não quebrado;
5. resumo de arquivos alterados e como testar.

Testes unitários para lógica pura quando compensarem: cálculo de custo, inventário, requisitos de unlock, estado de cultivo e serialization.

## 18. Migração para a versão comercial

O protótipo Three.js valida mecânicas e design. Não assumir que código de cena, física ou assets será migrado automaticamente para Unity/Godot.

Ao final da validação, decidir entre:

- continuar com stack web e empacotar como desktop, após profiling e teste de plataforma;
- reimplementar apresentação/física em uma engine de jogo, levando documentos, regras, dados e design validados.

A decisão depende de performance, controle, suporte a gamepad, pipeline de assets, multiplayer e capacidade de empacotamento. Não decidir agora sem evidências.

## 19. Referências técnicas

- Three.js Installation: https://threejs.org/manual/en/installation.html
- Three.js Physics: https://threejs.org/manual/en/physics.html
- Three.js RapierPhysics addon: https://threejs.org/docs/pages/RapierPhysics.html
- Rapier: https://rapier.rs/docs/
- Steam Multiplayer: https://partner.steamgames.com/doc/features/multiplayer
- Steam Networking: https://partner.steamgames.com/doc/features/multiplayer/networking
