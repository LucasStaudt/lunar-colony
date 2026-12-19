# MOONHOLD — Contexto do projeto

**▶ Jogar no navegador: https://lucasstaudt.github.io/lunar-colony/**

> **Nome:** **Moonhold** (desde 01/12/2026; antes era o codinome "Lunar Colony"). O repositório e o endereço do Pages continuam `lunar-colony` até você renomear o repositório no GitHub.  
> **Status:** protótipo jogável; escopo comercial ainda não é final.  
> **Objetivo imediato:** validar em navegador, com Three.js, se o movimento lunar e o ciclo exploração → descoberta → retorno à colônia → desbloqueio são divertidos.

## Visão em uma frase

Explore uma Lua cheia de destroços e mistérios, resgate os sobreviventes de uma humanidade que perdeu a Terra e transforme uma pequena cratera em um novo lar — sozinho ou, futuramente, com amigos.

## Como usar estes documentos

Leia nesta ordem antes de implementar:

0. `LORE.md` — a história, os personagens e os lugares. **Fonte única da narrativa.**
1. `PRD.md` — o que estamos criando, para quem e por quê.
2. `GAME_DESIGN.md` — como o jogo deve funcionar para o jogador.
3. `TECHNICAL_ARCHITECTURE.md` — como organizar o protótipo em Three.js.
4. `ROADMAP.md` — qual é a próxima entrega e como saber que terminou.
5. `DECISIONS.md` — decisões já tomadas e pontos que ainda precisam de validação.
6. `CLAUDE.md` — regras permanentes de trabalho do agente de programação.
6.1. `ART_BIBLE.md` — direção de arte (retrofuturismo de manual técnico); `ASSETS.md` — origem e licença de fontes e skills.
7. `FIRST_PROMPT_FOR_CLAUDE.md` — primeiro pedido recomendado para iniciar o trabalho.

Os documentos são a fonte de verdade. Se uma conversa posterior sugerir uma funcionalidade que contradiga o escopo, não a implemente automaticamente: avalie o impacto e atualize primeiro os documentos/decisões.

## Prioridade atual

**Estado em 19/12/2026:** a campanha tem começo, meio e fim (da abertura em Houston até a árvore em Collins) e um pós-jogo. A prioridade agora é **estabilizar**: testes passando, saves antigos abrindo, desempenho (US-03) e a fatia que vai para a demo (sem data fixa de lançamento). A história completa está em `LORE.md`.

O protótipo original precisava provar (continua valendo como critério de qualidade):

- movimentação de astronauta em terceira pessoa que seja gostosa de controlar;
- saltos longos e flutuantes por causa da baixa gravidade;
- exploração de um pequeno trecho da Lua;
- coleta de alguns recursos;
- retorno a uma base e posicionamento de um módulo pré-fabricado;
- um pequeno desbloqueio que dê vontade de continuar;
- salvamento e carregamento local.

Não implementar multiplayer, mundo procedural, dezenas de NPCs, combate, automação complexa ou uma simulação completa de sobrevivência nesta etapa.

## Convenções do projeto

- Conversa e documentação: português do Brasil.
- Código, nomes de variáveis, tipos, classes, arquivos e comentários técnicos: inglês.
- Ferramentas iniciais: Three.js + TypeScript + Vite.
- Renderização: Three.js sem React inicialmente.
- Física: avaliar Rapier (via pacote oficial/atual) para colisões e corpos físicos; não adicionar dependência antes de justificar seu uso.
- O protótipo pode ser descartado ou refeito na engine comercial. O objetivo é validar mecânicas, não prometer portabilidade automática.

## Princípio de produto

O jogador deve terminar uma sessão pensando: **“Só mais uma expedição. Quero descobrir o que tem naquela nave / caverna e o que isso vai desbloquear para minha colônia.”**

A diversão vem de descoberta, progressão e transformação visível do mundo — não de tarefas diárias repetitivas.

## Como rodar

Requisitos: Node.js 20.19+ ou 22.12+ (testado com Node 22) e npm.

```bash
npm install      # instala dependências
npm run dev      # servidor de desenvolvimento → http://localhost:5173
npm run build    # checagem de tipos (tsc) + build de produção em dist/
npm run preview  # serve o build de produção → http://localhost:4173
npm test         # testes unitários da lógica pura (inventário, coleta, interação, construção, objetivos, Pulsador, scanner, diário, relatório, deslizar, sobrevivente, save)
```

### Controles

Clique na tela para capturar o mouse.

