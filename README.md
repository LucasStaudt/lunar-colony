# MOONHOLD — Contexto do projeto

**▶ Jogar no navegador: https://lucasstaudt.github.io/lunar-colony/**

> **Nome:** **Moonhold** (desde 01/12/2026; antes era o codinome "Lunar Colony"). O repositório e o endereço do Pages continuam `lunar-colony` até você renomear o repositório no GitHub.  
> **Status:** protótipo jogável; escopo comercial ainda não é final.  
> **Objetivo imediato:** validar em navegador, com Three.js, se o movimento lunar e o ciclo exploração → descoberta → retorno à colônia → desbloqueio são divertidos.

## Visão em uma frase

Explore uma Lua cheia de destroços e mistérios, resgate os sobreviventes de uma humanidade que perdeu a Terra e transforme uma pequena cratera em um novo lar — sozinho ou, futuramente, com amigos.

## Como usar estes documentos

Leia nesta ordem antes de implementar:

0. `LORE.md` — a história, os personagens e os lugares. **Fonte única da narrativa.**
1. `PRD.md` — o que estamos criando, para quem e por quê.
2. `GAME_DESIGN.md` — como o jogo funciona para o jogador (regras e números).
3. `TECHNICAL_ARCHITECTURE.md` — como o código está organizado.
4. `BACKLOG.md` e `USER_STORIES.md` — o que está sendo feito e o que falta; `ROADMAP.md` — as fases.
5. `DECISIONS.md` — decisões já tomadas (histórico; não apagar).
6. `CLAUDE.md` — regras permanentes do agente de programação.
7. `ART_BIBLE.md` — direção de arte; `ASSETS.md` — origem e licença de fontes, vozes, malhas e skills.

Os documentos são a fonte de verdade. Se uma conversa sugerir algo que contradiga o escopo, avalie o impacto e atualize primeiro os documentos e as decisões.

## Prioridade atual

**Estado em 19/12/2026:** a campanha tem começo, meio e fim (da abertura em Houston até a árvore em Collins) e um pós-jogo. A prioridade agora é **estabilizar**: testes passando, saves antigos abrindo, desempenho (US-03), o cânone revisado nas falas (US-52) e a fatia que vai para a demo (sem data fixa). A história completa está em `LORE.md`.

Continua fora de escopo por enquanto: multiplayer, mundo procedural, morte do jogador e simulação completa de sobrevivência.

## Convenções do projeto

- Conversa e documentação: português do Brasil.
- Código, nomes de variáveis, tipos, classes, arquivos e comentários técnicos: inglês.
- Ferramentas iniciais: Three.js + TypeScript + Vite.
- Renderização: Three.js sem React inicialmente.
- Física: avaliar Rapier (via pacote oficial/atual) para colisões e corpos físicos; não adicionar dependência antes de justificar seu uso.
- O protótipo pode ser descartado ou refeito na engine comercial. O objetivo é validar mecânicas, não prometer portabilidade automática.

## Princípio de produto

O jogador deve terminar uma sessão pensando: **“Só mais uma expedição. Quero descobrir o que tem naquela nave / caverna e o que isso vai desbloquear para minha colônia.”**

A diversão vem de descoberta, progressão e transformação visível do mundo — não de tarefas diárias repetitivas.

## Princípio de produto

O jogador deve terminar uma sessão pensando: **“Só mais uma expedição. Quero descobrir o que tem naquela nave / caverna e o que isso vai desbloquear para minha colônia.”**

## Como rodar

Requisitos: Node.js 20.19+ ou 22.12+ (testado com Node 22) e npm.

```bash
npm install      # instala dependências
npm run dev      # servidor de desenvolvimento → http://localhost:5173
npm run build    # checagem de tipos (tsc) + build de produção em dist/
npm run build:itch  # pacote do itch.io em dist-itch/ (passo a passo em ITCH.md)
npm run preview  # serve o build de produção → http://localhost:4173
npm test         # testes unitários da lógica pura (node:test, sem dependências extras)
```

No `npm run dev`, `?rapido` dobra a velocidade da corrida (só para conferir lugares longe).

### Modelos do Blender

As peças grandes do mapa ficam em `tools/blender/moonhold_mapa.blend`, uma coleção por peça.

