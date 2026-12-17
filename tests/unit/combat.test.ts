import { describe, expect, it } from "vitest";
import { createBattle, executeAction } from "../../src/domain/combat/combat.engine";
import type { CombatUnit, PursuitRule, SkillDefinition } from "../../src/domain/combat/combat.types";

function unit(overrides: Partial<CombatUnit> & Pick<CombatUnit, "instanceId" | "side" | "position">): CombatUnit {
  return {
    instanceId: overrides.instanceId,
    characterId: overrides.characterId ?? overrides.instanceId,
    name: overrides.name ?? overrides.instanceId,
    side: overrides.side,
    position: overrides.position,
    element: overrides.element ?? "fire",
    maxHp: overrides.maxHp ?? 100,
    hp: overrides.hp ?? 100,
    attack: overrides.attack ?? 20,
    defense: overrides.defense ?? 0,
    speed: overrides.speed ?? 10,
    chakra: overrides.chakra ?? 0,
    isAlive: overrides.isAlive ?? true,
    statuses: overrides.statuses ?? [],
    skillIds: overrides.skillIds
  };
}

const player = () => unit({
  instanceId: "hero", characterId: "player", side: "player",
  position: { row: 1, column: 1 }, speed: 100, chakra: 100, element: "wind"
});
const enemy = (overrides: Partial<CombatUnit> = {}) => unit({
  instanceId: "enemy", side: "enemy",
  position: { row: 1, column: 1 }, speed: 10, ...overrides
});

