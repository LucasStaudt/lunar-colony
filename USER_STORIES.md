# USER STORIES — o que falta fazer no Moonhold

Tudo o que falta até a demo e o lançamento (**sem data fixa** desde 19/12/2026: o Steam Next Fest de jun/2027 deixou de ser meta), e o que vem depois, quebrado em histórias de usuário (US). Cada US é uma entrega pequena e testável: dá para jogar e conferir quando estiver pronta.

- **Formato:** *Como [quem], quero [o quê], para [por quê].* Depois, os critérios de aceite: o que precisa ser verdade para a US contar como feita.
- **Prioridade:** **P1** agora · **P2** em seguida · **P3** depois.
- **Tamanho:** **P** = uma rodada · **M** = 2–3 rodadas · **G** = uma semana ou mais.
- **Status:** ⬜ a fazer · ⏳ fazendo · ✅ feito.
- **Ligação com o quadro:** o `BACKLOG.md` continua sendo o quadro, agora por fase (os meses ao lado dos épicos são só o plano antigo). Este arquivo detalha cada cartão em US. Os números entre colchetes, como [cartão 6], são os do BACKLOG.
- **Quem faz:** marcadas com 👤 são do autor (decisões, contas, pessoas). As demais, Claude implementa.

Última atualização: 19/12/2026.

---

## Épico A — Base técnica [cartão 5] · dezembro/2026 (plano antigo, sem data)

### US-01 · Contador de FPS ✅
*Como desenvolvedor, quero ver FPS, tempo de quadro e quantidade de desenhos na tela, para medir o desempenho antes e depois de cada mudança.*
- **F3** liga e desliga um painel discreto no canto: FPS (média de 1 s), ms por quadro (média e pior caso) e draw calls e triângulos do último quadro.
- Opção **"Mostrar FPS"** em Opções → Gráficos, salva no navegador.
- Com o painel desligado, o custo é zero.
- P1 · P

### US-02 · `Game.ts` enxuto ✅
*Como desenvolvedor, quero o `Game.ts` só montando as peças, para achar e mudar cada sistema sem medo.*
- `Game.ts` com **menos de 500 linhas** (estava com 726).
- Save, interação e montagem do cenário em arquivos próprios.
- Comportamento idêntico: `npm test` passa e o roteiro de regressão no navegador dá o mesmo resultado.
- P1 · M

### US-03 · Orçamento de desempenho ⏳
*Como jogador com notebook comum, quero o jogo liso, para a física em baixa gravidade ser gostosa e não travada.*
- Medir com a US-01 em 3 cenas: base à noite, planícies de rover e chuva de meteoros.
- Meta: **60 FPS em Alta** num notebook com gráfico integrado de 2020 para cá; **≥ 45 em Baixa** num mais fraco.
- Primeira leitura (navegador de teste, sem placa de vídeo): **~690 desenhos e ~294 mil triângulos por quadro** na base. Cada peça pequena (botão, faixa, bloco de pneu) era um desenho separado, repetido no passe de sombra.
- **Feito (13/12):** as peças paradas de cada modelo agora são juntadas num desenho só por articulação (astronautas, Saltadores, rover, nós de coleta, base, nave, sítio da ARCA-7, LUNA-3). Na base: **695 → 389 desenhos** (−44%); perto do rover: **521 → 287** (−45%). O visual ficou igual, conferido lado a lado.
- **1ª medição do autor (13/12, Alta):** 46 FPS no início (pior quadro 28 ms, 192 desenhos, 268 mil triângulos) e 43 FPS um minuto depois. Abaixo da meta. Os desenhos já não são o problema; **o terreno era 231 mil dos 268 mil triângulos** e era desenhado inteiro, mesmo fora da tela.
- **Feito (13/12, 2ª parte):**
  - Terreno em **64 blocos**: só os que estão na tela são desenhados, e os morros de fora da área jogável usam metade dos vértices. No início do jogo: **268 mil → 149 mil triângulos** (−44%), com ~60 desenhos a mais (o mesmo material, baratos).
  - **Resolução automática** (ligada por padrão; Opções → Gráficos): se a média passar de 18,5 ms por quadro, o jogo desenha 10% menos pixels (até 60%); com folga, volta aos poucos. O painel do F3 mostra "resolução 80%" quando estiver abaixo de 100%.
