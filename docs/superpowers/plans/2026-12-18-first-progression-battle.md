# Plano: primeira batalha de progressão

## Objetivo

Adicionar um encontro distinto do Campo de Treinamento, jogável após vitória no treinamento, mantendo regras, IA e desbloqueios em TypeScript puro. A interface mostra o nome/resultado do encontro e preserva a progressão ao retornar à vila.

## Abordagens consideradas

- Reutilizar o Campo de Treinamento e trocar apenas os inimigos: pouco código, mas mistura tutorial e progressão e torna os fluxos difíceis de repetir.
- Criar fábrica própria para a emboscada e compartilhar a equipe inicial: mantém encontros independentes e evita duplicar habilidades/unidades do jogador. **Escolhida.**
- Codificar encontro e desbloqueios em React: descartada porque põe regras de domínio na apresentação.

## Decisões

- `training-battle.ts` e `progression-battle.ts` serão fábricas independentes que consomem uma equipe inicial comum.
- Vitória no treino libera `firstProgressionBattle`; derrota não libera. Vitória na emboscada registra `firstProgressionBattleCleared`. Voltar à vila mantém esses indicadores.
- A IA escolhe guarda própria, habilidades que iniciam uma perseguição e habilidades que continuam uma perseguição elegível; chakra é gasto apenas pela ação normal do motor.
- React escolhe a fábrica conforme ação de sessão e passa título/rótulo ao HUD. PixiJS usa rótulos neutros para ambas as equipes e mantém a grade compartilhada.
- Sem persistência/backend, arte final ou alteração do Campo de Treinamento além de extrair os dados compartilhados.

## Arquivos e responsabilidades

- `src/domain/combat/starting-team.ts`: equipe e habilidades iniciais compartilhadas.
- `src/domain/combat/training-battle.ts`: composição do encontro tutorial.
- `src/domain/combat/progression-battle.ts`: inimigos, habilidades e cadeia da emboscada.
- `src/domain/combat/enemy-ai.ts`: decisões determinísticas por papéis/estados e chakra disponível.
- `src/domain/game/game-session.ts`: encontro ativo e desbloqueios por resultado.
- `src/App.tsx`: ações de entrada, texto de progressão e metadados de encontro.
- `src/presentation/ui/CombatView.tsx`, `CombatHUD.tsx`, `src/presentation/pixi/CombatScene.ts`, `src/styles.css`: rótulos responsivos sem regras de progressão.
- `tests/unit/progression-battle.test.ts`, `game-session.test.ts`, `enemy-ai.test.ts`: composição, IA, correntes/status, bloqueios, vitória/derrota e retorno.

## Validação

Executar `npx tsc --noEmit`, `npx vitest run`, `npm run build`, `npm audit`, `git diff --check`; conferir no navegador a vila, tutorial, desbloqueio, batalha, combo, retorno e console. Publicar commits e abrir PR contra `main` após as verificações.
