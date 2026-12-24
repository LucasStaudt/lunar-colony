# LORE — MOONHOLD

Fonte única da história, dos personagens e dos lugares. Quando outro documento contar a história de um jeito diferente, **vale este**. Os textos do jogo ficam em `src/ui/strings.ts`.

Revisão do alpha — Gagarin, Komarov e o segredo de Houston. Ver também [plano de desenvolvimento](PLANO_ALPHA.md).

> **Cânone × jogo.** A revisão da US-52 foi aplicada aos diálogos, gravações e turnos. A seção 8 preserva a lista original de mudanças para conferência em partida.

---

## 1. Premissa em três frases

Houston descobre que o asteroide **2061 QK** vai atingir a Terra e guarda o segredo; seis meses antes do impacto, manda três pulsos para a Lua e recebe de volta três símbolos desenhados no pó: um **aviso**. Quem respondeu foram os **Nári**, jardineiros de outro mundo que conhecem esse tipo de rocha, porque o **Devorador de Ecos** que os seguiu até a Lua eletriza a poeira à sua volta e o rastro dele ajudou a puxar o 2061 QK para o caminho da Terra. O jogador acorda nos destroços dessa tempestade elétrica, reúne os sobreviventes, liberta o coração dos jardins dos Nári e planta, em Collins, uma árvore de Orla: a primeira casa que cabe as duas famílias.

**Frase do jogo:** "A Terra se foi. Nós ainda não."

---

## 2. Linha do tempo

| Quando | O que aconteceu |
|---|---|
| Antes de tudo | Os Nári saem da lua de **Orla** em naves-semente, cada família com o seu jardim. Uma rocha atinge Orla. A Guardiã estava em órbita; pelo rádio, o pai perguntou se dava tempo de voltar para buscar Iri, e a ligação caiu no meio. A Guardiã voltou por Iri. Quando chegou, o pai já não respondia. |
| Chegada dos Nári | Pousam em **Shepard** e plantam a raiz. O **Devorador de Ecos**, que seguiu a nave, arranca o **Coração de Orla** do casco e destrói a antena quando a Guardiã tenta chamar a Terra. Daí em diante eles só falam pelo pó e pelas raízes. O Devorador se alimenta de vibração; onde ele passa, a poeira se carrega e levita, e o campo que arrasta atrás de si desvia o que passa perto. |
| Base Collins | Uma estação de pesquisa humana de geologia em Gagarin. Sismógrafos registram tremores **em grupos de três** perto de Shepard. A equipe abre o **poço C-07** para investigar. O registro da base fala de "poeira que sobe sozinha" na borda e de anéis que aparecem no regolito sem ninguém por perto. |
| ~1 ano antes | Houston detecta o **2061 QK** numa rota que não fecha com a física conhecida: a trajetória dobra perto da Lua. O comando decide **não divulgar**. As missões que vêm a seguir são apresentadas como pesquisa. |
| 6 meses antes | O observatório manda dois pulsos à Lua; no dia seguinte, três. A Lua **conta de volta** e o telescópio registra três símbolos no pó: **anéis** (três órbitas, com uma lua na terceira), **pétalas** (a data do impacto) e **espiral** (a rocha, puxada para dentro). Houston entende o aviso e inicia a adaptação das naves. Os seis meses até a partida são usados para preparar os módulos, o porto dobrável e a carga de sobrevivência. Para os tripulantes, é uma missão de pesquisa. |
| Missões | **ARCA-7** (Cado, Guga, Lucia) leva o relé. **LUNA-3** (o jogador e Anne) vai rastrear o emissor. **LUNA-1** (Daiana, Ricardo e Luci) leva um porto dobrável. **LUNA-2** escolta o LUNA-1. Antes do alerta público, a equipe de Collins embarca de volta à Terra. Henrique e Gabriel ficam no poço C-07 para terminar a leitura dos tremores. O rádio automático de Collins registra isso, e é a primeira coisa que o jogador ouve ao chegar à base. A ARCA-7 já estava em trânsito quando o alerta oficial chegou. O destino da equipe evacuada não foi confirmado. |
| A tempestade | Com tanta atividade perto da Lua, o Devorador acorda. Uma **tempestade eletrostática** sobe da superfície (poeira carregada e levitada, sem vento: não há ar) e apaga motores e painéis. A ARCA-7 cai perto de Collins; a cápsula de fuga sai vazia e vira abrigo de Cado. O LUNA-3 se parte na descida: a cabine com o jogador cai em Gagarin; o módulo com Anne, a leste de Glenn. Enquanto o jogador está desacordado na cabine, Guga e Lucia, que viram a nave dele partir no céu, acham que ninguém sobrou e seguem para o norte atrás de ajuda. Ninguém deixou o jogador para trás de propósito, e Anne não saiu explorando: está presa na outra metade. O tanque do LUNA-2 rompe; o piloto desvia a nave antes de explodir e a caixa-preta guarda a frequência do LUNA-1. O LUNA-1 fica preso em órbita: a cada descida, o campo apaga o painel. O guincho do poço C-07 tomba e prende Henrique e Gabriel lá embaixo. |
| Dia 01 | O jogador acorda nos destroços do LUNA-3 e vê o 2061 QK atingir o interior do Brasil. A última transmissão de Houston corta no meio: "Se alguém me ouve… proteja a tripula—". |
| Campanha | Capítulo 4. |
| Fim | A gravação completa de Houston, recuperada pelos Nári, termina a frase. Ver seção 4, Ato 7. |