- **WASD** — andar (relativo à câmera)
- **Espaço** — pular; segure para ir mais alto, solte cedo para um pulo curto
- **Shift** — correr
- **E** — interagir (coletar, construir, abrir, ouvir)
- **Tab** ou **I** — abrir/fechar inventário
- **R** — girar a construção (no pad)
- **Clique** (botão esquerdo) — Pulsador: empurrar (depois de recuperá-lo). Na Lua o tiro também te empurra para trás
- **Espaço no ar** — Pulsador: pulso-salto (1 carga, ou 2 depois da melhoria do Cado; recarregam no chão)
- **Q** — scanner de sinais · **J** — diário de campo (**1/2/3** trocam a página)
- **C** inicia um deslize na encosta mesmo parado. Solte a tecla, guie com WASD e toque em **C** para frear. Pule para um salto longo.
- **Mouse** — girar a câmera · **roda** — zoom
- **M** — som: tudo → só efeitos (sem música) → mudo (fica salvo)
- **Esc** — pausa: o mundo para (ar, relógio, estufa, criaturas) e o jogo salva
- **F3** — painel de desempenho: FPS, tempo de quadro (média e pior), desenhos e triângulos por quadro (também em Opções → Gráficos → Mostrar FPS)

### Avisos na tela

- Os avisos pequenos (fitas de papel) aparecem **logo abaixo do cartão Carga**, no máximo **3 de cada vez**; os outros esperam a vez.
- Avisos de **perigo** (laranja, como ar acabando) passam na frente e tiram o aviso comum mais antigo.
- O mesmo aviso repetido não empilha: a fita mostra **×2, ×3…** e fica mais tempo.
- Cartões grandes (rádio, descobertas, dicas, café da manhã) aparecem **um de cada vez**. Um cartão novo espera o atual ficar pelo menos **4 s** na tela antes de trocar, e nenhum rádio some sem ser lido.

### Tela de título, pausa e opções

- O jogo abre com a capa do **Moonhold** (logo + "A Terra se foi. Nós ainda não.") sobre o diário de campo. O mundo fica parado atrás dela até você clicar.
- **Esc** no meio do jogo mostra o mesmo cartão como **Pausado**, com o objetivo atual. Nada anda enquanto ele estiver aberto, e o jogo salva na hora.
- **Opções** (no cartão): volume geral, efeitos e música; sensibilidade do mouse (o meio é o padrão); inverter câmera vertical; gráficos **Alta / Média / Baixa** (Média e Baixa desenham menos pixels, Baixa também tira as sombras); **resolução automática** (ligada: se o jogo ficar lento, desenha um pouco menos pixels sozinho e volta quando der); **Mostrar FPS** (ou F3). Tudo vale na hora e fica salvo neste navegador.

Se o navegador bloquear a captura do mouse, arrastar com o botão esquerdo também gira a câmera.

### O que há no mundo (Milestone 2)

Você começa na plataforma da base inicial (um habitat danificado, painéis solares, antena e caixas). A noroeste, a ~60 m, está uma nave de transporte de evacuação partida ao meio, no fim do sulco que ela cavou ao cair, com destroços pelo caminho e um farol de socorro piscando. Dá para subir no casco pulando.

### Coleta e inventário (Milestone 3)

Tudo que pode ser coletado tem um **anel teal pulsando** no chão. Chegue perto, olhe para o objeto e aperte **E**.

- **Sucata** (placas laranja/brancas): 6 pontos em volta da nave caída.
- **Regolito** (cristais azulados sobre um montinho): 5 depósitos pela cratera; o primeiro fica logo ao lado da base.

O contador no canto superior direito mostra o total de cada recurso. O inventário tem 8 espaços de até 20 unidades. Se faltar espaço, você pega só o que cabe e o resto fica no local. Coletas valem durante a sessão; salvar entre sessões vem na Milestone 8.

### Construção e objetivo (Milestone 4)

O cartão **Objetivo** (canto superior direito) guia a primeira sessão: ir até a ARCA-7 → juntar 6 sucata e 6 regolito → voltar à base e erguer a **torre de relé** num dos dois pads marcados (PAD-R1/PAD-R2).

No pad, **E** abre o projeto: prévia fantasma (mostarda = pode construir; escura = falta algo), custo com o que você tem, **R** gira 90°, **E** confirma. Afastar-se cancela. Construir gasta tudo de uma vez ou nada. A torre sobe do chão e, ao terminar, o rádio capta uma transmissão da ARCA-7 — o gancho da Milestone 5.

### ARCA-7: Pulsador e pista (Milestone 5)

Ao lado da nave há um **contêiner de carga** laranja-petróleo. Antes da torre ele está lacrado ("nenhuma resposta"). Depois do sinal, **E** abre a porta, que cai como rampa: lá dentro, o rádio ainda em loop, a frase riscada na parede ("FUI PRO ALTO — S.") e o **Pulsador** no suporte. Pegar o Pulsador tem uma cerimônia curta: um instante de câmera lenta, anel de pressão e o cartão "DESCOBERTO" com os comandos.

- **Empurrar** (clique/F): caixas e tambores soltos perto da nave voam em arcos lentos e quicam no regolito.
- **Pulso-salto** (Espaço no ar): as lâmpadas no antebraço e as marcas no canto inferior esquerdo mostram as cargas.
- O **rochedo** de topo plano ao lado da nave (bandeirola laranja no alto) só é alcançável com o pulso-salto. Lá em cima está o gravador do Cado. Ouvir o registro acende um **farol vermelho com feixe vertical** no platô leste — o gancho da Milestone 7.

