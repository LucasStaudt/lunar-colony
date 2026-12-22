# USER STORIES — o que falta fazer no Moonhold

Tudo o que falta até a demo e o lançamento (**sem data fixa** desde 19/12/2026: o Steam Next Fest de jun/2027 deixou de ser meta), e o que vem depois, quebrado em histórias de usuário (US). Cada US é uma entrega pequena e testável: dá para jogar e conferir quando estiver pronta.

- **Formato:** *Como [quem], quero [o quê], para [por quê].* Depois, os critérios de aceite: o que precisa ser verdade para a US contar como feita.
- **Prioridade:** **P1** agora · **P2** em seguida · **P3** depois.
- **Tamanho:** **P** = uma rodada · **M** = 2–3 rodadas · **G** = uma semana ou mais.
- **Status:** ⬜ a fazer · ⏳ fazendo · ✅ feito.
- **Ligação com o quadro:** o `BACKLOG.md` continua sendo o quadro, agora por fase (os meses ao lado dos épicos são só o plano antigo). Este arquivo detalha cada cartão em US. Os números entre colchetes, como [cartão 6], são os do BACKLOG.
- **Quem faz:** marcadas com 👤 são do autor (decisões, contas, pessoas). As demais, Claude implementa.

Última atualização: 19/12/2026 (US-53, US-54, US-52 em andamento).

---

## Épico A — Base técnica [cartão 5] · dezembro/2026 (plano antigo, sem data)

### US-01 · Contador de FPS ✅
*Como desenvolvedor, quero ver FPS, tempo de quadro e quantidade de desenhos na tela, para medir o desempenho antes e depois de cada mudança.*
- Feito: painel F3 (FPS, ms, desenhos, triângulos) e opção em Opções → Gráficos.

### US-02 · `Game.ts` enxuto ✅
*Como desenvolvedor, quero o `Game.ts` só montando as peças, para achar e mudar cada sistema sem medo.*
- Feito: `Game.ts` só monta e liga os sistemas; regras em `src/app/systems/`.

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
- Feito: acordar ao lado do LUNA-3 com destroços em volta e a Terra à vista.

### US-44 · Células de energia que se entendem ✅
*Como jogador, quero ver que a célula de energia é uma bateria caída, para saber o que pegar.*
- Feito: bateria caída e meio enterrada, sem flutuar na pausa.

### US-45 · Meteoro que deixa buraco de verdade ✅
*Como jogador, quero que o meteoro abra um buraco no chão, para a chuva mudar o lugar onde eu moro.*
- Feito: crateras de verdade no terreno (as 24 mais recentes ficam salvas) e fragmento novo.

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
- Feito: `migrateLegacyKeys` em `SaveSchema.ts`, com teste em `tests/save.test.ts`.

### US-49 · Testes verdes ✅
*Como autor, quero `npm test` passando, para confiar que uma mudança não quebrou outra parte.*
- Feito: as 6 falhas eram testes do design antigo; atualizados.

### US-50 · Versão publicada sem atalhos de teste ✅
*Como jogador, quero a velocidade normal de corrida, não a de teste.*
- Feito: 15 m/s só no `npm run dev`; publicado corre a 7,5 m/s.

### US-51 · Vozes e malhas registradas ✅
*Como autor que vai vender o jogo, quero a origem de todo recurso anotada.*
- Feito: `ASSETS.md` registra vozes (Kokoro, Apache-2.0), malhas e amostras (ChatGPT).

---

## Épico M — O cânone revisado no jogo (19/12)

### US-52 · O jogo conta a história do `LORE.md` ⏳
*Como jogador, quero que as falas contem a mesma história do começo ao fim, para os Nári e o Devorador não parecerem vindos do nada.*
- **Feito (19/12):** LUNA-1 com três nas falas e no código, com os nomes novos do autor (**Daiana, Ricardo e Luci**; antes Bia, Tomás e Rita). Henrique e Gabriel ganharam origem: o rádio de Collins já diz que ficaram no poço C-07 e não respondem, a Anne liga o poço ao rádio, e o fim do capítulo explica por que ficam lá embaixo (filtro do jardim e escuta das raízes).
- Aplicar no `strings.ts` (pt e en) o resto da tabela do `LORE.md` §8: sementes de Orla, tempestade eletrostática ligada ao Devorador, Houston que sabia, a frase completa no fim e o "Deu tempo." da Guardiã.
- Vozes: refeitas em 21/12 com o texto atual (US-55).
- Ganchos pé no chão nos Atos 1–2: registro de Collins com tremores em três e poeira que sobe; gravador de Cado com a poeira "dançando"; Saltadores saindo do chão em anel.
- Nenhum id salvo muda (skill `lunar-narrative-consistency`); `npm test` passa.
- P1 · M

---

## Épico N — Vida na colônia (playtest de 19/12)