- **Falta (👤):** medir de novo com F3 nas 3 cenas (base à noite, rover nas planícies, chuva de meteoros) e dizer se a resolução automática ficou visível. Se ainda faltar, os próximos passos são: juntar as construções e as estrelas do céu, e baixar o MSAA na Média.
- Registrar os números no DECISIONS e corrigir o pior gargalo encontrado.
- P1 · M

### US-04 · Sombras sem defeito 👤+⬜
*Como jogador, quero sombras limpas nas paredes, para o visual de pôster não parecer quebrado.*
- O autor manda um print de perto, com a hora do dia no jogo, onde ainda aparecer degrau ou listra.
- Sem degraus visíveis nas paredes do refeitório e do habitat ao entardecer.
- P2 · P

---

## Épico B — Construção livre [cartão 6] · janeiro/2027 (plano antigo, sem data)

### US-05 · Construir em qualquer lugar ⬜
*Como colono, quero escolher onde cada módulo vai, para montar a base do meu jeito.*
- Um fantasma do módulo segue o olhar: **verde** onde cabe (chão plano o bastante, sem colidir), **vermelho** onde não cabe.
- **R** gira o módulo e **E** confirma.
- Saves antigos com pads fixos continuam abrindo, com os prédios no mesmo lugar.
- P1 · G

### US-06 · Mover e desmontar ⬜
*Como colono, quero mudar um módulo de lugar ou desmontá-lo, para corrigir erros sem recomeçar.*
- **Segurar E** num módulo pronto abre: mover / desmontar.
- Desmontar devolve metade do material.
- Módulos com função de história (relé, oficina) não podem ser desmontados.
- P2 · M

### US-07 · Dormitório ⬜
*Como colono, quero um dormitório, para que mais sobreviventes possam morar na base.*
- Cada dormitório abriga 2 moradores; sem vaga, um novo resgatado espera "acampado" (aviso no rádio).
- Moradores vão dormir nele à noite (visível pela janela acesa).
- P1 · M

### US-08 · Reciclador de O₂ ⬜
*Como colono, quero um reciclador de oxigênio, para a base ter ar de sobra e recarregar o traje mais rápido.*
- Ligado à reserva de O₂ da base (US-12).
- Perto dele, o traje recarrega 2× mais rápido.
- P1 · M

### US-09 · Depósito ⬜
*Como colono, quero um depósito, para guardar material além do que cabe na carga.*
- **E** guarda tudo o que é material bruto; construir puxa automaticamente do depósito.
- Mostra o que tem dentro numa etiqueta, como a despensa.
- P2 · M

### US-10 · Holofote ⬜
*Como colono, quero um holofote, para enxergar e trabalhar na base à noite.*
- Ilumina um raio de ~15 m, com sombra.
- Liga sozinho ao anoitecer.
- P2 · P

---

## Épico C — Fole e O₂ da base [cartão 7] · janeiro/2027 (plano antigo, sem data)

### US-11 · Espécie Fole ⬜
*Como explorador, quero encontrar uma criatura nova e tímida, para a Lua parecer viva além dos Saltadores.*
- Bolsa flutuante que foge se você correr na direção dela.
- Confiança: parado perto com um **cristal de gelo** na mão, ela se aproxima; três visitas tornam o Fole companheiro.
- Visual de pedra-da-lua translúcida, coerente com os Saltadores.
- P1 · M

### US-12 · Reserva de O₂ da base ⬜
*Como colono, quero que a base tenha uma reserva de oxigênio, para que a estufa e o reciclador tenham um papel real.*
- Medidor de O₂ da base no HUD quando você está nela.
- A estufa produz O₂; moradores consomem.
- Reserva vazia = recarga do traje fica lenta (nunca morte).
- P1 · M

### US-13 · Fole enche o traje ⬜
*Como explorador, quero que o Fole companheiro encha meu traje fora da base, para ir mais longe.*
- **E** no Fole recarrega 40% do traje, uma vez a cada 3 min.
- Ele "murcha" e precisa voltar à base para encher.
- P1 · P

---

## Épico D — Traje [cartão 8] · janeiro/2027 (plano antigo, sem data)

