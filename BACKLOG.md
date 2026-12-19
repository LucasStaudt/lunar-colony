# BACKLOG — quadro de tarefas

Quadro no estilo Trello, mantido no repositório para ficar versionado junto com o código. **Cada cartão está quebrado em histórias de usuário (US) com critérios de aceite em `USER_STORIES.md`.** Claude atualiza este arquivo a cada rodada: move cartões entre colunas e marca o que foi feito. Prioridade de cima para baixo. Detalhes do porquê de cada item em `ANALISE_CRITICA.md` (v2, 30/11/2026), seção 9 = calendário até a demo.

Legenda: **P1** = agora · **P2** = em seguida · **P3** = depois · ⏳ em andamento · ✅ feito

## 🔨 Fazendo

- ⏳ **US-03 desempenho:** desenhos −44% (13/12); depois da 1ª medição do autor (46 FPS), terreno em blocos (−44% de triângulos) e resolução automática. Falta medir de novo.
- ✅ **Playtest 13/12 (US-43 a US-45):** começo ao lado do LUNA-3 com mais destroços, células de energia corrigidas e redesenhadas, meteoro que abre buraco de verdade e fragmento novo.
- ⏳ **US-47 a Lua acorda (17/12):** cada objetivo concluído pode trazer criaturas; espécie nova **Pedrisco** (redesenhado pelo autor como geodo). Falta a 2ª espécie (Fole, US-11).
- ✅ **Campanha do autor (18–19/12):** Houston, Nári, LUNA-1, Devorador de Ecos, árvore em Collins e pós-jogo. Ver `LORE.md`.
- ✅ **Estabilização (US-48 a US-51, 19/12):** saves antigos convertidos, testes verdes (162), corrida de teste só no dev, assets registrados.
- 📝 **Cânone revisado (19/12):** `LORE.md` reescrito (tempestade eletrostática, Houston sabia, sementes de Orla, três do LUNA-1). Falta levar ao jogo: **US-52**.
- Próximas: **US-52 cânone no jogo**, **US-46 mapa maior**, **US-11 Fole**, **US-05 construção livre**.

## 📋 A fazer (em ordem)

**Sem data fixa de lançamento** (decisão do autor, 19/12/2026). O Steam Next Fest de jun/2027 deixou de ser meta; as fases abaixo seguem em ordem, sem prazo.

### Fase 1 — agora
4. ✅ **Estabilizar a campanha nova** (US-48 a US-51, feito em 19/12).
5. **P1 · Orçamento de desempenho** (US-03) e sombras (US-04, falta print do autor). Medir também na luta do Devorador e no pouso do LUNA-1, que são as cenas novas mais pesadas.

### Fase 2
6. **P1 · Construção livre** (sem pads fixos) + 4 módulos novos (dormitório, reciclador de O₂, depósito, holofote).
7. **P1 · Fole + O₂ da base.** Espécie nova (bolsa flutuante tímida, captura por confiança com cristal de gelo). Enche o traje fora da base e alimenta a reserva de O₂ da base com a estufa.
8. **P2 · Personalização do traje** (cores, adesivos).
9. **P1 · 1º playtest externo** (5–10 pessoas, observar sem ajudar).

### Fase 3
10. **P1 · Ameaça noturna simples** (bando que tenta roubar sucata da base) + Saltadores **vigia** e **defensor**.
11. **P2 · Lumes** (enxame de luz, ilumina o perímetro).
12. **P2 · Tubo de lava** (caverna com segredo e coleta rara) + 5–8 pequenas histórias espalhadas + bússola/mapa.
13. **P2 · Um resgate que não siga o molde** "ache itens → E → escolte".

### Fase 4
14. **P1 · Build desktop** (Electron/Tauri) com save em arquivo + Steamworks (conquistas, nuvem).
15. **P1 · Suporte a controle** + remapear teclas + 3 saves + tutorial por etapas.
16. **P1 · Página da Steam no ar** (GIFs do pulso-salto e do rover) + trailer.

### Fase 5 — demo
17. **P1 · Recorte da demo** (30–45 min) + 2º playtest; festival da Steam quando a demo estiver pronta (sem data).
18. **P2 · Compositor** para 2–3 faixas (tema, exploração, noite), com cessão de direitos.
19. **P2 · Localização** (es, de, fr, zh).
20. **P2 · Rover 2.0:** som de motor contínuo, câmera alinhada automaticamente, bagageiro, pulo.

