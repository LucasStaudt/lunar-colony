# Moonhold | Plano para o alpha

**Pergunta central** — O que alguém decide fazer por curiosidade quando nenhuma missão aponta o caminho?

Concentrar a produção em Gagarin, Collins e na jornada até a árvore. Manter as atividades existentes. Até o primeiro teste externo, adiar novos planetas, bosses, construção livre e migração de motor. Preservar o jetpack como prêmio da campanha.

## 1. Da queda ao Passo Komarov · Validação com jogadores pendente

- [x] Chamar Anne pelo relé. Dois toques curtos e um longo antes da resposta de Cadó. Dicas curtas de Shift, Q e C nos trajetos.
- [x] A toca vazia e a caneca de Anne antecipam o mistério. O Saltador ladrão só aparece na volta após conhecer a espécie nas planícies. Revisão em `?capitulo=toca`.
- [x] Reserva de ar na encosta fraturada. Sem portais nem colisores dos arcos antes da restauração da árvore após o Devorador.
- [x] Pausa no resgate, primeira chuva após abrir a cápsula e retorno musical a Collins. Cadó entrega 6 sucatas e 3 regolitos da cápsula para a oficina.
- [x] Três lampejos na direção do acampamento ao abrir Komarov.
- [ ] Em cinco sessões sem instruções, observar quem procurou Anne, investigou a toca, descobriu o pulso-salto e quis continuar depois de 15 minutos. Registrar o tempo no rochedo e as dúvidas sobre os comandos.

- [x] Esclarecer o tempo de preparação, a evacuação de Collins, o segredo de Houston e o resgate de Iri. Identificar os destinos dos arcos.
- [x] Transformar os três cliques em uma escolha de apoio, reposicionamento da mira e liberação da rocha central. Conservar o progresso ao salvar.
- [x] Estender as pegadas de Guga e Lucia para dentro da cratera. Repetir o código sonoro de Anne no encerramento.
- [x] Resgate de Cadó com reação à Terra em menos de oito segundos. E pula a cena. Atalho de revisão `?capitulo=cado`.
- [x] Redesenhar a antena de Collins, as cristas de Gagarin e a superfície com camadas minerais e pequenas marcas de impacto.
- [x] Antena com sinal mais alto, dois anéis iluminados e brilho ajustado à distância. Inspeção visual de dia e à noite a partir da cápsula, ARCA-7 e Komarov.
- [x] Prévia isolada de observação, sem salvar a campanha ou enviar dados. Relatório local sob demanda.
- [ ] Confirmar com jogadores novos se reconhecem Collins e voltam de dia e à noite sem depender da seta.
- [x] Rota opcional a oeste da ARCA-7. Três saltos até a reserva de ar (+20 s permanentes). Atalho de revisão `?capitulo=reserva`.
- [x] Reforçar as rupturas da ARCA-7 e a escotilha e janela danificada da LUNA-3.
- [x] Base meio enterrada em regolito, sem piso pintado, placa ou caixas de medição. O jogador finca uma estaca em cada depósito de regolito que esgota.
- [x] Ajustar a passada do astronauta à inclinação nas subidas de Gagarin, sem reduzir a corrida no plano.
- [x] Registrar tempos de quadro e resolução antes de acrescentar mais geometria.

Chrome sem janela, Intel UHD Graphics, 1582 × 804, capítulo refeitório. Duas passagens de 100 quadros por cena após 40 de aquecimento. Faixas de FPS médio e p95 do tempo de quadro na versão nova.

| Cena | FPS antes | FPS depois | p95 depois | Chamadas antes → depois |
| --- | --- | --- | --- | --- |
| Collins | 54,2–58,4 | 49,4–55,5 | 22,7–26 ms | 632 → 612 |
| ARCA-7 | 58,9–67,3 | 59–63,3 | 21,7–21,9 ms | 391–392 → 385 |
| Cápsula | 68,7–73,5 | 65,7–71,6 | 19,8–22,9 ms | 195–196 → 195 |

