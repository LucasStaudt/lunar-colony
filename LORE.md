# LORE — MOONHOLD

Fonte única da história, dos personagens e dos lugares. Quando outro documento contar a história de um jeito diferente, **vale este**. Os textos do jogo ficam em `src/ui/strings.ts`; este arquivo resume o que eles contam.

Última revisão: 19/12/2026 (depois das mudanças do autor de 18–19/12: nova abertura, tripulação renomeada, Nári, Devorador e pós-jogo).

---

## 1. Premissa em três frases

Seis meses antes do fim, o observatório de Houston manda três pulsos para a Lua, e a Lua responde com três símbolos desenhados no pó. As missões enviadas para descobrir quem respondeu são derrubadas por uma tempestade elétrica na órbita lunar, e o jogador acorda nos destroços a tempo de ver o asteroide **2061 QK** atingir a Terra. Quem respondeu eram os **Nári**, um povo de jardineiros que atravessou o espaço para preparar uma horta para quem conseguisse escapar; o jogador reúne os sobreviventes, devolve aos Nári o coração dos seus jardins e planta, em Collins, a primeira árvore de uma nova casa.

**Frase do jogo:** "A Terra se foi. Nós ainda não."

---

## 2. Linha do tempo

| Quando | O que aconteceu |
|---|---|
| Antes de tudo | Os Nári saem da lua de **Orla** em naves-semente. Orla também foi atingida por uma rocha; a Guardiã estava em órbita e ouviu o pai perguntar pelo rádio se dava tempo de voltar para buscar Iri. Uma nave estrangeira voltou por ela. |
| Chegada dos Nári | Pousam em **Shepard** e plantam a raiz. O **Devorador de Ecos**, que seguiu a nave, arranca o **Coração de Orla** do casco e destrói a antena quando a Guardiã tenta chamar a Terra. Daí em diante eles só se comunicam pelo pó e pelas raízes. Iri perde a primeira pétala nesse dia. |
| 6 meses antes do impacto | O **observatório de Houston** manda três pulsos à Lua. Num dia mandam dois pulsos; no outro, três, e a Lua conta de volta. O telescópio registra três símbolos no pó: anéis, flor e espiral. |
| Missões | **ARCA-7** (Cado, Guga, Lucia) leva o relé. **LUNA-3** (o jogador e Anne) vai rastrear o emissor. **LUNA-1** (doze pessoas) e **LUNA-2** também sobem. A ARCA-7 já estava em trânsito quando o alerta do asteroide chegou. |
| A tempestade | Uma tempestade de poeira eletrizada na órbita apaga motores e navegação. A ARCA-7 cai perto de Collins; a cápsula de fuga sai vazia e vira abrigo de Cado. O LUNA-3 se parte na descida: a cabine com o jogador cai perto de Gagarin, o módulo de habitação com Anne cai a leste de Glenn. O tanque do LUNA-2 rompe; o piloto desvia a nave antes de explodir e a caixa-preta grava a frequência do LUNA-1. O LUNA-1 fica preso em órbita: o campo eletromagnético apaga o painel a cada tentativa de descida. |
| Dia 01 | O jogador acorda ao lado dos destroços do LUNA-3 e vê o **2061 QK** atingir o interior do Brasil. A última frase de Houston: "Se alguém me ouve… proteja a tripula—". |
| Durante a campanha | Ver o capítulo 4. |

---

## 3. Personagens

### Humanos

