# ASSETS — origem e licença de recursos de terceiros

Regra (CLAUDE.md §7): nenhum asset entra sem origem e licença registradas aqui.

| Asset | Onde no projeto | Origem | Licença | Notas |
|---|---|---|---|---|
| Barlow Condensed 500/600/700 (subset latin, woff2) | `src/ui/fonts/` | The Barlow Project Authors, https://github.com/jpt/barlow — arquivos do pacote npm `@fontsource/barlow-condensed@5.3.0` | SIL Open Font License 1.1 (`src/ui/fonts/OFL-BarlowCondensed.txt`) | Uso comercial permitido; não vender a fonte isolada. |

Todo o resto (modelos, texturas, decalques, partículas) é gerado em código no próprio projeto.

## Skills de terceiros em `.claude/skills/`

| Skill | Origem (commit) | Licença |
|---|---|---|
| `game-feel` | github.com/gamedev-skills/awesome-gamedev-agent-skills @ c6ca6c4 | Apache-2.0 (`LICENSE`, `NOTICE` na pasta) |
| `threejs-fundamentals`, `threejs-materials`, `threejs-shaders`, `threejs-postprocessing` | github.com/CloudAI-X/threejs-skills @ 0e18186 (alvo three.js r186) | MIT (`LICENSE` em cada pasta) |
| `lunar-art-direction` (própria) | estrutura adaptada de `art-bible` em github.com/Donchitos/Claude-Code-Game-Studios @ abc0de7 | MIT (`LICENSE-art-bible-origin`) |
| `lunar-playtest-check` (própria) | — | do projeto |