### US-14 · Personalizar o traje ⬜
*Como jogador, quero escolher cores e adesivos do traje, para meu astronauta ser meu.*
- Armário no habitat: 6 cores de detalhe, 3 cores de capacete, 8 adesivos desenhados no código.
- Salvo no save; aparece também no astronauta sentado do rover.
- P2 · M

---

## Épico E — Playtests [cartões 9 e 17]

### US-15 · Roteiro do 1º playtest externo 👤
*Como autor, quero um roteiro e um formulário, para observar 5–10 pessoas jogando sem ajudar.*
- Documento `PLAYTEST.md` com o que observar, perguntas depois do jogo e onde anotar.
- Formulário de 8 perguntas (o que confundiu, quando parou, o que lembrou).
- P1 · P

### US-16 · Registro do que acontece na partida ⬜
*Como autor, quero que o jogo registre onde as pessoas travam, para não depender só da memória de quem observou.*
- Sem enviar nada para a internet: um botão em Opções exporta um arquivo `.json` com o tempo em cada objetivo, as mortes (desmaios) e as posições.
- O testador envia o arquivo se quiser.
- P2 · M

### US-17 · 2º playtest com a demo 👤
*Como autor, quero testar o recorte da demo com gente nova, para corrigir o começo antes de mostrar o jogo ao público.*
- Depois da US-31. Mesma rotina da US-15; comparar os tempos com o 1º.
- P1 · P

---

## Épico F — Noite e defesa [cartões 10 e 11] · fevereiro/2027 (plano antigo, sem data)

### US-18 · Bando noturno ⬜
*Como colono, quero que algo aconteça à noite, para ter um motivo de preparar a base.*
- De vez em quando um bando de criaturas tenta levar sucata do monte da base.
- Aviso no rádio e no som; o Pulsador espanta.
- Perda limitada a 30% da sucata do monte. Sem morte.
- P1 · M

### US-19 · Saltador vigia ⬜
*Como colono, quero um Saltador que vigie a base, para ser avisado antes do bando chegar.*
- Nova função no **E** do companheiro: vigia.
- Uiva 20 s antes do bando; o marcador aponta de onde vem.
- P1 · P

### US-20 · Saltador defensor ⬜
*Como colono, quero um Saltador que defenda a base, para não ficar sozinho contra o bando.*
- Nova função: defensor. Empurra criaturas do bando para longe do monte.
- P1 · P

### US-21 · Lumes ⬜
*Como colono, quero um enxame de luz, para iluminar o perímetro de um jeito vivo.*
- Enxame que se junta perto de cristais à noite; com cristal de gelo, segue você e fica no perímetro.
- P2 · M

---

## Épico G — Exploração e história [cartões 12 e 13] · fevereiro/2027 (plano antigo, sem data)

### US-22 · Tubo de lava ⬜
*Como explorador, quero uma caverna, para descobrir um lugar escondido com material raro.*
- Entrada nas planícies; interior escuro (precisa de holofote de mão ou Lumes).
- Um segredo de história no fundo e coleta rara (cristal grande).
- P2 · G

### US-23 · Pequenas histórias espalhadas ⬜
*Como explorador, quero achar 5–8 achados com história, para o mundo ter memória.*
- Cada achado vira página no diário (J).
- Pelo menos 2 deles levam a algo útil (um mapa, uma peça).
- P2 · M

### US-24 · Mapa no diário ⬜
*Como explorador, quero um mapa dos lugares que já vi, para me orientar nas planícies.*
- Página de mapa no diário com base, Chawla, LUNA-3, passo, crateras e achados descobertos.
- Mostra onde você e o rover estão.
- P2 · M

### US-25 · Resgate diferente ⬜
*Como jogador, quero um resgate que não siga o molde "ache itens → E → escolte", para a história surpreender.*
- Exemplo: o sobrevivente está preso numa cratera e precisa do rover e do Pulsador para sair.
- P2 · M

---

## Épico H — Plataforma [cartões 14, 15 e 16] · março/2027 (plano antigo, sem data)

### US-26 · Versão para desktop ⬜
*Como jogador de Steam, quero instalar o jogo no computador, para jogar sem navegador.*
- Build Windows (Electron ou Tauri), com o save num arquivo na pasta do usuário.
- Ícone, nome Moonhold e tela cheia.
- P1 · G