| Personagem | Quem é | Onde entra | Chave interna |
|---|---|---|---|
| **Jogador** (nome digitado no registro de tripulação) | Tripulante do LUNA-3, parceiro de Anne na missão de rastrear o emissor. Tem o diário de campo. | Desde o início | `playerName` |
| **Anne** | Piloto e bióloga do LUNA-3. Presa no módulo de habitação, sem ar. Traz as quatro batatas-semente que sobraram do banco genético. Cuida de um canteiro e é quem pede a estufa e o refeitório. Bate três vezes na caneca no primeiro café. | Ato 3 | `Anne` (antes `mae`) |
| **Cado** | Engenheiro da ARCA-7. Se abrigou na cápsula de fuga vazia, deixou o Pulsador no contêiner e riscou "FUI PRO ALTO — C." na parede. Dá nome aos parafusos (o Jorge). Monta a oficina, a bobina de descarga, o tanque maior e reforça o Pulsador. | Ato 1 | `sally` / `ines` (histórico) |
| **Guga** | Comandante da ARCA-7. Fica no rádio: capta o bipe do LUNA-3, triangula, isola as frequências dos símbolos e inverte o sinal da Lua. | Ato 2 | `Guga` (antes `yuri`) |
| **Lucia** | Médica da ARCA-7. Machucou o tornozelo e manca; anda a 62% da velocidade. | Ato 2 | `Lucia` (antes `valentina`) |
| **Henrique** | Geólogo de Collins, traje turquesa. Desceu com Gabriel pelo poço 07 atrás do sinal e ficou preso quando a tempestade derrubou o guincho. | Ato 5 | — |
| **Gabriel** | Técnico de suporte à vida de Collins, traje rosa. Faz o filtro de esporos funcionar no subsolo. | Ato 5 | — |
| **A piloto do LUNA-1** | Traje laranja. Guardou doze mensagens de despedida que nunca conseguiu enviar e trouxe a última fita de Houston. | Ato 6 | — |
| **Tripulação do LUNA-1** | Doze pessoas. Depois do pouso, fazem turnos (sucata, regolito, ferro, batatas) e conversam na frente do abrigo. | Ato 6 | — |
| **Houston / Observatório** | A equipe que mandou os pulsos. Só aparece por rádio, na abertura e nas gravações. | Abertura e Ato 7 | — |

**Mudança de rumo (18–19/12/2026):** a tripulação deixou de homenagear astronautas reais. Os nomes antigos eram Sally (Sally Ride) → **Cado**, Yuri (Yuri Gagarin) → **Guga**, Valentina / Christina Koch → **Lucia**, Mae / Peggy (Mae Jemison / Peggy Whitson) → **Anne**. Os **lugares** continuam com nomes de astronautas (seção 5).

### Nári

| Personagem | Quem é |
|---|---|
| **Os Nári** | Povo de jardineiros da lua de **Orla**. Viajam em naves-semente; cada família cuida de um jardim entre as estrelas. Vieram preparar uma horta na Lua para quem saísse da Terra. Quase todos dormem nas raízes de Shepard. |
| **A Guardiã de Shepard** | A única Nári acordada. Desenhou os símbolos no pó, guardou as sementes humanas e repetiu os três pulsos de Houston. Fala com o jogador pela raiz de Yaping, dá a **Lança** e a **Lente de Orla** e projeta o jogador na luta contra o Devorador. |
| **Iri** | Irmã pequena da Guardiã, de coroa laranja. Passou a viagem batendo o ritmo dos três pulsos no casco. Dorme até o Coração voltar; depois ensina as notas dos polos e dá o filtro de raízes (+60 s de ar). |

### Criaturas e ameaças

| Nome | O que é |
|---|---|
| **Saltador** | Pedaço vivo de pedra-da-lua com cristais nas costas. Curioso. Isca: 2 sucata. |
| **Pedrisco** | Geodo de basalto com duas metades que se fecham sobre os olhos; corre e rola quando assustado. Tímido. Aceita 3 regolitos se você parar a 3–4 m e esperar. |
| **Devorador de Ecos** | Seguiu a nave dos Nári até a Lua. Sente vibração e som. Prende o Coração de Orla na couraça. Chefe final em três fases (A caçada, Maré sísmica, Ruptura). |
| **Asa de Vidro** | Desafio opcional no arco leste; muda de direção rápido. |
| **Espinhal** | Desafio opcional no arco oeste; ataca com ondas que se pulam. |

---

## 4. A campanha, ato por ato

