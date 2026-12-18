export type TeamSide = "player" | "enemy";
export type Element = "fire" | "water" | "wind" | "lightning" | "earth";
export type StatusType = "burn" | "stun" | "guard" | "nyx" | "knockdown" | "float" | "repel" | "heavy_wound";
export type FormationPosition = { row: 0 | 1 | 2; column: 0 | 1 | 2 };
export type SkillTarget = "single_enemy" | "single_ally" | "self" | "all_enemies" | "enemy_row" | "enemy_column";

export interface ActiveStatus {
  type: StatusType;
  remainingTurns: number;
  potency?: number;
  sourceId?: string;
}

export interface CombatUnit {
  instanceId: string;
  characterId: string;
  name: string;
  side: TeamSide;
  position: FormationPosition;
  element: Element;
  maxHp: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  chakra: number;
  isAlive: boolean;
  statuses: ActiveStatus[];
  skillIds?: string[];
}

export interface SkillDefinition {
  id: string;
  name: string;
  chakraCost: number;
  power: number;
  element: Element;
  target: SkillTarget;
  status?: { type: StatusType; duration: number; potency?: number };
  isUltimate?: boolean;
}

export interface PursuitRule {
  id: string;
  attackerCharacterId: string;
  triggerElement?: Element;
  triggerStatus?: StatusType;
  skillId: string;
}

export interface CombatRules {
  maxChakra: number;
  basicAttackChakraGain: number;
  nyxChakraCost: number;
  nyxDuration: number;
  maxPursuitDepth: number;
  maxPursuitsPerAction: number;
  burnDamageRatio: number;
  elementalAdvantageMultiplier: number;
  elementalDisadvantageMultiplier: number;
}

export type CombatAction =
  | { type: "BASIC_ATTACK"; actorId: string; targetId: string }
  | { type: "USE_SKILL"; actorId: string; skillId: string; targetId: string }
  | { type: "USE_ULTIMATE"; actorId: string; skillId: string; targetId: string }
  | { type: "ACTIVATE_NYX"; actorId: string }
  | { type: "PASS"; actorId: string };

export type CombatEvent =
  | { type: "TURN_STARTED"; actorId: string; round: number }
  | { type: "DAMAGE"; sourceId: string; targetId: string; amount: number; element: Element }
  | { type: "HEAL"; sourceId: string; targetId: string; amount: number }
  | { type: "CHAKRA_CHANGED"; unitId: string; amount: number; current: number }
  | { type: "STATUS_APPLIED"; sourceId: string; targetId: string; status: ActiveStatus }
  | { type: "STATUS_EXPIRED"; targetId: string; statusType: StatusType }
  | { type: "UNIT_DEFEATED"; unitId: string }
  | { type: "PURSUIT_TRIGGERED"; attackerId: string; targetId: string; skillId: string; depth: number }
  | { type: "ACTION_SKIPPED"; actorId: string; reason: string }
  | { type: "ACTION_REJECTED"; actorId: string; reason: string }
  | { type: "BATTLE_WON" }
  | { type: "BATTLE_LOST" };

export type BattleOutcome = "ongoing" | "victory" | "defeat";

export interface BattleState {
  units: CombatUnit[];
  turnOrder: string[];
  activeUnitId: string | null;
  round: number;
  outcome: BattleOutcome;
  events: CombatEvent[];
  rules: CombatRules;
  pursuitRules: PursuitRule[];
  skills: SkillDefinition[];
}

export interface CombatResult {
  state: BattleState;
  events: CombatEvent[];
  accepted: boolean;
  reason?: string;
}