### Abertura e a Terra destruída (Milestone 9)

Um jogo novo começa pelo **registro de tripulação**: você digita o nome do seu personagem (até 16 letras). O jogo chama você por ele na abertura, nas falas da tripulação e no diário de campo, e o nome fica salvo. A abertura dura cerca de 53 segundos. A equipe de Houston testa o sinal da Lua. Seis meses depois, uma tempestade desliga o motor do LUNA-3 e separa o módulo de Anne da cabine. Você acorda ao lado dos destroços do **LUNA-3** e vê o asteroide atingir a Terra enquanto Houston tenta restabelecer o contato. Para pular, aperte **Espaço** duas vezes. Depois disso, o primeiro objetivo é chegar à **Base Collins**, uma base de pesquisa abandonada cujo rádio ainda repete o pedido de socorro da ARCA-7. A Terra destruída fica no céu, ao sul, o jogo inteiro: uma bacia incandescente no interior da América do Sul, incêndios em vários continentes, nuvens de cinza e fragmentos em torno do planeta.

### Dia e noite (Milestone 10, parte 1)

- Um dia completo dura **20 min**: ~13 de dia e ~7 de noite. O sol atravessa o céu e as sombras mudam. À noite, a luz vem do brilho laranja da Terra e as luzes da base acendem.
- No cartão **Carga**, embaixo, fica o relógio: "Dia 1 · noite em 9 min" ou "Noite 1 · amanhecer em 4 min". Fica laranja no último minuto antes da noite.
- Um minuto antes de escurecer, vem um aviso (depois do resgate, o Cado avisa pelo rádio). Ao anoitecer aparece "Noite N"; ao amanhecer, "Amanhecer · Dia N".
- **Dormir:** do aviso até o amanhecer, vá até a porta do habitat da Base Collins e aperte **E** ("Dormir até o amanhecer"). A tela escurece e você acorda no dia seguinte.
- O relógio e o número de noites ficam no save.
- Os ataques noturnos ainda não existem; vêm na próxima parte.

### Além da cratera (Milestone 10, partes 2–4)

- Depois da melhoria do Pulsador, o Cado fala do **Passo Komarov**, na borda norte. Um deslizamento o fecha de parede a parede (não dá para contornar nem pular por cima): acerte as rochas com o Pulsador (**clique**) três vezes. A cada acerto o paredão cede um pouco e tomba (dá para ver o progresso, e o aviso conta 1/3, 2/3); como é um paredão, o tiro alcança mais longe que o normal, então o coice do tiro não te tira do alcance. O passo abre e o mundo cresce para as planícies (165 m de raio).
- Lá fora: novas crateras, o **acampamento** de Guga e Lucia (com bilhete) e um **esconderijo** de suprimentos.
- **Saltadores** são pedaços vivos de pedra-da-lua: parados parecem rochas, mas pulam e têm cristais que brilham nas costas (os raros são escuros, com cristais dourados). Vivem só nas planícies e são raros. O primeiro encontro é uma surpresa: enquanto você caminha, o chão treme e eles saem da terra à sua frente, em câmera lenta. Cada um mostra espécie, nível e vida numa etiqueta.
- O **clique** tira vida e arremessa. Com pouca vida ele fica **atordoado**: **E** captura com 2 sucata de isca, ou outro **clique** derrota (deixa gel alienígena).
- O capturado ganha nome, segue você e passa a morar na Base Collins. Fica salvo.
- **Funções** (aperte **E** num companheiro para trocar):
  - **Garimpo** (padrão): fica na base e cava. A cada 90 s cada garimpeiro acha 2 regolito (às vezes 1 sucata). Tudo vai para o **monte de pedras** no pátio da base: **E** recolhe. O monte para em 12 unidades até você buscar. Dormir também conta.
  - **Carga**: vai com você nas viagens e, a cada recurso que você coleta perto dele, carrega **+1** (no máximo +2 com vários).

Para desenvolver sem ver a abertura toda vez: `http://localhost:5173/?skipintro`. Ele só pula a abertura de um **jogo novo**: se já existir um save, o save é carregado. Para começar do zero sem a abertura, clique em **Novo jogo** com essa URL aberta.

Para testar partes mais adiantadas da história sem jogar tudo de novo, use um **atalho de capítulo**. Ele não salva nada e não mexe no seu save:

- `http://localhost:5173/?capitulo=oficina`: base com torre e oficina, Cado em casa, Pulsador melhorado (pulo triplo). Próximo passo: abrir o Passo Komarov.
- `http://localhost:5173/?capitulo=planicies`: passo aberto, você logo depois dele. Próximo passo: o acampamento.
- `http://localhost:5173/?capitulo=chawla`: acampamento encontrado, você nele. Próximo passo: a estação Chawla.
- `http://localhost:5173/?capitulo=luna3`: Guga e Lucia na base e o sinal do LUNA-3 recém-captado. Próximo passo: triangular o sinal.
- `http://localhost:5173/?capitulo=estufa`: Anne na base, com alguns recursos e gel. Próximo passo: falar com a Anne e construir a estufa.
- `http://localhost:5173/?capitulo=refeitorio`: estufa pronta, 5 batatas na carga e material na mão. Próximo passo: montar o refeitório.
- Depois do primeiro café (história em `LORE.md`, capítulo 4):
  - `?capitulo=sinais` — os três símbolos (Leonov, Ride, Tereshkova) e o quarto pulso.
  - `?capitulo=jardim` — os sinos de Shepard e a semente.
  - `?capitulo=subsolo` — Henrique e Gabriel no poço 07 e o primeiro contato com a Guardiã.
  - `?capitulo=orbita` — caixa-preta do LUNA-2, antena e a chamada ao LUNA-1.
  - `?capitulo=pouso` — porto dobrável, bateria e autorização de pouso.
  - `?capitulo=colonia` — a tripulação do LUNA-1 em casa, com turnos.
  - `?capitulo=prismas` — a fita da piloto e os prismas de Yaping.
  - `?capitulo=nari` — conversa com a Guardiã.
  - `?capitulo=devorador` — a luta contra o Devorador de Ecos.
  - `?capitulo=horizonte` e `?capitulo=polos` — pós-jogo (arcos, polos, horizonte).
  - `?capitulo=abertura` — rever a abertura sem gravar o save.
- Some **`&chuva`** a qualquer atalho (ex.: `?capitulo=estufa&chuva`) para a chuva de meteoros começar uns segundos depois de carregar.

Nesse modo, "Novo jogo" só recomeça o capítulo.

## Publicar no GitHub Pages

O jogo é publicado em `https://lucasstaudt.github.io/lunar-colony/`.

- `vite.config.ts` usa `/lunar-colony/` como caminho base no build (no `npm run dev` continua `/`).
- `.github/workflows/deploy.yml` roda os testes, faz o build e publica a cada push na `main`.
- Configuração única no GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
- Para ver o build localmente como no Pages: `npm run build` e depois `npm run preview`, que abre em `http://localhost:4173/lunar-colony/`.

- Depois do acampamento, o objetivo leva à **estação Chawla**, ao norte. Siga as pegadas de duas pessoas, uma delas mancando.
- Ao chegar, Guga fala pelo interfone: a energia caiu e a porta travou. Ache as **três células de energia** (brilho amarelo; uma está no teto, então pule e use o Pulsador no ar) e aperte **E** no painel da porta.
- Guga e Lucia saem e seguem você até a Base Collins. Lucia manca, então espere por ela. Na base, converse com os dois (**E**).

### O sinal do LUNA-3 (Milestone 12)

- Pouco depois de Guga e Lucia chegarem, Guga capta um bipe na frequência do **LUNA-3**, a sua nave.
- **Triangule:** meça o sinal (**E**) nos dois tripés, um no teto da estação Chawla e outro na borda da cratera Glenn. Guga cruza as linhas e o objetivo aponta para o leste.
- Lá está o **módulo de habitação do LUNA-3**, arrancado na queda. Dentro dele está a **Anne**, piloto e bióloga, com o traje quase sem ar.
- Ache os **2 cilindros de oxigênio**: um no chão e outro em cima da pedra grande (pule e use o Pulsador no ar). Entregue na escotilha.
- Anne segue você até a base e vira moradora. Ela trouxe **sementes** do LUNA-3.

### Estufa (Milestone 12b)

- Fale com a **Anne** (**E**): ela libera a **estufa** e dá **4 sementes de batata**.
- Construa a estufa (6 sucata, 6 regolito) no pad ao sul do habitat. Há sucata nova nos destroços do LUNA-3 e perto da Chawla, e regolito nas planícies.
- A estufa tem **4 canteiros**. Aperte **E** num canteiro vazio para plantar (gasta 1 semente). Toda batata fica pronta em **25 s**. Se tiver **gel alienígena**, ele vai junto como adubo e o canteiro dá **2 batatas a mais** (5 em vez de 3). Dormir também conta: quem dorme acorda com a batata pronta.
- A planta cresce sozinha e floresce quando está pronta. **E** colhe: 3 batatas e 1 semente de volta.
- **Timers:** no cartão **Carga** aparece a linha "Estufa · 0:42 · pronta · — · —" (um por canteiro), visível de qualquer lugar. Perto da estufa, cada canteiro também mostra o tempo em cima dele.
- Os canteiros ficam salvos, inclusive o tempo que falta.

### Refeitório

- Depois da primeira colheita, a Anne pede um **refeitório** pelo rádio. Construa (6 sucata, 4 regolito) na base livre ao norte do habitat.
- **E** no balcão guarda todas as batatas da carga na **despensa**: cada batata vira 1 refeição. Uma etiqueta em cima mostra quantas refeições há e para quantos dias dá.
- **Café da manhã** a cada amanhecer (passando a noite ou dormindo): cada morador come 1 refeição, nesta ordem: Cado, Lucia, Guga, Anne.
- Quem comeu ajuda a colônia naquele dia e o que trouxe vai direto para a carga: Cado +2 sucata, Lucia +2 regolito, Guga +1 sucata e +1 regolito, Anne +1 semente de batata.
- Quem ficou **com fome** trabalha devagar e não traz nada (aparece na etiqueta). Ninguém morre nem vai embora.
- Um cartão "Café da manhã" mostra quem comeu, quem ficou com fome e a ajuda do dia. A despensa fica salva.