---

## 3. Personagens

### Humanos

| Personagem | Quem é | Voz e tom | Chave interna |
|---|---|---|---|
| **Jogador** (nome do registro de tripulação) | Tripulante do LUNA-3, parceiro de Anne na missão de rastrear o emissor. Tem o diário de campo. | O diário é curto e pessoal. | `playerName` |
| **Anne** | Piloto e bióloga do LUNA-3. Presa no módulo, sem ar. Traz as **quatro batatas-semente** do banco genético do LUNA-3: toda a comida humana começa aqui. Pede a estufa e o refeitório. Acordava o jogador com dois toques curtos e um longo. | Prática, carinhosa, mandona com comida. | `Anne` (antes `mae`) |
| **Cado** | Engenheiro da ARCA-7 (homem). Se abrigou na cápsula de fuga vazia, deixou o Pulsador no contêiner e riscou "FUI PRO ALTO — C." Dá nome aos parafusos (o Jorge). Oficina, bobina de descarga, tanque maior. | Piadas pequenas, mãos ocupadas. | `sally` / `ines` (histórico) |
| **Guga** | Comandante da ARCA-7. Vive no rádio: capta o LUNA-3, decifra os símbolos, inverte o sinal da Lua. | Calmo, fala pouco, ouve muito. | `Guga` (antes `yuri`) |
| **Lucia** | Médica da ARCA-7. Machucou o tornozelo e manca. | Seca e gentil; humor de hospital. | `Lucia` (antes `valentina`) |
| **Henrique** | Geólogo de Collins (traje turquesa). Ficou na evacuação para fechar a leitura do poço C-07; é quem sabe o que Collins já tinha visto. | Didático, empolgado com pedra. | — |
| **Gabriel** | Técnico de suporte à vida de Collins (traje rosa). Faz o filtro de esporos funcionar. | Nervoso, competente. | — |
| **Daiana** | Piloto do LUNA-1 (traje laranja). Guardou mensagens de despedida que nunca conseguiu enviar e trouxe a última fita de Houston. | Firme no rádio, quebra em particular. | — |
| **Ricardo** | Navegador do LUNA-1. Sente falta de flutuar para dormir. | Sonhador, distraído. | — |
| **Luci** | Técnica de suporte de vida do LUNA-1. Canta para as batatas (e jura que uma respondeu). | Expansiva, faz amizade com tudo. | — |
| **Houston** | A voz da missão e do observatório. Sabia do asteroide antes de todos. Só fala por rádio e gravação. | Sempre cortada e distante; a última frase fica incompleta até o fim. | — |

**Mudanças de nome:** Sally → Cado, Yuri → Guga, Valentina / Christina Koch → Lucia, Mae / Peggy → Anne (18–19/12/2026); no LUNA-1, Bia, Tomás e Rita → Daiana, Ricardo e Luci (19/12/2026). A tripulação não homenageia pessoas reais; os **lugares** continuam com nomes de astronautas.

### Nári

