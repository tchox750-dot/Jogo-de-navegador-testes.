import { describe, expect, it } from "vitest";
import { createProgressionBattle } from "../../src/domain/combat/progression-battle";
import { chooseEnemyAction } from "../../src/domain/combat/enemy-ai";

describe("IA tática inimiga", () => {
  it("escolhe uma habilidade de continuação quando um alvo está derrubado", () => {
    const battle = createProgressionBattle();
    const target = battle.units.find(unit => unit.instanceId === "player")!;
    target.statuses.push({ type: "knockdown", remainingTurns: 1 });
    const runner = battle.units.find(unit => unit.instanceId === "frontier-runner")!;

    const action = chooseEnemyAction({ ...battle, activeUnitId: runner.instanceId });

    expect(action).toMatchObject({
      type: "USE_SKILL", actorId: runner.instanceId, skillId: "border-followup", targetId: target.instanceId
    });
  });
});