1. Abra o arquivo no Blender (feito na 5.3), mexa na peça e salve. Para ver as cores: modo Solid, menu de sombreamento, Color → Attribute.
2. Exporte para o jogo, na raiz do projeto: `blender --background --python tools/blender/build.py -- --so-exportar`
3. Confira com `npm test` e `npm run dev`.

- **Sem o `--so-exportar`, o script remodela tudo do zero e apaga o que foi feito à mão.**
- As colisões ficam no código. Mudou muito o tamanho de uma peça, mude a colisão junto (`tests/mapModels.test.ts` avisa nos casos principais).
- Mudou o terreno ou uma colisão? Rode antes `node --experimental-strip-types tools/blender/medidas.mjs`.

### Controles

Clique na tela para capturar o mouse.

- **WASD** — andar (relativo à câmera)
- **Espaço** — pular; segure para ir mais alto, solte cedo para um pulo curto
- **Shift** — correr
- **E** — interagir (coletar, construir, abrir, ouvir)
- **Tab** ou **I** — abrir/fechar inventário
- **R** — girar a construção (no pad)
- **Clique** (botão esquerdo) — Pulsador: empurrar (depois de recuperá-lo). Na Lua o tiro também te empurra para trás
- **Espaço no ar** — Pulsador: pulso-salto (1 carga, ou 2 depois da melhoria do Cado; recarregam no chão)
- **Q** — scanner de sinais · **J** — diário de campo (**1/2/3** trocam a página)
- **C** inicia um deslize na encosta mesmo parado. Solte a tecla, guie com WASD e toque em **C** para frear. Pule para um salto longo.
- **Mouse** — girar a câmera · **roda** — zoom
- **M** — som: tudo → só efeitos (sem música) → mudo (fica salvo)
- **Esc** — pausa: o mundo para (ar, relógio, estufa, criaturas) e o jogo salva
- **F3** — painel de desempenho: FPS, tempo de quadro (média e pior), desenhos e triângulos por quadro (também em Opções → Gráficos → Mostrar FPS)

**Com controle** (Xbox ou PlayStation; os nomes dos botões na tela trocam sozinhos):

| Xbox | PlayStation | Faz |
|---|---|---|
| Analógico esquerdo · direito | igual | andar (devagar ou rápido) · câmera |
| A | ✕ | pular, pulso-salto, confirmar |
| X | □ | interagir (E) |
| Y | △ | scanner (Q) |
| B | ○ | deslizar (C), voltar |
| RT · LT | R2 · L2 | Pulsador · jato (F) |
| LB, ou clicar o analógico esquerdo | L1 | correr |
| RB | R1 | girar construção, recuar (R) |
| View · Menu | Share · Options | diário · pausa |
| D-pad ↑ · ↓ | igual | missão do rover (V) · inventário |

No diário, LB e RB trocam a página e o D-pad anda na lista. Tocar no teclado ou no mouse volta aos nomes das teclas. O Chrome só solta o som depois de uma tecla ou um clique de verdade.

No diário, pelo teclado, **W / S** rolam as páginas compridas.

### Avisos na tela

- Os avisos pequenos (fitas de papel) aparecem **logo abaixo do cartão Carga**, no máximo **3 de cada vez**; os outros esperam a vez.
- Avisos de **perigo** (laranja, como ar acabando) passam na frente e tiram o aviso comum mais antigo.
- O mesmo aviso repetido não empilha: a fita mostra **×2, ×3…** e fica mais tempo.
- Cartões grandes (rádio, descobertas, dicas, café da manhã) aparecem **um de cada vez**. Um cartão novo espera o atual ficar pelo menos **4 s** na tela antes de trocar, e nenhum rádio some sem ser lido.

### Tela de título, pausa e opções

- O jogo abre com a capa do **Moonhold** (logo + "A Terra se foi. Nós ainda não.") sobre o diário de campo. O mundo fica parado atrás dela até você clicar.
- **Esc** no meio do jogo mostra o mesmo cartão como **Pausado**, com o objetivo atual. Nada anda enquanto ele estiver aberto, e o jogo salva na hora.
- **Opções** (no cartão): volume geral, efeitos, música e vozes; sensibilidade do mouse (o meio é o padrão); inverter câmera vertical; gráficos **Alta / Média / Baixa** (Média e Baixa desenham menos pixels, Baixa também tira as sombras); **resolução automática** (ligada: se o jogo ficar lento, desenha um pouco menos pixels sozinho e volta quando der); **Mostrar FPS** (ou F3). Tudo vale na hora e fica salvo neste navegador.

