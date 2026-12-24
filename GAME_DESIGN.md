# GAME DESIGN DOCUMENT — MOONHOLD

> A história, os personagens e a ordem da campanha ficam em `LORE.md`. Este documento trata de **como o jogo funciona**; quando falar de enredo, segue o `LORE.md`.

## 1. Fantasia central

O jogador é um dos sobreviventes que chegaram à Lua depois da destruição da Terra. A primeira base é pequena, danificada e isolada. A superfície parece vazia, mas está cheia de histórias: naves quebradas, módulos enterrados, sinais que ainda funcionam, cavernas, gelo e formas de vida desconhecidas.

A fantasia é passar de **sobrevivente isolado** a **fundador de uma comunidade lunar próspera**.

O tom deve combinar:

- esperança e acolhimento;
- curiosidade científica;
- mistério sobre o destino da Terra;
- momentos físicos engraçados por causa da baixa gravidade;
- sensação de conquista ao ver a colônia crescer.

Não é um jogo de horror, guerra ou sofrimento constante.

## 1.1 Espinha: resgate (aprovado em 2026-11-28)

**"Salte pela Lua, abra naves caídas e traga cada sobrevivente para casa."** Cada nave tem uma pessoa ou uma pista dela. A colônia cresce porque gente chega. Exploração, construção, agricultura e criaturas existem para servir a isso.

## 2. Loop minuto a minuto e loop de longo prazo

### Loop curto

- andar, saltar e observar o ambiente;
- encontrar um objeto, recurso ou ponto de interesse;
- usar interação contextual;
- guardar o achado;
- decidir se continua explorando ou volta à base.

### Loop médio

- recuperar destroços ou resgatar alguém;
- desbloquear um blueprint, função ou ferramenta;
- instalar/atualizar um módulo;
- cultivar ou processar um recurso;
- observar a colônia mudar.

### Loop longo

- abrir novas regiões;
- encontrar todos os grupos de sobreviventes;
- recuperar funções de diferentes naves;
- descobrir espécies e compreender seus usos;
- construir uma rede de postos e habitats;
- criar zonas verdes protegidas e sustentáveis;
- descobrir, em fragmentos, o que levou à destruição da Terra.

O jogo deve permitir que o jogador escolha o que fazer, mas apresentar pistas de progressão claras para evitar sensação de vazio.

### Antecipação em 4 escalas de tempo

O que prende não é a recompensa, é **antecipar** a recompensa. Cada escala precisa de um gerador de antecipação próprio:

| Escala | Pergunta do jogador | Mecânicas |
|---|---|---|
| Segundos (sentir) | "Consigo chegar lá?" | salto lunar, deslizar em encostas, pulso-salto, pouso com poeira |
| Minutos (curiosidade) | "O que é aquele sinal?" | scanner de sinais (Q): eco com direção/distância (arredondada a 5 m), sem revelar o quê; o eco de longe volta depois; cada eco vira um "?" a lápis no mapa |
| Sessão (fechamento + gancho) | "O que isso destrava?" | cerimônia de descoberta, diário de campo, relatório de expedição com nova pista |
| Longo prazo (transformação) | "Como a colônia vai ficar?" | sobreviventes que mudam a base, torres de relé que ampliam o mapa |

### Cerimônia de descoberta e relatório de expedição

- **Descoberta:** ao encontrar algo novo (nave, espécie, registro, tecnologia), a câmera desacelera brevemente, aparece um carimbo "DESCOBERTO" e uma página entra no **diário de campo** (mapa desenhado à mão, registros, espécies). Duração curta, pode ser pulada.
- **Relatório de expedição:** ao entrar na base, uma ficha resume o que foi trazido, o que isso desbloqueia e **uma nova pista** que fica pendurada. Fecha a sessão e já abre a próxima.

## 3. Mundo e estrutura

### Estrutura recomendada

Um mundo contínuo em torno de uma região central, com áreas conectadas e liberadas progressivamente. Não é necessário ter um planeta inteiro aberto desde o começo.

- **Hub inicial:** cratera com base danificada, área segura e alguns destroços próximos.
- **Campo de destroços:** restos de naves de evacuação, cápsulas e materiais.
- **Planície mineral:** área com recursos para infraestrutura e construção.
- **Cavernas/tubos de lava:** ambientes protegidos, mistérios e criaturas.
- **Região de gelo polar:** água e materiais voláteis, requer equipamento específico.
- **Platô solar:** local adequado para infraestrutura energética de maior escala.

Nomes e quantidade das regiões podem mudar. Para o protótipo, construir apenas a região inicial e um marco explorável.

### Progressão de regiões

Uma nova região deve pedir uma combinação de:

- descoberta de localização;
- equipamento ou tecnologia adequada;
- construção de infraestrutura (por exemplo, abrigo, estação de recarga ou veículo);
- recuperação de dado/módulo que revele a próxima rota.

Evitar travar acesso apenas por nível ou por coleta repetitiva de centenas de recursos.

## 4. Personagem e movimentação

### Câmera

Terceira pessoa, levemente elevada e afastada. O astronauta deve permanecer claramente visível, com cenário suficiente para planejar pulos e reconhecer objetos.

Características desejadas:

- câmera suave, com amortecimento;
- rotação controlada pelo mouse;
- distância ajustável dentro de limites;
- evitar atravessar paredes/terreno;
- modo de construção pode elevar ligeiramente a câmera para facilitar colocação de módulos.

### Controles iniciais

- WASD: movimentação;
- mouse: câmera;
- Espaço: pulo;
- E: interagir;
- Shift: corrida/impulso terrestre, se fizer sentido;
- Tab/I: inventário;
- Esc: pausar/menu.

Os controles são provisórios e devem ser remapeáveis no produto comercial.

### Baixa gravidade

A primeira versão deve priorizar **saltos altos, queda lenta e controle no ar moderado**.

Princípios:

- o jogador deve sentir que está na Lua em poucos segundos;
- o salto precisa ser expressivo e satisfatório;
- a aceleração horizontal deve continuar responsiva;
- a inércia não deve impedir correções de direção;
- pousos devem ser legíveis e sem quicar aleatoriamente;
- pequenos objetos podem ter física mais solta para criar momentos divertidos;
- ragdoll caótico não é obrigatório e não deve prejudicar tarefas básicas.

Começar com gravidade física aproximada de 1,62 m/s² como referência, mas tratar o valor como parâmetro de gameplay. Ajustar velocidade inicial, controle aéreo, amortecimento e velocidade terminal até ficar divertido.

### Verbos extras de movimento

- **Deslizar:** segurar **C** numa encosta (a partir de ~14°) desliza pelo regolito ganhando velocidade; pular durante o deslize mantém a velocidade no ar (salto longo). Ao nivelar, volta a correr sozinho. *(Ctrl foi descartado: Ctrl+W fecha a aba do navegador.)*
- **Salto longo:** pular correndo mantém mais velocidade horizontal (já existe pelo controle aéreo).
- **Pulso-salto:** ver "Pulsador".

### Pulsador (ferramenta principal)

Canhão de pressão compacto recuperado da ARCA-7 (primeiro desbloqueio). **Uma ferramenta, vários verbos:**

| Verbo | Entrada | Efeito |
|---|---|---|
| Empurrar | clique esquerdo (o F saiu: decisão do autor, 30/11/2026) | cone curto na direção da câmera: arremessa objetos soltos e criaturas em arcos lentos de baixa gravidade; no ar, dá um pequeno recuo |
| Pulso-salto | **Espaço no ar** (depois do tempo de coyote) | novo impulso para cima + um empurrão na direção do movimento; combinado com o salto dá alcance extra |
| Desenterrar | segurar sobre o chão marcado | sopra a poeira e revela destroços/itens enterrados |
| Atordoar | carregar e soltar | paralisa uma criatura por poucos segundos |

O pulso-salto gasta **cargas** (2), que só recarregam com os pés em algo firme (0,5 s cada) — dá para encadear dois pulsos, mas não voar. Empurrar não gasta carga, só tem intervalo curto (0,55 s). Nada disso é recurso a coletar. *(Entradas e números da M5, em `src/tools/Pulsador.ts`; ajustar após playtest.)* Upgrades: mais cargas, cone maior, e por fim o **jetpack** (impulsos contínuos curtos).

### Jetpack

Upgrade de mobilidade do Pulsador, de médio prazo.

- Deve aumentar velocidade e liberdade de exploração.
- Começar com impulso curto e controlável, depois permitir upgrades.
- Não exigir recarga constante que vire tarefa.
- Pode usar energia/impulsos com recuperação gradual ou em pontos de recarga.
- Deve complementar o pulo, não torná-lo inútil.
- O jogador precisa conseguir pousar com precisão razoável.

## 5. Interação e exploração

### Interação contextual

Ao aproximar-se de um objeto interativo, mostrar uma dica simples com ação e resultado esperado: “E — Recuperar módulo”, “E — Examinar registro”, “E — Coletar gelo”.

Não criar menus complexos para cada interação.

### Pontos de interesse

Cada região deve ter marcos visuais fáceis de reconhecer:

- cápsula de fuga;
- nave de transporte partida;
- antena danificada;
- entrada de caverna;
- escavação ou equipamento abandonado;
- sinal luminoso distante.

Pontos importantes devem ser feitos à mão, com identidade visual e pequenas histórias.

### Recompensas por exploração

Priorizar recompensas qualitativas:

- uma pessoa resgatada;
- uma nova profissão;
- um novo blueprint;
- um novo equipamento;
- um mapa ou acesso a outra região;
- uma espécie descoberta;
- um registro que altera o entendimento da história.

Recursos comuns são úteis, mas não devem ser a única recompensa de uma expedição.

## 6. Coleta, inventário e crafting

### Inventário

Começar simples: slots limitados ou capacidade fácil de entender. Não implementar peso realista no protótipo.

Categorias conceituais:

- materiais;
- componentes recuperados;
- sementes/amostras;
- ferramentas/equipamentos;
- itens de missão/registro.

### Materiais conceituais

- **Salvage / sucata:** peças, placas e componentes de naves.
- **Regolith / regolito:** material mineral lunar para construção/processamento.
- **Ice / gelo:** fonte de água para a colônia.
- **Research Data / dados:** informação extraída de computadores, registros e laboratórios.
- **Bio Samples / amostras biológicas:** materiais relacionados a criaturas e agricultura.

