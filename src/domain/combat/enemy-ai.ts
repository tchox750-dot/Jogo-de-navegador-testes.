import type { BattleState, CombatAction, CombatUnit } from "./combat.types";

function livingEnemies(state: BattleState, actor: CombatUnit): CombatUnit[] {
  return state.units.filter(unit => unit.isAlive && unit.side !== actor.side);
}

function weakestTarget(targets: CombatUnit[]): CombatUnit | undefined {
  return [...targets].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp) || a.hp - b.hp)[0];
}

export function chooseEnemyAction(state: BattleState): CombatAction | null {
  const actor = state.units.find(unit => unit.instanceId === state.activeUnitId);
  if (!actor || !actor.isAlive || actor.side !== "enemy") return null;
  const targets = livingEnemies(state, actor);
  const target = weakestTarget(targets);
  if (!target) return null;

  const skills = state.skills.filter(skill =>
    (!actor.skillIds || actor.skillIds.includes(skill.id)) &&
    skill.chakraCost <= actor.chakra &&
    (skill.target === "self" || skill.target === "single_enemy" || skill.target === "all_enemies" ||
      skill.target === "enemy_row" || skill.target === "enemy_column")
  );

  const guard = skills.find(skill => skill.target === "self" && skill.status?.type === "guard");
  if (guard && !actor.statuses.some(status => status.type === "guard")) {
    return { type: "USE_SKILL", actorId: actor.instanceId, skillId: guard.id, targetId: actor.instanceId };
  }

  const continuation = state.pursuitRules.find(rule =>
    rule.attackerCharacterId === actor.characterId && rule.triggerStatus &&
    targets.some(target => target.statuses.some(status => status.type === rule.triggerStatus))
  );
  if (continuation) {
    const skill = skills.find(candidate => candidate.id === continuation.skillId);
    const target = targets.find(unit => unit.statuses.some(status => status.type === continuation.triggerStatus));
    if (skill && target) {
      return { type: skill.isUltimate ? "USE_ULTIMATE" : "USE_SKILL", actorId: actor.instanceId, skillId: skill.id, targetId: target.instanceId };
    }
  }

  const comboStarter = skills.find(skill =>
    skill.target === "single_enemy" && skill.status &&
    state.pursuitRules.some(rule => rule.triggerStatus === skill.status?.type) &&
    targets.some(target => !target.statuses.some(status => status.type === skill.status?.type))
  );
  if (comboStarter) {
    const target = targets.find(unit => !unit.statuses.some(status => status.type === comboStarter.status?.type)) ?? targets[0];
    return {
      type: comboStarter.isUltimate ? "USE_ULTIMATE" : "USE_SKILL",
      actorId: actor.instanceId,
      skillId: comboStarter.id,
      targetId: target.instanceId
    };
  }

  const costlyTechnique = skills.find(skill =>
    skill.target === "single_enemy" && skill.status && skill.chakraCost >= 50
  );
  if (costlyTechnique) {
    return {
      type: costlyTechnique.isUltimate ? "USE_ULTIMATE" : "USE_SKILL",
      actorId: actor.instanceId,
      skillId: costlyTechnique.id,
      targetId: target.instanceId
    };
  }

  if (actor.characterId === "scout") {
    const finisher = skills.find(skill => skill.power >= 120 && skill.target === "single_enemy");
    if (finisher && target.hp / target.maxHp < 0.45) {
      return { type: finisher.isUltimate ? "USE_ULTIMATE" : "USE_SKILL", actorId: actor.instanceId, skillId: finisher.id, targetId: target.instanceId };
    }
  }

  if (actor.characterId === "guardian") {
    const guard = skills.find(skill => skill.status?.type === "guard");
    if (guard && !actor.statuses.some(status => status.type === "guard")) {
      return { type: "USE_SKILL", actorId: actor.instanceId, skillId: guard.id, targetId: actor.instanceId };
    }
  }

  if (actor.characterId === "mystic") {
    const debuff = skills.find(skill => skill.status && skill.status.type !== "guard");
    if (debuff) return { type: "USE_SKILL", actorId: actor.instanceId, skillId: debuff.id, targetId: target.instanceId };
  }

  const area = skills.find(skill => skill.target === "all_enemies");
  if (area && targets.length >= 2) {
    return { type: "USE_SKILL", actorId: actor.instanceId, skillId: area.id, targetId: target.instanceId };
  }

  return { type: "BASIC_ATTACK", actorId: actor.instanceId, targetId: target.instanceId };
}
