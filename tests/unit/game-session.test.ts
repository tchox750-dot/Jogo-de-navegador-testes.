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

function winBattle(battle: NonNullable<ReturnType<typeof createInitialGameSession>["battle"]>) {
  const targetId = battle.units.find(unit => unit.side === "enemy")!.instanceId;
  const prepared = {
    ...battle,
    activeUnitId: "player",
    units: battle.units.map(unit => unit.side !== "enemy"
      ? unit
      : unit.instanceId === targetId ? { ...unit, hp: 1 } : { ...unit, hp: 0, isAlive: false })
  };
  return executeAction(prepared, { type: "BASIC_ATTACK", actorId: "player", targetId }).state;
}

function loseBattle(battle: NonNullable<ReturnType<typeof createInitialGameSession>["battle"]>) {
  const actorId = battle.units.find(unit => unit.side === "enemy")!.instanceId;
  const prepared = {
    ...battle,
    activeUnitId: actorId,
    units: battle.units.map(unit => unit.side !== "player"
      ? unit
      : unit.instanceId === "player" ? { ...unit, hp: 1 } : { ...unit, hp: 0, isAlive: false })
  };
  return executeAction(prepared, { type: "BASIC_ATTACK", actorId, targetId: "player" }).state;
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

  it("libera a batalha de progressão após vencer o treino e preserva vitórias ao retornar", () => {
    const unlocked = unlockCombat();
    expect(unlocked.progression.firstProgressionBattleUnlocked).toBe(false);
    expect(transitionGameSession(unlocked, { type: "ENTER_PROGRESSION_BATTLE" })).toBe(unlocked);

    const training = transitionGameSession(unlocked, { type: "ENTER_TRAINING" });
    const trainingVictory = transitionGameSession(training, {
      type: "BATTLE_UPDATED", battle: winBattle(training.battle!)
    });
    expect(trainingVictory.progression).toEqual({
      trainingCleared: true,
      firstProgressionBattleUnlocked: true,
      firstProgressionBattleCleared: false
    });
    expect(trainingVictory.encounter).toBe("training");

    const villageAfterTraining = transitionGameSession(trainingVictory, { type: "RETURN_TO_VILLAGE" });
    const progression = transitionGameSession(villageAfterTraining, { type: "ENTER_PROGRESSION_BATTLE" });
    expect(progression.encounter).toBe("first_progression");
    expect(progression.battle?.units.find(unit => unit.side === "enemy")?.characterId).toBe("frontier-bruiser");

    const defeat = transitionGameSession(progression, {
      type: "BATTLE_UPDATED", battle: loseBattle(progression.battle!)
    });
    const afterDefeat = transitionGameSession(defeat, { type: "RETURN_TO_VILLAGE" });
    expect(afterDefeat.progression.firstProgressionBattleCleared).toBe(false);
    expect(afterDefeat.progression.firstProgressionBattleUnlocked).toBe(true);

    const retry = transitionGameSession(afterDefeat, { type: "ENTER_PROGRESSION_BATTLE" });
    const victory = transitionGameSession(retry, {
      type: "BATTLE_UPDATED", battle: winBattle(retry.battle!)
    });
    const afterVictory = transitionGameSession(victory, { type: "RETURN_TO_VILLAGE" });
    expect(afterVictory.progression.firstProgressionBattleCleared).toBe(true);
    expect(afterVictory.quest).toEqual(unlocked.quest);
    expect(afterVictory.screen).toBe("village");
    expect(afterVictory.encounter).toBeNull();
  });
});