### US-53 · Moradores com tarefas de verdade ✅
*Como jogador, quero ver os moradores fazendo alguma coisa reconhecível, para a base parecer viva (antes eles mexiam os braços no vazio).*
- Cada morador tem três postos de dia, com objeto no mundo e ferramenta na mão: Cado solda na bancada (faíscas), aperta o gerador e anota; Guga opera o rádio (luzes piscando), ajusta a antena e vigia com binóculo; Lucia peneira regolito (poeira), descansa e cuida da maleta médica; Anne rega (gotas), planta de joelhos e separa sementes.
- Trocam de posto a cada ~16 s e andam até lá; à noite cada um fica num posto fixo (Guga de plantão no rádio, os outros descansando).
- Param o gesto e olham para você quando você chega perto.
- Código: `src/world/CrewStations.ts`, `src/player/HandTools.ts`, `PlayerModel.taskPose`.
- P1 · M

### US-54 · Criaturas que revidam (sem morte) ✅
*Como jogador, quero que os Saltadores reajam quando eu os ataco e sejam um perigo de noite, para o Pulsador e a noite terem peso.*
- Um Saltador atingido pelo Pulsador sem ficar atordoado fica **irritado** por 14 s; de noite, os que chegam a menos de 7 m ficam irritados sozinhos. O Pedrisco é tímido e nunca ataca.
- O aviso: agacha 0,6 s tremendo, com olhos e cristais vermelhos. Depois salta em você.
- Se acertar: te empurra para trás, a câmera treme e o traje perde **20 s de ar** (aviso na tela). Depois ele recua 3,5 s antes de tentar de novo; depois de 3 acertos se acalma até você se afastar.
- Nunca mata: o pior caso é o ar acabar e o desmaio de sempre (acorda na base, perde metade dos materiais brutos). Dirigindo o rover ou dentro de área pressurizada, nada acontece.
- Código: `src/creatures/aggression.ts` (regras, testadas em `tests/aggression.test.ts`).
- P1 · M

### US-55 · Som, vozes e trilha das cutscenes ✅
*Como jogador, quero ouvir os personagens e sentir as cenas pelo som, para me importar com quem encontro.*
- 87 falas em português com voz gravada, um timbre por personagem; as demais (e o inglês) em murmúrio.
- Trilha própria para abertura, resgate do Cado, pouso, órbita, contato e final.
- Respiração e batimento com pouco ar; ambientes com ecos diferentes; volume **Vozes** nas Opções.
- Falta: o autor ouvir e apontar falas ou volumes que incomodam.
- P1 · M

### US-56 · Flores de colheita no lugar dos robôs ✅
*Como jogador, quero entender o que cada coisa faz nas colônias de Véspera e Nívea, para o lugar parecer vivo e não decorado.*
- Os três robôs sem função saíram. No lugar, três flores crescem de brotos da raiz, junto com os abrigos.
- Cada cristal aceso é uma unidade real do estoque (12 no total); o próximo cresce enquanto a equipe trabalha. Enviar carga esvazia as flores.
- Perto de uma flor, o jogo diz o que ela é e quanto guarda. Rever em `?capitulo=rotas` e `?capitulo=raizes`.
- Código: `src/world/HarvestBloom.ts`, `src/world/harvestStock.ts`.
- P1 · S

### US-57 · Objetos menores com colisão ✅
*Como jogador, quero esbarrar no que parece sólido, para o mundo ter peso.*
- Ganharam colisão: móveis e ferramentas da equipe, mesa e bancos do refeitório, vasos da estufa, destroços do LUNA-3, tripés e baliza SOS, pedras da toca e da gruta, broca e carrilhões de Shepard, sondas, arcos, radiador e extrator de Véspera e Nívea.
- O rover estacionado é sólido de ponta a ponta. A rampa do LUNA-1 dá para subir.
- Continuam sem colisão, de propósito: plantas, folhagem, itens de coleta e chapas rentes ao chão.
- P1 · M

### US-58 · Ambientes que se reconhecem de longe ✅
*Como jogador, quero saber onde estou só de olhar em volta, sem abrir o mapa.*
- Garganta Surda com cor, silhueta e som próprios, de dia e de noite (Shepard e Yaping já tinham).
- Na Garganta, efeitos e música perdem os agudos; volta ao normal ao sair e depois que o Devorador cai.
- Código: `world/regions.ts` (onde fica cada um, com teste), `DeafThroat.ts`, `app/Regions.ts`.
- P1 · M

### US-59 · Orientação entre ambientes ⏳
*Como jogador, quero escolher um rumo olhando para o cenário.*
- Feito: o mapa pinta cada ambiente com a sua cor onde o jogador já passou.
- Recusado (22/12): marcos com placas. Não combinam com uma Lua abandonada.
- Falta: pistas que já pertençam ao lugar.
- P1 · S

### US-60 · Descobertas opcionais nos caminhos vazios ✅
*Como jogador, quero que um desvio renda uma história curta, sem alguém mandar.*
- Duas cadeiras viradas para a Terra, Pedriscos em volta de um aquecedor, caixa enterrada por Collins e o sismógrafo surdo.
- Cada uma muda o lugar para sempre (salvo) e abre uma página em Achados.
- Código: `progression/wayside.ts`, `world/WaysideView.ts`.
- P1 · M

---

## Pendências do autor 👤
- **US-41 · Marca registrada:** buscar "Moonhold" no INPI e no USPTO (antes da US-32).
- **US-42 · Renomear o repositório** para `moonhold` quando quiser (muda o endereço do GitHub Pages; Claude ajusta o `base` no `vite.config.ts`).
