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

  it("habilidade de guarda no próprio usuário aplica estado sem causar dano próprio", () => {
    const hero = player();
    hero.skillIds = ["guard-pulse"];
    const state = createBattle({
      units: [hero, enemy()],
      skills: [{
        id: "guard-pulse", name: "Postura de Guarda", chakraCost: 10, power: 0,
        element: "earth", target: "self", status: { type: "guard", duration: 2 }
      }]
    });

    const result = executeAction(state, { type: "USE_SKILL", actorId: "hero", skillId: "guard-pulse", targetId: "hero" });

    expect(result.accepted).toBe(true);
    expect(result.state.units.find(unit => unit.instanceId === "hero")?.hp).toBe(hero.maxHp);
    expect(result.state.units.find(unit => unit.instanceId === "hero")?.statuses).toContainEqual(expect.objectContaining({ type: "guard" }));
    expect(result.events.some(event => event.type === "DAMAGE" && event.targetId === "hero")).toBe(false);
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

  it("encadeia estados de alvo em bônus sem consumir turnos ou chakra dos perseguidores", () => {
    const hero = player();
    hero.skillIds = ["opening-strike"];
    const sora = unit({
      instanceId: "sora", characterId: "sora", side: "player",
      position: { row: 0, column: 0 }, speed: 90, chakra: 13
    });
    const aya = unit({
      instanceId: "aya", characterId: "aya", side: "player",
      position: { row: 2, column: 0 }, speed: 80, chakra: 6
    });
    const foe = enemy({ hp: 300, maxHp: 300, speed: 10 });
    const state = createBattle({
      units: [hero, sora, aya, foe],
      skills: [
        { id: "opening-strike", name: "Abertura", chakraCost: 30, power: 50, element: "wind", target: "single_enemy", status: { type: "knockdown", duration: 1 } },
        { id: "sora-follow", name: "Vento", chakraCost: 40, power: 50, element: "wind", target: "single_enemy", status: { type: "float", duration: 1 } },
        { id: "aya-follow", name: "Terra", chakraCost: 60, power: 40, element: "earth", target: "single_enemy", status: { type: "heavy_wound", duration: 2 } }
      ],
      pursuitRules: [
        { id: "knockdown-to-float", attackerCharacterId: "sora", triggerStatus: "knockdown", skillId: "sora-follow" },
        { id: "float-to-wound", attackerCharacterId: "aya", triggerStatus: "float", skillId: "aya-follow" },
        { id: "wound-loops-to-hero", attackerCharacterId: "player", triggerStatus: "heavy_wound", skillId: "opening-strike" }
      ]
    });

    const result = executeAction(state, {
      type: "USE_SKILL", actorId: "hero", skillId: "opening-strike", targetId: "enemy"
    });

    expect(result.events
      .filter((event): event is Extract<typeof event, { type: "PURSUIT_TRIGGERED" }> => event.type === "PURSUIT_TRIGGERED")
      .map(event => ({ attackerId: event.attackerId, depth: event.depth }))
    ).toEqual([{ attackerId: "sora", depth: 1 }, { attackerId: "aya", depth: 2 }]);
    expect(result.events.filter(event => event.type === "STATUS_APPLIED").map(event => event.status.type)).toEqual(["knockdown", "float", "heavy_wound"]);
    expect(result.state.units.find(item => item.instanceId === "enemy")?.hp).toBe(274);
    expect(result.state.units.find(item => item.instanceId === "hero")?.chakra).toBe(70);
    expect(result.state.units.find(item => item.instanceId === "sora")?.chakra).toBe(13);
    expect(result.state.units.find(item => item.instanceId === "aya")?.chakra).toBe(6);
    expect(result.state.activeUnitId).toBe("sora");
    expect(result.events.filter(event => event.type === "TURN_STARTED")).toHaveLength(1);
  });

  it("limita perseguições totais de uma habilidade em área por ação", () => {
    const hero = player();
    hero.skillIds = ["sweep"];
    const sora = unit({ instanceId: "sora", characterId: "sora", side: "player", position: { row: 0, column: 0 }, speed: 90 });
    const aya = unit({ instanceId: "aya", characterId: "aya", side: "player", position: { row: 2, column: 0 }, speed: 80 });
    const foes = [0, 1, 2].map(column => unit({
      instanceId: "foe-" + column, side: "enemy", position: { row: 1, column: column as 0 | 1 | 2 }, speed: 10
    }));
    const state = createBattle({
      units: [hero, sora, aya, ...foes],
      rules: { maxPursuitsPerAction: 2 },
      skills: [
        { id: "sweep", name: "Varredura", chakraCost: 0, power: 20, element: "wind", target: "enemy_row", status: { type: "knockdown", duration: 1 } },
        { id: "sora-follow", name: "Vento", chakraCost: 90, power: 5, element: "wind", target: "single_enemy", status: { type: "knockdown", duration: 1 } },
        { id: "aya-follow", name: "Terra", chakraCost: 90, power: 5, element: "earth", target: "single_enemy", status: { type: "knockdown", duration: 1 } }
      ],
      pursuitRules: [
        { id: "follow-sora", attackerCharacterId: "sora", triggerStatus: "knockdown", skillId: "sora-follow" },
        { id: "follow-aya", attackerCharacterId: "aya", triggerStatus: "knockdown", skillId: "aya-follow" }
      ]
    });

    const result = executeAction(state, { type: "USE_SKILL", actorId: "hero", skillId: "sweep", targetId: "foe-0" });

    expect(result.events.filter(event => event.type === "PURSUIT_TRIGGERED")).toHaveLength(2);
    expect(result.state.activeUnitId).toBe("sora");
    expect(result.events.filter(event => event.type === "TURN_STARTED")).toHaveLength(1);
  });

  it("não dispara regra quando o estado exigido não foi aplicado ao alvo", () => {
    const hero = player();
    hero.skillIds = ["opening-strike"];
    const sora = unit({ instanceId: "sora", characterId: "sora", side: "player", position: { row: 0, column: 0 }, speed: 90 });
    const state = createBattle({
      units: [hero, sora, enemy()],
      skills: [
        { id: "opening-strike", name: "Abertura", chakraCost: 0, power: 50, element: "wind", target: "single_enemy", status: { type: "knockdown", duration: 1 } },
        { id: "sora-follow", name: "Vento", chakraCost: 0, power: 50, element: "wind", target: "single_enemy" }
      ],
      pursuitRules: [{ id: "requires-float", attackerCharacterId: "sora", triggerStatus: "float", skillId: "sora-follow" }]
    });

    const result = executeAction(state, { type: "USE_SKILL", actorId: "hero", skillId: "opening-strike", targetId: "enemy" });

    expect(result.events.some(event => event.type === "PURSUIT_TRIGGERED")).toBe(false);
  });

  it("obedece ao limite de profundidade mesmo com regras encadeadas ilimitadas", () => {
    const hero = player();
    hero.skillIds = ["opening-strike"];
    const sora = unit({ instanceId: "sora", characterId: "sora", side: "player", position: { row: 0, column: 0 }, speed: 90 });
    const aya = unit({ instanceId: "aya", characterId: "aya", side: "player", position: { row: 2, column: 0 }, speed: 80 });
    const state = createBattle({
      units: [hero, sora, aya, enemy()],
      rules: { maxPursuitDepth: 1 },
      skills: [
        { id: "opening-strike", name: "Abertura", chakraCost: 0, power: 20, element: "wind", target: "single_enemy", status: { type: "knockdown", duration: 1 } },
        { id: "sora-follow", name: "Vento", chakraCost: 0, power: 5, element: "wind", target: "single_enemy", status: { type: "float", duration: 1 } },
        { id: "aya-follow", name: "Terra", chakraCost: 0, power: 5, element: "earth", target: "single_enemy" }
      ],
      pursuitRules: [
        { id: "follow-sora", attackerCharacterId: "sora", triggerStatus: "knockdown", skillId: "sora-follow" },
        { id: "follow-aya", attackerCharacterId: "aya", triggerStatus: "float", skillId: "aya-follow" }
      ]
    });

    const result = executeAction(state, { type: "USE_SKILL", actorId: "hero", skillId: "opening-strike", targetId: "enemy" });

    expect(result.events.filter(event => event.type === "PURSUIT_TRIGGERED")).toHaveLength(1);
  });

  it("expira marcadores de combo no início do turno do alvo", () => {
    const target = enemy({
      speed: 10,
      statuses: [
        { type: "knockdown", remainingTurns: 1 },
        { type: "float", remainingTurns: 2 }
      ]
    });
    const state = createBattle({ units: [player(), target] });
    const result = executeAction(state, { type: "PASS", actorId: "hero" });

    expect(result.state.units.find(item => item.instanceId === "enemy")?.statuses).toEqual([
      { type: "float", remainingTurns: 1 }
    ]);
    expect(result.events).toContainEqual({ type: "STATUS_EXPIRED", targetId: "enemy", statusType: "knockdown" });
  });

  it("não persegue um marcador de duração zero que nunca foi aplicado", () => {
    const hero = player();
    hero.skillIds = ["opening-strike"];
    const sora = unit({ instanceId: "sora", characterId: "sora", side: "player", position: { row: 0, column: 0 }, speed: 90 });
    const state = createBattle({
      units: [hero, sora, enemy()],
      skills: [
        { id: "opening-strike", name: "Abertura", chakraCost: 0, power: 20, element: "wind", target: "single_enemy", status: { type: "knockdown", duration: 0 } },
        { id: "sora-follow", name: "Vento", chakraCost: 0, power: 10, element: "wind", target: "single_enemy" }
      ],
      pursuitRules: [{ id: "requires-knockdown", attackerCharacterId: "sora", triggerStatus: "knockdown", skillId: "sora-follow" }]
    });

    const result = executeAction(state, { type: "USE_SKILL", actorId: "hero", skillId: "opening-strike", targetId: "enemy" });

    expect(result.events.some(event => event.type === "STATUS_APPLIED")).toBe(false);
    expect(result.events.some(event => event.type === "PURSUIT_TRIGGERED")).toBe(false);
  });
});