A 60% (949 × 482), capítulo oficina, uma passagem de 72 quadros. Collins 101,2 FPS, ARCA-7 117,8 e cápsula 130,4. A equipe muda entre capítulos. Repetir em movimento e com a base cheia antes de decidir a escala padrão.

**Critério de saída** — Em cinco sessões sem ajuda, pelo menos quatro pessoas explicam o que o Pulsador faz e abrem Komarov sem instrução externa. Registrar onde estavam aos 15 minutos, mesmo que ainda não tenham chegado à passagem.

### Rodada de cinco pessoas

1. Abrir `?capitulo=observacao` para cada pessoa. A prévia ignora o save normal. Explicar que os marcos ficam na aba e que o observador pode baixar um resumo. Combinar o uso do relatório com a pessoa antes de começar.
2. Dizer apenas “Jogue como se estivesse em casa”. Anotar dúvidas, desvios e pedidos de ajuda. Aos 15 minutos de controle, o jogo registra o objetivo, período e posição sem interromper a partida. O tempo estimado exclui abertura, pausa e diário.
3. Se a pessoa quiser, deixar jogar até Komarov. Baixar com F8 antes de fechar ou recarregar a aba. A ficha registra disparos e tempo a menos de 16 m do bloqueio enquanto fechado, inclusive retornos. Anotar se a pessoa investigou a toca vazia. Avaliar a perseguição apenas se ela voltou após o primeiro contato.
4. Depois da sessão livre, alternar a ordem de `?capitulo=volta` e `?capitulo=volta-noite`. Pedir para voltar a Collins e perguntar qual referência usou. Anotar a primeira direção escolhida. Não mencionar a antena antes da resposta.

| Pessoa | Explicou o Pulsador e abriu sem ajuda? | Collins de dia / noite | Desvio voluntário | Quis continuar? |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

### Acontecimentos opcionais de Gagarin e Collins

A apresentação dos Saltadores ocorre depois de Komarov, ao encontrar o acampamento nas planícies. Só então ficam disponíveis o SOS, o resgate da criatura, as incursões noturnas e a perseguição. O Saltador da ARCA-7 recolhe uma peça solta, espera pelo jogador entre saltos e acende a luz da toca. A caneca de Anne continua opcional. A criatura ferida é outro indivíduo.

| Acontecimento | O que o jogador percebe | Prévia |
|---|---|---|
| Socorro | Uma baliza automática chama em código SOS. A lâmpada vermelha ajuda a localizar a origem. | `?capitulo=socorro` |
| Resgate | Soltar a pata do Saltador preso nos cabos. Ele salta e a baliza fica verde. | Mesmo local |
| Gruta | Um impacto perto de Armstrong desloca a rocha e expõe ferro. A passagem continua aberta. | `?capitulo=fenda` |
| Flor | No pico oeste de Gagarin, a 12 m de altura, depois do primeiro encontro com os Saltadores. À noite as pétalas se abrem e a luz é vista de longe. O néctar rende gel uma vez. | `?capitulo=noturna` |
| Trabalho | Lucia encontra uma foto da Terra na peneira durante o turno diurno. | `?capitulo=foto` |
| Arquivo | A sonda TIC-3 reproduz uma mensagem familiar curta ao passar perto dela. | `?capitulo=arquivo` |
| Colheita | Anne comemora com a equipe. Música curta, gestos e descanso liberado. | `?capitulo=colheita` |

Não há objetivos, cartões ou marcadores novos. A chuva segue a regra de resgate do Cadó. A foto e a colheita dependem da volta da equipe e da estufa. No teste sem instruções, registrar quais pistas levaram a desvios voluntários, se alguém percebeu que ajudou o Saltador e se a pessoa descobriu como descansar depois de colher.

## 2. Um percurso que dá vontade de explorar

