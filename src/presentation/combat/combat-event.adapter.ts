import type { CombatEvent } from "../../domain/combat/combat.types";
import type { AnimationCommand } from "./combat-animation.types";

export function adaptCombatEvent(event: CombatEvent): AnimationCommand[] {
  switch (event.type) {
    case "DAMAGE": return [
      { kind: "attack", sourceId: event.sourceId, targetId: event.targetId },
      { kind: "damage", targetId: event.targetId, amount: event.amount }
    ];
    case "UNIT_DEFEATED": return [{ kind: "defeat", targetId: event.unitId }];
    case "STATUS_APPLIED": return [{ kind: "status", targetId: event.targetId, status: event.status.type }];
    case "TURN_STARTED": return [{ kind: "turn", actorId: event.actorId }];
    case "PURSUIT_TRIGGERED": return [{ kind: "pursuit", sourceId: event.attackerId, targetId: event.targetId, depth: event.depth }];
    case "ACTION_SKIPPED": return [{ kind: "notice", message: event.reason }];
    case "ACTION_REJECTED": return [{ kind: "notice", message: event.reason }];
    case "BATTLE_WON": return [{ kind: "result", result: "victory" }];
    case "BATTLE_LOST": return [{ kind: "result", result: "defeat" }];
    case "HEAL":
    case "CHAKRA_CHANGED":
    case "STATUS_EXPIRED":
      return [];
  }
}
