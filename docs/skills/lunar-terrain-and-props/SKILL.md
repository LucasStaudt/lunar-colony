---
name: lunar-terrain-and-props
description: Use ao mexer no terreno lunar do Moonhold (relevo, crateras, passagens, ampliação do mapa), em crateras de meteoro, em destroços e objetos espalhados (props), marcos visuais e pontos de interesse. Garante uma única fonte de altura, colisões coerentes com o controle em baixa gravidade, leitura espacial em terceira pessoa e custo de desenho baixo.
---

# Terreno e props do Moonhold

Leia antes: `CLAUDE.md`, `ART_BIBLE.md` (seções 2, 3, 6 e 8) e a skill `lunar-art-direction`.

## Uma única fonte de altura

- `src/world/terrainHeight.ts` → `terrainHeight(x, z)` é a verdade para malha, física do jogador, rover, câmera, pegadas e
  posicionamento. Nunca calcule altura de outro jeito nem leia a altura da malha.
- Mudanças permanentes de relevo (cratera nova, passagem, rampa) entram como termos nessa função (veja `passCut`,
  `trenchOffset`, `flatten`, crateras de meteoro via `setImpactCraters`).
- Mudou o relevo em jogo? Chame `reshapeTerrain(x, z, raio)` (`src/world/Terrain.ts`) para atualizar só os vértices afetados.
- O terreno é cortado em blocos (`TERRAIN_TILES`); os blocos fora do raio jogável usam metade dos vértices. Normais vêm da
  função de altura, então blocos vizinhos não mostram costura. Para ampliar o mapa, aumente `terrainSize` e `terrainSegments`
  juntos (mantendo ~1,3 m por célula na área jogável), `outerBoundsRadius` e `hillsStart`, e revise a contagem de triângulos.

## Leitura espacial (terceira pessoa)

- Cada região precisa de **um marco visível de longe** (silhueta alta, luz piscando, cor quente da paleta) e de um caminho
  legível até ele (pegadas, trilho, destroços em fila). O jogador se orienta pelo horizonte, não pelo mapa.
- O lugar onde o jogador começa ou chega não pode ter um objeto grande entre a câmera e o que ele deve ver (a Terra, o objetivo).
  Teste os 360° da câmera com Playwright (`/tmp/check/camdbg.mjs`): distância efetiva da câmera não deve cair abaixo de 3 m sem motivo.
- Pontos de interesse: anel tracejado, brilho e texto de ação; nada de cor neon fora da paleta.

## Props e destroços

- Tudo assentado no chão: `y = terrainHeight` no centro, ou o **mínimo** de 4–5 amostras sob o objeto, menos um pouco de "afundado"
  na poeira. Nunca o máximo (flutua em encosta).
- Nada de animação que **soma** posição a cada quadro (ex.: `position.y += sin(t) · k`): com o jogo pausado ou em quadros irregulares
  isso acumula e o objeto sai voando. Anime sempre a partir de uma posição base guardada.
- Peças baixas e chatas (painéis, cabos, fragmentos) não têm colisor: o jogador passa por cima e a câmera não esbarra.
  Peças com mais de ~0,6 m de altura ganham colisor simples (esfera ou cápsula) em `colliders()`.
- Marcas no chão (queimado, poeira) são planos subdivididos colados no relevo com `drapeOnGround` (`world/groundDecal.ts`),
  com `alphaMap` macio (`scorchTexture`), `depthWrite: false` e `polygonOffset`. Nunca um plano reto numa altura só (flutua onde o
  chão desce e parece sombra no ar) e nada de círculo com borda dura.
- Grupos estáticos terminam com `mergeStaticMeshes`/`mergeOwnedStatic`. Campo de destroços espalhado usa `createRandom(seed)`
  fixo, para ser igual em todo jogo, e deixa livre o caminho que o objetivo pede.

## Checklist antes de entregar

- [ ] `npm test` (inclui `tests/impactCraters.test.ts` para relevo) e `npm run build`.
- [ ] Capturas com Playwright de perto e de longe, de dia e de noite; nada flutuando, nada atravessando o chão.
- [ ] Triângulos e desenhos antes/depois (`/tmp/check/tri.mjs`).
- [ ] `ASSETS.md` se algum recurso não for gerado em código.
