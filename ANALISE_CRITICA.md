# Análise crítica — MOONHOLD, antes Lunar Colony (v2, 30/11/2026)

A primeira versão desta análise (29/11) apontou: sem som, sem risco, criaturas inúteis, `Game.ts` gigante. Em dois dias isso foi atacado: refatoração, efeitos e trilha, ar do traje, funções dos Saltadores, chuva de meteoros, ferro e rover. Esta versão olha o jogo **como está hoje** e pergunta: o que falta para alguém pagar por ele?

Marcadores: **[fato]** = medido no código ou testado · **[opinião]** = julgamento de design · **[mercado]** = dado externo (fontes no fim).

---

## 1. Resumo em 6 linhas

1. A **base técnica é boa** e o jogo já tem identidade: movimento lunar, Pulsador, Terra quebrada, criaturas de pedra-da-lua, visual de pôster.
2. O que falta é **motivo para continuar jogando depois da história**: recursos sem uso, colônia que não precisa de nada, base que não cresce.
3. A **noite não ameaça** e só há **uma espécie** de criatura. O GDD promete cinco e ataques noturnos.
4. **Produto**: sem menu, opções, controle ou save em arquivo, e com um nome genérico. Tudo isso é necessário antes de mostrar o jogo a estranhos.
5. **Mercado**: o nicho de sobrevivência e construção em mundo aberto vende bem, mas está lotado, inclusive de jogos na Lua. O que vende nele hoje é **coop**.
6. Recomendação: mirar uma **demo no Steam Next Fest de junho de 2027** e decidir **já** a arquitetura do multiplayer, mesmo que o coop venha depois.

---

## 2. O que existe hoje [fato]

| Área | Estado |
|---|---|
| Código | ~18.300 linhas de TypeScript em 118 arquivos, 105 testes automáticos, build de produção ~0,9 MB de JS |
| História | 27 objetivos em cadeia: queda → base → ARCA-7 → Pulsador → Sally → oficina → Passo Komarov → acampamento → Chawla (Yuri e Christina) → LUNA-3 (Mae) → estufa |
| Duração estimada | **1 a 1,5 h** para a história atual (estimativa minha, sem playtest cronometrado) |
| Construções | 3 (torre de rádio, oficina, estufa), em pads fixos |
| Itens | 9 (sucata, regolito, ferro, gel, batata, semente, célula, oxigênio…) |
| Sistemas | ciclo dia/noite de 20 min com sono, ar do traje, estufa, Saltadores (captura, garimpo, carga), chuva de meteoros, rover, diário/scanner, saves automáticos |
| Áudio | 28 efeitos e trilha ambiente, todos sintetizados (sem licenças) |
| Plataforma | navegador (GitHub Pages), teclado e mouse, pt-BR e inglês |

---

## 3. O que está forte (manter e reforçar)

- **Movimento como diversão central.** Pulo alto, pulso-salto, deslizar e o rover voando nas lombadas. É o que aparece num GIF e o que diferencia o jogo de outros "colônia na Lua". [opinião]
- **O Pulsador como verbo único.** Empurrar serve para combate, puzzle (passo, laje da cápsula), mobilidade (recuo) e, no futuro, para o coop: empurrar o amigo é comédia garantida. [opinião]
- **Mundo com história ambiental.** Pegadas antigas, bilhete, gravador, rastros que levam ao rover. São as partes que as pessoas comentam. [opinião]
- **Estilo visual coerente e barato de produzir.** Toon de pôster dos anos 60, tudo com geometria simples. Escala bem para um time pequeno. [opinião]
- **Disciplina técnica.** Regras puras e testadas, saves com versão e tolerantes a dados antigos, sistemas isolados. Isso vai pagar o preço do multiplayer. [fato]

---

## 4. Onde melhorar, do mais grave para o menos grave

### 4.1 O ciclo de jogo ainda não fecha [opinião, baseado nos fatos acima]

