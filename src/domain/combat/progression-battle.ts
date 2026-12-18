import { createBattle } from "./combat.engine";
import type { CombatUnit, SkillDefinition } from "./combat.types";
import { createStartingTeam } from "./starting-team";

function enemy(
  instanceId: string,
  name: string,
  characterId: string,
  row: 0 | 1 | 2,
  stats: Pick<CombatUnit, "element" | "maxHp" | "attack" | "defense" | "speed" | "skillIds"> & { chakra: number }
): CombatUnit {
  return {
    instanceId,
    name,
    characterId,
    side: "enemy",
    position: { row, column: 2 },
    ...stats,
    hp: stats.maxHp,
    isAlive: true,
    statuses: []
  };
}

const enemySkills: SkillDefinition[] = [
  {
    id: "frontier-guard", name: "Postura de Muralha", chakraCost: 30, power: 0,
    element: "earth", target: "self", status: { type: "guard", duration: 2 }
  },
  {
    id: "frontier-charge", name: "Carga Derrubante", chakraCost: 30, power: 130,
    element: "earth", target: "single_enemy", status: { type: "knockdown", duration: 1 }
  },
  {
    id: "border-followup", name: "Corte em Mergulho", chakraCost: 25, power: 110,
    element: "wind", target: "single_enemy", status: { type: "float", duration: 1 }
  },
  {
    id: "border-cut", name: "Lâmina de Emboscada", chakraCost: 15, power: 105,
    element: "lightning", target: "single_enemy", status: { type: "heavy_wound", duration: 2 }
  },
  {
    id: "veil-seal", name: "Selo do Véu", chakraCost: 60, power: 150,
    element: "water", target: "single_enemy", status: { type: "heavy_wound", duration: 2 }
  },
  {
    id: "veil-seal-followup", name: "Ruptura Seladora", chakraCost: 20, power: 95,
    element: "water", target: "single_enemy", status: { type: "heavy_wound", duration: 2 }
  }
];

export function createProgressionBattle() {
  const startingTeam = createStartingTeam();
  return createBattle({
    units: [
      ...startingTeam.units,
      enemy("frontier-bruiser", "Brutamontes da Fronteira", "frontier-bruiser", 1, {
        element: "earth", maxHp: 390, attack: 52, defense: 22, speed: 105, chakra: 65,
        skillIds: ["frontier-guard", "frontier-charge"]
      }),
      enemy("frontier-runner", "Batedora Renegada", "frontier-runner", 0, {
        element: "wind", maxHp: 285, attack: 46, defense: 12, speed: 95, chakra: 55,
        skillIds: ["border-followup", "border-cut"]
      }),
      enemy("frontier-sealer", "Selador do Véu", "frontier-sealer", 2, {
        element: "water", maxHp: 320, attack: 42, defense: 16, speed: 72, chakra: 65,
        skillIds: ["veil-seal", "veil-seal-followup"]
      })
    ],
    skills: [...startingTeam.skills, ...enemySkills],
    pursuitRules: [
      ...startingTeam.pursuitRules,
      { id: "frontier-knockdown-to-float", attackerCharacterId: "frontier-runner", triggerStatus: "knockdown", skillId: "border-followup" },
      { id: "frontier-float-to-wound", attackerCharacterId: "frontier-sealer", triggerStatus: "float", skillId: "veil-seal-followup" }
    ]
  });
}
