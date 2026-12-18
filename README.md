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

- `src/domain/combat`: regras puras de combate, tipos e IA inicial.
- `src/presentation/pixi`: cenas PixiJS, grade e animações.
- `src/presentation/ui`: HUD e seleção de alvo React.
- `tests/unit`: testes do motor de combate.

## Escopo atual

A vila é um protótipo geométrico inicial: mapa 2D com câmera de acompanhamento, movimento, colisão simples na base das construções e interação por proximidade. Os personagens e construções ainda usam formas vetoriais temporárias; não há sprites finais, pathfinding, servidor autoritativo, persistência, multiplayer ou combate conectado à vila.

O motor de combate é independente de React/PixiJS. A cena de batalha, HUD e IA são bases iniciais e ainda precisam ser conectadas a um fluxo completo de combate dentro do jogo.

## Arquitetura

- React: interface, HUD, diálogos e menus.
- PixiJS: renderização do mundo e cenas de combate.
- TypeScript: domínio, apresentação e contratos.
- Vitest: testes unitários do domínio.
- Vite: desenvolvimento e build.