- **Recursos sem destino.** A batata não é comida de ninguém. O regolito do garimpo acumula. Ferro só tem dois usos (tanque e rover). Tudo que o jogador junta precisa virar algo que ele **quer**.
- **A colônia não precisa de nada.** Sally, Yuri, Christina e Mae não comem, não respiram e não pedem nada. Depois de resgatados, viram enfeite. O GDD fala de comida, ar, descanso e humor; é o "Stardew" do pitch, e ainda não existe.
- **A base não cresce.** São só 3 construções em pads fixos. O momento "olha o que eu construí", que gera print e post, quase não acontece.
- **Proposta concreta:**
  1. **Refeitório**: batata vira refeição; os moradores comem uma por dia ou ficam mais lentos.
  2. **Construção livre** com 6 a 10 módulos (dormitório, reciclador de O₂, depósito, holofote, painel solar, fabricador).
  3. **Pedidos dos moradores**: cada um com um projeto pessoal que dá uma melhoria. A Sally já faz isso (Pulsador, tanque); o modelo funciona, só falta repetir com os outros.

### 4.2 A noite e as criaturas não cumprem a promessa

- A noite é **só visual** [fato]. O GDD promete ataques "como no Minecraft" e criaturas que defendem a base. Sem isso, dormir é só pular tempo.
- Só **1 espécie** [fato]. O GDD lista 5 (Fole, Cavuco, Lumes, Saltador, Couraça). Colecionar e acolher é o motor de jogos como Palworld e Pokémon, e com uma espécie esse motor não liga.
- **Proposta:** antes da demo, 3 espécies no total (Saltador, Fole, Lumes) e **uma** ameaça noturna simples (um bando de Couraças pequenas que tenta roubar sucata da base), com os Saltadores vigiando.

### 4.3 O mundo entre os objetivos é vazio

- As planícies têm rochas, crateras e alguns pontos de interesse. Agora, com o rover, as distâncias encolhem e o vazio fica ainda mais visível. [opinião]
- **Proposta:**
  1. **Um tubo de lava** (caverna) com escuridão, cristais, um segredo e coleta rara.
  2. **5 a 8 "pequenas histórias"** espalhadas: nave caída, rover de outro grupo, cápsula de carga da Terra.
  3. **Bússola/mapa** com o que já foi descoberto.

### 4.4 Produto: o básico para estranhos jogarem [fato]

- Faltam:
  - menu de pausa;
  - opções (volume, sensibilidade, inverter câmera, gráficos);
  - suporte a controle;
  - remapear teclas;
  - mais de um save.
- O save fica no **localStorage do navegador**: limpar os dados do navegador apaga a partida.
- **Muitas teclas** para memorizar: clique, E, Q, J, C, M, R, Tab, Espaço, Shift, W/A/S/D. Precisa de um tutorial que apresente uma por vez, ou de um menu radial.
- **Os avisos empilham** e às vezes cobrem outros cartões. Precisa de uma fila e de prioridades.

### 4.5 Áudio

- Os sons sintetizados resolveram o silêncio e não têm risco de licença. Mas um **tema musical marcante** vende o trailer, e o gerador atual é ambiente, sem melodia memorável. [opinião]
- **Proposta:** manter o sistema atual para os efeitos e, mais perto da demo, **contratar um compositor** (contrato com cessão de direitos) para 2 ou 3 faixas: tema, exploração e noite.

### 4.6 Técnica

- O `Game.ts` voltou a crescer: **666 linhas** (era 592 depois da limpeza) [fato]. Precisa de outra rodada curta antes do próximo grande sistema.
- **Desempenho em máquina fraca não foi medido** [fato]. Precisa de um contador de FPS e de um teste num notebook simples.
- **Navegador × Steam:** para vender na Steam, o jogo precisa de uma versão desktop (Electron ou Tauri) com save em arquivo, conquistas e nuvem da Steam. É um trabalho de algumas semanas que deve ser planejado, não deixado para o fim.

### 4.7 Narrativa

