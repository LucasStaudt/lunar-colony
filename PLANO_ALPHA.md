# Moonhold | Plano para o alpha

**Pergunta central** — O que alguém decide fazer por curiosidade quando nenhuma missão aponta o caminho?

Concentrar a produção em Gagarin, Collins e na jornada até a árvore. Manter as atividades existentes. Até o primeiro teste externo, adiar novos planetas, bosses, construção livre e migração de motor. Preservar o jetpack como prêmio da campanha.

## 1. Da queda ao Passo Komarov · Em andamento

- [x] Chamar Anne pelo relé. Dois toques curtos e um longo antes da resposta de Cado. Dicas curtas de Shift, Q e C nos trajetos.
- [x] Saltador da ARCA-7. Seguir a peça até a caneca de Anne é opcional. Revisão em `?capitulo=toca`.
- [x] Reserva de ar na encosta fraturada. Sem portais nem colisores dos arcos antes da restauração da árvore após o Devorador.
- [x] Pausa no resgate, primeira chuva após abrir a cápsula e retorno musical a Collins. Cado entrega 6 sucatas e 3 regolitos da cápsula para a oficina.
- [x] Três lampejos na direção do acampamento ao abrir Komarov.
- [ ] Em cinco sessões sem instruções, observar quem procurou Anne, seguiu o Saltador, descobriu o pulso-salto e quis continuar depois de 15 minutos. Registrar o tempo no rochedo e as dúvidas sobre os comandos.

- [x] Esclarecer o tempo de preparação, a evacuação de Collins, o segredo de Houston e o resgate de Iri. Identificar os destinos dos arcos.
- [x] Transformar os três cliques em uma escolha de apoio, reposicionamento da mira e liberação da rocha central. Conservar o progresso ao salvar.
- [x] Estender as pegadas de Guga e Lucia para dentro da cratera. Repetir o código sonoro de Anne no encerramento.
- [x] Encenar o resgate de Cado em até cinco segundos. E pula a cena. Atalho de revisão `?capitulo=cado`.
- [x] Redesenhar a antena de Collins, as cristas de Gagarin e a superfície com camadas minerais e pequenas marcas de impacto.
- [ ] Verificar a orientação de dia e à noite com jogadores novos e revisar a visibilidade da antena.
- [x] Rota opcional a oeste da ARCA-7. Três saltos até a reserva de ar (+20 s permanentes). Atalho de revisão `?capitulo=reserva`.
- [x] Reforçar as rupturas da ARCA-7 e a escotilha e janela danificada da LUNA-3.
- [x] Registrar tempos de quadro e resolução antes de acrescentar mais geometria.

Chrome sem janela, Intel UHD Graphics, 1582 × 804, capítulo refeitório. Duas passagens de 100 quadros por cena após 40 de aquecimento. Faixas de FPS médio e p95 do tempo de quadro na versão nova.

| Cena | FPS antes | FPS depois | p95 depois | Chamadas antes → depois |
| --- | --- | --- | --- | --- |
| Collins | 54,2–58,4 | 49,4–55,5 | 22,7–26 ms | 632 → 612 |
| ARCA-7 | 58,9–67,3 | 59–63,3 | 21,7–21,9 ms | 391–392 → 385 |
| Cápsula | 68,7–73,5 | 65,7–71,6 | 19,8–22,9 ms | 195–196 → 195 |

A 60% (949 × 482), capítulo oficina, uma passagem de 72 quadros. Collins 101,2 FPS, ARCA-7 117,8 e cápsula 130,4. A equipe muda entre capítulos. Repetir em movimento e com a base cheia antes de decidir a escala padrão.

**Critério de saída** — Em cinco sessões sem ajuda, pelo menos quatro pessoas explicam o que o Pulsador faz e abrem Komarov sem instrução externa. Registrar onde estavam aos 15 minutos, mesmo que ainda não tenham chegado à passagem.

## 2. Um percurso que dá vontade de explorar

1. Observar intervalos de caminhada sem escolha. Investigar trechos de 20 a 30 segundos sem pista visual, sem semear objetos em intervalos fixos.
2. Prototipar em Leonov um símbolo elevado acessível por impulso ou por uma rota mais longa com ar. Q confirma a leitura depois da travessia.
3. Diferenciar as planícies azuladas, as raízes verdes de Shepard, os cristais violetas de Yaping e as fissuras vermelhas da Garganta Surda. Usar silhueta, luz e som junto com a cor.
4. Encurtar os cartões e acompanhar a atividade atual ao entrar e sair de cavernas, câmaras e colônias. Usar J para mapa e rotas, mantendo M para áudio.

**Critério de saída** — Observar ao menos três desvios espontâneos em cinco sessões. Perguntar qual lugar o jogador reconheceria sem marcador e por quê.

## 3. Collins como lar

- [x] Diferenciar os equipamentos de Cado, Lucia, Guga, Anne, Henrique e Gabriel.
- [x] Cumprimentos de Cado, Guga, Lucia e Anne por aproximação, mantendo o descanso sentado. Rever em `?capitulo=refeitorio`.
- [x] Pulso longo e eco curto na antena de Collins. Rever em `?capitulo=farol`.
- [ ] Testar reconhecimento de costas à distância e retomada das tarefas com jogadores.
- [x] Reutilizar sombras com o astronauta parado na base. Chrome, Intel UHD, 1582 × 804, 100 quadros por trecho. Em repouso, 55,3 → 58,3 FPS e 612 → 498 chamadas. Caminhada curta até o habitat, incluindo a parada, 53,7 → 56,9 FPS. Medir uma travessia mais longa antes de concluir sobre o ganho em movimento.
- Dar ao jogador uma decisão de turno entre irrigação e reparos. Mostrar a consequência no cenário e preservar produção mínima durante ausências.
- [x] Três encontros opcionais em Collins. A chave de Cado (`?capitulo=bancada`), o sinal de Guga (`?capitulo=eco`) e a flor de Anne (`?capitulo=flor`). Cada um deixa uma mudança visível após salvar. Observar se os jogadores percebem os objetos sem uma missão.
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