Não usar mais de dois recursos no primeiro loop. Cada recurso introduzido deve ter uso visível.

### Crafting

Crafting é guiado por blueprints recuperados e estações apropriadas. O jogador não deve precisar descobrir centenas de receitas obscuras.

Fluxo esperado:

1. encontra um módulo/dado;
2. desbloqueia blueprint;
3. reúne materiais principais;
4. constrói ou atualiza algo na base.

## 7. Construção da colônia

### Decisão central: módulos pré-fabricados

Não usar construção voxel ou parede por parede.

A colônia usa **pontos de construção, plataformas ou áreas preparadas**. O jogador escolhe uma estrutura de uma lista e posiciona o módulo em um local válido.

Comportamento:

- posicionamento com snap a pontos/grade;
- rotação em incrementos de 90 graus;
- prévia fantasma antes de confirmar;
- mostrar requisitos e custo;
- impedir sobreposição inválida;
- módulos têm nível de upgrade;
- decoração livre é um sistema opcional posterior, não requisito inicial.

### Primeiro módulo: torre de relé

A primeira construção é uma **torre de relé de rádio** (custa sucata + regolito, colocada em um pad da base). Ela é a construção que **alimenta a exploração**:

- ao ser erguida, capta uma transmissão fraca vinda da ARCA-7 → nova pista/objetivo;
- no futuro, cada torre amplia o **alcance do traje** e revela sinais mais distantes no scanner; também é o ponto de retorno de emergência.

Construir é sempre: escolher um pad, ver a **prévia fantasma** (válida/ inválida), girar em 90°, ver custo e função, confirmar, e assistir a estrutura subir com poeira.

### Módulos planejados

| Módulo | Função | Prioridade de design |
|---|---|---|
| Torre de relé | alcance do traje, sinais no scanner, ponto de retorno | essencial (primeiro) |
| Habitat | abrigo e ponto central da colônia | essencial |
| Painéis/gerador solar | energia | essencial |
| Oficina | ferramentas, peças e upgrades | essencial |
| Estufa | agricultura | alta |
| Laboratório | pesquisa e análise de amostras | alta |
| Enfermaria | recuperação e saúde dos habitantes | média |
| Extrator de água | coleta/processamento de gelo | média |
| Hangar/garagem | rover e transporte | média |
| Habitat de criaturas | acolher espécies úteis | posterior |
| Biodomo | área verde protegida e projeto de longo prazo | posterior |

Não implementar todos agora. A primeira prova precisa de um módulo colocável e uma recompensa de upgrade.

### Crescimento visual

Melhorias devem ser visíveis sem depender apenas de menus:

- estruturas passam de danificadas a reparadas;
- luzes e painéis acendem;
- cabos e conexões aparecem;
- estufas ficam verdes;
- novos personagens ocupam espaços;
- novas estruturas aparecem na paisagem.

## 8. Agricultura

A agricultura complementa exploração e colônia; não deve ser uma cópia literal de uma fazenda terrestre.

### Estrutura

- agricultura em estufas pressurizadas;
- canteiros predefinidos ou slots de plantio;
- selecionar semente e plantar;
- crescimento em estágios visuais;
- colheita gera alimento, ingredientes ou material de pesquisa;
- irrigação e iluminação podem ser automatizadas por upgrades.

### Regras de diversão

- não exigir rega manual diária de cada planta;
- não punir o jogador por explorar por muito tempo;
- crescimento continua enquanto o jogador explora, usando tempo simulado;
- variedades novas podem ser desbloqueadas por pesquisa e descoberta;
- começar com uma única planta e uma receita simples no protótipo.

## 9. Sobrevivência e infraestrutura

**Como está hoje (23/12/2026):** o traje tem ar fora da base (1 min 50 s andando; 2 min 30 s com o tanque de ferro do Cadó; +30 s com o filtro de Iri; +25 s com a estufa reforçada). Correr gasta o dobro e ficar parado, um terço. Recarrega na base, nos cilindros da ARCA-7 e da cápsula, em Chawla, em Leonov, perto do rover, nos jardins de Shepard, nas árvores de Orla e nos pontos de O₂ dos arcos. Não há fome ou sede do jogador; a comida é da colônia (despensa e café). Isso respeita a regra abaixo: o ar é uma distância de exploração, não uma barra a gerenciar o tempo todo.

A sobrevivência é leve e focada no estado da colônia.

### Não fazer

- não drenar fome, sede e oxigênio constantemente como três barras obrigatórias;
- não obrigar o jogador a voltar à base a cada poucos minutos;
- não fazer falhas aleatórias destruírem horas de progresso;
- não transformar manutenção em trabalho repetitivo.

### Fazer

- energia, água e oxigênio funcionam como capacidades/recursos da base;
- um módulo pode precisar de um nível mínimo de energia ou suporte de vida;
- após upgrades, a produção é automática;
- áreas especiais podem exigir traje, proteção térmica ou reservatório de oxigênio;
- **integridade do traje** em 3 segmentos, mostrada nas luzes da mochila (diegética, sem barra no HUD); recupera na base ou em um relé;
- ao zerar: **retorno de emergência** ao último relé. Nada de progresso perdido — só a carga rara que estava sendo carregada cai no local, marcada no mapa para buscar;
- a base é zona segura;
- eventos ambientais ocasionais criam objetivos interessantes, com avisos e preparação.