1. Observar intervalos de caminhada sem escolha. Investigar trechos de 20 a 30 segundos sem pista visual, sem semear objetos em intervalos fixos.
   As setas luminosas no solo, com impulso de 5 s, foram removidas em 22/12. Ninguém na história teria pintado aquilo na Lua.
2. Ride pede duas pétalas em qualquer ordem e Q no centro. Tereshkova pede Q durante o salto. Leonov em protótipo. Pulso-salto pela face curta ou subida pela crista sul com recarga de ar. Q lê os anéis no alto. Observar qual caminho o jogador encontra primeiro e se reconhece o cilindro.
3. Shepard e Yaping ganharam silhuetas, cores e sons de chegada distintos. Validar à noite. A **Garganta Surda** tem fissuras vermelhas que batem como coração, costelas de pedra e som abafado; esfria para verde depois do Devorador. Rever em `?capitulo=garganta`. As planícies continuam no cinza natural: uma versão azul com relevos foi testada e recusada pelo autor em 22/12.
   - [ ] Navegação entre ambientes. O mapa (J) pinta Shepard, Yaping e a Garganta com a cor de cada um. Placas de caminho foram recusadas: a Lua está abandonada. Buscar pistas naturais ou deixadas pela história.
   - [x] Corte de escopo (22/12). Escondidos em `src/progression/scope.ts`: quatro restos entre regiões, contratos de caça e colheita e as três mudas distantes. Vale de Vidro e Estrada de Basalto agora têm uma parada cada.
5. **Nívea aberta** com 500 m. Rever em `?capitulo=nivea`.
   - [x] Cânion para saltar, câmara sob o lago, nave-semente e pico do espelho, com três recompensas permanentes. Sopros de gelo lançam o jogador.
   - [ ] Observar se a pessoa sai da colônia sem ser mandada e qual ponto escolhe primeiro.
   - [ ] Medir FPS com F3 na máquina do autor, no Pico do Espelho e no alto da Escada dos Ventos.
6. **Véspera aberta** com 500 m. Rever em `?capitulo=vespera`.
   - [x] Rover do LUNA-1 ao lado do arco, túnel que atravessa a montanha, rio de brasa, escada de mesas e ossada, com três recompensas permanentes.
   - [ ] Observar se a pessoa descobre o rover sozinha e se tenta saltar o rio.
7. **Borda da Lua** abre em duas direções com o rover consertado. Rever em `?capitulo=borda`.
   - [x] Vale de Vidro a nordeste e Estrada de Basalto a sudoeste funcionam antes da árvore. Polos, cavernas e arcos continuam para depois dela.
   - [ ] Observar se o conserto do rover vira convite para sair da rota da história.
4. Encurtar os cartões e acompanhar a atividade atual ao entrar e sair de cavernas, câmaras e colônias. Usar J para mapa e rotas, mantendo M para áudio.

**Critério de saída** — Observar ao menos três desvios espontâneos em cinco sessões. Perguntar qual lugar o jogador reconheceria sem marcador e por quê.

## 3. Collins como lar

