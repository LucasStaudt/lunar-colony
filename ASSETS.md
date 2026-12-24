# ASSETS — origem e licença de recursos de terceiros

Regra (CLAUDE.md §7): nenhum asset entra sem origem e licença registradas aqui.

**Regra das vozes (19/12/2026):** voz gerada só entra no jogo se o modelo e os pesos tiverem licença de **uso comercial gratuito** (Apache-2.0, MIT ou equivalente) ou se for **gravação própria** (sua ou de amigos, com autorização por escrito). Antes de usar outro modelo (F5-TTS, Chatterbox, XTTS…), confira a licença **do checkpoint baixado**: pesos *Non-Commercial* (CC-BY-NC e afins) não entram num jogo vendido. Kokoro v1, o que o jogo usa hoje, é Apache-2.0.

| Asset | Onde no projeto | Origem | Licença | Notas |
|---|---|---|---|---|
| Barlow Condensed 500/600/700 (subset latin, woff2) | `src/ui/fonts/` | The Barlow Project Authors, https://github.com/jpt/barlow — arquivos do pacote npm `@fontsource/barlow-condensed@5.3.0` | SIL Open Font License 1.1 (`src/ui/fonts/OFL-BarlowCondensed.txt`) | Uso comercial permitido; não vender a fonte isolada. |

| Vozes das falas em português (110 falas) | `src/audio/voices/*.mp3` + `manifest.json` | Geradas com o modelo **Kokoro v1** (hexgrad/Kokoro-82M, pesos ONNX de github.com/thewh1teagle/kokoro-onnx), MP3 mono 24 kHz, 56 kbps. Processo em `tools/voices/` (Claude, a pedido do autor, 21/12/2026) | Modelo sob **Apache-2.0** (uso comercial permitido) | Vozes de cada personagem em `tools/voices/cast.json`. O modelo não acompanha o jogo. |
| Malhas do traje | `src/player/SuitMesh.ts` | Geradas com o **ChatGPT** a pedido do autor e exportadas do Blender em coordenadas por junta | do autor (ver nota abaixo) | — |
| Malhas das feras grandes, da Guardiã e do Devorador | `src/creatures/FaunaMesh.ts` (usadas em `Fauna.ts`, `DuelArena.ts` e `Resonance.ts`) | Geradas com o **ChatGPT** a pedido do autor e exportadas do Blender, em milímetros | do autor (ver nota abaixo) | — |
| Peças do mapa (rochas soltas, rochedos e mesa da ARCA-7, afloramento da caverna, Estação Chawla, pontas rasgadas, estabilizador e destroços da ARCA-7, prédios e habitat de Collins, cápsula de fuga, cilindros, Saltador, Pedrisco, meteoritos, o interior das raízes, a arena do Devorador, os portais e o cenário de Véspera e Nívea) | `src/world/models/mapModels.ts`, a partir de `tools/blender/moonhold_mapa.blend` | Modeladas por script no **Blender** (`tools/blender/build.py`, Claude, a pedido do autor, 24/12/2026). Sem malha, textura ou add-on de terceiros | do autor | Editável à mão no Blender; ver `README.md`. |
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

### Como as vozes são feitas (21/12/2026)

Cada personagem é uma **mistura de vozes do Kokoro** (sempre com uma voz brasileira na base: `pf_dora`, `pm_alex` ou `pm_santa`), com velocidade e tom próprios. A receita está em `tools/voices/cast.json` (`cast`); a lista de falas gravadas está em `lines`; a grafia usada só para pronunciar melhor (ex.: "Riúston") está em `spoken`.

Para refazer uma fala depois de mudar o texto em `src/ui/strings.ts`:

```
pip install kokoro-onnx soundfile
python tools/voices/make_voices.py PASTA_DO_MODELO
```

Só as falas novas ou alteradas são geradas. Rode uma geração de cada vez. Se o texto mudar e a voz não for refeita, o jogo **não toca a gravação antiga**: o personagem fala em murmúrio, com o mesmo timbre. Em inglês todas as falas são murmúrio.