Possíveis eventos futuros: alerta de atividade solar, micrometeoritos, falha de equipamento, contaminação de amostra e interrupção de energia. Não criar “tempestade de vento lunar”: a Lua não tem atmosfera relevante para ventos como os terrestres.

## 10. Habitantes e resgate de sobreviventes

### Conceito

NPCs resgatados têm personalidade, profissão, história e uma função útil. Cada pessoa deve contribuir para a identidade da comunidade e desbloquear novas possibilidades.

### Exemplos de profissões

- engenheiro: oficina, reparos e módulos de construção;
- botânico/agronomista: estufas e cultivos;
- médico: enfermaria e tratamento;
- cientista: pesquisa, análise de dados e amostras;
- piloto/mecânico: rover e rotas;
- biólogo/ecólogo: criaturas e biodomos.

### Como encontrar

- cápsulas de fuga;
- naves com tripulação em hibernação;
- postos abandonados;
- sinais de socorro;
- áreas subterrâneas.

### Papel no gameplay

Resgatar um NPC deve abrir uma função real, não apenas uma linha de diálogo. Exemplo: o botânico habilita uma estufa funcional e novas sementes.

### Quem existe hoje (19/12/2026)

| Pessoa | Função | O que desbloqueia |
|---|---|---|
| **Cado** (engenheiro, ARCA-7) | Oficina, bobina de descarga, reforço do Pulsador, tanque maior | Sair da cratera; ar para ir mais longe |
| **Guga** (comandante, ARCA-7) | Rádio | Rastrear o LUNA-3 e decifrar os símbolos |
| **Lucia** (médica, ARCA-7) | Peneira regolito enquanto o tornozelo sara | Regolito diário |
| **Anne** (piloto e bióloga, LUNA-3) | Sementes, estufa, refeitório | Comida e a colônia de verdade |
| **Henrique e Gabriel** (Collins) | Estação do subsolo (ficam lá: Gabriel mantém o filtro do jardim de Shepard e Henrique escuta o Devorador pelas raízes) | Filtro de esporos; recarga mais rápida do Pulsador |
| **Daiana, Ricardo e Luci** (LUNA-1) | Turnos de produção | Sucata, regolito, ferro e batatas diários. |

**Rotina dos moradores de Collins (US-53, 19/12/2026):** cada um tem três postos com um objeto no mundo e uma ferramenta na mão, e troca de posto a cada ~16 s (anda até lá). Cado: soldar na bancada (faíscas), apertar o gerador, anotar na caixa. Guga: rádio (luzes piscando), ajustar a antena, vigiar com binóculo. Lucia: peneirar regolito (poeira), descansar sentada, cuidar da maleta médica. Anne: regar (gotas), plantar de joelhos, separar sementes. À noite cada um fica num posto fixo: Guga de plantão no rádio, os outros descansando. Quando o jogador chega a 2,6 m, a pessoa para e olha para ele. Postos em `src/world/CrewStations.ts`.

Os Nári (Guardiã e Iri) não são moradores: são aliados de outro povo. Detalhes em `LORE.md`.

### Escopo inicial (registro de 2026-11)

Um NPC resgatável, com uma profissão e comportamento simples na base. Não implementar romance, relações complexas, agenda detalhada ou simulação de dezenas de habitantes no protótipo.

## 11. Criaturas

### Papel no universo

A Lua pode esconder formas de vida ou organismos desconhecidos em ambientes protegidos, como cavernas e regiões subterrâneas. Isso é ficção especulativa do jogo, não uma afirmação científica sobre a Lua real.

As criaturas devem gerar curiosidade e vínculo. Algumas podem ajudar a comunidade.

### Possíveis funções

- detectar depósitos de recursos;
- ajudar na polinização ou crescimento de cultivos;
- converter resíduos orgânicos em material útil;
- iluminar cavernas;
- acompanhar o jogador e indicar locais de interesse;
- produzir amostras para pesquisa.

### Interação

- observar e descobrir;
- compreender condições/recursos de que gostam;
- ganhar confiança com ações apropriadas;
- criar habitat adequado;
- usar habilidades de forma indireta e leve.

Nem toda criatura precisa ser capturada. Algumas podem ser tímidas, territoriais ou perigosas, mas combate não deve ser o foco. Priorizar leitura de comportamento, distância, preparação e interação não violenta.

### Escopo inicial

Não criar sistema completo de criaturas antes de o loop de exploração e construção estar validado. P1: uma espécie simples com uma habilidade visualmente clara.

## 12. Tempo e ciclo lunar

A Lua real tem um ciclo de dia/noite muito longo: aproximadamente 29,5 dias terrestres para o ciclo solar, com períodos de iluminação/escuridão da ordem de duas semanas em muitas regiões. Reproduzir isso em tempo real seria incompatível com o ritmo de jogo.

### Decisão de gameplay

Usar um **ciclo lunar comprimido e estilizado**, inicialmente configurável em torno de 30 minutos para um ciclo completo (aproximadamente 15 minutos de iluminação e 15 de escuridão), ajustável após testes.

