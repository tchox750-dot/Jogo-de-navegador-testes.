import { describe, expect, it } from "vitest";
import { executeAction } from "../../src/domain/combat/combat.engine";
import { createTrainingBattle } from "../../src/domain/combat/training-battle";

describe("batalha do Campo de Treinamento", () => {
  it("liga Corte de Vento a uma perseguição em cadeia de Sora e Aya", () => {
    const state = createTrainingBattle();
    const result = executeAction(state, {
      type: "USE_SKILL", actorId: "player", skillId: "wind-slash", targetId: "scout"
    });

    expect(result.accepted).toBe(true);
    expect(result.events.filter(event => event.type === "PURSUIT_TRIGGERED").map(event => event.attackerId)).toEqual(["sora", "aya"]);
    expect(result.events.filter(event => event.type === "STATUS_APPLIED").map(event => event.status.type)).toEqual(["knockdown", "float", "heavy_wound"]);
    expect(result.state.units.find(unit => unit.instanceId === "scout")?.hp).toBe(49);
    expect(result.state.units.find(unit => unit.instanceId === "player")?.chakra).toBe(10);
    expect(result.state.activeUnitId).toBe("scout");
  });
});