### US-27 · Steamworks 👤+⬜
*Como jogador de Steam, quero conquistas e save na nuvem, para o jogo se comportar como os outros da minha biblioteca.*
- Conta de desenvolvedor Steam e app ID (autor).
- 10–15 conquistas (ex.: primeiro pulo triplo, primeira colheita, rover consertado).
- Save na nuvem da Steam.
- P1 · M

### US-28 · Controle (gamepad) ⬜
*Como jogador, quero jogar com controle, para jogar no sofá ou no Steam Deck.*
- Andar, câmera, pulo, Pulsador, E, diário e menu no controle.
- Ícones do HUD mudam para os botões do controle quando ele é usado.
- P1 · M

### US-29 · Remapear teclas ⬜
*Como jogador, quero trocar as teclas, para jogar do jeito que estou acostumado.*
- Opções → Controles lista as ações; clicar e apertar a tecla nova. Salvo.
- P1 · P

### US-30 · Três espaços de save ⬜
*Como jogador, quero 3 saves separados, para começar de novo sem perder o jogo atual.*
- Tela de título com 3 espaços (nome, dia, objetivo atual).
- O save atual vira o espaço 1.
- P1 · M

### US-31 · Tutorial por etapas ⬜
*Como jogador novo, quero aprender os controles aos poucos, para não receber tudo de uma vez.*
- Dicas aparecem quando a ação é necessária pela primeira vez: andar, pular, pulo duplo, Pulsador, E, diário.
- Dá para desligar em Opções.
- P1 · M

### US-32 · Página da Steam e trailer 👤+⬜
*Como autor, quero a página da Steam no ar, para juntar lista de desejos antes do lançamento.*
- Antes: busca de **marca registrada** "Moonhold" (INPI e USPTO) pelo autor.
- Claude: modo foto (esconder HUD, câmera livre) e um roteiro de GIFs (pulso-salto, rover, chuva de meteoros, estufa).
- Autor: cadastro, capsule art e trailer de 60–90 s.
- P1 · M

---

## Épico I — Demo [cartões 17 a 20] · abril a junho/2027 (plano antigo, sem data)

### US-33 · Recorte da demo ⬜
*Como jogador da demo, quero uma demo de 30–45 min com começo, meio e fim, para querer o jogo completo.*
- Termina num gancho (ex.: o sinal de outro grupo de sobreviventes).
- Cartão final com "Adicione à lista de desejos".
- Sem nada que quebre se a pessoa explorar fora do roteiro.
- P1 · M

### US-34 · Festival da Steam (quando houver data) 👤
*Como autor, quero inscrever a demo num festival da Steam quando ela estiver pronta, para alcançar mais gente.*
- Sem data travada (decisão de 19/12/2026). Escolher o festival quando a demo estiver pronta.
- P3 · P

### US-35 · Trilha com compositor 👤+⬜
*Como jogador, quero 2–3 músicas de verdade (tema, exploração, noite), para o jogo ter identidade sonora.*
- Contrato com cessão de direitos (autor).
- Claude integra as faixas no lugar da trilha gerada, com transição suave de dia e de noite.
- P2 · M

### US-36 · Outros idiomas ⬜
*Como jogador de fora do Brasil, quero o jogo no meu idioma, para entender a história.*
- Espanhol, alemão, francês e chinês simplificado, além de pt e en.
- Escolha em Opções; textos revisados por falante nativo (autor contrata).
- P2 · M

### US-37 · Rover 2.0 ⬜
*Como motorista, quero o rover mais gostoso de dirigir, para explorar ser divertido por si só.*
- Som de motor contínuo que muda com a velocidade.
- Câmera que se alinha sozinha atrás do rover.
- Bagageiro (carrega 10 materiais).
- Pulo curto (barra de espaço).
- P2 · M

---

## Épico J — Depois da demo [cartões 21 a 23]

### US-38 · Estudo de multiplayer ⬜
*Como autor, quero saber quanto custa o multiplayer, para decidir com números.*
- Protótipo com 2 jogadores na mesma cratera (andar, pular, ver o outro).
- Relatório com o esforço estimado e os sistemas que precisam mudar.
- P1 · G

