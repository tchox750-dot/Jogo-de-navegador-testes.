import { describe, expect, it } from "vitest";
import { adaptCombatEvent } from "../../src/presentation/combat/combat-event.adapter";

describe("adaptador visual de eventos de combate", () => {
  it("transforma dano em avanço e feedback no alvo", () => {
    const commands = adaptCombatEvent({
      type: "DAMAGE", sourceId: "hero", targetId: "scout", amount: 42, element: "wind"
    });

    expect(commands).toEqual([
      { kind: "attack", sourceId: "hero", targetId: "scout" },
      { kind: "damage", targetId: "scout", amount: 42 }
    ]);
  });

  it("mantém derrota e resultado como feedback visual", () => {
    expect(adaptCombatEvent({ type: "UNIT_DEFEATED", unitId: "scout" })).toEqual([
      { kind: "defeat", targetId: "scout" }
    ]);
    expect(adaptCombatEvent({ type: "BATTLE_WON" })).toEqual([
      { kind: "result", result: "victory" }
    ]);
  });

  it("preserva a profundidade de cada elo da perseguição na animação", () => {
    expect(adaptCombatEvent({
      type: "PURSUIT_TRIGGERED", attackerId: "sora", targetId: "scout", skillId: "sora-gale", depth: 2
    })).toEqual([{ kind: "pursuit", sourceId: "sora", targetId: "scout", depth: 2 }]);
  });
});