- Três resgates seguidos com o mesmo molde: achar itens, apertar E, escoltar. [fato]
- **Proposta:** o próximo resgate ser diferente, por exemplo:
  - uma perseguição de rover;
  - um puzzle de física com o Pulsador;
  - um sobrevivente que não quer vir e precisa ser convencido.

### 4.8 Identidade e nome [opinião]

- **"Lunar Colony" é um nome genérico.** Na Steam já existem dezenas de jogos de colônia lunar (ver seção 5), e um nome genérico não é encontrado em busca nem lembrado. Precisa de um nome próprio, curto e registrável. Exemplos só para ilustrar o tipo: "Regolito", "Terra Quebrada", "Pulso".
- Falta uma **personagem jogável customizável** (cor do traje, adesivos). É barato e as pessoas adoram.

---

## 5. Mercado: com quem disputamos [mercado]

- **O nicho vende acima da média.** Segundo uma medição da Steam de set/2026, cerca de 28% dos jogos com a tag *Open World Survival Craft* chegam a 1.000 avaliações. Na Steam em geral são 4,2%. São ~90 lançamentos por ano e centenas de páginas ainda por lançar: é concorrido.
- **Há vários jogos na Lua:**
  - *Moonsteader*: colônia aconchegante na Lua, em acesso antecipado;
  - *Moon Colony Crafter*: sobrevivência aberta na Lua;
  - *Moonfrost*: vida e construção num mundo de **tempestades de meteoros**, acesso antecipado em out/2026 por US$ 14,99;
  - *Together: Moon Escape*: coop na Lua que superou 10 mil jogadores.

  A Lua sozinha não diferencia. O que diferencia é **física de baixa gravidade como brinquedo + criaturas de pedra-da-lua + história da Terra quebrada**.
- **Coop é o que está vendendo.** Os sucessos recentes do gênero (Valheim, Palworld, StarRupture e o jogo do caranguejo gigante de 2026) são cooperativos. Os jogadores trazem os amigos.
- **Listas de desejo → vendas:**
  - Na mediana, a primeira semana vende de 10% a 20% das listas de desejo; jogos acima de US$ 10 ficam perto de 10%.
  - O primeiro ano costuma render de 2 a 5 vezes a primeira semana.
  - Conta de exemplo: 30 mil listas → ~3 a 6 mil vendas na 1ª semana → ~6 a 30 mil no 1º ano.

---

## 6. O que faria as pessoas comprarem [opinião]

1. **Um gancho que cabe num GIF de 3 segundos.** Pulso-salto até o topo da mesa com a Terra quebrada atrás, ou o rover voando numa lombada. Tudo na página da Steam gira em torno disso.
2. **Coop de 1 a 4 jogadores.** Neste gênero, é o maior multiplicador de vendas. Empurrar amigos com o Pulsador na baixa gravidade é o tipo de momento que vira clipe.
3. **Criaturas para acolher**, com variedade e funções visíveis na base (cavando, vigiando, iluminando).
4. **Uma base que cresce e é sua**: construção livre e decoração.
5. **Uma história com mistério**: o que aconteceu com a Terra, quem mais sobreviveu. Dá motivo para seguir em frente e assunto para a comunidade.
6. **Preço e escopo honestos**: acesso antecipado por US$ 12 a 15 com 6 a 10 h de conteúdo, e um roadmap público.

---

## 7. Sobre o multiplayer "no final" [opinião, com alerta]

O autor decidiu deixar o multiplayer para o final, quando tudo estiver pronto. **Concordo em não implementar agora**, mas existe um risco real: **colocar rede num jogo que não foi pensado para ela costuma exigir reescrever metade do código.** Física, criaturas, saves, objetivos e HUD supõem hoje um jogador só.

**Recomendação:** um **estudo de 1 a 2 semanas logo depois da demo**, com 2 jogadores na mesma cratera (host com autoridade, WebRTC ou serviço de relay). O objetivo é descobrir o custo real. Até lá, seguir a regra já registrada no BACKLOG: sistemas novos sem supor "um jogador só" quando isso for barato.

---

## 8. O que precisamos