### US-39 · Multiplayer de 1 a 4 ⬜
*Como jogador, quero jogar com até 3 amigos, para colonizar a Lua juntos.*
- Ideia do autor; só depois da US-38.
- P3 · G

### US-40 · Meteoros nível 2 ⬜
*Como colono, quero novos materiais da Terra nas chuvas, para construir módulos de nível 2.*
- Cobre e vidro nos fragmentos; 2 módulos de nível 2 que usam esses materiais.
- P3 · M

---

## Épico K — Pedidos do playtest de 13/12

### US-43 · Começo com cara de abandono ✅
*Como jogador, quero acordar ao lado do LUNA-3 destruído e ver a Terra, para sentir o tamanho do desastre logo de cara.*
- O astronauta acorda **ao lado** da nave, não com ela entre a câmera e a Terra (ela escondia a Terra e puxava a câmera para perto).
- Mais destroços em volta: painéis do casco arrancados, tanque de combustível que rolou, asa solar quebrada, cabos, sino do propulsor, caixa estourada, o sulco que a nave cavou ao deslizar e um campo de pedaços pequenos. O caminho até a base fica livre.
- A marca de queimado embaixo da nave é uma mancha macia (a elipse escura de borda dura parecia uma sombra quebrada).
- P1 · P

### US-44 · Células de energia que se entendem ✅
*Como jogador, quero ver que a célula de energia é uma bateria caída, para saber o que pegar.*
- Corrigido: as células **subiam sozinhas** enquanto o jogo estava pausado (a flutuação somava altura a cada quadro).
- Novo visual: bateria deitada meio enterrada num montinho de poeira, tampas de metal, três barras de carga acesas e um feixe de luz fraco para cima.
- P1 · P

### US-45 · Meteoro que deixa buraco de verdade ✅
*Como jogador, quero que o meteoro abra um buraco no chão, para a chuva mudar o lugar onde eu moro.*
- O chão afunda de verdade: bacia com borda levantada, onde dá para andar, dirigir e pular. Fundo queimado e borda clara pintados no próprio terreno (sem o disco branco de borda dura).
- Fragmento novo: núcleo em brasa aparecendo entre lascas escuras de rocha, um pedaço de ferro brilhante, brasas subindo e brilho pulsando.
- Rastro de meteoro nunca fica parado no céu (se a chuva acabar ou o jogo carregar no meio, ele some).
- As 24 crateras mais recentes ficam salvas e voltam ao carregar.
- P1 · P

### US-46 · Mapa maior ⬜
*Como jogador, quero mais Lua para explorar, para cada saída do rover levar a um lugar novo.*
- Terreno pelo menos **2× maior em área** (de 440 m para ~620 m de lado), com o mesmo detalhe na área jogável e sem perder FPS (os blocos fora da tela não são desenhados).
- Pelo menos **2 regiões novas**, cada uma com um marco visível de longe e um motivo para ir até lá (ex.: o tubo de lava da US-22, um campo de destroços da Terra, um vale com cristais).
- A fronteira invisível cresce junto; rover continua sendo o jeito rápido de atravessar.
- P1 · G

### US-47 · Monstros novos depois de cada objetivo ⏳
*Como jogador, quero que apareçam criaturas diferentes quando termino um objetivo, para a Lua parecer viva e o progresso trazer surpresas.*
- **Feito (17/12, números ajustados pelo autor em 18–19/12):** "a Lua acorda". Depois do acampamento do Guga, cada objetivo concluído tem 25% de chance (planícies) ou 8% (cratera) de fazer 1–2 criaturas saírem do chão uns 15 m à sua frente. Nada a menos de 30 m da base; pausa de 80 s entre grupos; no máximo 3 soltas.
  - Quando a história libera uma espécie nova, ela vem primeiro, com o cartão "Nova espécie" e página no diário.
  - Dentro da cratera elas são visita: voltam para baixo da terra depois de 65 s, quando você se afasta.
- **Feito:** espécie nova **Pedrisco** (liberada ao chegar à estação Chawla). O autor redesenhou como geodo de basalto que fecha as duas metades sobre os olhos. Tímido: correr faz ele se fechar e rolar. Captura com calma (parar a 3–4 m e oferecer 3 regolitos) ou com o Pulsador.
- **Falta:** a 2ª espécie nova (o **Fole**, US-11, que já está planejado) e mais uma depois da estufa.
- P1 · M

