import type {
  ActiveStatus, BattleState, CombatAction, CombatEvent, CombatResult,
  CombatRules, CombatUnit, Element, FormationPosition, PursuitRule, SkillDefinition, StatusType
} from "./combat.types";

export const DEFAULT_COMBAT_RULES: CombatRules = {
  maxChakra: 100,
  basicAttackChakraGain: 25,
  nyxChakraCost: 100,
  nyxDuration: 3,
  maxPursuitDepth: 5,
  maxPursuitsPerAction: 5,
  burnDamageRatio: 0.08,
  elementalAdvantageMultiplier: 1.25,
  elementalDisadvantageMultiplier: 0.8
};

const ADVANTAGE: Record<Element, Element> = {
  fire: "wind",
  wind: "lightning",
  lightning: "water",
  water: "earth",
  earth: "fire"
};

const cloneUnit = (unit: CombatUnit): CombatUnit => ({
  ...unit,
  position: { ...unit.position },
  statuses: unit.statuses.map(status => ({ ...status })),
  skillIds: unit.skillIds ? [...unit.skillIds] : undefined
});

const cloneState = (state: BattleState): BattleState => ({
  ...state,
  units: state.units.map(cloneUnit),
  turnOrder: [...state.turnOrder],
  events: [...state.events],
  rules: { ...state.rules },
  pursuitRules: state.pursuitRules.map(rule => ({ ...rule })),
  skills: state.skills.map(skill => ({ ...skill, status: skill.status ? { ...skill.status } : undefined }))
});

function assertFormation(units: CombatUnit[]): void {
  const ids = new Set<string>();
  const occupied = new Set<string>();
  for (const unit of units) {
    if (!unit.instanceId || ids.has(unit.instanceId)) throw new Error("IDs de unidade devem ser únicos.");
    ids.add(unit.instanceId);
    const { row, column } = unit.position;
    if (![0, 1, 2].includes(row) || ![0, 1, 2].includes(column)) throw new Error("Posição fora da grade 3x3.");
    const key = unit.side + ":" + row + ":" + column;
    if (occupied.has(key)) throw new Error("Duas unidades da mesma equipe ocupam a mesma posição.");
    occupied.add(key);
    if (unit.maxHp <= 0 || unit.hp < 0 || unit.hp > unit.maxHp || unit.attack < 0 || unit.defense < 0 || unit.speed < 0) {
      throw new Error("Atributos de combate inválidos.");
    }
  }
}

function orderedUnits(units: CombatUnit[]): string[] {
  return [...units].sort((a, b) =>
    b.speed - a.speed ||
    (a.side === b.side ? 0 : a.side === "player" ? -1 : 1) ||
    a.instanceId.localeCompare(b.instanceId)
  ).map(unit => unit.instanceId);
}

function findUnit(state: BattleState, id: string): CombatUnit | undefined {
  return state.units.find(unit => unit.instanceId === id);
}

function emit(events: CombatEvent[], event: CombatEvent): void {
  events.push(event);
}

function setChakra(unit: CombatUnit, amount: number, rules: CombatRules, events: CombatEvent[]): void {
  const next = Math.max(0, Math.min(rules.maxChakra, amount));
  const delta = next - unit.chakra;
  unit.chakra = next;
  if (delta !== 0) emit(events, { type: "CHAKRA_CHANGED", unitId: unit.instanceId, amount: delta, current: next });
}

function gainChakra(unit: CombatUnit, amount: number, state: BattleState, events: CombatEvent[]): void {
  setChakra(unit, unit.chakra + amount, state.rules, events);
}

function spendChakra(unit: CombatUnit, amount: number, state: BattleState, events: CombatEvent[]): boolean {
  if (unit.chakra < amount) return false;
  setChakra(unit, unit.chakra - amount, state.rules, events);
  return true;
}

function elementalMultiplier(attack: Element, defense: Element, rules: CombatRules): number {
  if (ADVANTAGE[attack] === defense) return rules.elementalAdvantageMultiplier;
  if (ADVANTAGE[defense] === attack) return rules.elementalDisadvantageMultiplier;
  return 1;
}

