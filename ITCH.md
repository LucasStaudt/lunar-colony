# Moonhold no itch.io

Tudo o que você precisa colar e marcar na página do jogo. Regras conferidas em 24/12/2026 na [documentação do itch.io](https://itch.io/docs/creators/html5).

## Passo a passo

1. Crie a conta em itch.io e abra **Dashboard → Create new project**.
2. Preencha com os textos e as opções abaixo.
3. Em **Uploads**, envie `moonhold-itch.zip` e marque **This file will be played in the browser**.
4. Salve como **Draft**, abra a página e jogue 5 minutos.
5. Se estiver tudo certo, troque a visibilidade para **Public**.

Para gerar o pacote de novo depois de mudar o jogo: `npm run build:itch`, e compacte **o conteúdo** de `dist-itch/` (o `index.html` fica na raiz do ZIP, não dentro de uma pasta).

## Opções

| Campo | Valor |
|---|---|
| Title | Moonhold |
| Short description | Earth is gone. Build a home on the Moon and find out who took it. |
| Classification | Games |
| Kind of project | HTML |
| Release status | In development |
| Pricing | $0 or donate, ou No payments |
| Embed options | Click to launch in fullscreen |
| Mobile friendly | Desmarcado (o jogo pede teclado e mouse, ou controle) |
| Genre | Adventure |
| Tags | space, moon, exploration, 3d, sci-fi, base-building, singleplayer, story-rich, low-gravity, threejs |
| AI generation disclosure | **Yes**: Graphics, Sound, Text & Dialog e Code |
| Languages | English, Portuguese (Brazil) |
| Inputs | Keyboard, Mouse, Gamepad |
| Average session | Deixe em branco até medir com quem jogar |
| Community | Comments |
| Cover image | `docs/itch/capa-630x500.png` |
| Screenshots | `docs/itch/1-colonia.jpg` até `5-tripulacao.jpg`, nessa ordem |

A captura 2 mostra o chefão do fim. Se preferir guardar a surpresa, não envie essa.

## Descrição (cole na página)

> **Earth is gone. We are not.**
>
> Your ship breaks in half on landing. Your crewmate is somewhere out there, and someone on the Moon is answering your signals.
>
> Moonhold is a single-player adventure about exploring in low gravity, rebuilding an abandoned base and finding the people left behind.
>
> - Jump, slide and drive across the Moon in low gravity
> - Bring Collins Base back to life: workshop, greenhouse, canteen
> - Find survivors, each with their own story
> - Cross portals to an ice world and a desert of lava
> - Face the creature that took Earth
>
> **Controls:** WASD to move, Mouse to look, Space to jump, Shift to run, E to interact, Click to use the Pulsador, Q to scan, J for the journal, Esc to pause. Gamepads work too.
>
> **Before you play:** use a computer with Chrome, Edge or Firefox. The game saves in your browser, so clearing its data erases your progress. If it runs slowly, lower the graphics in Options.
>
> The text is in English and Portuguese. Voices are in Portuguese; in English, characters mumble and the text carries the lines.
>
> This is an early version made by one person, with AI tools used for models, voices, sounds, writing and code. **Tell me in the comments: where did you stop, and why?**
>
> ---
>
> **A Terra se foi. Nós ainda não.**
>
> Sua nave parte ao meio no pouso. Sua colega caiu longe, e alguém na Lua está respondendo aos seus sinais.
>
> Moonhold é uma aventura para um jogador: explore em baixa gravidade, recupere uma base abandonada e encontre quem ficou para trás. Textos e vozes em português.
>
> **Conte nos comentários: onde você parou, e por quê?**

## Primeiro comentário (fixe na página)

> Thanks for playing! Three quick questions, answer any of them / Obrigado por jogar! Três perguntas, responda a que quiser:
>
> 1. Where did you stop, and why? / Onde você parou, e por quê?
> 2. What was the best moment, and the most boring one? / Qual foi o melhor momento, e o mais chato?
> 3. Press F3: what FPS did you get, and on what computer? / Aperte F3: quantos FPS deu, e em qual computador?

## Como ler o resultado

Decida pela resposta de quem **não** conhece você. São metas nossas para decidir, não regras do itch.io.

| Sinal | Bom | Ruim |
|---|---|---|
| Quem comenta diz que chegou à Oficina Pontes | A maioria | Quase ninguém |
| Pedem mais, ou perguntam quando sai | Várias pessoas, sem você perguntar | Ninguém |
| O mesmo problema aparece em 3 comentários | Corrigir antes de divulgar mais | — |
| FPS em notebook comum | 40 ou mais | Abaixo de 25 |

Poucas visitas não dizem nada sobre o jogo: só dizem que ele não foi divulgado. Tente juntar pelo menos 100 partidas antes de decidir sobre a Steam.
