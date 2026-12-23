# BACKLOG — quadro de tarefas

Quadro no estilo Trello, mantido no repositório para ficar versionado junto com o código. **Cada cartão está quebrado em histórias de usuário (US) com critérios de aceite em `USER_STORIES.md`.** Claude atualiza este arquivo a cada rodada: move cartões entre colunas e marca o que foi feito. Prioridade de cima para baixo.

Legenda: **P1** = agora · **P2** = em seguida · **P3** = depois · ⏳ em andamento · ✅ feito

## 🔨 Fazendo

- ⏳ **US-03 desempenho:** desenhos −44% (13/12), terreno em blocos e resolução automática. Falta o autor medir de novo.
- ⏳ **US-47 a Lua acorda:** criaturas depois dos objetivos e o Pedrisco. Falta a 2ª espécie nova (Fole, US-11).
- ⏳ **US-52 cânone no jogo:** nomes do LUNA-1 (Daiana, Ricardo, Luci) e a origem de Henrique e Gabriel já estão nas falas (19/12). Chamada de Daiana regravada. Conferir os demais diálogos e as pistas de `LORE.md` §8 em uma partida completa.
- Próximas: **US-46 mapa maior**, **US-11 Fole**, **US-05 construção livre**.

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
15. ~~Suporte a controle~~ (feito em 23/12/2026) · **P1 · Remapear teclas** + 3 saves + tutorial por etapas.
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
24. **P2 · Comida própria de cada mundo e itens raros** (retorno de quem jogou, 22/12; adiado pelo autor para não crescer antes do alpha). Ideia mínima: uma planta por planeta com efeito diferente no café da manhã, e um item raro por planeta guardado no inventário. Só depois de saber se as pessoas entendem o que já existe: água de Nívea vira comida, âmbar de Véspera vira ferro.

## ✅ Feito (recente)

Só as últimas entregas; o resto está no histórico do git e em `DECISIONS.md`.

- ✅ **Vida na colônia (19/12):** os moradores trabalham em postos com ferramenta na mão (solda, chave, binóculo, peneira, regador, pá, prancheta) e descansam à noite (US-53). Saltadores provocados ou de noite revidam: aviso de olhos vermelhos, salto, derrubada e −20 s de ar, sem morte (US-54).
- ✅ **Cânone revisado (19/12):** `LORE.md` reescrito; skill de consistência narrativa em `docs/skills/`.
- ✅ **Estabilização (US-48 a US-51, 19/12):** saves antigos convertidos, testes verdes, corrida de teste só no dev, assets registrados.
- ✅ **Campanha do autor (18–19/12):** Houston, Nári, LUNA-1, Devorador de Ecos, árvore em Collins e pós-jogo.
- ✅ **Playtest 13/12 (US-43 a US-45):** começo com cara de abandono, células de energia, meteoro que abre buraco.
- ✅ **US-01 contador de FPS** e **US-02 `Game.ts` enxuto**.
