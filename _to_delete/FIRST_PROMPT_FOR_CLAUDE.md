# Primeiro prompt recomendado para Claude Code

Estou iniciando o protótipo do jogo LUNAR COLONY. Leia completamente `README.md`, `PRD.md`, `GAME_DESIGN.md`, `TECHNICAL_ARCHITECTURE.md`, `ROADMAP.md`, `DECISIONS.md` e `CLAUDE.md` antes de alterar qualquer arquivo.

Quero usar Three.js + TypeScript + Vite para validar o jogo no navegador. O objetivo atual é validar um jogo single-player de exploração e colonização lunar, começando com uma área pequena, movimento em baixa gravidade e um loop de descoberta. Não implemente multiplayer nem sistemas que ainda não estejam no milestone atual.

**Sua tarefa agora é somente executar a Milestone 0 do `ROADMAP.md`.**

Antes de codificar:
1. inspecione o repositório e verifique se já existem arquivos ou configurações;
2. indique o que será preservado e quais arquivos serão criados/alterados;
3. confirme as versões/dependências recomendadas consultando documentação oficial atual, sem instalar bibliotecas extras desnecessárias.

Implemente a fundação mínima: Vite, TypeScript, Three.js, cena, câmera, renderer, resize e loop de renderização. Inclua um chão temporário, iluminação e uma cena simples que deixe visível que o projeto funciona. Não crie personagem, inventário, construção, multiplayer, NPCs ou mundo procedural ainda.

Depois:
- execute o build de produção;
- informe exatamente os comandos para instalar e executar;
- descreva como verificar no navegador;
- liste arquivos alterados;
- indique qualquer limitação ou teste que não conseguiu executar.

Mantenha o código simples, modular e fácil de evoluir. Não adicione abstrações só por precaução. Se algum requisito estiver ambíguo, faça a suposição mais simples e reversível, registrando-a em `DECISIONS.md`.
