import type { CombatUnit, PursuitRule, SkillDefinition } from "./combat.types";

function unit(
  instanceId: string,
  name: string,
  characterId: string,
  row: 0 | 1 | 2,
  stats: Pick<CombatUnit, "element" | "maxHp" | "attack" | "defense" | "speed" | "skillIds"> & { chakra?: number }
): CombatUnit {
  return {
    instanceId,
    name,
    characterId,
    side: "player",
    position: { row, column: 0 },
    ...stats,
    hp: stats.maxHp,
    chakra: stats.chakra ?? 0,
    isAlive: true,
    statuses: []
  };
}

const skills: SkillDefinition[] = [
  {
    id: "wind-slash", name: "Corte de Vento", chakraCost: 35, power: 155,
    element: "wind", target: "single_enemy", status: { type: "knockdown", duration: 1 }
  },
  {
    id: "ember-shot", name: "Projétil Ígneo", chakraCost: 50, power: 185,
    element: "fire", target: "single_enemy", status: { type: "burn", duration: 2, potency: 0.08 }
  },
  {
    id: "sora-gale", name: "Rajada de Sora", chakraCost: 20, power: 125,
    element: "wind", target: "single_enemy", status: { type: "float", duration: 1 }
  },
  {
    id: "earth-needle", name: "Agulha de Terra", chakraCost: 25, power: 135,
    element: "earth", target: "single_enemy", status: { type: "heavy_wound", duration: 2 }
  }
];

const pursuitRules: PursuitRule[] = [
  { id: "knockdown-to-float", attackerCharacterId: "sora", triggerStatus: "knockdown", skillId: "sora-gale" },
  { id: "float-to-heavy-wound", attackerCharacterId: "aya", triggerStatus: "float", skillId: "earth-needle" }
];

export function createStartingTeam(): {
  units: CombatUnit[];
  skills: SkillDefinition[];
  pursuitRules: PursuitRule[];
} {
  return {
    units: [
      unit("player", "Portador", "player", 1, {
        element: "wind", maxHp: 340, attack: 68, defense: 16, speed: 125,
        chakra: 45, skillIds: ["wind-slash", "ember-shot"]
      }),
      unit("sora", "Sora", "sora", 0, {
        element: "wind", maxHp: 270, attack: 54, defense: 12, speed: 85,
        skillIds: ["sora-gale"]
      }),
      unit("aya", "Aya", "aya", 2, {
        element: "earth", maxHp: 300, attack: 50, defense: 18, speed: 65,
        skillIds: ["earth-needle"]
      })
    ],
    skills: skills.map(skill => ({ ...skill, status: skill.status ? { ...skill.status } : undefined })),
    pursuitRules: pursuitRules.map(rule => ({ ...rule }))
  };
}