function applyStatus(
  source: CombatUnit, target: CombatUnit, status: ActiveStatus, events: CombatEvent[]
): boolean {
  if (status.remainingTurns <= 0 || !target.isAlive) return false;
  // Statuses do not stack: the newest effect of a given type replaces the old one.
  target.statuses = target.statuses.filter(current => current.type !== status.type);
  const applied = { ...status, sourceId: source.instanceId };
  target.statuses.push(applied);
  emit(events, { type: "STATUS_APPLIED", sourceId: source.instanceId, targetId: target.instanceId, status: applied });
  return true;
}

function applyDamage(
  source: CombatUnit, target: CombatUnit, rawPower: number, element: Element,
  rules: CombatRules, events: CombatEvent[]
): number {
  if (!target.isAlive) return 0;
  const guarded = target.statuses.some(status => status.type === "guard");
  const raw = Math.max(1, Math.floor(source.attack * rawPower / 100));
  const mitigated = Math.max(1, raw - Math.floor(target.defense * (guarded ? 0.75 : 0.5)));
  const amount = Math.max(1, Math.floor(mitigated * elementalMultiplier(element, target.element, rules)));
  target.hp = Math.max(0, target.hp - amount);
  emit(events, { type: "DAMAGE", sourceId: source.instanceId, targetId: target.instanceId, amount, element });
  if (target.hp === 0 && target.isAlive) {
    target.isAlive = false;
    emit(events, { type: "UNIT_DEFEATED", unitId: target.instanceId });
  }
  return amount;
}

function livingSide(state: BattleState, side: "player" | "enemy"): CombatUnit[] {
  return state.units.filter(unit => unit.side === side && unit.isAlive);
}

function updateOutcome(state: BattleState, events: CombatEvent[]): void {
  if (state.outcome !== "ongoing") return;
  if (livingSide(state, "enemy").length === 0) {
    state.outcome = "victory";
    state.activeUnitId = null;
    emit(events, { type: "BATTLE_WON" });
  } else if (livingSide(state, "player").length === 0) {
    state.outcome = "defeat";
    state.activeUnitId = null;
    emit(events, { type: "BATTLE_LOST" });
  }
}

function removeExpiredStatuses(unit: CombatUnit, events: CombatEvent[]): void {
  const kept: ActiveStatus[] = [];
  for (const status of unit.statuses) {
    if (status.remainingTurns <= 0) emit(events, { type: "STATUS_EXPIRED", targetId: unit.instanceId, statusType: status.type });
    else kept.push(status);
  }
  unit.statuses = kept;
}

function tickStatus(unit: CombatUnit, type: ActiveStatus["type"], events: CombatEvent[]): void {
  const status = unit.statuses.find(item => item.type === type);
  if (!status) return;
  status.remainingTurns -= 1;
  removeExpiredStatuses(unit, events);
}

function processStartOfTurn(state: BattleState, actor: CombatUnit, events: CombatEvent[]): boolean {
  const wasStunnedAtTurnStart = actor.statuses.some(status => status.type === "stun" && status.remainingTurns > 0);
  const burn = actor.statuses.find(status => status.type === "burn");
  if (burn && actor.isAlive) {
    const amount = Math.max(1, Math.floor(actor.maxHp * (burn.potency ?? state.rules.burnDamageRatio)));
    actor.hp = Math.max(0, actor.hp - amount);
    emit(events, { type: "DAMAGE", sourceId: burn.sourceId ?? actor.instanceId, targetId: actor.instanceId, amount, element: "fire" });
    if (actor.hp === 0) {
      actor.isAlive = false;
      emit(events, { type: "UNIT_DEFEATED", unitId: actor.instanceId });
    }
    tickStatus(actor, "burn", events);
  }
  if (wasStunnedAtTurnStart) tickStatus(actor, "stun", events);
  // These states are combo markers: they remain visible until the target's next turn.
  for (const type of ["knockdown", "float", "repel", "heavy_wound"] as const) tickStatus(actor, type, events);
  return wasStunnedAtTurnStart;
}

function tickNyxAfterOwnTurn(actor: CombatUnit, events: CombatEvent[]): void {
  if (actor.side !== "player") return;
  const nyx = actor.statuses.find(status => status.type === "nyx");
  if (nyx) tickStatus(actor, "nyx", events);
}

