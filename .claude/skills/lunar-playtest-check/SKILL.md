---
name: lunar-playtest-check
description: Verification routine for Lunar Colony changes — build, unit tests, headless movement/collision simulation, browser smoke test with real key presses, console check and screenshots. Use before reporting any Lunar Colony task as done, or when the user asks to test, verify or check the game.
---

# Lunar Colony — verificação antes de dizer "pronto"

`CLAUDE.md` exige: build sem erro, fluxo testado, console limpo, comportamento anterior preservado e resumo honesto. Esta é a rotina concreta.

## 1. Estático

```bash
npm run build   # tsc estrito + vite build; aviso de bundle > 500 kB (three.js) é esperado
npm test        # node:test com --experimental-strip-types (Node 22.6+)
```

## 2. Simulação sem navegador (lógica pura)

Rode um script `.ts` com `node --experimental-strip-types` importando `PlayerController`, `terrainHeight`, os colisores (`rockColliders`, `baseColliders`, `wreckColliders`) e, se for o caso, `createResourceNodes`/`findFocus`. Verifique, conforme a mudança:

- pulo: altura, tempo no ar, sem quicar no pouso;
- 10 min de andar/pular aleatório: penetração no chão = 0 e em colisores ≈ 0; nunca sai de `boundsRadius`;
- ida e volta base ↔ destroço sem ficar preso;
- spawn fora de colisores; cada nó de recurso alcançável e focável por 4 lados.

Teleporte com `y` alto **não** serve para testar interação: em gravidade lunar o personagem demora a cair. Deixe assentar (≥ 3 s simulados) ou ande até o alvo.

## 3. Navegador (fluxo real)

- `npm run dev` e Playwright/Chrome; o debug fica em `window.__lunar` (só em dev).
- Pressione teclas de verdade (`keyboard.down/press`), não chame funções internas para o fluxo testado.
- O overlay "Clique para jogar" captura eventos no centro da tela: role a roda do mouse / clique fora dele, ou esconda o HUD só para screenshots de personagem.
- Capture: início (spawn), base, destroço, close-up do personagem (frente, lado, costas, andando, correndo, no ar), UI aberta.
- Console: zero erros e zero warnings novos (ignore "GPU stall due to ReadPixels" do renderizador por software).

## 4. Olhar crítico (com `lunar-art-direction`)

Compare os screenshots com o checklist da skill `lunar-art-direction`. Se algo parece "genérico de IA", diga o quê.

## 5. Relatório

Liste: arquivos alterados, testes rodados e resultados numéricos, o que **não** foi possível testar (ex.: build no Windows do usuário, sensação de controle — que é decisão humana) e próximos passos. Nunca diga "está divertido/gostoso": isso é o playtest humano que decide.
