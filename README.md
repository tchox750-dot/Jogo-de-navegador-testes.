# Véus — Crônicas do Vale Sereno

Primeira fundação jogável construída diretamente em **React + TypeScript + PixiJS 8**.

## Requisitos

- Node.js 22+
- npm

## Executar

```bash
npm install
npm run dev
```

Verificações:

```bash
npm run typecheck
npm run test:run
npm run build
```

## Controles da vila

- **WASD / Setas:** movimentar
- **Shift:** correr
- **E:** conversar com NPC próximo (Mira ou Mercador)
- **Clique / toque:** caminhar até o ponto selecionado

## Estrutura

- `src/domain/combat`: regras puras de combate, equipe inicial compartilhada, encontros e IA determinística.
- `src/domain/game`: estado da sessão, desbloqueios e resultados de progressão.
- `src/presentation/pixi`: cenas PixiJS, grade e animações.
- `src/presentation/ui`: HUD e seleção de alvo React.
- `tests/unit`: testes do motor, encontros, IA e estado de progressão.

## Fluxo jogável

A vila usa formas vetoriais provisórias e oferece movimentação, câmera, colisão na base das construções e conversa com Mira e o Mercador. Concluir o treinamento libera a **Emboscada na Fronteira**, um encontro de progressão separado com guarda, habilidades de status e perseguições inimigas. A vitória ou derrota aparece no HUD, e o retorno à vila preserva os desbloqueios.

Ainda não há sprites finais, pathfinding, servidor autoritativo, persistência, multiplayer ou backend. O motor de combate, encontros, IA e progressão permanecem independentes de React/PixiJS.

## Arquitetura

- React: interface, HUD, diálogos e menus.
- PixiJS: renderização do mundo e cenas de combate.
- TypeScript: domínio, apresentação e contratos.
- Vitest: testes unitários do domínio.
- Vite: desenvolvimento e build.