Para desenvolver sem ver a abertura toda vez: `http://localhost:5173/?skipintro`.

### Para onde ir

- Um **losango laranja** na tela marca o objetivo, com a distância, e fica **acima** do que estiver lá (um prédio, uma torre), não dentro. Fora da vista, ele fica preso na borda com uma setinha para o lado certo. A seta do cartão Objetivo, em **amarelo**, aponta para o mesmo lugar.
- Cartões de **Dica** (uma vez cada) explicam o marcador e o ar do traje quando eles aparecem.

### Ar do traje

- Depois de chegar à base, aparece o medidor **Ar do traje** (canto inferior esquerdo), com a porcentagem e os minutos que ainda dá. Com pouco ar, um **marcador azul** mostra o caminho de volta. Fora de um lugar pressurizado o ar acaba em **~5 minutos** andando (correndo ou deslizando gasta 1,5×).
- Perto da **base** o traje recarrega em poucos segundos. A **Estação Chawla**, depois de religada, também recarrega.
- Avisos em **30%** e **10%** (com alarme). Se o ar acabar, você **desmaia** e acorda na porta do habitat com o traje cheio, mas perde **metade** da sucata, do regolito, do gel e das batatas que carregava. Itens de história nunca se perdem.
- O ar fica salvo no save.

### Chuva de meteoros

- De vez em quando cai uma **chuva de destroços vindos da Terra**. A primeira vem uns 4 minutos depois de você chegar à base; depois, uma a cada 10–15 minutos.
- O rádio avisa uns 25 segundos antes. Durante a chuva, um **círculo laranja** marca o chão pouco antes de cada impacto: saia de dentro. Um impacto perto te arremessa (sem dano).
- Cada impacto **afunda o chão** de verdade: uma cratera com borda levantada onde dá para andar e dirigir (fica salva; as 24 mais recentes). No fundo fica um **fragmento** em brasa: **E** recolhe **ferro** (às vezes com sucata). A Lua não tem ferro solto: é material da Terra.
- Com **4 ferros**, o Cado monta um **tanque maior** para o traje: o ar passa de ~5 para ~8 minutos.
- Se você estiver dormindo, a chuva cai mesmo assim perto da base e os fragmentos ficam esperando. Até 14 fragmentos ficam no chão; eles ficam salvos.

### A Lua acorda (criaturas novas)

- Depois que você acha o acampamento do Guga, cada objetivo concluído **pode** acordar 1 ou 2 criaturas: 25% de chance nas planícies e 8% dentro da cratera. Nada aparece a menos de 30 m da base, há uma pausa mínima de 80 s entre grupos comuns e nunca mais de 3 soltas por perto.
- Quando a história libera uma espécie nova, ela aparece primeiro, com o cartão **Nova espécie** e uma página no diário.
- **Pedrisco** (depois da estação Chawla): Geodo lunar com duas metades de basalto. Corra e ele se fecha para rolar. Pare a 3 ou 4 m por um instante e ofereça **3 regolitos** com **E** assim que ele confiar em você. A captura com o Pulsador continua disponível.
- Dentro da cratera as criaturas são só visita: voltam para baixo da terra após 65 s, quando você se afasta.

### Rover da Base Collins

- Os rastros de pneu que saem da base para o leste terminam fora da cratera, onde o **rover** desceu a encosta e perdeu uma roda. Dá para chegar depois que o Passo Komarov abre (o Cado dá a dica).
- **E** conserta com **3 ferro** (das chuvas de meteoros) e **4 sucata**.
- Depois: **E** entra e sai · **W/S** acelera, freia e dá ré · **A/D** vira · o mouse continua girando a câmera.
- Na gravidade da Lua ele **quica e voa** por cima das lombadas. Batidas em rochas grandes, prédios, mesas de pedra e **pessoas** param o rover (ele não atravessa ninguém). **Pedrinhas** (as rochas pequenas espalhadas) ele empurra para o lado, rolando; elas voltam ao lugar quando o jogo recarrega.
- **Caixas** leves voam para longe na batida e **Saltadores** são jogados para o lado e fogem (sem dano). Caixas pesadas freiam como rocha.
- Ele tem a cara do rover lunar das missões Apollo: chassi aberto, dois bancos, rodas de malha, para-lamas laranja e a antena guarda-chuva. No banco, o traje fica ligado aos tanques de oxigênio do rover: dirigindo, **não gasta ar**. O rover fica salvo onde você estacionou.

### Som