Se o navegador bloquear a captura do mouse, arrastar com o botão esquerdo também gira a câmera.

### Tela de título, pausa e opções

- A capa do **Moonhold** abre sobre o diário de campo; o mundo fica parado até o clique. **Esc** pausa tudo e salva.
- **Opções:** volumes, sensibilidade do mouse, inverter câmera, gráficos Alta/Média/Baixa, resolução automática e **Mostrar FPS** (ou F3). Fica salvo neste navegador.
- Se o navegador bloquear a captura do mouse, arrastar com o botão esquerdo também gira a câmera.

## O que dá para fazer hoje

Resumo curto. As regras e os números estão em `GAME_DESIGN.md`; a história, em `LORE.md`.

- **Abertura:** registro de tripulação (seu nome), Houston, a queda do LUNA-3 e a Terra atingida pelo 2061 QK (Espaço duas vezes pula).
- **Cratera Gagarin:** coletar sucata e regolito (**E**), erguer a Torre Lovell, abrir o contêiner da ARCA-7 e pegar o **Pulsador** (empurrão e pulso-salto), resgatar o **Cado** da cápsula de fuga e construir a Oficina Pontes.
- **Planícies:** abrir o Passo Komarov com o Pulsador, achar o acampamento, salvar **Guga** e **Lucia** na estação Chawla e triangular o sinal do LUNA-3 até a **Anne**.
- **Colônia:** estufa (batatas, gel como adubo), refeitório e café da manhã, ar do traje, chuva de meteoros (ferro), rover consertável, dia e noite de 20 min, dormir. Os moradores trabalham em postos próprios: o Cado solda na bancada, o Guga cuida do rádio e da antena, a Lucia peneira regolito e a Anne rega e planta; à noite descansam.
- **Criaturas:** Saltadores e Pedriscos acordam depois dos objetivos. O Pulsador atordoa e **E** captura (companheiros de garimpo ou de carga). **Um Saltador provocado, ou um que te encontra de noite, revida:** agacha com os olhos vermelhos e salta em você. Se acertar, te derruba e fura o traje (−20 s de ar). Ninguém morre: sem ar, você desmaia e acorda na base. O Pedrisco é tímido e nunca ataca.
- **Depois do primeiro café:** os símbolos de Leonov, Ride e Tereshkova; os sinos de Shepard e o poço C-07, onde **Henrique** e **Gabriel** ficaram presos medindo os tremores (o rádio de Collins já avisa que eles não respondem); a caixa-preta do LUNA-2 e a chamada ao **LUNA-1** (Daiana, Ricardo e Luci), que pousa em Collins; os prismas de Yaping, a **Guardiã** dos Nári e o **Devorador de Ecos**; a árvore em Collins, os créditos e o pós-jogo (mudas, desafios, polos e o horizonte).

Para desenvolver sem ver a abertura toda vez: `http://localhost:5173/?skipintro`. Ele só pula a abertura de um **jogo novo**: se já existir um save, o save é carregado. Para começar do zero sem a abertura, clique em **Novo jogo** com essa URL aberta.

Para testar partes mais adiantadas da história sem jogar tudo de novo, use um **atalho de capítulo**. Ele não salva nada e não mexe no seu save:

