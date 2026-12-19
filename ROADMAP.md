# ROADMAP — PROTÓTIPO MOONHOLD

## Regra geral

Cada milestone deve resultar em algo executável e testável. Não avançar criando cinco sistemas pela metade. A cada etapa, executar build, abrir no navegador e testar manualmente.

## Milestone 0 — Fundação do projeto ✅

**Objetivo:** aplicação Three.js mínima e organizada.

Entregas:
- Vite + TypeScript + Three.js;
- cena, câmera, renderer e resize;
- chão temporário, iluminação e céu simples;
- loop de jogo separado;
- estrutura inicial de pastas;
- README com comandos.

Aceite:
- `npm install` e `npm run dev` funcionam;
- `npm run build` funciona;
- canvas ocupa a tela corretamente;
- resize não quebra a cena;
- sem erros de console.

Não fazer: personagem completo, inventário, física complexa, NPCs ou mundo procedural.

## Milestone 1 — Astronauta e movimento lunar ✅

**Objetivo:** provar que movimentar o personagem é divertido.

Entregas:
- personagem placeholder de formas geométricas;
- câmera terceira pessoa;
- WASD e mouse;
- pulo alto com gravidade baixa;
- colisão com chão e objetos básicos;
- pouso estável;
- parâmetros centrais em `PlayerConfig`.

Aceite:
- personagem nunca atravessa o chão em condições normais;
- pulo transmite sensação lunar;
- movimento terrestre continua responsivo;
- câmera não causa enjoo ou mudanças bruscas;
- distância de salto e aterrissagem são previsíveis o suficiente para explorar.

Teste obrigatório: jogar por 5 minutos apenas se movimentando, pulando e contornando rochas. Ajustar até estar prazeroso antes de adicionar sistemas.

## Milestone 2 — Primeiro trecho explorável ✅

**Objetivo:** criar um espaço com uma razão para sair da base.

Entregas:
- pequena cratera artesanal;
- base inicial simples;
- rochas, crateras e landmarks;
- um destroço de nave claramente visível;
- iluminação e paleta inicial;
- colisões do terreno e objetos relevantes.

Aceite:
- o jogador consegue sair da base, alcançar o destroço e voltar;
- o ponto de interesse é reconhecível à distância;
- o espaço tem escala confortável, sem ser enorme;
- o mundo não apresenta quedas/áreas sem colisão indesejadas.

## Milestone 3 — Interação, coleta e inventário ✅

**Objetivo:** permitir que exploração produza algo útil.

Entregas:
- prompt `E — Interagir`;
- 1–2 objetos coletáveis;
- inventário simples;
- recurso no HUD;
- feedback de coleta;
- estado coletado persistente durante a sessão.

Aceite:
- jogador entende o que pode coletar;
- coleta não duplica item;
- inventário não permite quantidades inválidas;
- feedback é imediato;
- pelo menos um recurso tem uso concreto em uma construção.

> **Reorganizado em 2026-11-28** após a avaliação de design (espinha de resgate, Pulsador, antecipação). Ver `DECISIONS.md`. Agricultura e criaturas foram para depois do playtest; a sequência abaixo prioriza o que gera antecipação e o gancho do trailer.

## Milestone 4 — Construção: torre de relé ✅

**Objetivo:** mostrar que construir muda o mundo **e** abre exploração.

Entregas:
- pads de construção na base (ancoragem pré-definida);
- prompt "E — Construir" no pad e cartão de projeto (custo, função, o que falta);
- prévia fantasma com estado válido/inválido e rotação em 90° (R);
- torre de relé: custo em sucata + regolito, animação de erguer, colisão;
- `ColonyState` com o módulo colocado (dados puros, pronto para o save);
- objetivo atual no HUD (cadeia simples) e, ao construir, a transmissão captada da ARCA-7 como nova pista.

