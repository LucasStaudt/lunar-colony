# Análise crítica — LUNAR COLONY (29/11/2026)

Escrita depois do M12b (estufa), olhando o jogo como alguém que vai decidir se compra. Uma parte é opinião de design e está marcada assim; o resto vem do que existe hoje no código e do que vi testando.

## 1. Onde o jogo está forte

- **Movimento lunar.** Pulo alto, pulso-salto, deslizar na encosta e empurrar coisas com o Pulsador são gostosos e são a identidade do jogo. Quase todo bom momento até aqui sai daí (subir na mesa, no teto da Chawla, na pedra da Mae).
- **Abertura com gancho de trailer.** A queda, o despertar, a Terra destruída no céu e o próprio nome sendo chamado pelo rádio. Isso vende em 20 segundos.
- **Estilo visual coerente.** O toon de pôster dos anos 60 tem cara própria e não parece asset de loja. A Terra, o farol, as etiquetas de criatura e o diário seguem a mesma linguagem.
- **História que puxa pra frente.** Sally → Yuri e Valentina → Mae → estufa. Cada resgate abre a próxima coisa, e as pistas ambientais (pegadas, o bilhete da sucata sumida) são o tipo de detalhe que as pessoas comentam.

## 2. Onde está fraco (do mais grave para o menos)

1. **Não tem som nenhum.** Não existe áudio no projeto. É o maior buraco: sem som, o Pulsador, o pouso, o rádio e a primeira aparição dos Saltadores perdem metade do impacto. Nenhum jogo nesse gênero vende sem trilha e efeitos.
2. **O ciclo de jogo ainda é uma fila de tarefas.** Hoje o loop é "objetivo → ir até o marcador → apertar E". Faltam decisões do jogador: o que construir primeiro, onde, que risco correr. Só existem três construções, todas em pads fixos. Para o "Stardew + Subnautica" do pitch, falta o lado *Stardew* (rotina, economia, escolhas) e falta o medo do *Subnautica* (recursos que acabam, lugares que dão vontade de explorar mesmo sem ordem).
3. **Não há tensão nem consequência.** Não dá para morrer, ficar sem ar ou perder algo de verdade. A noite é só bonita. As criaturas não ameaçam. Sem algum risco, explorar vira passeio. **Opinião de design:** o "ar do traje" (planejado no GDD) é o sistema que mais muda o jogo pelo menor custo. Ele dá sentido à base, à estufa (O₂), ao Fole e a voltar antes da noite.
4. **Os resgates repetem o mesmo molde.** Sally, Yuri e Valentina, e Mae são "ache X itens → aperte E na porta → escolte". Já está no limite do que dá para repetir.
5. **As criaturas são enfeite por enquanto.** Capturar não serve para nada além de ter um bichinho pulando na base; o gel só acelera a estufa. O GDD já define as funções (carregar, vigiar, defender, repor ar). Sem elas, a mecânica não se paga.
6. **O mundo fica vazio entre os marcadores.** As planícies têm crateras e rochas, mas pouco motivo para sair da linha reta: não há segredos, cavernas, vistas, nem coleta rara.
7. **Faltam o básico de um produto.** Menu de pausa e de opções (volume, sensibilidade, inverter câmera, gráficos), mais de um save, suporte a controle e uma tela de título de verdade.
8. **Dívida técnica.** `Game.ts` passou de 1.300 linhas e virou o lugar onde tudo se liga. Funciona e tem 71 testes, mas cada sistema novo custa mais. Vale separar a orquestração (missões, colônia, mundo) antes de crescer mais.

## 3. O que um jogo desse tipo precisa para vender

- **Uma promessa que caiba numa frase e num GIF.** Proposta: *"Sobreviva na Lua depois do fim da Terra: pule, resgate, cultive e acolha criaturas estranhas."* O GIF ideal é o pulso-salto até o topo da mesa com a Terra quebrada atrás.
- **Uma página na Steam cedo**, com trailer da abertura e 5 a 8 GIFs, para começar a juntar listas de desejos. No mercado de PC, a lista de desejos é o que decide a visibilidade no lançamento.
- **Uma demo de 30 a 45 minutos** (Sally até a oficina, ou até a primeira criatura) para um festival da Steam. O jogo já tem quase esse conteúdo; falta polimento.
- **Coop.** No gênero (Astroneer, Palworld, Lethal Company), jogar com amigos é o que faz as pessoas recomendarem. O roadmap já prevê isso; vale desenhar os próximos sistemas pensando em 2 a 4 jogadores, mesmo que o coop venha depois.
- **Profundidade de colônia.** Moradores com necessidades simples (comida, ar, descanso, humor), produção em cadeia (regolito → blocos, batata → refeição) e uma base que cresce de forma visível.
- **Preço e escopo realistas para um time pequeno.** **Opinião de design:** acesso antecipado na faixa de 15 a 20 dólares, com 6 a 10 horas de conteúdo, é um alvo mais seguro do que tentar um jogo "completo".

## 4. Prioridades sugeridas (próximas etapas)

| # | Etapa | Por quê |
|---|---|---|
| 1 | **Áudio:** efeitos (passos, Pulsador, pouso, rádio, criaturas) e trilha ambiente | Maior ganho de qualidade percebida por hora de trabalho |
| 2 | **Ar do traje + O₂ da base** (estufa e Fole produzem) | Dá tensão, dá motivo para voltar e liga os sistemas |
| 3 | **Funções das criaturas** (carregador, vigia, Fole) | Faz capturar valer a pena |
| 4 | **Menu de pausa/opções, controle, tela de título** | O mínimo para mostrar a estranhos |
| 5 | **Construção livre** (sem pads fixos) e 4 a 6 construções novas | Escolhas e base que cresce |
| 6 | **Um lugar marcante para explorar** (um tubo de lava ou uma caverna) | Sustenta o "Subnautica" do pitch e dá conteúdo para GIF |
| 7 | **Demo + página Steam** | Começar a juntar listas de desejos |
| 8 | **Refatoração do `Game.ts`** em módulos de missão e colônia | Manter a velocidade |

## 5. Riscos

- **Escopo:** juntar colônia, exploração, criaturas e coop é muito para uma pessoa só. É preciso cortar sem dó o que não reforça o movimento e o resgate.
- **Comparações:** "Palworld na Lua" atrai atenção, mas também comparações (e cuidado jurídico, já tratado com a captura sem bola). A diferença tem que ser o movimento lunar e a história.
- **Navegador × Steam:** o protótipo web é ótimo para testar com amigos, mas a versão comercial vai precisar de empacotamento (Electron/Tauri ou uma engine) e de desempenho estável em máquinas fracas.
