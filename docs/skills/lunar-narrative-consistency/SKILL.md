---
name: lunar-narrative-consistency
description: Use antes de criar ou mudar qualquer fala, nome de personagem, texto de objetivo, página do diário, cartão ou flag de save do Moonhold (src/ui/strings.ts, progression/*, journalEntries, SaveSchema). Confere o cânone do LORE.md, preserva as chaves salvas e mantém o tom de cada personagem.
---

# Consistência narrativa do Moonhold

**Fonte da verdade:** `LORE.md`. Leia as seções 2 (linha do tempo), 3 (personagens e tom), 7 (regras de escrita) e 8 (pendências) antes de escrever. Se o pedido contradiz o `LORE.md`, pare e pergunte ao autor; se o autor confirmar, atualize o `LORE.md` **primeiro** e registre em `DECISIONS.md`.

## 1. Nomes canônicos

| Use | Nunca use (nomes antigos) |
|---|---|
| **Cado** (engenheiro, ele) | Sally, Inês |
| **Guga** (comandante) | Yuri |
| **Lucia** (médica, manca) | Valentina, Christina Koch |
| **Anne** (piloto e bióloga do LUNA-3) | Mae, Peggy |
| **Henrique** (geólogo de Collins), **Gabriel** (suporte à vida de Collins) | — |
| **Daiana**, **Ricardo**, **Luci** (os três do LUNA-1) | "os doze"; Bia, Tomás, Rita (nomes de 19/12, trocados no mesmo dia) |
| **Houston** (voz da missão e do observatório) | — |
| **Nári** (o povo), **a Guardiã de Shepard**, **Iri** | — |
| **Devorador de Ecos**, **Coração de Orla**, **Lança / Lente de Orla** | — |

Lugares têm nomes de astronautas (Gagarin, Collins, Komarov, Chawla, Shepard, Yaping…). Pessoas não.

Gênero: Cado é homem; Anne, Lucia, Daiana, Luci, a Guardiã e Iri são mulheres; Guga, Henrique, Gabriel e Ricardo são homens. Confira adjetivos e pronomes (pt e en).

## 2. Chaves de save são permanentes

- Ids salvos **nunca** mudam por causa de um nome: `flag-*`, `log-*`, `find-*`, `obj-*` usados como id de save, ids de objetos e campos do save (`expedition`, `canteen.hungry`…).
- Chaves de texto (`sallyName`, `objTalkSallyTitle`…) podem ficar com o nome antigo: o jogador não vê.
- Se for inevitável mudar um id salvo: acrescente o par antigo → novo em `legacyIds` (ou `legacyFields`) de `persistence/SaveSchema.ts` e um caso em `tests/save.test.ts` com um save antigo.
- **Nunca** faça localizar-e-substituir de nome no projeto inteiro. Em 18/12 isso trocou `flag-mae-*` e reescreveu o histórico do `DECISIONS.md`.

## 3. Tom de cada um

| Quem | Como fala |
|---|---|
| Nári (Guardiã, Iri) | Simples e concreto (raiz, pétala, jardim, barulho). Avisam e perguntam; nunca místico vago. A Guardiã fala baixo; Iri brinca com números e notas. |
| Houston | Cortado, distante, com culpa que só aparece inteira no fim. Frases incompletas. |
| Tripulação | Humor pequeno e cotidiano (o parafuso Jorge, o coador que virou vaso, Luci cantando para as batatas). |
| Jogador (diário) | Curto, primeira pessoa, sem explicar demais. |

Pé no chão até o Ato 4: antes dos símbolos, o estranho só aparece em sinais pequenos (poeira que sobe, anéis, tremores em três).

## 4. Voz gravada

87 falas em português têm áudio (Kokoro v1) em `src/audio/voices/<chave>.mp3`; a lista está em `tools/voices/cast.json`. O `manifest.json` guarda o texto gravado: se a fala mudar no `strings.ts`, o jogo troca a gravação por um murmúrio até ela ser refeita com `python tools/voices/make_voices.py PASTA_DO_MODELO` (passo a passo em `ASSETS.md`). Voz nova só com licença comercial gratuita (Apache-2.0, MIT) ou gravação própria; registre em `ASSETS.md`.

## 5. Checklist antes de entregar

- [ ] Nomes e pronomes conferidos com a tabela acima (pt-BR **e** en).
- [ ] Nenhum id salvo mudou, ou a migração e o teste foram feitos.
- [ ] Fala com voz gravada? Ou a voz foi refeita, ou a fala ficou como estava e a pendência entrou no `LORE.md` §8.
- [ ] `npm test` passa (inclui `chapters.test.ts` e `save.test.ts`).
- [ ] `LORE.md` atualizado se algo do cânone mudou; `DECISIONS.md` com a razão.