Aceite:
- jogador entende custo e função antes de construir;
- impossível construir sem recursos (sem consumir nada) ou em pad ocupado;
- consumo de recursos é atômico (tudo ou nada);
- mudança visual clara e marco visível de longe;
- a transmissão aponta claramente para a próxima expedição.

Não fazer: construção livre, snap complexo, decoração, física de edifícios.

## Milestone 5 — ARCA-7: Pulsador e pista do sobrevivente ✅

**Objetivo:** fechar o loop exploração → recompensa que muda o que o jogador pode fazer.

Entregas:
- compartimento de carga da ARCA-7 que só abre depois do sinal captado (M4);
- recuperar o **Pulsador**: empurrar (objetos soltos/destroços) e pulso-salto;
- uma área só alcançável com pulso-salto, com um registro de voz/texto que aponta onde está o sobrevivente;
- cerimônia de descoberta curta ao recuperar o Pulsador.

Aceite:
- o jogador entende que explorar destrava novas formas de se mover;
- o pulso-salto é gostoso e previsível (playtest de 5 min só com ele);
- a próxima pista desperta curiosidade sem lista de tarefas.

## Milestone 6 — Antecipação: scanner, diário e relatório ✅

**Objetivo:** o jogador sempre ter "só mais uma coisa" para ver.

Entregas:
- scanner de sinais (Q): pulso com eco de direção/distância para o não descoberto;
- diário de campo (mapa desenhado, registros, achados) com carimbos;
- relatório de expedição ao entrar na base (trazido, desbloqueado, nova pista);
- deslizar em encostas (C; Ctrl fecharia a aba do navegador).

Aceite:
- jogador escolhe para onde ir por curiosidade, não por instrução;
- o relatório termina com uma pista que dá vontade de voltar.

## Milestone 7 — Primeiro sobrevivente ✅

**Objetivo:** provar a espinha do jogo — resgatar alguém muda a colônia.

Entregas:
- cápsula/compartimento com um sobrevivente (localizado pela pista da M5/M6);
- resgate significativo (abrir, ajudar, acompanhar até a base);
- comportamento simples na base e uma profissão com função concreta (ex.: engenheira libera um segundo módulo).

Aceite:
- o resgate parece importante;
- a função do NPC fica clara sem tutorial longo;
- a base muda visivelmente com a chegada.

Não fazer: calendário social, romance, diálogos ramificados extensos, dezenas de NPCs.

## Milestone 8 — Save/load e estabilidade ✅

**Objetivo:** garantir que o protótipo possa ser testado em várias sessões.

Entregas:
- schema de save versionado;
- salvamento de inventário, construções, coletas, desbloqueios, diário, NPC;
- carregar ao iniciar; reset de mundo de teste; tratamento de save inválido.

Aceite:
- fechar e reabrir mantém progresso;
- carregar não duplica construções ou itens;
- alteração de versão do save é tratada; save inválido não trava o jogo.

## Milestone 9 — Abertura e a Terra destruída ✅

**Objetivo:** o primeiro minuto vende o jogo (é o trailer).

- Abertura de ~22 s, pulável: registro da missão LUNA-3 → aviso do asteroide 2061 QK → alarme → clarão → acordar zonzo ao lado do LUNA-3 caído → olhar para cima e ver a Terra em chamas → título.
- A Terra destruída fica no céu o jogo inteiro. Refeita em 2026-11-29: Terra reconhecível em estilo pôster, com cratera incandescente, rachaduras de lava, pluma e anel de detritos se formando.
- Novo primeiro objetivo: chegar à Base Collins abandonada, cujo rádio aponta para a ARCA-7.
- Poeira dos passos refeita (chute para trás, grãos de tons variados, coroa ao pousar).

**Playtest com outras pessoas continua recomendado** (roteiro abaixo) antes de investir pesado nos próximos marcos. Primeira rodada feita só com o autor — ver `DECISIONS.md`.

<details><summary>Roteiro de playtest (5+ pessoas que não escreveram o código)</summary>

