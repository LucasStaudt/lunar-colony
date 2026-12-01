# BACKLOG — quadro de tarefas

Quadro no estilo Trello, mantido no repositório para ficar versionado junto com o código. Claude atualiza este arquivo a cada rodada: move cartões entre colunas e marca o que foi feito. Prioridade de cima para baixo. Detalhes do porquê de cada item em `ANALISE_CRITICA.md`.

Legenda: **P1** = agora · **P2** = em seguida · **P3** = depois · ⏳ em andamento · ✅ feito

## 🔨 Fazendo

- (nada agora — próximo cartão: Fole + O₂ da base)

## 📋 A fazer (em ordem)

1. **P2 · Fole + base produz O₂.** O Fole é uma espécie nova (bolsa flutuante e tímida, de dia, captura por confiança com cristal de gelo, GAME_DESIGN §13). Ele enche o traje fora da base, como um tanque portátil, e alimenta a reserva de O₂ da base junto com a estufa. Hoje o habitat recarrega de graça.
2. **P2 · Menu de pausa e opções.** Volume, sensibilidade, inverter câmera, gráficos. Tela de título.
3. **P2 · Suporte a controle (gamepad).**
4. **P2 · Mais de um save.**
5. **P2 · Construção livre** (sem pads fixos) e 4 a 6 construções novas.
6. **P2 · Um resgate que não siga o molde "ache X itens → aperte E → escolte".**
7. **P2 · Lugar marcante para explorar** (tubo de lava ou caverna), com segredos e coleta rara.
8. **P2 · Colônia com necessidades simples** (comida, ar, descanso, humor) e produção em cadeia (regolito → blocos, batata → refeição).
9. **P3 · Ameaça noturna** (criaturas intimidadoras atacam a base). Saltadores ganham as funções **vigia** (avisa o ataque) e **defensor**.
10. **P3 · Demo de 30–45 min** polida para um festival da Steam.
11. **P3 · Página na Steam + trailer** (gancho: queda → Terra quebrada → pulso-salto).
12. **P3 · Multiplayer de 1 a 4 pessoas** (ideia do autor). O jogo é single-player e também coop para até 4. Fica **para o final**, quando o resto estiver pronto. Até lá, os sistemas novos são feitos sem supor "um jogador só" onde isso for barato (estado do mundo separado do jogador, ações passando por funções, sem variáveis globais do jogador), para não ter de reescrever tudo depois.
13. **P3 · Empacotamento desktop** (Electron/Tauri ou outra engine) para a Steam.
14. **P3 · Rover 2.0:** som de motor contínuo, câmera que se alinha atrás do rover sozinha, carregar companheiros e carga no bagageiro, pular com o rover.

## ✅ Feito (recente)

- ✅ Rover da Base Collins (ideia do autor: um carro): os rastros levam até ele, conserta com ferro e sucata, dirige com física lunar (quica e voa), cabine pressurizada.
- ✅ Chuva de meteoros (ideia do autor): aviso no rádio, círculos de impacto, rastros no céu, crateras, empurrão de perto, fragmentos de **ferro**. Primeiro uso do ferro: tanque maior do traje com a Sally (4 ferros, ar de 5 → 8 min). Próximos materiais da Terra (cobre, vidro…) entram com as construções de nível 2.
- ✅ Funções das criaturas (1ª parte): **garimpo** (cava na base e enche um monte de regolito e sucata) e **carga** (vai com você, +1 em cada coleta). E no companheiro troca a função.
- ✅ Ar do traje: dura ~5 min fora da base (menos correndo), recarrega perto da base e da Chawla ligada, avisos em 30% e 10%, alarme, e desmaio com perda de metade dos materiais brutos.
- ✅ Pegadas na direção certa (bico para a frente).
- ✅ Áudio — trilha ambiente gerada por código (clara de dia, menor e escura à noite). **M** alterna: tudo / só efeitos / mudo.
- ✅ Recuo do tiro (ideia do autor): na Lua, o Pulsador também te empurra para trás no chão, não só no ar.
- ✅ Saltadores redesenhados como criaturas de pedra-da-lua com cristais.
- ✅ Christina Koch (antes Valentina) agora manca de verdade.
- ✅ Câmera não gira mais sozinha com o mouse rápido.
- ✅ Caixa no painel solar corrigida também para saves antigos.
- ✅ Batata em 1 min, dormir faz crescer, timers da estufa na tela.
- ✅ Áudio — efeitos sonoros: 22 sons sintetizados no código (sem arquivos de terceiros), som com direção para criaturas, **M** liga/desliga.
- ✅ Clean code do `Game.ts`: de 1.349 para 592 linhas, regras em `src/app/systems/`, colisão e "E" centralizados. Comportamento conferido no navegador antes e depois.
- ✅ M12b — Estufa da Mae (plantar, gel como adubo, colher).
- ✅ Painel solar com caixa em cima; Sally não fica presa andando.
- ✅ Pulsador começa com 1 carga; Sally melhora para 2.
- ✅ Saltadores saem da terra no primeiro encontro.
- ✅ M12a — Sinal do LUNA-3 e resgate da Mae.
- ✅ Publicação no GitHub Pages.
