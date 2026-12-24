# ART BIBLE — MOONHOLD

> **Status:** v1 aprovada pelo usuário em 2026-11-28 (direção "A — Retrofuturismo de manual técnico").
> **Fonte de verdade visual.** Em conflito com gosto pessoal ou "o que fica bonito", vale este documento. Em conflito com `PRD.md`/`DECISIONS.md`, explique e proponha atualização.
> Estrutura de 9 seções adaptada da skill `art-bible` (Claude-Code-Game-Studios, MIT).

---

## 1. Identidade visual

**Regra de uma linha:** *Parece uma página ilustrada de um manual de campo da era espacial, impresso, manuseado e anotado à mão — nunca uma interface de app moderno.*

| Princípio | Teste de decisão | Pilar |
|---|---|---|
| **Impresso, não renderizado.** Cores chapadas em 3 faixas de luz, contorno de tinta, grão de papel. | Na dúvida entre "realista" e "ilustrado", escolha ilustrado. Nunca brilho metálico PBR em superfícies grandes. | Acolhedor sem ser vazio |
| **Usado, não novo.** Tudo que é humano tem número de série, marcas de mão, desgaste, remendo. | Se um objeto humano parece saído da fábrica agora, falta uma marca de uso. | Comunidade com identidade |
| **O mundo conta, o texto não.** Pegadas, trilhas, cabos e objetos largados contam o que aconteceu. | Se dá para mostrar com um objeto no cenário, não escreva na tela. | Descoberta que muda possibilidades |

## 2. Clima e atmosfera

| Estado | Emoção | Luz | Adjetivos | Elemento que carrega o clima |
|---|---|---|---|---|
| Exploração (dia) | curiosidade tranquila | sol baixo, creme-quente, alto contraste; sombras azul-petróleo | silencioso, vasto, ensolarado, nítido | sombras longas e pegadas que ficam |
| Base / colônia | segurança, lar | âmbar/mostarda das janelas e da porta sobre o creme | aconchegante, remendado, vivido | janelas acesas, bandeira, cabos |
| Ponto de interesse (destroço) | mistério, melancolia leve | mesmo sol; farol vermelho pulsando | partido, abandonado, chamativo | farol de socorro e rastro de destroços |
| Menus / pausa | calma, organização | papel creme impresso | tátil, legível, analógico | etiquetas e fichas técnicas |

Energia geral: **contemplativa**, com picos curtos de alegria física (pulos, poeira).

## 3. Linguagem de forma

- **Personagem:** silhueta "boneco de brinquedo robusto": capacete grande (≈ 1/5 da altura), mochila quadrada, botas largas. Precisa ser reconhecível em 40 px de altura.
- **Arquitetura humana:** cilindros, cúpulas e caixas com **cantos e remendos** — formas industriais simples, nunca orgânicas ou futuristas "lisas".
- **Natureza lunar:** facetada, low-poly, arredondada pela erosão de micrometeoritos (rochas gordas, crateras suaves). Nada pontiagudo como cristal de fantasia, exceto minerais coletáveis.
- **Herói vs. fundo:** herói = creme + laranja (humano/útil). Fundo = cinzas do regolito. O que é interativo sempre tem marca laranja ou mostarda.
- **UI:** retângulos de canto vivo, bordas de tinta de 2 px, etiquetas e fichas. **Proibido:** pílulas arredondadas, vidro fosco/blur, gradientes brilhantes.

## 4. Sistema de cores

| Nome | Hex | Papel no mundo |
|---|---|---|
| Creme papel | `#EFE6D2` | estruturas humanas, traje, fundo da UI |
| Laranja queimado | `#D4622A` | marca humana: listras, sinalização, "isto é útil" |
| Petróleo | `#2F5D62` | técnico/secundário: portas, faixas, sombras coloridas, UI secundária |
| Petróleo escuro | `#1E3B40` | visor, sombras profundas, céu perto do horizonte |
| Mostarda | `#E0A83A` | luz artificial quente, coletáveis, foco de interação |
| Tinta | `#2A2622` | contornos, texto, sombras de UI |
| Vermelho sinal | `#C8382B` | **somente** socorro/perigo (farol do destroço) |
| Regolito claro / médio / sombra | `#CDC9BF` / `#A3A199` / `#6A6964` | chão e rochas — cinza com leve calor, **nunca cáqui/areia** |
| Céu noturno | `#0E1424` | fundo (nunca preto puro) |

**Semântica:** laranja = feito por humanos; mostarda = luz/atenção (pode interagir); vermelho = socorro, nunca decoração; petróleo = técnico e frio.

**Proibido:** teal/ciano neon, roxo, gradientes de "IA" (azul→roxo), branco puro `#FFFFFF` em grandes áreas, preto puro `#000000`.

**Daltonismo:** mostarda (coletável) × laranja (estrutura) podem se confundir → coletáveis também têm **anel tracejado** e a interação mostra prompt com tecla. Vermelho do farol também **pisca em padrão** (duas piscadas), não só cor.

## 5. Personagens

- Astronauta do jogador: traje creme com ombreiras, cinto e listras laranja; visor **dourado-escuro** com reflexo creme (referência a visores com película de ouro); mochila com tanques. Luvas e solas em tinta escura.
- Sobreviventes futuros (Milestone 7): mesma base de traje, **cor de acento diferente por profissão** (nunca só cor: também um item na silhueta — ex.: engenheiro com caixa de ferramentas).
- Animação: procedural, exagerada no peso (agachar no pouso, braços abertos no ar), nunca robótica.