Observar sem orientar: tempo para entender os controles; se pulam/usam o Pulsador por diversão; se usam o scanner por curiosidade; se o resgate emociona; onde ficam confusos ou entediados.

Perguntas: parte mais divertida? quando perdeu interesse? o que quer descobrir em seguida? o resgate pareceu importante? mostraria algum momento a um amigo?

</details>

## Milestone 10 — Dia/noite, além da cratera e primeiras criaturas (prioridade do autor)

**Mudança de rumo (2026-11-29):** o autor decidiu que as criaturas **só aparecem fora da cratera**, nas próximas missões. Elas são **raras**, têm **status** e podem ser **capturadas ou derrotadas**. Os ataques noturnos à base ficam para quando surgirem espécies grandes (abaixo, "Depois").

1. ✅ **Ciclo dia/noite** (20 min: 13 de dia e 7 de noite; dormir no habitat pula a noite).
2. ✅ **Passo Komarov e planícies externas:** o mundo vai de 62 m para 165 m de raio. Um deslizamento fecha o passo na borda norte; o Pulsador reforçado o derruba em 3 empurrões. Lá fora há crateras novas (Lovell, Mukai, Glenn, Shepard, Yaping, Chawla), rochas e a trilha de Guga e Lucia (acampamento com bilhete e um esconderijo de suprimentos).
3. ✅ **Saltadores raros nas planícies:** em média um grupo a cada ~3 min fora da cratera (um pouco mais à noite), no máximo 4 por perto e um primeiro encontro garantido. Têm nível 1–5 (sobe com a distância), vida, variante rara (mostarda, 8%, mais forte e com mais recompensa) e temperamento curioso.
4. ✅ **Derrotar ou capturar:** o Pulsador tira vida; abaixo de 30% o bicho fica **atordoado** por 9 s. Nesse tempo, **E** captura com isca (2 sucata), ou mais um tiro **derrota** (deixa gel alienígena). Capturado, ele ganha nome, segue você e, na base, vira **morador**. Fica salvo.

Aceite: encontrar um Saltador é um momento; capturar é uma escolha com custo; nada aparece dentro da cratera.

**Depois:** cercado e funções dos ajudantes (carregador, vigia); Fole e o ar da base; espécies grandes que atacam a base à noite, com ajudantes defendendo; trilha até a estação Chawla.

## Milestone 11 — A busca por Guga e Lucia (prioridade do autor)

1. ✅ **Trilha:** pegadas de duas pessoas (uma mancando) do Passo Komarov ao acampamento e dali até a estação Chawla. O bilhete do acampamento dá a pista sem estragar a surpresa das criaturas.
2. ✅ **Estação Chawla:** módulo redondo com teto plano onde dá para subir, antena tombada e uma luz piscando na bateria. Ao chegar, Guga fala pelo interfone: estão presos, sem energia.
3. ✅ **Três células de energia:** uma perto da antena, uma no fundo da cratera Chawla e uma **no teto** da estação (precisa de pulo + Pulsador). Encaixá-las no painel abre a porta.
4. ✅ **Volta para casa:** Guga e Lucia seguem você até a base. Lucia manca e é mais lenta; se ficarem muito para trás, alcançam você fora de vista. Na base viram moradores (Guga no rádio, Lucia no habitat) e dá para conversar com eles.

**Depois:** tripulação do LUNA-3 (Guga ouvindo o rádio), funções dos ajudantes capturados, veículo ou jetpack, mais regiões.

## Milestone 12a — O sinal do LUNA-3 (Anne)

1. ✅ Guga capta um bipe do LUNA-3 20 s depois de chegar na base.
2. ✅ **Triangulação:** dois tripés de levantamento, no teto da estação Chawla e na borda da Glenn; os dois medidos revelam a direção.
3. ✅ **Módulo de habitação do LUNA-3** caído de lado a leste, com Anne lá dentro. Dois cilindros de O₂, um deles em cima de uma pedra de topo plano (pulo + Pulsador).
4. ✅ Anne sai pela escotilha, segue até a base e vira moradora. Ela trouxe sementes: a ponte para a estufa.