- noite não deve impedir o jogo;
- a base tem iluminação própria;
- baterias/armazenamento suavizam a mudança de produção de energia;
- o ciclo afeta atmosfera visual, luz e alguns comportamentos de criaturas;
- não fazer o jogador dormir ou encerrar o dia obrigatoriamente;
- o jogo deve permitir jogar no próprio ritmo.

O protótipo pode começar com um ciclo ainda mais simples, ou sem ciclo, se isso atrasar a validação do movimento e da exploração.

### Dia e noite "estilo Minecraft" (decisão do autor, 2026-11-29)

O autor escolheu ataques **à noite, como no Minecraft**. O ciclo passa a ter função de jogo, não só de clima:

- **Duração (escolha do autor):** ciclo de 20 min, ~13 de dia + ~7 de noite, como no Minecraft (configurável em `world/dayCycle.ts`). Amanhecer e entardecer de 30 s. Um jogo novo começa no meio da manhã, ~9 min antes da primeira noite.
- **Luz da noite:** a Lua não tem atmosfera, então o céu é escuro mesmo de dia (aqui, azul-tinta estilizado). À noite, a única luz natural é o **brilho laranja da Terra em chamas**. Essa é a luz-chave da noite, fraca e vinda de onde a Terra está, com um preenchimento frio.
- **Dormir (escolha do autor: sempre):** do aviso até o amanhecer, dá para dormir no habitat (E na porta). A tela escurece e você acorda no amanhecer seguinte. Quando houver ataques, a base precisa estar segura (sem Saltadores perto) para dormir.
- **Aviso:** 60 s antes da noite o sol desce, o céu esquenta de cor e o Cado avisa pelo rádio. Dá tempo de voltar.
- **Noite:** o céu escurece, a base acende as próprias luzes e as criaturas perigosas saem. Ao amanhecer elas fogem.
- **Sem punição pesada:** se o jogador estiver longe, a base sofre perdas pequenas (sucata roubada, um painel derrubado que dá para reerguer). Nunca perde progresso nem construções.
- **Só começa depois do resgate:** as noites com ataque só começam quando a base volta a ter energia (o Cado religa o painel). Antes disso, a noite é só bonita.
- **Contador de noites:** "Noite 3" vira marco no diário e no relatório.

## 13. Confronto sem armas (criaturas e perigos)

Combate letal não existe. Tiro trairia o tom acolhedor e o posicionamento *cozy*, e explodiria o escopo. O perigo vem do ambiente e de criaturas que se **lê e contorna**; a resposta é o **Pulsador** e a preparação.

### Criaturas por comportamento (não por vida/dano)

| Arquétipo | Comportamento | Como lidar |
|---|---|---|
| Curiosa | segue o jogador, rouba sucata brilhante e foge com ela | empurrar com o Pulsador, oferecer isca, seguir até o ninho (achado!) |
| Tímida | foge se você corre ou chega perto rápido | aproximar andando, isca da estufa |
| Territorial | avisa em 3 estágios legíveis (postura → som → investida) | dar espaço, ou repelir/atordoar com o Pulsador |
| Enxame pequeno | incômodo, obstrui a visão | luz (lanterna/estrutura iluminada) dispersa |

Criaturas não morrem pelo confronto em si: recuam, se acalmam ou viram aliadas (a exceção histórica é derrotar uma atordoada, que vira poeira e gel). Avisos usam forma, som e animação, não só cor (vermelho só para perigo real — `ART_BIBLE.md`).

### Saltadores que revidam (US-54, 19/12/2026)

Pedido do autor: "os monstros pequenos não fazem nada". Agora o Saltador tem o estágio **territorial** da tabela acima, sem quebrar o *cozy*: ninguém morre.

- **Quando fica irritado:** ao levar um empurrão do Pulsador sem ficar atordoado (14 s irritado, em vez de fugir); e **de noite**, quando chega a menos de 7 m do jogador. O **Pedrisco** é tímido e nunca ataca.
- **O aviso (legível):** agacha 0,6 s tremendo, de frente para você, com olhos e cristais em vermelho. Depois salta em linha reta a 6 m/s, de até 6,5 m.
- **Se acertar:** empurra o astronauta para trás e para cima, a câmera treme e o traje perde **20 s de ar** (um tanque cheio aguenta 15 acertos; com o tanque maior, 24). Ele recua um instante e só tenta de novo depois de 3,5 s.
- **Como evitar:** sair da linha do salto, correr, entrar no rover, ficar em área pressurizada (nada acontece lá) ou empurrar até atordoar (e então capturar ou derrotar).
- **Fim do confronto:** depois de 3 acertos ele se acalma e só volta a se irritar quando você se afastar e reencontrá-lo; de dia a irritação passa sozinha.
- **Pior caso:** o ar acaba e acontece o desmaio de sempre (§9): acorda na base, perde metade dos materiais brutos. Nunca há morte nem fim de jogo.
- Números em `src/creatures/aggression.ts` (testados em `tests/aggression.test.ts`).

### Encontros grandes ("chefes" como quebra-cabeça)

Ex.: um guardião gigante bloqueia a entrada de uma caverna. Solução: entender o que ele quer (luz? comida?), cultivar uma isca na estufa, distraí-lo e passar. Liga agricultura → criaturas → exploração.