## 6. Ambiente

- **Textura:** sem fotos/PBR. Cores chapadas por vértice e texturas geradas em código (painéis, rebites, estêncil, sujeira). Resolução baixa e honesta.
- **Densidade:** área aberta esparsa (calma, leitura de rotas); base e destroço densos de detalhes pequenos.
- **Storytelling obrigatório em todo ponto de interesse:** pelo menos um rastro (pegadas/trilha), um objeto humano largado e uma marca escrita (número de série/estêncil).
- **Física lunar visível:** poeira sobe em arco e cai sem nuvem (não há ar); pegadas permanecem.

## 7. UI / HUD

**Visão de arte:** UI de tela, mas com cara de **material impresso**: etiquetas, fichas técnicas, fita adesiva, carimbos.
- Tipografia: **Barlow Condensed** (SIL OFL) — maiúsculas, espaçamento largo nos títulos; números tabulares.
- Hierarquia: título de ficha 14–16 px caixa-alta; valores 18–20 px; dicas 13 px.
- Ícones: formas geométricas simples em tinta, como pictogramas de manual.
- Animação: curta e "mecânica" (carimbo, deslizar de etiqueta), nunca elástica ou com brilho.

**Visão de UX:** tudo que importa durante a exploração (prompt de interação, recursos) precisa ser legível sobre regolito claro **e** sobre o céu escuro → etiquetas sempre com fundo creme opaco e borda de tinta; contraste mínimo AA. Nada depende só de cor. Texto mínimo 13 px.

## 8. Padrões de assets

- Protótipo: primitivas Three.js + texturas geradas em código (`CanvasTexture`). **Peças grandes do mapa são modeladas no Blender** (rochedos, mesa, afloramento, Chawla, destroços, prédios de Collins, cápsula, cilindros): cada uma é uma malha só, com cor pintada por face e sombra de canto já na cor, sem textura. O que acende ou se mexe fica no código, por cima da peça. Como editar: seção "Modelos do Blender" do `README.md`. Nenhum asset externo sem licença registrada em `ASSETS.md`.
- Materiais: `MeshToonMaterial` com o mapa de 3 faixas compartilhado (`rendering/toon.ts`). `MeshStandardMaterial` só para exceções justificadas.
- Reutilizar materiais e geometrias; texturas de canvas ≤ 1024 px.
- Contorno e gradação vêm do pós-processamento (`rendering/StylizePass.ts`), não de cada objeto.
- Nomes: `category_name_variant` nos IDs de dados (`base-habitat`, `wreck-hull-front`).

## 9. Referências

| Referência | O que pegar | O que evitar |
|---|---|---|
| Ilustrações técnicas e pôsteres de programas espaciais dos anos 60–70 (domínio público, ex.: material da NASA) | paleta limitada, chapada, desbotada; diagramas com rótulos | logotipos/insígnias reais; texto em inglês de época |
| Manuais de campo e etiquetas industriais | fichas, carimbos, números de série, tipografia condensada | ruído excessivo que prejudique leitura |
| Quadrinhos europeus de linha clara | contorno uniforme, cores planas, sombras simples | hachuras pesadas; estilo de personagem de qualquer obra específica |
| Fotos reais da superfície lunar (domínio público) | sombras duras, pegadas, poeira em arco, horizonte curto | realismo fotográfico; tons totalmente neutros |

## Aplicação das seções 3 a 6 · A Lua acorda

- **Criaturas e cor.** Reserve verde mineral para as faces dos cristais e menta para luz interna. Basalto azulado, poeira cinza e cavidades escuras unem a fauna ao chão. A variedade rara usa âmbar e outra formação mineral. Teste de descoberta: distinguir salto e defesa em silhueta a 20 m.
- **Tripulação.** Preserve o traje de missão e recorte cada mochila com uma peça de trabalho. Teste de comunidade: identificar a tripulação de costas sem etiqueta. O jogador ganha marcas de resgate e a mesma roupa no veículo.
- **Base.** A bancada, os arcos de cultivo e o toldo devem ser reconhecíveis antes de ler a placa. Teste de progressão: a pé, aproximar-se pelo pátio e reconhecer cada atividade.
- **Arte, leitura e custo.** Mantenha a forma mineral ao fechar o geodo. Combine forma com cor, preserve o vermelho para alerta e use materiais compartilhados e grupos rígidos, sem luzes dinâmicas adicionais.

## Céu, tempestade e instrumentos
- O impacto do 2061 QK atingiu o interior do Brasil. Na abertura, a borda de rocha fundida deve ser reconhecível à distância. O Atlântico ainda azul separa as silhuetas queimadas da América do Sul e da África. Cinzas cruzam os oceanos. Detritos escapam pela borda do disco.
- A tempestade de Gagarin combina regolito, âmbar e descargas em verde mineral. A bobina da oficina e os disparos reduzem a poeira até revelar as planícies.
- O mostrador de direção é uma bússola em azul-petróleo sobre papel creme. Só a agulha gira. O Pulsador informa o saldo em números e barras. Gasto e recarga têm sinais, sons e cores próprios.