- [x] Diferenciar os equipamentos de Cadó, Lucia, Guga, Anne, Henrique e Gabriel.
- [x] Cumprimentos de Cadó, Guga, Lucia e Anne por aproximação, mantendo o descanso sentado. Rever em `?capitulo=refeitorio`.
- [x] Pulso longo e eco curto na antena de Collins. Rever em `?capitulo=farol`.
- [ ] Testar reconhecimento de costas à distância e retomada das tarefas com jogadores.
- [x] Reutilizar sombras com o astronauta parado na base. Chrome, Intel UHD, 1582 × 804, 100 quadros por trecho. Em repouso, 55,3 → 58,3 FPS e 612 → 498 chamadas. Caminhada curta até o habitat, incluindo a parada, 53,7 → 56,9 FPS. Medir uma travessia mais longa antes de concluir sobre o ganho em movimento.
- Dar ao jogador uma decisão de turno entre irrigação e reparos. Mostrar a consequência no cenário e preservar produção mínima durante ausências.
- [x] Três encontros opcionais em Collins. A chave de Cadó (`?capitulo=bancada`), o sinal de Guga (`?capitulo=eco`) e a flor de Anne (`?capitulo=flor`). Cada um deixa uma mudança visível após salvar. Observar se os jogadores percebem os objetos sem uma missão.
- [ ] Testar a troca de turno e o som de descanso à noite.
- [x] Agrupar objetos de cada tripulante e aplicar cor e contorno na mesma passagem. Chrome sem janela, Intel UHD, 1582 × 804, refeitório. Duas rodadas em ordem alternada de 100 quadros após 40 de aquecimento. Médias por rodada em repouso de 49,2–52,9 para 53,5–54,5 FPS (510 → 476 chamadas) e em caminhada de 49–54,9 para 55,2–57,1 FPS (413–416 → 383 chamadas). Na caminhada com a nova versão, p95 de 22,6–22,9 ms. Mesma largada, rumo e quantidade de quadros, com variação na distância percorrida.
- Tornar a defesa noturna legível pelos sons e pelos Saltadores acolhidos. Só prototipar Lume e Fole se iluminação e ar ainda precisarem de novas soluções.

**Critério de saída** — Quem retorna de uma expedição percebe uma mudança, reconhece dois moradores e consegue explicar uma consequência da própria escolha.

## 4. Fim da campanha e pós-jogo

- Testar a continuidade entre a fita de Houston, Yaping, o Coração, a árvore e a ignição do jetpack. Perguntar o que Houston ocultou e a quem a Guardiã respondeu.
- Dar a Henrique um novo trabalho de prospecção. Encerrar as despedidas da Daiana com um gesto visual. Mostrar Véspera e Nívea numa projeção do arco antes da viagem.
- Priorizar o ciclo de receber um chamado, viajar, resolver um problema local, despachar recursos e observar o efeito em Collins. Câmaras, sondas e caça ficam opcionais.
- Revisar transições de animação, sons por material e contraste no escuro. (Silêncio no impacto e voz em transmissões: feitos em 21/12, US-55; falta ouvir e ajustar.)

**Critério de saída** — Sem ajuda, completar uma entrega entre colônias, retornar à Lua e identificar uma razão para viajar de novo.

## 5. Candidato ao alpha

- Medir Gagarin, Collins, Komarov, cavernas, boss, Véspera e Nívea na mesma máquina e resolução. Registrar hardware, navegador, escala interna, FPS, tempo de quadro mediano e percentil 95, picos e chamadas de desenho. Meta de 60 FPS, com orçamento de 16,7 ms por quadro. Comparar com a versão anterior antes de otimizar.
- Testar partida nova, retomada, queda de energia simulada por recarga, mudança de idioma, pausa e retorno de atividades. Conferir arquivos salvos antigos e garantir que as prévias não substituem a partida.
- Bloquear publicação diante de tela preta, perda de progresso ou missão impossível. Separar problemas de leitura e ritmo das sugestões de conteúdo.
- Fazer uma rodada de campanha completa com cinco pessoas novas. Registrar em qual momento quiseram continuar ou parar. Repetir os trechos com problemas antes de ampliar a distribuição.

## Ficha de observação

| Sessão e versão | Hardware e escala | Onde estava aos 15 min | Primeiro desvio espontâneo | Onde precisou de ajuda | Momento que contaria a alguém | Correção e reteste |
|---|---|---|---|---|---|---|
| | | | | | | |

Começar com “Jogue como se estivesse em casa”. Não ensinar o caminho durante o teste. Ao final, perguntar “O que você faria agora?” e “Quando sentiu que estava só seguindo uma seta?”. Os critérios acima são metas propostas, ainda sem resultados humanos.

