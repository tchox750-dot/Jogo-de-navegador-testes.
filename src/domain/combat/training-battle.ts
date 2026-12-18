import { createBattle } from "./combat.engine";
import type { CombatUnit, SkillDefinition } from "./combat.types";

const trainingSkills: SkillDefinition[] = [
  {
    id: "wind-slash",
    name: "Corte de Vento",
    chakraCost: 35,
    power: 155,
    element: "wind",
    target: "single_enemy",
    status: { type: "knockdown", duration: 1 }
  },
  {
    id: "ember-shot",
    name: "Projétil Ígneo",
    chakraCost: 50,
    power: 185,
    element: "fire",
    target: "single_enemy",
    status: { type: "burn", duration: 2, potency: 0.08 }
  },
  {
    id: "sora-gale",
    name: "Rajada de Sora",
    chakraCost: 20,
    power: 125,
    element: "wind",
    target: "single_enemy",
    status: { type: "float", duration: 1 }
  },
  {
    id: "earth-needle",
    name: "Agulha de Terra",
    chakraCost: 25,
    power: 135,
    element: "earth",
    target: "single_enemy",
    status: { type: "heavy_wound", duration: 2 }
  }
];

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
  return createBattle({
    units: [
      unit("player", "Portador", "player", 1, 0, {
        characterId: "player", element: "wind", maxHp: 340, attack: 68, defense: 16, speed: 125,
        chakra: 45, skillIds: ["wind-slash", "ember-shot"]
      }),
      unit("sora", "Sora", "player", 0, 0, {
        characterId: "sora", element: "wind", maxHp: 270, attack: 54, defense: 12, speed: 85,
        skillIds: ["sora-gale"]
      }),
      unit("aya", "Aya", "player", 2, 0, {
        characterId: "aya", element: "earth", maxHp: 300, attack: 50, defense: 18, speed: 65,
        skillIds: ["earth-needle"]
      }),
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
    skills: trainingSkills,
    pursuitRules: [
      { id: "knockdown-to-float", attackerCharacterId: "sora", triggerStatus: "knockdown", skillId: "sora-gale" },
      { id: "float-to-heavy-wound", attackerCharacterId: "aya", triggerStatus: "float", skillId: "earth-needle" }
    ]
  });
}