Ordem real dos objetivos (`progression/objectives.ts` e `progression/archive.ts`). Entre parênteses, o atalho `?capitulo=` que começa ali.

**Abertura** (`abertura`) — Observatório de Houston, seis meses antes: os pulsos, o retorno da Lua. "Seis meses depois": a tempestade, o motor apaga, o LUNA-3 se parte ("Soltou! Você tá me ouvindo?"). O jogador acorda nos destroços e vê o impacto. ~53 s; Espaço duas vezes pula.

**Ato 1 — Destroços (cratera Gagarin)**
1. Chegar à Base Collins e ouvir o rádio automático (tempestade elétrica na borda, socorro da ARCA-7).
2. Construir o relé; ir até a ARCA-7; abrir o contêiner e pegar o **Pulsador**.
3. Subir na mesa de pedra e ouvir o gravador de Cado; achar a cápsula, soltar a escotilha e resgatar **Cado**.
4. Escoltar Cado; ele levanta o painel solar. Oficina → bobina de descarga e Pulsador reforçado (`oficina`).

**Ato 2 — Planícies**
5. Dissipar a carga nas rochas do **Passo Komarov** com três disparos (`planicies`).
6. Seguir as pegadas até o acampamento de Guga e Lucia; primeiro encontro com os Saltadores (`chawla`).
7. Estação **Chawla**: três células de energia, a porta, a escolta de Guga e Lucia para casa.

**Ato 3 — LUNA-3**
8. Guga capta o bipe do LUNA-3 (`luna3`); triangular nos dois tripés; achar o módulo a leste de Glenn.
9. Dois cilindros de O₂ para **Anne**; escolta para casa.
10. Estufa com as sementes de Anne (`estufa`); primeiro plantio.

**Ato 4 — Os símbolos** (`sinais`)
11. Com a irrigação ligada, o rádio capta os três pulsos de Houston. Seguir os ecos com Q: **Anéis de Leonov**, **Flor de Ride**, **Espiral de Tereshkova**. Guga decifra: "Terceiro planeta. Colisão iminente. Ainda estão aí?"
12. Responder do centro da base com os três pulsos. Voltam **quatro**: as raízes se dividem, cada canteiro rende uma batata a mais.
13. Colher, montar o refeitório (`refeitorio`), encher a despensa, primeiro café. Anne bate três vezes na caneca; o rádio toca a quarta nota, "dessa vez veio de baixo da base".

**Ato 5 — Shepard e o subsolo** (`jardim`, `subsolo`)
14. Rastrear o som sob Collins; tocar os **sinos de Shepard** na ordem; tocar a semente dourada: o jardim respira (pontos de O₂).
15. Descer pela raiz até o poço 07: **Henrique** e **Gabriel**, prismas de âmbar, o esporo do filtro. Primeiro contato com a **Guardiã**: "A última arca ainda está em órbita." O Pulsador recarrega mais rápido (0,5 → 0,35 s).

**Ato 6 — LUNA-1** (`orbita`, `pouso`, `colonia`)
16. Caixa-preta do LUNA-2 (o último desvio); antena; à noite, rastrear e chamar o **LUNA-1**: "Somos doze."
17. Cápsula de suprimentos em queda livre com o porto dobrável e o reciclador de ar (−20% de gasto ao correr e deslizar).
18. Desdobrar o porto (pista, balizas, painéis, abrigo de 12 leitos), carregar a bateria, autorizar o pouso. "Doze em solo. Chegamos em casa." Começam os turnos.

**Ato 7 — Orla** (`prismas`, `nari`, `devorador`)
19. A piloto entrega a última fita de Houston; o eco vem de **Yaping**. Girar os três prismas até o cristal central.
20. Falar com a **Guardiã** (três perguntas, em qualquer ordem; Q repete os pulsos). Ela dá a **Lança** e a **Lente de Orla**.
21. Enfrentar o **Devorador de Ecos** numa projeção (sem risco para a carga): Q acha a fissura, desviar, mirar no anel e disparar. Iri acorda.
22. Recolher o Coração e ouvir o arquivo de Houston: "O que foi que nasceu aí?"
23. Plantar a semente da Terra com o Coração em **Collins**. "Houston… nasceu uma árvore." Créditos: **fim da campanha**.

