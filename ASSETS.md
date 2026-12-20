# ASSETS — origem e licença de recursos de terceiros

Regra (CLAUDE.md §7): nenhum asset entra sem origem e licença registradas aqui.

**Regra das vozes (19/12/2026):** voz gerada só entra no jogo se o modelo e os pesos tiverem licença de **uso comercial gratuito** (Apache-2.0, MIT ou equivalente) ou se for **gravação própria** (sua ou de amigos, com autorização por escrito). Antes de usar outro modelo (F5-TTS, Chatterbox, XTTS…), confira a licença **do checkpoint baixado**: pesos *Non-Commercial* (CC-BY-NC e afins) não entram num jogo vendido. Kokoro v1, o que o jogo usa hoje, é Apache-2.0.

| Asset | Onde no projeto | Origem | Licença | Notas |
|---|---|---|---|---|
| Barlow Condensed 500/600/700 (subset latin, woff2) | `src/ui/fonts/` | The Barlow Project Authors, https://github.com/jpt/barlow — arquivos do pacote npm `@fontsource/barlow-condensed@5.3.0` | SIL Open Font License 1.1 (`src/ui/fonts/OFL-BarlowCondensed.txt`) | Uso comercial permitido; não vender a fonte isolada. |

| Vozes das falas em português (rádio, diálogos, pouso, órbita, arquivo) | `src/audio/dialogue.ts`, `welcomeRadio.ts`, `landingRadio.ts`, `orbitRadio.ts`, `archiveRadio.ts` | Geradas com o modelo de voz **Kokoro v1** (hexgrad/Kokoro-82M, https://huggingface.co/hexgrad/Kokoro-82M), 24 kHz mono, embutidas como texto base64. Processo feito com o ChatGPT a pedido do autor. | Modelo sob **Apache-2.0** (uso comercial permitido) | Se possível, anotar quais vozes do Kokoro foram usadas. |
| Malhas do traje | `src/player/SuitMesh.ts` | Geradas com o **ChatGPT** a pedido do autor e exportadas do Blender em coordenadas por junta | do autor (ver nota abaixo) | — |
| Malhas da fauna e do Devorador | `src/creatures/FaunaMesh.ts` (usadas em `Fauna.ts` e `Resonance.ts`) | Geradas com o **ChatGPT** a pedido do autor e exportadas do Blender, em milímetros | do autor (ver nota abaixo) | — |
| Amostras do cofre (rugido e instrumentos) | `src/audio/VaultSamples.ts` (tocadas por `VaultScore.ts`) | Geradas com o **ChatGPT** a pedido do autor (24 kHz mono) | do autor (ver nota abaixo) | — |

**Nota sobre conteúdo gerado com IA (19/12/2026):** malhas, amostras e o processo das vozes foram feitos com o ChatGPT (OpenAI). Pelos termos de uso da OpenAI, os direitos sobre o resultado ficam com quem pediu, na medida permitida por lei. Guarde as conversas que geraram esses arquivos como registro. A Steam pede, no cadastro do jogo, que se declare o uso de conteúdo gerado por IA: marque que há conteúdo **pré-gerado** (malhas, amostras e vozes).

Todo o resto (texturas, decalques, partículas, efeitos sonoros e trilha ambiente) é gerado em código no próprio projeto.

## Skills de terceiros em `.claude/skills/`

| Skill | Origem (commit) | Licença |
|---|---|---|
| `game-feel` | github.com/gamedev-skills/awesome-gamedev-agent-skills @ c6ca6c4 | Apache-2.0 (`LICENSE`, `NOTICE` na pasta) |
| `threejs-fundamentals`, `threejs-materials`, `threejs-shaders`, `threejs-postprocessing` | github.com/CloudAI-X/threejs-skills @ 0e18186 (alvo three.js r186) | MIT (`LICENSE` em cada pasta) |
| `lunar-art-direction` (própria) | estrutura adaptada de `art-bible` em github.com/Donchitos/Claude-Code-Game-Studios @ abc0de7 | MIT (`LICENSE-art-bible-origin`) |
| `lunar-playtest-check` (própria) | — | do projeto |

### Revisão de vozes de Orla
Falas em português geradas localmente com os mesmos pesos Kokoro v1 (Apache-2.0) já registrados acima. Anne, a piloto do LUNA-1 (Daiana, antes Bia) e a Guardiã usam pf_dora, o navegador (Ricardo, antes Tomás) usa pm_alex e Houston usa pm_santa. A chamada de Daiana em `orbitRadio.reply` foi regravada com pf_dora, citando Ricardo e Luci. Arquivos em src/audio: dialogue, orbitRadio, landingRadio, welcomeRadio e archiveRadio. O modelo de voz não acompanha o jogo.
