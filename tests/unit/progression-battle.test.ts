import { describe, expect, it } from "vitest";
import { executeAction } from "../../src/domain/combat/combat.engine";
import { chooseEnemyAction } from "../../src/domain/combat/enemy-ai";
import { createProgressionBattle } from "../../src/domain/combat/progression-battle";
import type { CombatEvent } from "../../src/domain/combat/combat.types";

describe("primeira batalha de progressão", () => {
  it("inicia um encontro distinto com duas formações 3×3 e cadeia de estados", () => {
    const battle = createProgressionBattle();

    expect(battle.units).toHaveLength(6);
    expect(battle.units.filter(unit => unit.side === "player")).toHaveLength(3);
    expect(battle.units.filter(unit => unit.side === "enemy").map(unit => unit.name)).toEqual([
      "Brutamontes da Fronteira", "Batedora Renegada", "Selador do Véu"
    ]);
    expect(battle.pursuitRules.filter(rule => rule.id.startsWith("frontier-")).map(rule => rule.triggerStatus)).toEqual(["knockdown", "float"]);
    expect(battle.skills.some(skill => skill.chakraCost >= 50)).toBe(true);
  });

  it("executa a corrente de perseguições do jogador contra os inimigos reais do encontro", () => {
    const battle = createProgressionBattle();
    const result = executeAction(battle, {
      type: "USE_SKILL", actorId: "player", skillId: "wind-slash", targetId: "frontier-bruiser"
    });

    expect(result.accepted).toBe(true);
    expect(result.events.filter(event => event.type === "PURSUIT_TRIGGERED").map(event => event.attackerId)).toEqual(["sora", "aya"]);
    expect(result.events
      .filter((event): event is Extract<CombatEvent, { type: "STATUS_APPLIED" }> =>
        event.type === "STATUS_APPLIED" && event.targetId === "frontier-bruiser")
      .map(event => event.status.type)).toEqual([
      "knockdown", "float", "heavy_wound"
    ]);
  });

  it("IA usa guarda e ataque de chakra, pagando apenas o custo da ação executada", () => {
    let battle = createProgressionBattle();
    const guard = battle.units.find(unit => unit.instanceId === "frontier-bruiser")!;
    battle = { ...battle, activeUnitId: guard.instanceId };

    const guardAction = chooseEnemyAction(battle);
    expect(guardAction).toMatchObject({ type: "USE_SKILL", actorId: guard.instanceId, targetId: guard.instanceId });
    const guarded = executeAction(battle, guardAction!);
    expect(guarded.accepted).toBe(true);
    expect(guarded.state.units.find(unit => unit.instanceId === guard.instanceId)?.chakra).toBe(35);
    expect(guarded.state.units.find(unit => unit.instanceId === guard.instanceId)?.statuses.some(status => status.type === "guard")).toBe(true);

    const sealer = guarded.state.units.find(unit => unit.instanceId === "frontier-sealer")!;
    const sealerTurn = { ...guarded.state, activeUnitId: sealer.instanceId };
    const sealerAction = chooseEnemyAction(sealerTurn);
    expect(sealerAction).toMatchObject({ type: "USE_SKILL", actorId: sealer.instanceId, skillId: "veil-seal" });
    const sealed = executeAction(sealerTurn, sealerAction!);
    expect(sealed.state.units.find(unit => unit.instanceId === sealer.instanceId)?.chakra).toBe(5);
  });
});