- Todos os sons são **sintetizados no código** (Web Audio, `src/audio/`). Não há nenhum arquivo de áudio gravado ou de terceiros, então não há licença a pagar nem risco de direitos autorais.
- A ideia: na Lua não há ar, então você ouve o que chega pelo traje. Passos e pousos são baques graves pelas botas, o Pulsador é um estouro abafado, e o rádio e os avisos são os bipes limpos do capacete.
- Há som para passos, pulo e pouso, pulso-salto, empurrão e impacto, coleta, avisos, rádio, descobertas, inventário, construção, portas, dormir, plantar e criaturas (pios, dor, derrota, captura e o tremor quando saem da terra). Sons de criaturas vêm da direção delas e ficam mais baixos com a distância.
- **Trilha ambiente**, também gerada por código: um fundo lento de acordes que respira e notas soltas de "vidro" com eco longo, sempre diferentes. De dia é clara e aberta; à noite vira menor, mais grave e mais rara. A troca acontece no próximo acorde, sem cortes.
- O navegador só libera o som depois do primeiro clique ou tecla. **M** alterna: tudo / só efeitos / mudo.

### Salvar e continuar (Milestone 8)

- O jogo **salva sozinho** no navegador (localStorage): logo depois de cada progresso (aparece "✓ SALVO" no canto inferior direito), a cada 20 s e ao fechar/trocar de aba.
- Ao reabrir, o cartão inicial vira **"De volta à Base Collins"** com o objetivo atual. Para recomeçar: **Novo jogo** no cartão (pede um segundo clique para confirmar).
- Save corrompido ou de uma versão mais nova **não trava o jogo**: ele é guardado à parte (`lunar-colony.save.broken`), um aviso aparece no cartão e começa um jogo novo.
- Para apagar na mão: no console do navegador, `localStorage.removeItem('lunar-colony.save')`.

### Nomes

Como as crateras reais da Lua, os **lugares** levam nomes de astronautas: a cratera principal é **Gagarin**; as menores, **Armstrong**, **Tereshkova**, **Aldrin**, **Ride**, **Jemison** e **Leonov**; a base é a **Base Collins**, a torre de relé é a **Torre Lovell** e a oficina é a **Oficina Pontes** (Marcos Pontes, o primeiro astronauta brasileiro). Ao entrar numa cratera pela primeira vez, o nome aparece na tela e passa a ficar escrito no mapa do diário.

A **tripulação** tem nomes próprios, sem homenagem a pessoas reais (decisão do autor, 18–19/12/2026): **Cado** (engenheiro da ARCA-7), **Guga** (comandante da ARCA-7), **Lucia** (médica da ARCA-7) e **Anne** (piloto e bióloga do LUNA-3). Antes eram Sally, Yuri, Christina Koch e Peggy (Mae). Personagens, lugares e chaves internas estão em `LORE.md`.

### Empurrão do Pulsador

O tiro (clique) agora é uma onda de pressão em camadas: um anel grande e rápido sai primeiro e anéis menores e mais lentos vêm atrás, alternando creme e mostarda. Tem também clarão no cano, um jato de poeira para a frente, um soco no campo de visão e uma micro-pausa (*hit-stop*) quando acerta alguma coisa, com um anel mostarda em cada objeto atingido.

### Objetivos mais claros

O cartão de objetivo (canto superior direito) agora tem um **título curto** (o que fazer), **uma linha** de contexto (por que/onde), uma **checklist** quando o passo pede material e uma **seta laranja com a distância** até o lugar do objetivo — a seta gira com a câmera. Objetivo novo aparece com o carimbo "NOVO", e o mesmo alvo vira uma bandeirinha no mapa do diário (J).

### Primeiro sobrevivente (Milestone 7)

- A luz vermelha leva à **cápsula de fuga** no platô leste. A escotilha está presa por uma **laje pesada**: só o empurrão do **Pulsador** a tira dali (andando contra ela não adianta).
- **E** abre a escotilha: **Cado**, engenheiro da ARCA-7, sai — cartão de resgate e as primeiras falas (ele já estava dando nome aos parafusos).
- Cado **segue você** até a base (pula pedras sozinho). Se você correr longe demais, ele para e chama: volte até ele.
- Na base, ele **conserta o painel solar caído** e as luzes do pad acendem: a base muda de verdade.
- **Fale com ele (E):** ele propõe uma **oficina** (6 sucata, 4 regolito) num pad livre, com a **bobina de descarga** que drena a poeira eletrizada da borda. Construída, fale de novo e ele **melhora o Pulsador para 2 cargas** (pulo triplo; antes é só 1, pulo duplo).
- Por fim ele conta que Guga e Lucia saíram a pé — o gancho para além da borda da cratera.

### Antecipação: scanner, diário e relatório (Milestone 6)