function nextTurn(state: BattleState, events: CombatEvent[], tickNyxActor?: CombatUnit): void {
  if (tickNyxActor) tickNyxAfterOwnTurn(tickNyxActor, events);
  updateOutcome(state, events);
  if (state.outcome !== "ongoing") return;

  let guard = 0;
  while (guard++ < state.turnOrder.length * 3 + 3) {
    const previous = state.activeUnitId ? state.turnOrder.indexOf(state.activeUnitId) : -1;
    let nextIndex = previous + 1;
    if (nextIndex >= state.turnOrder.length) {
      nextIndex = 0;
      state.round += 1;
    }
    const candidateId = state.turnOrder[nextIndex];
    const candidate = findUnit(state, candidateId);
    state.activeUnitId = candidateId;
    if (!candidate || !candidate.isAlive) continue;
    emit(events, { type: "TURN_STARTED", actorId: candidate.instanceId, round: state.round });
    const stunned = processStartOfTurn(state, candidate, events);
    updateOutcome(state, events);
    if (state.outcome !== "ongoing") return;
    if (!candidate.isAlive || stunned) {
      if (stunned && candidate.isAlive) {
        emit(events, { type: "ACTION_SKIPPED", actorId: candidate.instanceId, reason: "Atordoado." });
        tickNyxAfterOwnTurn(candidate, events);
      }
      state.activeUnitId = candidate.instanceId;
      // Continue from the skipped unit without recursion; the next loop
      // iteration performs the normal round-wrap increment exactly once.
      continue;
    }
    return;
  }
  updateOutcome(state, events);
}

export function createBattle(input: {
  units: CombatUnit[];
  skills?: SkillDefinition[];
  pursuitRules?: PursuitRule[];
  rules?: Partial<CombatRules>;
}): BattleState {
  const units = input.units.map(cloneUnit);
  assertFormation(units);
  const rules = {
    ...DEFAULT_COMBAT_RULES,
    ...input.rules,
    maxPursuitDepth: Math.max(0, Math.floor(input.rules?.maxPursuitDepth ?? DEFAULT_COMBAT_RULES.maxPursuitDepth)),
    maxPursuitsPerAction: Math.max(0, Math.floor(input.rules?.maxPursuitsPerAction ?? DEFAULT_COMBAT_RULES.maxPursuitsPerAction))
  };
  for (const unit of units) {
    unit.isAlive = unit.isAlive && unit.hp > 0;
    unit.chakra = Math.max(0, Math.min(rules.maxChakra, unit.chakra));
  }
  const state: BattleState = {
    units,
    turnOrder: orderedUnits(units),
    activeUnitId: null,
    round: 1,
    outcome: "ongoing",
    events: [],
    rules,
    pursuitRules: (input.pursuitRules ?? []).map(rule => ({ ...rule })),
    skills: (input.skills ?? []).map(skill => ({ ...skill, status: skill.status ? { ...skill.status } : undefined }))
  };
  const events: CombatEvent[] = [];
  updateOutcome(state, events);
  if (state.outcome === "ongoing") {
    state.activeUnitId = state.turnOrder[0] ?? null;
    const first = state.activeUnitId ? findUnit(state, state.activeUnitId) : undefined;
    if (first && first.isAlive) {
      emit(events, { type: "TURN_STARTED", actorId: first.instanceId, round: state.round });
      const stunned = processStartOfTurn(state, first, events);
      if (stunned && first.isAlive) emit(events, { type: "ACTION_SKIPPED", actorId: first.instanceId, reason: "Atordoado." });
      if (stunned || !first.isAlive) nextTurn(state, events);
    } else if (first) {
      nextTurn(state, events);
    }
  }
  state.events = events;
  return state;
}

function validateTarget(state: BattleState, actor: CombatUnit, skill: SkillDefinition | undefined, targetId: string): CombatUnit | undefined {
  const target = findUnit(state, targetId);
  if (!target || !target.isAlive) return undefined;
  if (!skill) return target.side !== actor.side ? target : undefined;
  switch (skill.target) {
    case "self": return target.instanceId === actor.instanceId ? target : undefined;
    case "single_ally": return target.side === actor.side ? target : undefined;
    case "single_enemy": return target.side !== actor.side ? target : undefined;
    case "all_enemies":
    case "enemy_row":
    case "enemy_column":
      return target.side !== actor.side ? target : undefined;
  }
}

