# Moonhold na Steam

Pesquisa de 24/12/2026, na documentação do Steamworks. Regras mudam: confira na hora de preencher.

## O caminho

| Etapa | Quem faz | Tempo |
|---|---|---|
| 1. Cadastro no Steam Direct: contrato, taxa, banco, imposto e identidade | Você | A verificação leva dias; pode pedir documentos |
| 2. Versão de computador do jogo (hoje ele é um site) | Código | — |
| 3. Conquistas, save na nuvem e janela da Steam (overlay) | Código | — |
| 4. Página da loja: textos, imagens e trailer | Você, com o material do jogo | Revisão: 3 a 5 dias úteis |
| 5. Página "Em breve" no ar | Automático | Mínimo de 2 semanas |
| 6. Revisão do jogo e lançamento | Valve | 1 a 5 dias |

**Prazo mínimo:** 30 dias entre pagar a taxa e lançar.

## Custo

- US$ 100 por jogo (ou o equivalente em reais). Não é reembolsável, mas volta quando o jogo passa de US$ 1.000 de receita ajustada.
- O nome da conta no banco tem que ser igual ao do documento.
- O formulário de imposto define quanto fica retido nos EUA. Vale falar com um contador antes.

## Uso de IA: precisa declarar

A pesquisa de conteúdo pergunta sobre IA generativa em tudo o que o jogador vê ou ouve. O aviso aparece na página da loja. No Moonhold entram:

- Vozes (Kokoro).
- Modelos 3D feitos com ajuda de IA (peças do Blender e as feras em `FaunaMesh.ts`).
- Textos, falas, sons e música feitos com ajuda de IA.

O jogo não gera nada com IA enquanto roda. `ASSETS.md` já registra a origem e a licença de cada item.

## Imagens da loja

| Imagem | Tamanho |
|---|---|
| Cápsula do cabeçalho | 920 × 430 |
| Cápsula pequena | 462 × 174 (o nome tem que dar para ler) |
| Cápsula principal | 1232 × 706 |
| Cápsula vertical | 748 × 896 |
| Capturas de tela | Pelo menos 5, em 1920 × 1080 ou mais, só do jogo de verdade |

Nas cápsulas só vai o nome do jogo, sem frases. Um trailer curto não apareceu como obrigatório na documentação lida, mas é muito recomendado.

## Versão de computador

- **Electron:** leva o próprio navegador junto, então o jogo roda igual em qualquer Windows. O instalador fica maior (perto de 100 MB a mais).
- **steamworks.js:** liga as conquistas, o save na nuvem e o overlay.
- **Já está pronto para isso:** o jogo solta o evento `moonhold:achievement` com o id de cada conquista. Os ids `ach-*` não mudam mais.
- **Falta fazer:** janela em tela cheia, botão de sair no menu, save em arquivo (hoje fica no navegador), jogar sem internet, ícone e o envio pelo SteamPipe.

## Antes de pagar a taxa

- [ ] FPS medido em um computador fraco (tecla F3): colônia, luta do Devorador e os dois planetas.
- [ ] Mais 5 pessoas jogando do começo ao fim, sem ajuda.
- [ ] Nome "Moonhold" conferido na loja da Steam e no INPI.
- [ ] Decidir: lançamento completo ou Acesso Antecipado, preço, e se vai ter demo.
- [ ] Resposta boa no itch.io (critérios em `ITCH.md`).