describe("combat engine", () => {
  it("createBattle não modifica as unidades recebidas", () => {
    const input = [player(), enemy()];
    const snapshot = structuredClone(input);
    createBattle({ units: input });
    expect(input).toEqual(snapshot);
  });

  it("rejeita posições duplicadas na mesma equipe", () => {
    const a = player();
    const b = unit({ instanceId: "ally", side: "player", position: { row: 1, column: 1 } });
    expect(() => createBattle({ units: [a, b, enemy()] })).toThrow(/mesma posição/);
  });

  it("permite coordenadas iguais em equipes opostas", () => {
    expect(() => createBattle({ units: [player(), enemy()] })).not.toThrow();
  });

  it("aplica burn no início do turno e reduz sua duração", () => {
    const burned = enemy({
      speed: 200,
      hp: 100,
      statuses: [{ type: "burn", remainingTurns: 2, potency: 0.2, sourceId: "hero" }]
    });
    const state = createBattle({ units: [player(), burned] });
    const current = state.units.find(item => item.instanceId === "enemy")!;
    expect(current.hp).toBe(80);
    expect(current.statuses.find(status => status.type === "burn")?.remainingTurns).toBe(1);
  });

  it("stun de duração 1 ainda pula o turno antes de expirar", () => {
    const stunned = enemy({
      speed: 200,
      statuses: [{ type: "stun", remainingTurns: 1 }]
    });
    const state = createBattle({ units: [player(), stunned] });
    expect(state.units.find(item => item.instanceId === "enemy")?.statuses).toHaveLength(0);
    expect(state.events.some(event => event.type === "ACTION_SKIPPED" && event.actorId === "enemy")).toBe(true);
    expect(state.activeUnitId).toBe("hero");
  });

  it("ação inválida não altera o estado original", () => {
    const state = createBattle({ units: [player(), enemy()] });
    const snapshot = structuredClone(state);
    const result = executeAction(state, {
      type: "BASIC_ATTACK", actorId: "hero", targetId: "hero"
    });
    expect(result.accepted).toBe(false);
    expect(state).toEqual(snapshot);
    expect(result.state).toBe(state);
  });

  it("ataque básico usa o elemento do protagonista e recupera chakra", () => {
    const state = createBattle({ units: [player(), enemy()] });
    const result = executeAction(state, { type: "BASIC_ATTACK", actorId: "hero", targetId: "enemy" });
    expect(result.accepted).toBe(true);
    expect(result.events).toContainEqual(expect.objectContaining({
      type: "DAMAGE", sourceId: "hero", targetId: "enemy", element: "wind"
    }));
    expect(result.state.units.find(item => item.instanceId === "hero")?.chakra).toBe(100);
  });

  it("Nyx dura três turnos próprios após a ativação", () => {
    const hero = player();
    const ally = unit({ instanceId: "ally", side: "player", position: { row: 0, column: 0 }, speed: 90 });
    const foe = enemy({ speed: 80 });
    let state = createBattle({ units: [hero, ally, foe] });

    const activation = executeAction(state, { type: "ACTIVATE_NYX", actorId: "hero" });
    expect(activation.accepted).toBe(true);
    state = activation.state;
    expect(state.units.find(item => item.instanceId === "hero")?.statuses.find(s => s.type === "nyx")?.remainingTurns).toBe(3);

    for (let ownTurn = 2; ownTurn >= 0; ownTurn--) {
      let safety = 0;
      while (state.activeUnitId !== "hero" && safety++ < 5) {
        const actorId = state.activeUnitId!;
        state = executeAction(state, { type: "PASS", actorId }).state;
      }
      expect(state.activeUnitId).toBe("hero");
      state = executeAction(state, { type: "PASS", actorId: "hero" }).state;
      const nyx = state.units.find(item => item.instanceId === "hero")?.statuses.find(s => s.type === "nyx");
      if (ownTurn > 0) expect(nyx?.remainingTurns).toBe(ownTurn);
      else expect(nyx).toBeUndefined();
    }
  });

  it("ativa vitória quando todos os inimigos são derrotados", () => {
    const state = createBattle({ units: [player(), enemy({ hp: 1, defense: 0 })] });
    const result = executeAction(state, { type: "BASIC_ATTACK", actorId: "hero", targetId: "enemy" });
    expect(result.state.outcome).toBe("victory");
    expect(result.events.some(event => event.type === "BATTLE_WON")).toBe(true);
  });

  it("ativa derrota quando todos os jogadores são derrotados", () => {
    const hero = player();
    hero.hp = 1;
    const foe = enemy({ speed: 200, attack: 100 });
    const state = createBattle({ units: [hero, foe] });
    const result = executeAction(state, { type: "BASIC_ATTACK", actorId: "enemy", targetId: "hero" });
    expect(result.state.outcome).toBe("defeat");
    expect(result.events.some(event => event.type === "BATTLE_LOST")).toBe(true);
  });

  it("só dispara perseguição com aliado vivo da mesma equipe", () => {
    const ally = unit({ instanceId: "sora", characterId: "sora", side: "player", position: { row: 0, column: 0 }, speed: 5 });
    const skills: SkillDefinition[] = [{
      id: "sora-follow", name: "Corte Veloz", chakraCost: 0, power: 50,
      element: "wind", target: "single_enemy"
    }];
    const rules: PursuitRule[] = [{
      id: "sora-wind", attackerCharacterId: "sora", triggerElement: "wind", skillId: "sora-follow"
    }];
    const state = createBattle({ units: [player(), ally, enemy({ hp: 100 })], skills, pursuitRules: rules });
    const result = executeAction(state, { type: "BASIC_ATTACK", actorId: "hero", targetId: "enemy" });
    expect(result.events.some(event => event.type === "PURSUIT_TRIGGERED" && event.attackerId === "sora")).toBe(true);

    const deadAlly = { ...ally, isAlive: false, hp: 0 };
    const noPursuitState = createBattle({ units: [player(), deadAlly, enemy({ hp: 100 })], skills, pursuitRules: rules });
    const noPursuit = executeAction(noPursuitState, { type: "BASIC_ATTACK", actorId: "hero", targetId: "enemy" });
    expect(noPursuit.events.some(event => event.type === "PURSUIT_TRIGGERED")).toBe(false);
  });
});