function getTargets(state: BattleState, actor: CombatUnit, skill: SkillDefinition, anchor: CombatUnit): CombatUnit[] {
  if (skill.target === "self" || skill.target === "single_ally" || skill.target === "single_enemy") return [anchor];
  return state.units.filter(unit => {
    if (!unit.isAlive || unit.side === actor.side) return false;
    if (skill.target === "all_enemies") return true;
    if (skill.target === "enemy_row") return unit.position.row === anchor.position.row;
    return unit.position.column === anchor.position.column;
  });
}

function findSkill(state: BattleState, skillId: string): SkillDefinition | undefined {
  return state.skills.find(skill => skill.id === skillId);
}

interface PursuitContext {
  triggered: number;
}

function resolvePursuits(
  state: BattleState, source: CombatUnit, target: CombatUnit, triggerElement: Element,
  events: CombatEvent[], visited: Set<string>, depth: number, context: PursuitContext, triggerStatus?: StatusType
): void {
  if (depth >= state.rules.maxPursuitDepth || context.triggered >= state.rules.maxPursuitsPerAction || !target.isAlive) return;
  for (const rule of state.pursuitRules) {
    if (context.triggered >= state.rules.maxPursuitsPerAction) break;
    if (visited.has(rule.attackerCharacterId)) continue;
    const pursuer = state.units.find(unit =>
      unit.isAlive && unit.side === source.side &&
      unit.characterId === rule.attackerCharacterId
    );
    const skill = findSkill(state, rule.skillId);
    if (!pursuer || !skill || !isPursuitRule(rule, pursuer.characterId, triggerElement, triggerStatus)) continue;
    visited.add(rule.attackerCharacterId);
    context.triggered += 1;
    emit(events, { type: "PURSUIT_TRIGGERED", attackerId: pursuer.instanceId, targetId: target.instanceId, skillId: skill.id, depth: depth + 1 });
    let nextTriggerStatus: StatusType | undefined;
    for (const pursuitTarget of getTargets(state, pursuer, skill, target)) {
      applyDamage(pursuer, pursuitTarget, skill.power, skill.element, state.rules, events);
      if (skill.status && pursuitTarget.isAlive) {
        const applied = applyStatus(pursuer, pursuitTarget, { type: skill.status.type, remainingTurns: skill.status.duration, potency: skill.status.potency }, events);
        if (pursuitTarget.instanceId === target.instanceId && applied) nextTriggerStatus = skill.status.type;
      }
    }
    resolvePursuits(state, pursuer, target, skill.element, events, visited, depth + 1, context, nextTriggerStatus);
    if (!target.isAlive) break;
  }
}

function reject(state: BattleState, actorId: string, reason: string): CombatResult {
  const event: CombatEvent = { type: "ACTION_REJECTED", actorId, reason };
  return { state, events: [event], accepted: false, reason };
}