---

## Épico L — Estabilizar a campanha nova (revisão de 19/12)

### US-48 · Saves de antes de 18/12 continuam valendo ✅
*Como jogador que já tinha progresso, quero abrir meu save depois da atualização sem perder o resgate da Anne.*
- Na renomeação, as chaves `flag-mae-free`, `flag-mae-home` e os campos de escolta `yuri`, `valentina`, `mae` mudaram de nome. Ao carregar, uma migração em `SaveSchema` converte os nomes antigos para os novos (sem renomear o código de novo).
- Teste: um save com `flag-mae-home` abre com a Anne em casa e o objetivo correto.
- **Feito (19/12):** `migrateLegacyKeys` converte flags, páginas do diário vistas (`log-mae`, `find-mae`), posições de escolta e a lista de quem passou fome. Teste em `tests/save.test.ts`.
- P1 · P

### US-49 · Testes verdes ✅
*Como autor, quero `npm test` passando, para confiar que uma mudança não quebrou outra parte.*
- 6 falhas em 19/12: estatísticas do Pedrisco, capítulos (`nari`), ordem do pouso (`solar` × `port`), reservas de material, carga solar à noite e níveis de criatura.
- Para cada uma: decidir se o teste ficou velho (design mudou → atualizar o teste) ou se é bug (→ corrigir o código). Registrar a decisão em `DECISIONS.md`.
- **Feito (19/12):** as 6 eram testes do design antigo (níveis, pouso em seis etapas, kit de reserva, capítulos novos sem resultado esperado). Testes atualizados; 162 passam, 0 falham.
- P1 · P

### US-50 · Versão publicada sem atalhos de teste ✅
*Como jogador, quero a velocidade normal de corrida, não a de teste.*
- `sprintMultiplier` volta a 1 antes de cada publicação, ou passa a depender de `import.meta.env.DEV` (só no `npm run dev`).
- **Feito (19/12):** 15 m/s só no `npm run dev`; o build publicado corre a 7,5 m/s.
- P1 · P

### US-51 · Vozes e malhas registradas ✅
*Como autor que vai vender o jogo, quero a origem de todo recurso anotada.*
- `ASSETS.md` registra: vozes geradas com Kokoro v1 (modelo, licença, quais vozes), malhas do Blender (autoria), amostras de `VaultSamples.ts`.
- Confirmar que a licença das vozes permite uso comercial.
- **Feito (19/12):** o autor confirmou que malhas e amostras foram geradas com o ChatGPT; registrado em `ASSETS.md`, com a nota sobre a declaração de IA na Steam.
- P1 · P

---

## Épico M — O cânone revisado no jogo (19/12)

### US-52 · O jogo conta a história do `LORE.md` ⬜
*Como jogador, quero que as falas contem a mesma história do começo ao fim, para os Nári e o Devorador não parecerem vindos do nada.*
- Aplicar no `strings.ts` (pt e en) a tabela do `LORE.md` §8: LUNA-1 com três (Bia, Tomás, Rita), sementes de Orla, tempestade eletrostática ligada ao Devorador, Houston que sabia, a frase completa no fim e o "Deu tempo." da Guardiã.
- Falas com voz gravada (abertura, rádio do LUNA-1, arquivo de Houston) precisam de voz nova gerada com licença comercial gratuita; até lá, a fala antiga fica.
- `colony/shifts.ts` e o medidor de leitos passam a contar três moradores do LUNA-1 (o abrigo pode continuar com leitos de sobra).
- Ganchos pé no chão nos Atos 1–2: registro de Collins com tremores em três e poeira que sobe; gravador de Cado com a poeira "dançando"; Saltadores saindo do chão em anel.
- Nenhum id salvo muda (skill `lunar-narrative-consistency`); `npm test` passa.
- P1 · M

---

## Pendências do autor 👤
- **US-41 · Marca registrada:** buscar "Moonhold" no INPI e no USPTO (antes da US-32).
- **US-42 · Renomear o repositório** para `moonhold` quando quiser (muda o endereço do GitHub Pages; Claude ajusta o `base` no `vite.config.ts`).