**Reconciliação (19/12/2026): o Devorador de Ecos.** O chefe final tem fases de ação (desviar, mirar na fissura), mas continua dentro da regra: a luta acontece numa **projeção** da Guardiã, o jogador não morre nem perde carga, e o objetivo é **libertar** o Coração de Orla, não matar. A Asa de Vidro e o Espinhal do pós-jogo seguem a mesma regra. A leitura de comportamento continua sendo a ferramenta: ele só fica exposto depois que o jogador escapa do ataque.

### Ataques à base e captura (decisão do autor, 2026-11-28; detalhado em 2026-11-29)

O autor quer **proteger a base de ataques alienígenas à noite** e **capturar aliens que ajudam na colônia**: um repõe o ar, outro ajuda a construir. As espécies **inofensivas aparecem de dia**; as **perigosas, à noite**.

**Tom visual das criaturas (decisão do autor, 2026-11-29):** fofas e nada intimidadoras no começo, na linha de Pokémon, Palworld e Minecraft. Corpos redondos, olhos grandes, silhueta legível, cores da paleta e animação com peso exagerado (agachar, esticar no ar, amassar no pouso). Nada de horror.

**Escalada da ameaça:** as primeiras noites trazem só bichos travessos (Saltadores roubam sucata e derrubam coisas). Mais adiante no jogo surgem espécies **mais intimidadoras, que tentam destruir a base**. É aí que capturar ajudantes vira necessidade: alguns aliens capturados passam a **defender a base**. A progressão fica assim: brincar e aprender → capturar → montar uma defesa com os seus bichos.

**Atualização (US-47, 13–19/12/2026):** depois do acampamento, concluir um objetivo pode acordar 1–2 criaturas também dentro da cratera, como visita de 65 s (8% de chance; 25% nas planícies), nunca a menos de 30 m da base. O parágrafo abaixo é a regra original dos encontros aleatórios, que continua valendo.

**Onde e quando aparecem (decisão do autor, 2026-11-29):** criaturas **só fora da cratera inicial**, nas planícies além do Passo Komarov. Dentro da cratera não há nenhuma. São **raras**: em média um grupo a cada ~3 minutos lá fora (um pouco mais à noite), no máximo 4 por perto, e o primeiro encontro é garantido para o jogador aprender que elas existem. Números em `creatures/encounters.ts`.

**Status:** a vida é fixa por espécie (40 para Saltador e 30 para Pedrisco). A variante rara tem cor própria, 50% mais vida e recompensa maior. A etiqueta mostra espécie, raridade e barra de vida.

**Derrotar ou capturar (decisão do autor):** o empurrão do Pulsador tira vida e arremessa o bicho. Abaixo de 30% da vida ele fica **atordoado** (estrelinhas) por 9 s; um tiro nunca mata direto, então sempre existe a escolha:
- **Capturar:** E com a isca da espécie (Saltador: 2 sucata). Ele ganha um nome, segue você e, ao chegar na Base Collins, vira morador.
- **Derrotar:** mais um tiro. Ele vira poeira e deixa **gel alienígena** (adubo para a estufa, M12).
Se o atordoamento passar, ele se recupera com metade da vida e foge.

**Regra de captura (sem bola):** nenhum objeto arremessado "prende" a criatura. Isso mantém distância da mecânica patenteada que motivou o processo da Nintendo contra Palworld e combina com o tom: você **acolhe**, não coleciona. Existem dois caminhos, um para cada metade do ciclo:

| Caminho | Para quem | Como funciona |
|---|---|---|
| **Confiança (dia)** | espécies tímidas ou curiosas | chegar andando (correr assusta), oferecer a comida favorita até ela seguir você, levá-la até o **cercado**. |
| **Atordoar e empurrar (noite)** | espécies perigosas | tiro carregado do Pulsador atordoa por alguns segundos (estrelinhas). A criatura vira um corpo físico, como a laje da cápsula: você a **empurra com o Pulsador** até o cercado. Usa a física que já é a graça do jogo. |

**No cercado:** alimentar de 1 a 3 vezes (uma por ciclo) enche o vínculo. Quando enche, ela ganha nome (o jogador pode trocar) e uma **função na base**. Ajudantes não morrem, não passam fome a ponto de sofrer e podem ser soltos.

**Elenco inicial (5 espécies, cada uma com uma função clara):**

| Espécie | Quando | Comportamento | Captura | Função na base |
|---|---|---|---|---|
| **Fole** | dia | bolsa flutuante e lenta que come gelo e expira oxigênio; tímida | confiança: cristal de gelo | **repõe o ar** do habitat/nave (gera O₂ enquanto tiver gelo) |
| **Cavuco** | dia | cava tocas no regolito e deixa montinhos; curioso, rouba sucata brilhante | confiança: sucata brilhante | **coleta** regolito e gelo para o depósito |
| **Lumes** | entardecer | enxame de pontos de luz que segue quem está parado | confiança: ficar parado perto de uma luz | **ilumina** o perímetro; Saltadores evitam luz forte |
| **Saltador** | noite | bichinho redondo e saltitante com antena luminosa; vem em bando atrás da luz e do metal da base, rouba sucata e derruba coisas (travesso, não malvado) | atordoar e empurrar | **carregador** (leva recursos ao depósito), **vigia** (avisa quando vem ataque) e **defensor** contra as espécies grandes que vêm depois |
| **Couraça** | noite (raro, "chefe") | grande e blindado, mastiga metal; investida avisada em 3 estágios | atordoar com 2 tiros carregados + empurrar com esforço | **construção**: compacta regolito em blocos e acelera/conserta módulos |