| Personagem | Quem é | Voz e tom |
|---|---|---|
| **Os Nári** | Jardineiros da lua de Orla. Viajam em naves-semente com **sementes das suas árvores e da sua flora**, para fazer jardins onde ainda não há vida. Quando viram a nova trajetória da rocha, decidiram preparar a Lua para quem escapasse da Terra. Quase todos dormem nas raízes de Shepard. | Frases simples e concretas: raiz, pétala, jardim, barulho. Nunca místico vago. |
| **A Guardiã de Shepard** | A única Nári acordada. Desenhou o aviso no pó, repetiu os três pulsos de Houston e cuida de Iri. Perdeu o pai e o mundo por causa de uma rocha, e a última coisa que ouviu dele foi uma pergunta cortada no rádio. Tem medo de ir atrás do Devorador e perder a irmã. | Fala baixo (ele ouve). Pergunta mais do que afirma. |
| **Iri** | Irmã pequena da Guardiã, de coroa laranja. Bateu o ritmo dos três pulsos no casco a viagem inteira. Dorme até o Coração voltar. | Brincalhona, conta notas e tubos. |

**Paralelo central:** o jogador e a Guardiã são a mesma pessoa em dois mundos. Os dois viram o planeta morrer de longe, os dois têm uma frase de rádio cortada no meio (Houston: "proteja a tripula—"; o pai dela: "dá tempo de voltar pra buscar a Iri?"), e os dois passam o jogo protegendo quem sobrou.

### Criaturas e ameaças

| Nome | O que é |
|---|---|
| **Saltador** | Pedaço vivo de pedra-da-lua com cristais nas costas. Curioso. Isca: 2 sucata. |
| **Pedrisco** | Geodo de basalto que fecha as duas metades sobre os olhos e rola quando assustado. Tímido. Aceita 3 regolitos se você parar a 3–4 m e esperar. |
| **Devorador de Ecos** | Seguiu a nave dos Nári até a Lua. Come vibração e som. Carrega a poeira à sua volta (a tempestade eletrostática é ele acordado) e arrasta um campo que desvia rochas: foi assim que o 2061 QK dobrou para a Terra. Prende o Coração de Orla na couraça. Chefe final em três fases. |
| **Asa de Vidro** | Desafio opcional no arco leste; muda de direção rápido. |
| **Espinhal** | Desafio opcional no arco oeste; ataca com ondas que se pulam. |

---

## 4. A campanha, ato por ato

Ordem dos objetivos (`progression/objectives.ts` e `progression/archive.ts`); entre parênteses, o atalho `?capitulo=`.

**Abertura** (`abertura`) — Observatório de Houston, seis meses antes: os pulsos e o retorno. Após seis meses de preparo, a tempestade, o motor apaga, o LUNA-3 se parte. O jogador acorda e vê o impacto. Houston corta no meio da frase.

**Ato 1 — Destroços (cratera Gagarin)**
1. Base Collins: o rádio automático fala da poeira eletrizada na borda e do socorro da ARCA-7. *Gancho:* o registro da base menciona tremores em grupos de três e poeira que sobe sozinha.
2. Relé; ARCA-7; o **Pulsador**. *Gancho:* o gravador de Cado descreve a poeira "dançando" em anéis em volta da nave antes da queda.
3. Mesa de pedra e gravador; cápsula; resgate de **Cado**; oficina, bobina de descarga, Pulsador reforçado (`oficina`).

**Ato 2 — Planícies**
4. No **Passo Komarov**, siga as pegadas e use o Pulsador nos apoios laterais em qualquer ordem. A rocha central só descarrega depois de perder os dois apoios. O atalho `oficina` começa antes da passagem e `planicies` começa depois.
5. Acampamento de Guga e Lucia; primeiros Saltadores (`chawla`). *Gancho:* os Saltadores saem do chão em anel.
6. Estação **Chawla**; escolta de Guga e Lucia.

**Ato 3 — LUNA-3**
7. Bipe do LUNA-3 (`luna3`). Cadó não deixa o jogador ir a pé: guardou o ferro da roda e pede quatro sucatas para buscar o **rover da Collins**, parado perto de Glenn. Triangulação, o módulo; O₂ para **Anne**; escolta.
8. Estufa com as quatro batatas-semente de Anne (`estufa`); primeiro plantio.

**Ato 4 — O aviso** (`sinais`)
9. Os tubos de irrigação vibram com os três pulsos de Houston voltando do chão. **Anéis de Leonov**, **Flor de Ride**, **Espiral de Tereshkova**. Guga decifra o aviso em etapas. Terceiro planeta, data do impacto, trajetória. "Ainda estão aí?" O jogador percebe que alguém avisou a Terra **antes**.
10. Responder com os três pulsos; voltam quatro. As raízes chegam à estufa: cada canteiro rende uma batata a mais.
11. Refeitório (`refeitorio`), despensa, primeiro café. A quarta nota vem "de baixo da base".

