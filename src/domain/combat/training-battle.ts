import { createBattle } from "./combat.engine";
import type { CombatUnit } from "./combat.types";
import { createStartingTeam } from "./starting-team";

function unit(
  instanceId: string,
  name: string,
  side: CombatUnit["side"],
  row: 0 | 1 | 2,
  column: 0 | 1 | 2,
  stats: Pick<CombatUnit, "characterId" | "element" | "maxHp" | "attack" | "defense" | "speed" | "skillIds"> & { chakra?: number }
): CombatUnit {
  return {
    instanceId,
    name,
    side,
    position: { row, column },
    ...stats,
    hp: stats.maxHp,
    chakra: stats.chakra ?? 0,
    isAlive: true,
    statuses: []
  };
}

export function createTrainingBattle() {
  const startingTeam = createStartingTeam();
  return createBattle({
    units: [
      ...startingTeam.units,
      unit("scout", "Batedor de Treino", "enemy", 0, 2, {
        characterId: "scout", element: "fire", maxHp: 255, attack: 37, defense: 10, speed: 105,
        skillIds: []
      }),
      unit("guard", "Guarda de Treino", "enemy", 1, 2, {
        characterId: "guardian", element: "earth", maxHp: 310, attack: 32, defense: 16, speed: 75,
        skillIds: []
      }),
      unit("adept", "Aprendiz de Treino", "enemy", 2, 2, {
        characterId: "adept", element: "water", maxHp: 245, attack: 35, defense: 9, speed: 55,
        skillIds: []
      })
    ],
    skills: startingTeam.skills,
    pursuitRules: startingTeam.pursuitRules
  });
}