- **Scanner (Q):** uma faixa de papel aparece no alto da tela. O eco de cada coisa ainda não encontrada volta com direção e distância aproximada ("≈ 35 m"), nunca com o que é. Os ecos de longe chegam depois. Se não houver nada: "Nenhum sinal novo ao alcance".
- **Diário (J):** *Mapa* desenhado à mão (só mostra onde você já andou, os "?" dos ecos e os lugares conhecidos), *Registros* (tudo que foi ouvido ou lido) e *Achados* (com carimbo). Páginas novas aparecem no cartão de objetivo.
- **Três achados opcionais** que o scanner aponta: a sonda meteorológica no fundo da cratera leste, uma caixa de suprimentos da ARCA-7 (3 sucata e o manifesto da tripulação) e o **marco geodésico** no oeste, que completa o mapa do diário.
- **Relatório de expedição:** ao voltar para a base depois de sair, uma ficha mostra o que você trouxe, o que descobriu e desbloqueou, e a **próxima pista**. Viagem sem novidade não gera ficha.
- **Deslizar (C):** nas encostas das crateras você ganha velocidade; pular no meio mantém o embalo.

### Direção de arte

Visual de **página ilustrada de manual de campo**: sombreamento em 3 faixas (toon), contorno de tinta, gradação de cor, grão de papel e vinheta (`src/rendering/StylizePass.ts`); paleta fechada em `src/rendering/palette.ts`; texturas pintadas geradas em código (`src/rendering/paintedTextures.ts`); fonte Barlow Condensed (OFL). Regras completas em `ART_BIBLE.md`.

Detalhes de "feel": poeira lunar em arco (sem nuvem — não há ar), pegadas que ficam, tremor de câmera só em pousos fortes, leve aumento de FOV na corrida. A força do tremor fica em `gameConfig.feel.shakeStrength` (acessibilidade).

### Ajuste fino

- Movimento e pulo: `src/player/PlayerConfig.ts`
- Câmera: `cameraRigConfig` em `src/rendering/CameraRig.ts`
- Luz, céu e render: `src/app/gameConfig.ts`
- Crateras, rochas, posição da base e do destroço: `src/world/worldData.ts`
- Formas da base e do destroço (usadas no visual e na colisão): `src/world/structureLayout.ts`
- Pulsador (cargas, força do empurrão, pulso-salto): `pulsadorConfig` em `src/tools/Pulsador.ts`
- Deslizar: `slide*` em `src/player/PlayerConfig.ts` · Scanner: `scannerConfig` em `src/progression/signals.ts`
- Achados opcionais: `finds` em `src/world/worldData.ts` · páginas do diário: `src/progression/journalEntries.ts`
- Contêiner, rochedo, caixas soltas e farol da cápsula: `arca7` e `looseProps` em `src/world/worldData.ts`

No `npm run dev`, o console do navegador expõe `__lunar` (jogador, câmera, estado, Pulsador, caixas, rochedo) para depuração.

### Estrutura atual

```text
src/
  app/        main.ts (bootstrap), Game.ts (só monta e liga os sistemas, na ordem de cada passo e de cada quadro),
              services.ts (o que os sistemas recebem do jogo), Intro.ts (abertura), Anticipation.ts (scanner/diário/relatório/achados),
              Rescue.ts (cápsula, Cado, oficina), Frontier.ts (Passo Komarov), Expedition.ts (Chawla, Guga e Lucia),
              Luna3Search.ts (LUNA-3, Anne), Farming.ts (estufa), chapters.ts (atalhos), gameConfig.ts
    systems/  PulsadorActions.ts (pulso-salto e empurrão), MovementFeedback.ts (pegadas e poeira), Construction.ts (pads e projeto),
              ResourceCollector.ts (coleta), CraterStory.ts (contêiner, gravador, farol, painel), DayNight.ts (relógio, dormir, céu),
              ObjectiveTracker.ts (cartão e seta do objetivo), IntroFlow.ts (nome + abertura), AutoSave.ts, TimeEffects.ts (câmera lenta)
  npc/        Survivor.ts (seguir, esperar, andar até um ponto — usa o mesmo controlador do jogador)
  creatures/  species.ts (status), encounters.ts (raridade), Creature.ts (pulos, modos), CreatureSystem.ts
              (encontros, dano, captura, etiquetas, save), SaltadorModel.ts (visual)
  core/       GameLoop.ts (passo fixo de 60 Hz), GameState.ts (estado da sessão)
  input/      InputManager.ts, keyBindings.ts
  interaction/ InteractionSystem.ts (escolhe o alvo do E; InteractionRouter pergunta a cada sistema quem é o dono do alvo)
  inventory/  Inventory.ts, itemDefinitions.ts
  colony/     buildingDefinitions.ts, ColonyState.ts, buildCommands.ts, placement.ts,
              prefabs.ts (visual dos módulos), BuildSiteView.ts (pads, prévia, erguer)
  persistence/ SaveSchema.ts (formato versionado, validação), SaveManager.ts (localStorage)
  progression/ playerName.ts (nome do tripulante), objectives.ts (cadeia de objetivos e flags), signals.ts (scanner), journal.ts +
              journalEntries.ts (diário), expeditionReport.ts (relatório)
  resources/  resourceDefinitions.ts, resourceNodes.ts, collectResource.ts, ResourceNodeView.ts
  player/     PlayerConfig.ts, PlayerController.ts (simulação), PlayerModel.ts (visual)
  rendering/  Renderer.ts (composer), StylizePass.ts, palette.ts, toon.ts, paintedTextures.ts, BrokenEarth.ts,
              CameraRig.ts, Lighting.ts, Sky.ts
  effects/    DustSystem.ts, Footprints.ts, ShockRings.ts (anéis de pressão)
  tools/      Pulsador.ts (regras e números), PulsadorModel.ts (visual no braço e no suporte)
  world/      worldData.ts (layout feito à mão), dayCycle.ts (relógio dia/noite), terrainHeight.ts, collision.ts,
              ColliderSet.ts (listas de colisão compartilhadas: jogador, câmera, caixas, criaturas),
              structureLayout.ts, rockObstacles.ts, Terrain.ts, Rocks.ts,
              StarterBase.ts (base inicial), Wreck.ts (nave caída), Storytelling.ts (rastros),
              arca7Layout.ts + Arca7Site.ts (contêiner, rochedo, gravador, farol),
              LooseProps.ts (física das caixas soltas) + LoosePropsView.ts, FindsView.ts (achados),
              podLayout.ts + EscapePodView.ts (cápsula de fuga), CrashSiteView.ts (LUNA-3 caído)
  ui/         HUD.ts (prompt, contadores, avisos, inventário, cartão de descoberta, cargas, relatório),
              Compass.ts (faixa do scanner), JournalView.ts + fieldMap.ts (diário e mapa), strings.ts (pt-BR/en), styles.css, fonts/
tests/        testes com node:test (sem dependências extras)
  utils/      math.ts, dispose.ts, glowTexture.ts
```