**Ato 5 — Shepard e o subsolo** (`jardim`, `subsolo`)
12. O som sob Collins; os **sinos de Shepard**; a semente dourada (uma semente de Orla) abre o jardim que respira.
13. Poço C-07: **Henrique** e **Gabriel**, que o rádio de Collins dava como sem resposta desde o Ato 1. A semente abre a passagem e o scanner acha os dois trajes. Prismas de âmbar, o esporo do filtro. Henrique conta o que Collins tinha medido antes da evacuação. **Eles ficam lá embaixo por escolha:** Gabriel mantém o filtro que faz o jardim de Shepard respirar (os pontos de ar), e Henrique escuta o Devorador pelas raízes. É a estação de pesquisa do subsolo. O scanner humano do traje já capta sinais de rádio. Ao ligar o filtro de Gabriel, uma lente antiga se desprende das raízes e se acopla ao scanner. Ela amplia o alcance e traduz a voz nas raízes. Primeiro contato com a **Guardiã**: "Falem baixo. Ele sente a raiz vibrar."

**Ato 6 — LUNA-1** (`orbita`, `pouso`, `colonia`)
14. Caixa-preta do LUNA-2; antena; à noite, chamar o LUNA-1. **Daiana** responde: são três.
15. Cápsula de suprimentos com o porto dobrável e o reciclador de ar.
16. Porto (pista, balizas, painéis, abrigo com leitos de sobra para quem ainda vier), bateria, autorização de pouso. Daiana, Ricardo e Luci ficam em Collins e fazem turnos.

**Ato 7 — Orla** (`prismas`, `nari`, `devorador`)
17. Daiana revela que a evacuação foi apresentada como pesquisa. Houston tirou da tripulação a escolha de ficar. Daiana entrega a última fita. O resto do eco vem de **Yaping**. Um chamado do scanner acorda os três prismas de lá.
18. A **Guardiã** responde a três perguntas (quem são, por que arriscaram, por que símbolos) e conta do pai e da rocha. Entrega a **Lança** e calibra a **Lente de Orla** encontrada em Shepard para revelar fissuras. O jogador promete: "Vocês também perderam sua casa. Vamos construir outra juntos. Fica com a Iri. Eu cuido dele."
19. **Devorador de Ecos**, na Garganta Surda, a sudeste de Yaping. A raiz protege o traje na entrada do ninho durante o confronto (perder não custa nada). Quando ele cai, a poeira assenta pela primeira vez desde a queda. Iri acorda.
20. O Coração volta, e com ele a gravação completa de Houston, que os Nári guardaram. Ela termina a frase da abertura: "…proteja a tripulação. Eles não sabiam. Eu sabia, e mandei vocês mesmo assim. Me perdoa. Se alguém receber isso… me conta uma coisa. O que foi que nasceu aí?"
21. **A última chuva.** As pedras que o Devorador mantinha presas ao campo se soltam e caem sobre Collins. A última é irmã do 2061 QK: ele a guardava para a Lua. Daiana voa o LUNA-1 com a **Lança** presa no bico e o jogador atira: "Dessa vez não." De casa, a tripulação só vê estrelas cadentes.
22. O jogador planta em **Collins** uma **semente de árvore de Orla** que voltou presa ao Coração. A Guardiã e Iri vêm até a borda. A resposta para Houston: "Houston… nasceu uma árvore. E debaixo dela, hoje, cabe a nossa casa." A Guardiã completa a pergunta do pai: "Deu tempo." O sinal de Anne, dois toques curtos e um longo, responde antes dos créditos. O jetpack é entregue logo em seguida.

**Pós-jogo — Raízes** (`horizonte`, `polos`)
- A história só aponta para Collins: os dois portais, a equipe e Iri no banco. Tudo o que fica longe é opcional e aparece no diário (J).
- Plantios em 20 s; árvores recarregam o ar a até 6 m.
- Mudas de Orla em **Glenn**, **Lovell** e **Mukai**.
- Arcos: **Asa de Vidro** (leste) e **Espinhal** (oeste).
- Polos: um pulso do scanner acorda o gelo do norte, que canta o assobio do pai de Iri; o órgão de Orla, no sul, responde sozinho; visita de Iri e o filtro (+30 s de ar). Quem chega perto do órgão ouve a melodia.
- **Horizonte**. Antes disso, a antena do rover já levava o sinal de Collins ao Vale de Vidro e à Estrada de Basalto. A árvore cobre o resto da borda. A travessia entre bordas continua desativada.