### Depois da demo
21. **P1 · Estudo de multiplayer** (1–2 semanas): 2 jogadores na mesma cratera para medir o custo real. Até lá: sistemas novos sem supor "um jogador só" quando for barato.
22. **P3 · Multiplayer de 1 a 4 pessoas** (ideia do autor; implementação no final).
23. **P3 · Chuva de meteoros nível 2:** cobre, vidro e outros materiais da Terra para construções de nível 2.

## ✅ Feito (recente)

- ✅ **US-01 Contador de FPS** (F3 ou Opções) e **US-02 `Game.ts` enxuto** (726 → 478 linhas; cenário, save, interação, opções e entrada em arquivos próprios). Lista de US em `USER_STORIES.md`.
- ✅ **Fila de avisos:** no máximo 3 fitas, logo abaixo do cartão Carga; perigo passa na frente; repetidos viram "×2"; cartões grandes um de cada vez, com 4 s mínimos antes de trocar.
- ✅ **Nome: Moonhold** + logo (lua com uma cúpula laranja no lugar do segundo O; também é o ícone da aba). Falta: busca de marca registrada (INPI/USPTO) antes da página da Steam, e renomear o repositório quando quiser (muda o endereço do Pages).
- ✅ **Tela de título, pausa de verdade e opções:** Esc congela o mundo e salva; opções de volume (geral/efeitos/música), sensibilidade, inverter câmera e gráficos (Alta/Média/Baixa), salvas no navegador.
- ✅ **Refeitório:** a Anne pede depois da 1ª colheita; despensa (1 batata = 1 refeição); café da manhã a cada amanhecer; quem come traz ajuda do dia, quem fica com fome não traz nada (sem morte). Atalho `?capitulo=refeitorio`.
- ✅ Playtest (01/12, 2ª rodada): rover bate em pessoas, caixas, criaturas e mesas de pedra; marcador de objetivo em amarelo-farol, maior e pulsando; o deslizamento do Passo Komarov fecha de parede a parede (não dá para passar antes de empurrar).
- ✅ Playtest (01/12): pulo duplo/triplo em cima de estruturas; A/D do rover invertidos; rover deixa rastro; **marcador de objetivo na tela**, **marcador de volta para o ar**, medidor com minutos restantes e **cartões de Dica** (marcador e ar).
- ✅ O tiro é só no clique do mouse (o F saiu, pedido do autor).
- ✅ Análise crítica v2 (`ANALISE_CRITICA.md`): estado atual, mercado, o que faria comprar, plano até a demo.
- ✅ Rover da Base Collins (ideia do autor: um carro): os rastros levam até ele, conserta com ferro e sucata, dirige com física lunar (quica e voa), cabine pressurizada.
- ✅ Chuva de meteoros (ideia do autor): aviso no rádio, círculos de impacto, rastros no céu, crateras, empurrão de perto, fragmentos de **ferro**. Primeiro uso do ferro: tanque maior do traje com o Cado (4 ferros, ar de 5 → 8 min). Próximos materiais da Terra (cobre, vidro…) entram com as construções de nível 2.
- ✅ Funções das criaturas (1ª parte): **garimpo** (cava na base e enche um monte de regolito e sucata) e **carga** (vai com você, +1 em cada coleta). E no companheiro troca a função.
- ✅ Ar do traje: dura ~5 min fora da base (menos correndo), recarrega perto da base e da Chawla ligada, avisos em 30% e 10%, alarme, e desmaio com perda de metade dos materiais brutos.
- ✅ Pegadas na direção certa (bico para a frente).
- ✅ Áudio — trilha ambiente gerada por código (clara de dia, menor e escura à noite). **M** alterna: tudo / só efeitos / mudo.
- ✅ Recuo do tiro (ideia do autor): na Lua, o Pulsador também te empurra para trás no chão, não só no ar.
- ✅ Saltadores redesenhados como criaturas de pedra-da-lua com cristais.
- ✅ Batata em 1 min, dormir faz crescer, timers da estufa na tela.
- ✅ Áudio — efeitos sonoros: 22 sons sintetizados no código (sem arquivos de terceiros), som com direção para criaturas, **M** liga/desliga.
- ✅ Clean code do `Game.ts`: de 1.349 para 592 linhas, regras em `src/app/systems/`, colisão e "E" centralizados. Comportamento conferido no navegador antes e depois.
- ✅ M12b — Estufa da Anne (plantar, gel como adubo, colher).
- ✅ Painel solar com caixa em cima; Cado não fica preso andando.
- ✅ Pulsador começa com 1 carga; Cado melhora para 2.
- ✅ Saltadores saem da terra no primeiro encontro.
- ✅ M12a — Sinal do LUNA-3 e resgate da Anne.
- ✅ Publicação no GitHub Pages.
