import { describe, expect, it } from "vitest";
import { executeAction } from "../../src/domain/combat/combat.engine";
import {
  createInitialGameSession,
  transitionGameSession
} from "../../src/domain/game/game-session";

function unlockCombat() {
  let session = createInitialGameSession();
  session = transitionGameSession(session, { type: "TALK_TO_NPC", npcId: "mira" });
  session = transitionGameSession(session, { type: "TALK_TO_NPC", npcId: "merchant" });
  return session;
}

describe("sessão de jogo vila e combate", () => {
  it("só entra no Campo de Treinamento após a missão liberar combate", () => {
    const initial = createInitialGameSession();
    const blocked = transitionGameSession(initial, { type: "ENTER_TRAINING" });

    expect(blocked).toBe(initial);

    const unlocked = unlockCombat();
    const entered = transitionGameSession(unlocked, { type: "ENTER_TRAINING" });

    expect(entered.screen).toBe("combat");
    expect(entered.battle?.units).toHaveLength(6);
    expect(entered.battle?.units.filter(unit => unit.side === "player")).toHaveLength(3);
    expect(entered.battle?.units.filter(unit => unit.side === "enemy")).toHaveLength(3);
  });

  it("execução de turno atualiza a batalha e voltar preserva a missão", () => {
    const entered = transitionGameSession(unlockCombat(), { type: "ENTER_TRAINING" });
    const battle = entered.battle!;
    const target = battle.units.find(unit => unit.side === "enemy")!;
    const result = executeAction(battle, {
      type: "BASIC_ATTACK",
      actorId: battle.activeUnitId!,
      targetId: target.instanceId
    });
    const updated = transitionGameSession(entered, { type: "BATTLE_UPDATED", battle: result.state });
    const returned = transitionGameSession(updated, { type: "RETURN_TO_VILLAGE" });

    expect(result.accepted).toBe(true);
    expect(result.events.some(event => event.type === "DAMAGE")).toBe(true);
    expect(updated.battle?.units.find(unit => unit.instanceId === target.instanceId)?.hp).toBeLessThan(target.hp);
    expect(returned.screen).toBe("village");
    expect(returned.battle).toBeNull();
    expect(returned.quest).toEqual(unlockCombat().quest);
  });
});