**Pós-jogo — Colônias**
- A semente presa ao Coração germina em Collins. As naves-semente deixaram arcos de pedra na Lua, em Véspera e em Nívea. Sem o Coração, os arcos e as câmaras ficaram inertes. As raízes da árvore alcançam as pedras de Collins e religam a rede. Um broto do Coração se prende à mochila e forma os propulsores. A Guardiã enxerta nas botas uma raiz que recarrega o jetpack em contato com o solo.
- Dois arcos lado a lado em Collins, um para cada mundo: o laranja leva a Véspera e o azul a Nívea, dois planetas do sistema de origem dos Nári. Em Véspera, extraia âmbar no pulso verde dos veios elevados. Em Nívea, siga o eco do scanner a pé para mapear nascentes. Longe da colônia de Véspera há uma forja no meio da montanha, uma roda de vento no alto de quatro degraus e a ossada de um bicho enorme que ninguém conhece. Em Nívea, há uma nave-semente presa no gelo, um salão de raízes embaixo do Lago Calado e, no ponto mais alto, o espelho com que os Nári mandavam sol para as casas. O calor e a água permitem enraizar as mudas de Orla. São as raízes que formam os abrigos. De cada uma nasce também uma **flor de colheita**: ela puxa o âmbar do solo (ou a água do gelo) e guarda em cristais até a carga partir. Fica fechada sem equipe e se abre quando alguém cuida dela. Não há robôs nas colônias. Após dois ciclos, a equipe pede um radiador em Véspera ou o degelo das nascentes em Nívea. A melhoria dobra o intervalo de manutenção.
- O LUNA-1 usa as rotas dos Nári para transportar equipes e cargas. Em Collins o âmbar aquece a fundição e a água irriga as batatas. Entre colônias, água resfria Véspera e âmbar aquece Nívea.

### Expedições após o enraizamento
- Vale de Vidro, a nordeste. Um impacto antigo quebrou o gelo enterrado e abriu um geodo com bolhas de ar. O scanner sintoniza o geodo e o ar passa a escapar devagar em volta da agulha.
- Estrada de Basalto, a sudoeste. O teto de um túnel de lava desabou e deixou um arco de pé. Ele conduz a vibração das passadas até Collins. Passar por baixo dele calibra o alerta noturno.
- Saltadores selvagens às vezes procuram sucata à noite. Um Saltador acolhido pode vigiar ou defender o depósito.

### As duas sondas de prospecção
Antes do voo tripulado, duas sondas terrestres não tripuladas investigaram anomalias sísmicas. A Andorinha caiu a sudeste perto da Gruta do Sino. A Mergulhão perdeu uma esteira a noroeste, perto da Galeria da Maré. Os gravadores preservaram pistas sobre veios ressonantes e sobre a primeira resposta dos Nári. As amostras alimentam a suspensão de salto e o motor auxiliar do rover. Não há vítimas ou novas tripulações.

Na Garganta Surda, a raiz vibra junto ao ninho. A Guardiã recolhe o Coração pela raiz até Yaping quando a couraça se rompe.
Nos dois tubos de prospecção, um pilar divide o salão. Duas conchas ressonantes abrem a matriz do cristal. O Sino responde a uma batida seguida de duas. A Maré responde na ordem inversa.

### Limite do sinal e rotas de Collins
O traje e o rover seguem o perímetro de retorno de Collins. Sem sinal de navegação, a trava de segurança impede que avancem pelo lado distante. A antena do rover consertado abre duas direções, nordeste e sudoeste. Quando o Coração cria raízes na base, a rede dos Nári passa a transmitir o sinal pelo solo e abre o resto da borda. Depois da primeira colheita o plantão pode se revezar no habitat. A recuperação do rover é opcional após a abertura da passagem.

---

## 5. Lugares

Orla é a lua natal dos Nári e dá nome ao sistema. Véspera e Nívea são planetas desse sistema, já visitados pelas naves-semente. Os arcos conectam os três destinos de jogo, incluindo a Lua terrestre.