| Tipo | O quê |
|---|---|
| Conteúdo | refeitório e necessidades, 6–10 construções, 2 espécies novas, 1 ameaça noturna, 1 caverna, 5–8 pequenas histórias, um resgate diferente |
| Produto | menu e opções, controle, remapear teclas, 3 saves, tutorial por etapas, fila de avisos, personalização do traje |
| Técnica | limpeza do `Game.ts`, medição de FPS, build desktop (Electron/Tauri) com save em arquivo, integração Steamworks (conquistas, nuvem), estudo de multiplayer |
| Arte e som | mais variedade de cenário (bioma de sombra gelada, campo de cristais), compositor para 2–3 faixas, trailer |
| Marca | **nome próprio** (verificar marca e disponibilidade na Steam), logo, cápsula da Steam, página com GIFs |
| Negócio | conta Steamworks (taxa do Steam Direct), dados fiscais, preço, política de acesso antecipado |
| Comunidade | Discord, devlog quinzenal, clipes curtos (TikTok, Shorts, Reels), lista de criadores de conteúdo do gênero |
| Validação | **playtests com 5 a 10 pessoas de fora**, observando sem ajudar: onde se perdem, onde largam, o que comentam |

---

## 9. Plano sugerido até a demo (Next Fest de junho de 2027)

O Next Fest de fev/2027 é cedo demais (inscrição até 10/jan). O de **14 a 21 de junho de 2027** tem inscrição até **25 de abril** e materiais até **31 de maio**. É um alvo realista.

| Quando | Foco |
|---|---|
| dez/2026 | nome e marca · refeitório (a batata vira comida) · menu de pausa e opções · fila de avisos · limpeza do `Game.ts` |
| jan/2027 | construção livre + 4 módulos · Fole (O₂ da base) · personalização do traje · **1º playtest externo** |
| fev/2027 | ameaça noturna simples + vigia · Lumes · caverna (tubo de lava) |
| mar/2027 | build desktop + Steamworks · controle · **página da Steam no ar** (começar a juntar listas de desejo) · trailer |
| abr/2027 | recorte da demo (30–45 min) · 2º playtest · **inscrição no Next Fest até 25/abr** |
| mai/2027 | polimento, desempenho, localização (es, de, fr, zh são as mais pedidas) · materiais até 31/mai |
| jun/2027 | Next Fest · depois, **estudo de multiplayer** |

**Métricas para acompanhar:**
- quantos jogadores terminam a demo (meta: mais de 50%);
- tempo médio de sessão;
- listas de desejo por dia na Steam;
- conversão da página (visitas → listas de desejo).

---

## Fontes

- [Steamworks — Next Fest junho 2027](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027)
- [Steamworks — próximos eventos (Next Fest fev/2027)](https://partner.steamgames.com/doc/marketing/upcoming_events)
- [Steam Page Analyzer — Open World Survival Craft, set/2026](https://www.steampageanalyzer.com/niches/open-world-survival-craft)
- [GameDiscoverCo — conversões de listas de desejo 2024–2025](https://gamedevreports.substack.com/p/gamediscoverco-the-state-of-steam)
- [GameDiscoverCo — listas de desejo → vendas da 1ª semana](https://newsletter.gamediscover.co/p/steam-the-new-wishlists-to-first)
- [Moonsteader na Steam](https://store.steampowered.com/app/709460)
- [Moonfrost — acesso antecipado em out/2026](https://cogconnected.com/2026/09/moonfrost-is-coming-to-steam-early-access-on-12-october-2026/)
- [Moon Colony Crafter na Steam](https://store.steampowered.com/app/2625470)
- [GamesRadar — Together: Moon Escape](https://www.gamesradar.com/games/co-op/after-6-games-in-15-years-dev-loses-it-as-over-10-000-steam-players-flock-to-his-new-co-op-game-that-looks-like-it-takes-two-on-the-moon/)
- [ComicBook — StarRupture e coop em 2026](https://comicbook.com/gaming/news/new-open-world-survival-game-perfect-for-satisfactory-fans)