**Recurso novo: ar da base.** O habitat tem uma reserva de O₂ que cai devagar com cada sobrevivente. Sem Fole, o jogador repõe com gelo no reciclador (trabalho manual); com Fole, é automático. É o primeiro motivo concreto para capturar. Ficar sem ar não mata: os sobreviventes param de trabalhar até o ar voltar.

**Defesa à noite:** Pulsador (empurrar, atordoar), holofotes (Saltadores evitam luz) e repelidor de pulso (estrutura). Saltadores recuam ao serem empurrados para longe; ninguém morre.

### Perigos ambientais (sempre avisados)

- **Chuva de micrometeoritos:** sombras e marcas no chão antecedem impactos; desviar ou abrigar-se.
- **Tempestade solar:** alerta com antecedência; correr para um abrigo (ou ter construído um).
- **Sombra gelada:** regiões que exigem upgrade de aquecimento.
- **Terreno instável:** bordas de cavernas que desmoronam após passar.

Dano reduz a integridade do traje; ver §9 (retorno de emergência, sem perda de progresso).

## 14. Progressão e objetivos

### Quatro eixos

1. **Exploração:** novas regiões, pontos de interesse, mapas e rotas.
2. **Tecnologia:** ferramentas, jetpack, veículos, estações e blueprints.
3. **Comunidade:** sobreviventes, profissões, serviços e histórias.
4. **Ecologia:** cultivos, criaturas, habitats e zonas verdes protegidas.

Os eixos devem se cruzar. Exemplo: explorar uma caverna encontra amostra biológica; o cientista analisa; a pesquisa desbloqueia habitat de uma criatura; a criatura ajuda a estufa; a estufa amplia a autonomia da colônia.

### Objetivos

- objetivos de história: desbloqueiam progressão importante;
- objetivos de descoberta: apontam para locais interessantes;
- projetos de colônia: melhorias de longo prazo;
- objetivos opcionais: colecionáveis, decoração, pesquisa e criaturas.

Evitar tarefas diárias obrigatórias e listas extensas sem recompensa significativa.

### Cartão de objetivo (aprovado em 2026-11-28)

Um único objetivo de história por vez, sempre respondendo três perguntas:

- **o quê** — título curto no imperativo ("Siga a luz vermelha");
- **por quê/como/onde** — uma linha de contexto ("Uma cápsula caiu no platô leste. Cado foi até lá.");
- **para onde** — seta laranja relativa à câmera + distância em metros, quando o objetivo tem um lugar. Some a menos de 3,5 m.

Passos de material mostram uma checklist (☐ Sucata 4/6). Objetivo novo ganha o carimbo "NOVO" por alguns segundos. O mesmo alvo aparece como bandeirinha laranja no mapa do diário. Não há marcador flutuando no mundo: a seta fica no cartão, e os faróis/luzes do próprio cenário continuam sendo o guia principal.

## 15. Multiplayer futuro

Single-player é o modo principal e deve funcionar plenamente.

Se o jogo demonstrar potencial, adicionar coop online para até quatro pessoas:

- uma colônia compartilhada;
- mundo hospedado por um jogador no primeiro modelo;
- convidados entram e contribuem;
- progresso salvo no mundo do host;
- sem PvP;
- papéis emergentes por preferência, não classes rígidas.

A arquitetura do protótipo deve manter lógica e dados separados da cena, mas não implementar rede nem abstrações de multiplayer prematuras.

## 16. Interface e usabilidade

- HUD discreto;
- prompts de interação claros;
- inventário visual simples;
- objetivos apresentados como pistas/registro/mapa, não como dezenas de tarefas diárias;
- menu de construção com custo, função e prévia;
- progresso de cultivo visual;
- feedback sonoro e visual para coleta, descoberta, construção e desbloqueio.

Recursos comerciais futuros: suporte a controle, remapeamento, escala de UI, sensibilidade de câmera, legendas, opções de conforto e salvamento confiável.

## 17. Direção de arte

### Direção recomendada

3D estilizado low-poly, legível e relativamente econômico de produzir. A referência de sensação é um jogo indie sci-fi acolhedor, não uma cópia de LOCKDOWN Protocol.

### Elementos visuais

- astronautas de silhueta simples e trajes coloridos;
- capacetes e mochilas reconhecíveis;
- terreno lunar cinza/areia com crateras e rochas;
- estruturas brancas ou metálicas com detalhes em cores quentes;
- luzes âmbar/teal e vegetação com cores vivas;
- cavernas com bioluminescência e contraste;
- naves danificadas com leitura visual forte.

### Regra de legibilidade

O jogador precisa distinguir rapidamente: recurso coletável, objeto interativo, estrutura construída, perigo, criatura e ponto de interesse. Não usar excesso de ruído visual.

### Produção de arte