| Lugar | O que é |
|---|---|
| **Cratera Gagarin** | A cratera inicial. A borda fica tomada por poeira eletrizada até a bobina de Collins. |
| **Base Collins** | Estação de geologia evacuada antes da tempestade. Sismógrafos, o poço C-07 e um rádio em modo automático. Vira a colônia: Torre **Lovell**, **Oficina Pontes**, estufa, refeitório, porto e a árvore de Orla. |
| **Poço C-07** | Perfuração de Collins rumo aos tremores de Shepard. O guincho tombou na tempestade. |
| **Passo Komarov** | Corte na borda norte; a saída da cratera. |
| **Estação Chawla** | Módulo redondo onde Guga e Lucia ficaram presos. |
| **Crateras Armstrong, Tereshkova, Aldrin, Ride, Jemison, Leonov** | Em volta de Gagarin; Leonov, Ride e Tereshkova guardam os símbolos. |
| **Crateras Lovell, Mukai, Glenn** | Planícies; tripé e mudas opcionais. |
| **Shepard** | Raiz dos Nári, sinos, jardim que respira, berçário. |
| **Yaping** | Prismas e cristal central. A Garganta Surda fica a sudeste, longe do ponto de contato. A equipe de Collins deu esse nome porque os sismógrafos dali só marcavam linha reta: o ninho engole o som. |
| **Arcos leste e oeste**, **polos** | Pós-jogo. |

---

## 6. Objetos e fenômenos

| Nome | O que é |
|---|---|
| **Tempestade eletrostática** | Poeira lunar carregada que levita e gruda em tudo, sem vento (não há ar). Apaga motores, painéis e rádios. É causada pela presença do Devorador; diminui com a bobina de Collins e acaba quando ele é derrotado. |
| **Pulsador** | Canhão de pressão da engenharia da ARCA-7. Empurra e salta; com a Lança de Orla, fura a couraça do Devorador. |
| **Bobina de descarga** | Drena a carga da poeira; abre a borda de Gagarin e o corredor de descida do LUNA-1. |
| **Coração de Orla** | Cristal que alimenta os jardins dos Nári; leva água e nutrientes até a menor raiz. |
| **Sementes de Orla** | Árvores e flora dos Nári. São elas que viram a árvore de Collins e as mudas do pós-jogo. |
| **Batatas-semente** | As quatro do banco genético do LUNA-3, com Anne. A única comida humana plantada. |
| **Lança e Lente de Orla** | Lança: ferramenta dos avós da Guardiã para abrir túneis sem ferir raízes. Lente: revela fissuras (Q). |
| **2061 QK** | O asteroide. Puxado para a Terra pelo campo do Devorador; atingiu o interior do Brasil. |

---

## 7. Regras de escrita

- **Tom:** acolhedor, com perda de fundo. Ninguém morre em cena; o luto vem por gravações, mensagens não enviadas e gestos.
- **Pé no chão primeiro:** até o Ato 4, o estranho aparece só em sinais pequenos (poeira que sobe, anéis, tremores em três). Nada de alienígena dito com todas as letras antes dos símbolos.
- **Os Nári avisam:** cada símbolo e cada fala deles é um aviso ou uma pergunta, nunca enfeite.
- **Houston** é sempre uma voz cortada; a culpa de Houston só aparece inteira no fim.
- **Humor pequeno** vem da tripulação (o parafuso Jorge, o coador que virou vaso, Luci cantando para as batatas).
- **Nomes e chaves:** todo nome novo entra aqui antes de entrar no jogo. Renomear muda só o texto; ids salvos (`flag-*`, `log-*`, `find-*`) ficam. Skill: `docs/skills/lunar-narrative-consistency/`.

---

## 8. Conferência de continuidade

- Houston sabia da ameaça. A fala de Daiana prepara a confissão gravada. O áudio final permanece intacto.
- A tempestade eletrostática vem do campo do Devorador. A bobina apenas reduz a carga em Komarov.
- Anne trouxe as batatas terrestres. A árvore e as mudas vieram de Orla.
- A lente encontrada no filtro é a mesma calibrada pela Guardiã.
- A pergunta do pai recebe resposta no plantio. O código de Anne volta antes dos créditos.
- Ainda em aberto para o alpha ficam a última despedida de Daiana e a nova função de Henrique depois da queda do Devorador.