## Milestone 12b — Estufa ✅

1. ✅ Anne libera a estufa e dá 4 sementes; estufa construível num pad novo ao sul do habitat.
2. ✅ 4 canteiros: plantar, crescer (4 min, ou 2 min com gel), florescer, colher (3 batatas + 1 semente). Salvo no save.
3. ✅ Ajustes: painel solar quebrado sem caixa em cima; Cado (então Sally) não fica preso andando; Pulsador começa com 1 carga e o Cado melhora para 2; Saltadores saem da terra no primeiro encontro.

## Milestone 12c — Próximo (registro de 01/12; o `ANALISE_CRITICA.md` foi removido em 19/12)

- **Áudio** (efeitos e trilha ambiente): a maior lacuna hoje.
- **Ar do traje** e O₂ da base, com a estufa produzindo: tensão e motivo para voltar.
- A colheita alimenta os sobreviventes e serve de isca/comida para criaturas capturadas.
- Ajudantes com funções na fazenda (o pedido original do autor).
- Cavuco (coleta), Lumes (luz) e Couraça (construção), completando o elenco de §13.

## Ideias do autor (30/11/2026)

- **1 a 4 jogadores:** single-player ou coop para até 4. O multiplayer entra **no final**, quando o jogo estiver pronto (ver BACKLOG).
- **O tiro empurra:** na Lua, o Pulsador te joga para trás também no chão. ✅ Feito.
- **Chuva de meteoros vinda da Terra:** evento de vez em quando que deixa materiais terrestres (ferro e outros) para coletar e usar. Na fila do BACKLOG, logo depois das funções das criaturas.

## Milestones 13–17 — A campanha do autor (18–19/12/2026) ✅

Feitas pelo autor. Enredo completo em `LORE.md`; decisões e riscos em `DECISIONS.md`.

- **M13 · Os símbolos:** nova abertura em Houston; ecos com Q até Leonov, Ride e Tereshkova; a resposta e o quarto pulso.
- **M14 · Shepard e o subsolo:** sinos, a semente, o jardim que respira (pontos de O₂), Henrique e Gabriel no poço 07, primeiro contato com a Guardiã.
- **M15 · LUNA-1:** caixa-preta do LUNA-2, rastreio orbital, cápsula de suprimentos, porto dobrável com energia e pouso; moradores com turnos (doze no jogo; três no cânone revisado, US-52).
- **M16 · Orla:** prismas de Yaping, conversa com a Guardiã, **Devorador de Ecos** em três fases, o Coração e a árvore de Collins. **Créditos: fim da campanha.**
- **M17 · Pós-jogo:** mudas em Glenn, Lovell e Mukai; Asa de Vidro e Espinhal nos arcos; polos e Iri; horizonte (o mapa dá a volta).

**Estabilização ✅ (19/12):** migração de saves com chaves renomeadas, testes verdes, corrida de teste só no dev e assets registrados.

## Milestone 18 — Viabilidade da versão Steam


Só após o protótipo demonstrar potencial:

- avaliar continuar Three.js e empacotar como desktop versus portar para Unity/Godot;
- testar gamepad e performance em máquinas-alvo;
- avaliar pipeline de arte e animação;
- estimar volume real de conteúdo necessário;
- fazer spike técnico de coop online e decidir se vale o custo;
- **abrir a página da Steam cedo** (listas de desejo antes de um festival são o melhor preditor do resultado nele) e preparar demo polida depois; **sem data travada** (decisão de 19/12/2026: o Next Fest de jun/2027 deixou de ser meta);
- trailer: gancho nos primeiros 5 segundos (salto → nave → sobrevivente → colônia acende).

Não prometer data, preço final, Early Access ou multiplayer até essa avaliação.