export function executeAction(state: BattleState, action: CombatAction): CombatResult {
  const originalActor = findUnit(state, action.actorId);
  if (state.outcome !== "ongoing") return reject(state, action.actorId, "A batalha já terminou.");
  if (!originalActor || !originalActor.isAlive) return reject(state, action.actorId, "Unidade inválida ou derrotada.");
  if (state.activeUnitId !== action.actorId) return reject(state, action.actorId, "Não é o turno desta unidade.");
  if (originalActor.statuses.some(status => status.type === "stun" && status.remainingTurns > 0)) {
    return reject(state, action.actorId, "Unidade atordoada.");
  }

  let skill: SkillDefinition | undefined;
  let target: CombatUnit | undefined;
  if (action.type === "BASIC_ATTACK") {
    target = findUnit(state, action.targetId);
    if (!target || !target.isAlive || target.side === originalActor.side) return reject(state, action.actorId, "Alvo inválido para ataque básico.");
  } else if (action.type === "USE_SKILL" || action.type === "USE_ULTIMATE") {
    skill = findSkill(state, action.skillId);
    if (!skill) return reject(state, action.actorId, "Habilidade inexistente.");
    if (action.type === "USE_ULTIMATE" && !skill.isUltimate) return reject(state, action.actorId, "A habilidade não é uma ultimate.");
    if (originalActor.skillIds && !originalActor.skillIds.includes(skill.id)) return reject(state, action.actorId, "Unidade não conhece esta habilidade.");
    if (originalActor.chakra < skill.chakraCost) return reject(state, action.actorId, "Chakra insuficiente.");
    target = validateTarget(state, originalActor, skill, action.targetId);
    if (!target) return reject(state, action.actorId, "Alvo inválido para esta habilidade.");
  } else if (action.type === "ACTIVATE_NYX") {
    if (originalActor.side !== "player" || originalActor.characterId !== "player") return reject(state, action.actorId, "Somente o protagonista pode ativar o Modo Nyx.");
    if (originalActor.statuses.some(status => status.type === "nyx")) return reject(state, action.actorId, "Modo Nyx já está ativo.");
    if (originalActor.chakra < state.rules.nyxChakraCost) return reject(state, action.actorId, "Chakra insuficiente para Nyx.");
  }

  const next = cloneState(state);
  const events: CombatEvent[] = [];
  const actor = findUnit(next, action.actorId)!;
  const nextTarget = target ? findUnit(next, target.instanceId)! : undefined;
  const pursuitContext: PursuitContext = { triggered: 0 };

  if (action.type === "BASIC_ATTACK") {
    gainChakra(actor, next.rules.basicAttackChakraGain, next, events);
    // O elemento do protagonista representa o elemento do Caminho escolhido.
    const element = actor.element;
    applyDamage(actor, nextTarget!, 100, element, next.rules, events);
    resolvePursuits(next, actor, nextTarget!, element, events, new Set([actor.characterId]), 0, pursuitContext);
  } else if (action.type === "USE_SKILL" || action.type === "USE_ULTIMATE") {
    spendChakra(actor, skill!.chakraCost, next, events);
    for (const hitTarget of getTargets(next, actor, skill!, nextTarget!)) {
      if (skill!.target !== "self" && skill!.target !== "single_ally") {
        applyDamage(actor, hitTarget, skill!.power, skill!.element, next.rules, events);
      }
      let triggerStatus: StatusType | undefined;
      if (skill!.status && hitTarget.isAlive) {
        const applied = applyStatus(actor, hitTarget, {
          type: skill!.status.type,
          remainingTurns: skill!.status.duration,
          potency: skill!.status.potency
        }, events);
        if (applied) triggerStatus = skill!.status.type;
      }
      resolvePursuits(next, actor, hitTarget, skill!.element, events, new Set([actor.characterId]), 0, pursuitContext, triggerStatus);
    }
  } else if (action.type === "ACTIVATE_NYX") {
    spendChakra(actor, next.rules.nyxChakraCost, next, events);
    applyStatus(actor, actor, { type: "nyx", remainingTurns: next.rules.nyxDuration }, events);
  }

  updateOutcome(next, events);
  if (next.outcome === "ongoing") {
    // Activating Nyx spends the action but does not consume one of its own-turn charges.
    nextTurn(next, events, action.type === "ACTIVATE_NYX" ? undefined : actor);
  }
  next.events = [...next.events, ...events];
  return { state: next, events, accepted: true };
}

export function getAvailableTargets(state: BattleState, actorId: string, skillId?: string): CombatUnit[] {
  const actor = findUnit(state, actorId);
  if (!actor || !actor.isAlive) return [];
  const skill = skillId ? findSkill(state, skillId) : undefined;
  if (skill?.target === "self") return [actor];
  return state.units.filter(unit => unit.isAlive && (
    skill?.target === "single_ally" ? unit.side === actor.side :
    skill && skill.target !== "single_enemy" ? unit.side !== actor.side :
    skill?.target === "single_enemy" || !skill ? unit.side !== actor.side : false
  ));
}

export function getActiveUnit(state: BattleState): CombatUnit | undefined {
  return state.activeUnitId ? findUnit(state, state.activeUnitId) : undefined;
}

export function getFormationKey(position: FormationPosition): string {
  return position.row + ":" + position.column;
}

export function isPursuitRule(rule: PursuitRule, characterId: string, element: Element, status?: StatusType): boolean {
  return rule.attackerCharacterId === characterId &&
    (!rule.triggerElement || rule.triggerElement === element) &&
    (!rule.triggerStatus || rule.triggerStatus === status);
}
