---
name: modular-habitat-kit
description: Use ao criar ou mudar construções colocáveis do Moonhold (módulos, relé, oficina, estufa, refeitório, dormitório, reciclador, depósito, holofote) e o modo de construção (fantasma, posicionamento livre da US-05, girar com R, confirmar com E, mover/desmontar). Garante pivô no chão, colisores coerentes, estados visuais claros e nenhuma regra de jogo dentro da malha.
---

# Kit de módulos do Moonhold

Leia antes: `CLAUDE.md`, `ART_BIBLE.md` (seções 1, 3, 4 e 8) e a skill `lunar-art-direction`.
Arquivos envolvidos: `src/colony/prefabs.ts` (malhas), `src/colony/buildingDefinitions.ts` (custo, tamanho, colisores),
`src/colony/placement.ts` e `src/colony/buildCommands.ts` (regras puras, testadas), `src/app/systems/Construction.ts` (modo de construção),
`src/colony/BuildSiteView.ts` (fantasma).

## Regras de forma (malha)

1. **Pivô no chão, no centro do footprint.** `y = 0` é o piso; nada da malha fica abaixo de `-0.05`. Frente do módulo = `+Z` local
   (porta, painel, placa). Assim girar com R é só `rotation.y = k · π/2` e o posicionamento livre só precisa da altura do terreno no centro.
2. **Footprint declarado, não medido.** Cada definição tem `footprint: { w, d }` em metros e colisores em coordenadas locais.
   A malha cabe dentro do footprint com folga de 0,2 m; antenas e mastros podem passar por cima, nunca para os lados.
3. **Pontos de ancoragem nomeados** como `Object3D` vazios: `door` (onde a pessoa para para interagir), `light` (luz/brilho),
   `socket-*` (encaixes opcionais para corredores no futuro). Lógica de jogo procura pelo nome; não por índice de filho.
4. **Partes que se mexem ficam separadas** (`userData.noMerge = true` ou guardadas num campo e passadas a `mergeOwnedStatic`).
   Todo o resto é mesclado com `mergeStaticMeshes` no fim do construtor (US-03: um desenho por material).
5. **Materiais só da paleta** (`palette.ts`) via `toon()`. Emissivos só para luzes e janelas. Texturas apenas de `paintedTextures.ts`
   (geradas em código; nada de arquivo de terceiros sem registro em `ASSETS.md`).
6. **Orçamento:** até ~1.500 triângulos e até 4 materiais por módulo; sombra (`castShadow`) só nas peças grandes.

## Estados visuais

| Estado | Como aparece |
|---|---|
| Fantasma válido | malha inteira com material translúcido verde-petróleo, sem sombra, sem colisor |
| Fantasma inválido | mesmo, em vermelho-sinal (`palette.signalRed`), e o motivo no texto do HUD (encosta, rocha, longe demais) |
| Construindo | anel tracejado + subida curta da malha (animação, não regra) |
| Construído sem energia | luzes apagadas, janelas escuras |
| Ativo | luzes acesas, brilho, som ambiente |

O estado vem do sistema (`Construction`), a malha só expõe métodos como `setState(state)`; ela nunca lê inventário, flags ou tempo de jogo.

## Posicionamento livre (US-05)

- Validade é **função pura** em `placement.ts`, testada: dentro do raio jogável, inclinação máxima sob o footprint
  (amostrar `terrainHeight` nos 4 cantos + centro; diferença ≤ 0,6 m), sem colisão com colisores estáticos (`overlapsAny`) e
  sem sobrepor outro footprint (distância entre retângulos girados), longe de crateras de meteoro novas.
- Altura final = `terrainHeight` no centro; se a diferença entre cantos for pequena, achatar o chão não é necessário — a base do módulo
  tem um "rodapé" de 0,3 m que esconde degraus.
- Saves antigos com `padId` continuam abrindo: converter `padId → { x, z, rotation }` ao carregar, nunca apagar o campo antigo sem migrar.
- Colisores vêm da definição girada para o mundo (`worldColliders`); a câmera também os evita.

## Checklist antes de entregar

- [ ] `npm test` (regras de posicionamento cobertas) e `npm run build` passam.
- [ ] Captura com Playwright: fantasma válido, inválido e módulo construído de dia e de noite.
- [ ] Contagem de desenhos antes/depois (`/tmp/check/draws.mjs`): o módulo novo custa no máximo 3–4 desenhos.
- [ ] `DECISIONS.md` e `USER_STORIES.md` atualizados.