- `http://localhost:5173/?capitulo=oficina`: base com torre e oficina, Cado em casa, Pulsador melhorado (pulo triplo). Próximo passo: abrir o Passo Komarov.
- `http://localhost:5173/?capitulo=planicies`: passo aberto, você logo depois dele. Próximo passo: o acampamento.
- `?capitulo=garganta`: a entrada da Garganta Surda.
- `?capitulo=pedras`: a última chuva, ao lado do LUNA-1 (E para embarcar). `&ato=2` e `&ato=3` começam nas outras ondas.
- `http://localhost:5173/?capitulo=chawla`: acampamento encontrado, você nele. Próximo passo: a estação Chawla.
- `http://localhost:5173/?capitulo=luna3`: Guga e Lucia na base e o sinal do LUNA-3 recém-captado. Próximo passo: triangular o sinal.
- `http://localhost:5173/?capitulo=estufa`: Anne na base, com alguns recursos e gel. Próximo passo: falar com a Anne e construir a estufa.
- `http://localhost:5173/?capitulo=refeitorio`: estufa pronta, 5 batatas na carga e material na mão. Próximo passo: montar o refeitório.
- Depois do primeiro café (história em `LORE.md`, capítulo 4):
  - `?capitulo=sinais` — os três símbolos (Leonov, Ride, Tereshkova) e o quarto pulso.
  - `?capitulo=jardim` — os sinos de Shepard e a semente.
  - `?capitulo=subsolo` — Henrique e Gabriel no poço 07 e o primeiro contato com a Guardiã.
  - `?capitulo=orbita` — caixa-preta do LUNA-2, antena e a chamada ao LUNA-1.
  - `?capitulo=pouso` — porto dobrável, bateria e autorização de pouso.
  - `?capitulo=colonia` — a tripulação do LUNA-1 (Daiana, Ricardo e Luci) em casa, com turnos.
  - `?capitulo=prismas` — a fita da piloto e os prismas de Yaping.
  - `?capitulo=nari` — conversa com a Guardiã.
  - `?capitulo=devorador` — a luta contra o Devorador de Ecos. `?capitulo=arena` começa na boca do ninho. Junte `&ato=2` ou `&ato=3` para ir direto a esse ato.
  - `?capitulo=horizonte` e `?capitulo=polos` — pós-jogo (arcos, polos, horizonte).
  - `?capitulo=cafe` — refeitório pronto e batatas guardadas: falta chamar a equipe com o toque da Anne.
  - `?capitulo=borda` — rover consertado, na entrada do Vale de Vidro, antes da árvore.
  - `?capitulo=nivea` — portal azul, com a colônia fundada: cânion, lago, nave-semente e pico.
  - `?capitulo=vespera` — portal laranja, com a colônia fundada: rover, túnel, rio de brasa, escada e ossada.
  - `?capitulo=abertura` — rever a abertura sem gravar o save.
- Some **`&chuva`** a qualquer atalho (ex.: `?capitulo=estufa&chuva`) para a chuva de meteoros começar uns segundos depois de carregar.

Nesse modo, "Novo jogo" só recomeça o capítulo.

### Salvar

- O jogo salva sozinho no navegador (localStorage) a cada progresso, a cada 20 s e ao fechar a aba. **Novo jogo** pede um segundo clique.
- Save corrompido ou de versão mais nova não trava o jogo: fica guardado à parte (`lunar-colony.save.broken`) e começa um jogo novo. Saves antigos com nomes de personagens antigos são migrados (`SaveSchema.ts`).

### Nomes

Os **lugares** levam nomes de astronautas reais (cratera Gagarin, Base Collins, Torre Lovell, Oficina Pontes…). A **tripulação** tem nomes próprios, sem homenagem a pessoas reais: Cado, Guga, Lucia e Anne (Collins/ARCA-7/LUNA-3), Henrique e Gabriel (poço C-07), Daiana, Ricardo e Luci (LUNA-1). Lista completa em `LORE.md`.

### Ajuste fino e depuração

- Movimento e pulo: `src/player/PlayerConfig.ts` · câmera: `src/rendering/CameraRig.ts` · luz e render: `src/app/gameConfig.ts`
- Mundo feito à mão: `src/world/worldData.ts` · Pulsador: `src/tools/Pulsador.ts`
- Criaturas: `src/creatures/species.ts` (status), `encounters.ts` e `awakening.ts` (quando aparecem), `aggression.ts` (quando atacam)
- Postos de trabalho dos moradores: `src/world/CrewStations.ts` · poses e ferramentas: `src/player/PlayerModel.ts` e `HandTools.ts`
- Andar é 5,5 m/s e correr é 10 m/s, em toda parte. No `npm run dev`, `?rapido` dobra para conferir lugares longe.
- No `npm run dev`, o console expõe `__lunar` (jogador, câmera, estado, jogo). Estrutura de pastas em `TECHNICAL_ARCHITECTURE.md`.

## Publicar no GitHub Pages

O jogo é publicado em `https://lucasstaudt.github.io/lunar-colony/`.

- `vite.config.ts` usa `/lunar-colony/` como caminho base no build (no `npm run dev` continua `/`).
- `.github/workflows/deploy.yml` roda os testes, faz o build e publica a cada push na `main`.
- Configuração única no GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
- Para ver o build localmente como no Pages: `npm run build` e depois `npm run preview`, que abre em `http://localhost:4173/lunar-colony/`.
