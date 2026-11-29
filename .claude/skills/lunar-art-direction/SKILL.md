---
name: lunar-art-direction
description: Applies and revises the Lunar Colony visual direction (ART_BIBLE.md). Use before creating or changing anything visual in this project — meshes, materials, colors, lighting, post-processing, VFX, UI/HUD, fonts, textures — and when the user asks to change the art style or update the art bible.
---

# Lunar Colony — direção de arte

O projeto tem uma direção de arte fechada: **retrofuturismo de manual técnico** (página ilustrada e manuseada de um manual de campo da era espacial). A fonte de verdade é `ART_BIBLE.md` na raiz. Esta skill diz como usá-la.

## Antes de qualquer trabalho visual

1. Leia as seções relevantes de `ART_BIBLE.md` (no mínimo 1, 3, 4 e a seção da área que vai mexer).
2. Use as cores de `src/rendering/palette.ts` — nunca hex soltos no código de cena ou CSS fora das variáveis definidas.
3. Use `toon()` de `src/rendering/toon.ts` para materiais. `MeshStandardMaterial` só com justificativa escrita no código.
4. Contorno, gradação de cor, grão e vinheta vêm de `src/rendering/StylizePass.ts` — não crie outlines por objeto.

## Checklist antes de mostrar o resultado

- [ ] Nenhuma cor proibida (teal/ciano neon, roxo, gradiente azul→roxo, branco/preto puros em área grande).
- [ ] Todo objeto humano novo tem pelo menos **uma marca de uso** (número de série, estêncil, remendo, sujeira).
- [ ] Todo ponto de interesse novo tem **rastro + objeto largado + marca escrita**.
- [ ] Interativo tem marca mostarda/laranja **e** um sinal que não depende de cor (forma, anel tracejado, prompt).
- [ ] UI: canto vivo, borda de tinta, fundo creme opaco, Barlow Condensed. Sem pílulas, blur ou glow.
- [ ] Vermelho só para socorro/perigo.
- [ ] Screenshot conferido no navegador (perto e longe; sobre chão claro e contra o céu).

## Quando o usuário pedir para mudar o estilo

A Art Bible é um documento de restrição: ela troca liberdade por coerência. Para mudar:

1. Diga qual seção muda e o que isso quebra nas outras (ex.: mudar paleta afeta UI e semântica de cor).
2. Para cada seção alterada, escreva no formato das 9 seções (identidade, clima, forma, cor, personagens, ambiente, UI/HUD, assets, referências) com **regra + teste de decisão + pilar** do `PRD.md`.
3. Faça a revisão de três "lentes" e mostre cada uma separada:
   - **Arte:** a seção restringe escolhas de verdade? "Bonito e aconchegante" não restringe nada.
   - **UX:** o mais importante é o mais visível? Nada depende só de cor? Texto ≥ 13 px? Contraste AA?
   - **Técnica:** cabe no orçamento (texturas ≤ 1024 px, materiais compartilhados, poucas luzes, sem asset sem licença)?
4. Conflito entre lentes: mostre as duas posições ao usuário; não resolva sozinho.
5. Atualize `ART_BIBLE.md` e registre a mudança em `DECISIONS.md` **antes** de mexer no código.

Estrutura e lentes adaptadas da skill `art-bible` de Claude-Code-Game-Studios (Donchitos, MIT — ver `LICENSE-art-bible-origin`).