Pastas novas são criadas conforme cada milestone exigir (ver `TECHNICAL_ARCHITECTURE.md`).

## Exploração e controles
- **Corrida de teste:** no `npm run dev`, o Shift leva o explorador a 15 m/s. Na versão publicada (Pages, demo) a corrida é a padrão, 7,5 m/s. Os moradores não mudam. Ajuste em `src/player/PlayerConfig.ts`.
- O Pulsador mostra cargas disponíveis e capacidade. Gaste uma carga no salto e toque o solo para recuperar uma a cada meio segundo. O disparo de pressão usa um intervalo independente.
- A poeira eletrizada bloqueia a borda de Gagarin. A oficina instala a bobina de descarga. Fale com o Cado para sincronizar o Pulsador e dispare três vezes nas rochas de Komarov para dissipar a carga e abrir a passagem.


### O sinal de Gagarin

Em uma partida nova, a abertura começa no observatório de Houston. A equipe recebe uma resposta da Lua seis meses antes da queda do LUNA-3. A última chamada de Houston acompanha a aproximação do asteroide. Para rever sem gravar, use `?capitulo=abertura`. Espaço duas vezes pula o filme. Depois do primeiro café, siga os três símbolos em ordem e use Q a até 6 metros de cada um. As leituras ficam no diário (J). Use `?capitulo=sinais` para testar essa missão sem alterar o save.

### Depois do primeiro café: a campanha até o fim

Resumo do que o jogo faz hoje; a história canônica (revisada em 19/12, com pendências na US-52) está em `LORE.md`.

- **Os símbolos:** siga os ecos com **Q** até Leonov, Ride e Tereshkova e leia cada desenho a menos de 6 m. Responda do centro da base: voltam quatro pulsos e cada canteiro rende uma batata a mais.
- **Shepard:** toque os sinos na ordem dos clarões (**E**), desperte a semente e desça pela raiz até o poço 07 para salvar **Henrique** e **Gabriel**. Lá embaixo, a **Guardiã** fala pela primeira vez; o Pulsador passa a recarregar em 0,35 s.
- **LUNA-1:** ouça a caixa-preta do LUNA-2, use a antena à noite para achar o LUNA-1 em órbita (minijogo de mira; **Q** chama) e siga a cápsula de suprimentos. Desdobre o porto em Collins, carregue a bateria e autorize o pouso. A tripulação do LUNA-1 fica na base e faz turnos: retire a produção na caixa laranja. (O jogo ainda fala em doze; pelo cânone novo são três, Bia, Tomás e Rita: US-52.)
- **Orla:** gire os três prismas de Yaping, converse com a Guardiã (**1/2/3**) e receba a Lança e a Lente de Orla. Contra o **Devorador de Ecos**: **Q** revela a fissura, desvie do círculo vermelho, mire no anel e clique; pule as ondas douradas. É uma projeção: perder não custa a carga.
- **Fim:** recolha o Coração de Orla, ouça Houston e plante a árvore em Collins. Os créditos encerram a campanha, e o jogo continua.
- **Pós-jogo:** mudas em Glenn, Lovell e Mukai; desafios da Asa de Vidro (leste) e do Espinhal (oeste); as notas dos polos e a visita de Iri; e o **horizonte**, que leva ao outro lado da Lua.