- protótipo: primitive meshes e materiais simples;
- depois: assets gratuitos/prontos com licença comercial clara ou modelos originais;
- não gerar dezenas de modelos com IA antes de fixar escala e estilo;
- não usar conteúdo protegido de jogos de referência.

## 18. Áudio

Não é prioridade P0, mas o jogo final deve usar áudio para vender a fantasia:

- som abafado do traje/respiração, sem exagerar;
- passos e pousos em regolito;
- silêncios externos e trilha ambiente suave;
- sinais eletrônicos em destroços;
- sons de máquinas, estufa e colônia;
- sons distintos e memoráveis para criaturas.

No vácuo, sons externos devem ter tratamento estilizado/ficcional, pois a propagação real do som é diferente. Priorizar experiência sonora, não simulação literal.

## 19. Fim da campanha e pós-jogo

Resumo das duas seções do autor abaixo; a sequência completa está em `LORE.md` (capítulo 4, atos 6–7 e pós-jogo).

## Epílogo em Collins

Depois do pouso, o gravador conduz a Yaping. Três prismas recuperam uma mensagem anterior ao impacto. A árvore em Collins marca o fim da campanha. A mesma partida continua com três plantios opcionais em Glenn, Lovell e Mukai. Cada árvore abastece o traje em um raio de seis metros.

## Nári, Devorador e horizonte

Antes do último registro de Houston, os prismas de Yaping ligam Collins a Shepard. As perguntas podem ser feitas em qualquer ordem. O Q repete a chamada da Terra. A Guardiã oferece uma projeção para enfrentar o Devorador, sem arriscar a carga do jogador. O confronto protege Iri e libera o gravador.

**A luta (24/12/2026), em três atos.** Correr, saltar (de novo no ar) e atirar com a mira livre. Sem Q. São 3 escudos; cada golpe certo devolve um; perder repete só o ato.

| Ato | Onde | O que ele faz | Como vencer |
|---|---|---|---|
| **I · A couraça** | No ninho fechado | Batida que persegue, três batidas seguidas, onda e braços que giram | No fim da sequência ele fica preso 3 s com uma rachadura aberta: na frente, no lado e nas costas, uma por vez. São 3 acertos. Depois do primeiro, chama um Saltador |
| **A queda** (8 s, E pula) | O ninho se desfaz | Cai, acende os olhos e liga o campo: o chão racha e sobe em pedaços, as paredes voam, o céu abre com a Terra partida atrás | — |
| **II · O campo** | 7 pedaços do chão em órbita, com destroços de naves em volta | Derruba o pedaço onde o jogador está, solta ondas e arremessa uma rocha | Rebater a rocha quando brilhar: 1, 2 e 3 trocas. O campo quebra e o Coração fica exposto 4 s. São 3 acertos |
| **III · Como ele fez com a Terra** | O mesmo lugar | Puxa uma montanha do céu | 22 tiros param a montanha no ar; mais 12 a empurram de volta, um pouco a cada tiro. Se parar de atirar, ela escapa e volta a cair |

**Ondas de choque.** Antes de cada onda o Devorador sobe, incha e puxa um anel de luz; depois bate no chão. A onda é uma parede de fogo (azul em órbita), não um risco no piso.

**Sair.** R precisa ser apertado duas vezes, em toda luta e câmara. Com o escudo zerado, uma vez basta. O escudo do jogador fica no canto de baixo, longe da barra do chefe.

## A última chuva (24/12/2026)

Entre o Coração e a árvore, na plataforma do LUNA-1. Mesma câmera da busca pelo LUNA-1: um anel sobre o céu, agora com a nave em cena. O mouse mira, o clique atira. Regras em `progression/rain.ts`.

| Onda | O que vem | A ideia |
|---|---|---|
| I · Pedras soltas | 9 pedras, uma a uma e depois em pares | Aprender a mirar e escolher a mais urgente |
| II · As que racham | Grandes, que racham em três, e laranja, que explodem e levam as vizinhas | Escolher o tiro que resolve mais |
| III · A irmã do 2061 QK | A pedra gigante, com 4 fendas e um miolo, e pedras menores junto | Dividir o fogo entre ela e Collins |

- A raiz de Collins aguenta 3 pedras e recupera uma por onda. Zerar repete só a onda.
- Depois da árvore o voo fica aberto até o jogador vencer sem deixar passar nenhuma pedra (conquista "Só estrelas cadentes").

**Todo tiro conta.** Segurar o clique atira sem parar. Na couraça, cada tiro esquenta (18 enchem) e ela racha na hora, por 2,6 s. No campo, cada tiro enfraquece (26 enchem) e ele cai por 2,6 s. As aberturas de esquivar e de rebater são mais longas (3,1 s e 4 s). Rebater a rocha no último instante vale por duas trocas. O anel em volta da mira mostra quanto falta.

Os dois alojamentos, a pista e a usina usam peças reais da mochila ou um kit reservado a partir da mochila e do estoque da equipe. O canteiro mostra a montagem em três etapas.

O mapa continua plano. Depois do plantio em Collins, a travessia do limite leva ao ponto oposto mantendo a direção. Os arcos leste e oeste têm desafios opcionais que liberam oxigênio. Os atalhos de prévia são nari e horizonte.