**Pós-jogo — Raízes** (`horizonte`, `polos`)
- Plantios em 20 s; árvores recarregam o ar a até 6 m.
- Mudas opcionais em **Glenn**, **Lovell** e **Mukai** (novos pontos de O₂).
- Arcos: **Asa de Vidro** (leste) e **Espinhal** (oeste), com O₂ de recompensa.
- Polos: três notas no **gelo cantante** do norte; o **órgão de Orla** no sul; visita de Iri junto à árvore e o filtro (+60 s de ar).
- **Horizonte:** depois do plantio em Collins, cruzar o limite do mapa leva ao lado oposto mantendo a direção ("Você chegou ao outro lado da Lua").

---

## 5. Lugares

Como nas crateras reais, os lugares têm nomes de astronautas (e de um brasileiro).

| Lugar | O que é |
|---|---|
| **Cratera Gagarin** | A cratera inicial. Borda tomada por poeira eletrizada até a bobina de Collins. |
| **Base Collins** | Base de pesquisa abandonada; vira a colônia. Torre **Lovell** (relé), **Oficina Pontes** (Marcos Pontes), estufa, refeitório, abrigo e porto do LUNA-1, a árvore. |
| **Passo Komarov** | Corte na borda norte; a saída da cratera. |
| **Estação Chawla** | Módulo redondo onde Guga e Lucia ficaram presos. |
| **Crateras Armstrong, Tereshkova, Aldrin, Ride, Jemison, Leonov** | Dentro e perto de Gagarin; Leonov, Ride e Tereshkova guardam os símbolos. |
| **Crateras Lovell, Mukai, Glenn** | Planícies; Glenn tem um tripé e uma muda opcional, como Lovell e Mukai. |
| **Shepard** | Raiz dos Nári, sinos e o jardim que respira; o poço C-07 e a estação do subsolo. |
| **Yaping** | Prismas, cristal central e a passagem para o túnel do Devorador. |
| **Arcos leste e oeste** (±244 m) | Desafios opcionais. |
| **Polo norte / polo sul** | Gelo cantante; órgão de Orla. |

---

## 6. Objetos e tecnologia

| Nome | O que é |
|---|---|
| **Pulsador** | Canhão de pressão compacto da engenharia da ARCA-7. Empurra, salta no ar (cargas) e, com a Lança de Orla, fura a couraça do Devorador. |
| **Bobina de descarga** | Instalada na oficina; drena a poeira eletrizada e abre o corredor para o LUNA-1 descer. |
| **Coração de Orla** | Cristal que alimentava os jardins dos Nári; leva água e nutrientes até a menor raiz. |
| **Lança e Lente de Orla** | Lança: ferramenta dos avós da Guardiã para abrir túneis sem ferir raízes; encaixa no Pulsador. Lente: no visor, revela fissuras (Q). |
| **Gel alienígena** | Deixado por criaturas derrotadas; adubo (+2 batatas). |
| **Ferro da Terra** | Cai nas chuvas de meteoros; Cado faz um tanque maior com 4. |
| **2061 QK** | O asteroide. Atingiu o interior do Brasil; a borda de rocha fundida aparece do céu lunar. |

---

## 7. Regras de escrita

- **Tom:** acolhedor, com perda de fundo. Ninguém morre em cena; o luto aparece em gravações, mensagens não enviadas e gestos (a caneca, as mensagens de despedida).
- **Os Nári** falam simples e concreto (raiz, pétala, jardim). Nunca místico vago.
- **Houston** é sempre uma voz distante e cortada; a última frase fica incompleta.
- **Humor pequeno** vem da tripulação (o parafuso Jorge, o coador que virou vaso, o Saltador de botas).
- Cada nome novo entra aqui antes de entrar no jogo, com a chave interna se for salva.
