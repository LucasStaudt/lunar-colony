# ROADMAP — PROTÓTIPO MOONHOLD

## Regra geral

Cada milestone deve resultar em algo executável e testável. Não avançar criando cinco sistemas pela metade. A cada etapa, executar build, abrir no navegador e testar manualmente.

## Marcos concluídos (0–12) ✅

Resumo do que já existe. Os detalhes de cada marco estão no histórico do git e as decisões em `DECISIONS.md`; as regras atuais estão em `GAME_DESIGN.md`.

| Marco | O que entregou |
|---|---|
| M0 | Fundação: Vite + TypeScript + Three.js, cena, loop de passo fixo, build. |
| M1 | Astronauta em terceira pessoa com movimento e pulo em baixa gravidade, câmera, poeira e pegadas. |
| M2 | Primeiro trecho explorável: cratera Gagarin, Base Collins e a ARCA-7 caída. |
| M3 | Interação (**E**), coleta de sucata e regolito, inventário. |
| M4 | Construção em pads: Torre Lovell e o primeiro objetivo. |
| M5 | Contêiner da ARCA-7, o **Pulsador** (empurrão e pulso-salto) e a pista do sobrevivente. |
| M6 | Scanner (**Q**), diário de campo (**J**), relatório de expedição, deslizar (**C**) e achados opcionais. |
| M7 | Resgate do Cado, oficina e Pulsador melhorado. |
| M8 | Save/load versionado e estável. |
| M9 | Abertura (hoje em Houston) e a Terra atingida no céu. |
| M10 | Dia e noite, Passo Komarov, planícies, Saltadores (atordoar, capturar, companheiros). |
| M11 | Trilha, estação Chawla e o resgate de Guga e Lucia. |
| M12 | Sinal do LUNA-3 e a Anne; estufa, refeitório, ar do traje, meteoros, rover, som e trilha. |

**Playtest com outras pessoas continua recomendado** (US-15) antes de investir pesado na demo.

<details><summary>Roteiro de playtest (5+ pessoas que não escreveram o código)</summary>

Observar sem orientar: tempo para entender os controles; se pulam/usam o Pulsador por diversão; se usam o scanner por curiosidade; se o resgate emociona; onde ficam confusos ou entediados.

Perguntas: parte mais divertida? quando perdeu interesse? o que quer descobrir em seguida? o resgate pareceu importante? mostraria algum momento a um amigo?

</details>

## Milestones 13–17 — A campanha do autor (18–19/12/2026) ✅

Feitas pelo autor. Enredo completo em `LORE.md`; decisões e riscos em `DECISIONS.md`.

- **M13 · Os símbolos:** nova abertura em Houston; ecos com Q até Leonov, Ride e Tereshkova; a resposta e o quarto pulso.
- **M14 · Shepard e o subsolo:** sinos, a semente, o jardim que respira (pontos de O₂), Henrique e Gabriel no poço 07, primeiro contato com a Guardiã.
- **M15 · LUNA-1:** caixa-preta do LUNA-2, rastreio orbital, cápsula de suprimentos, porto dobrável com energia e pouso; três tripulantes (Daiana, Ricardo e Luci, desde 19/12) com turnos.
- **M16 · Orla:** prismas de Yaping, conversa com a Guardiã, **Devorador de Ecos** em três fases, o Coração e a árvore de Collins. **Créditos: fim da campanha.**
- **M17 · Pós-jogo:** mudas em Glenn, Lovell e Mukai; Asa de Vidro e Espinhal nos arcos; polos e Iri; horizonte (o mapa dá a volta).

**Estabilização ✅ (19/12):** migração de saves com chaves renomeadas, testes verdes, corrida de teste só no dev e assets registrados.

**Vida na colônia ✅ (19/12):** moradores com postos e ferramentas (soldar, ajustar a antena, peneirar, regar) em vez de gestos no vazio; Saltadores que revidam (salto com aviso, derrubam e furam o traje, sem morte). Detalhes em `DECISIONS.md`.

## Agora: fases até a demo

A ordem do trabalho está em `BACKLOG.md` (fases 1 a 5) e os critérios de pronto em `USER_STORIES.md`.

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
