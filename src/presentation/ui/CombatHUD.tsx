import { useEffect, useState } from "react";
import { getAvailableTargets } from "../../domain/combat/combat.engine";
import type { BattleState, CombatEvent, CombatUnit, StatusType } from "../../domain/combat/combat.types";
import TargetSelector from "./TargetSelector";

interface Props {
  state: BattleState;
  events: CombatEvent[];
  encounterTitle: string;
  encounterLabel: string;
  selectedTargetId: string | null;
  selectedSkillId: string | null;
  onSelectTarget: (id: string) => void;
  onSelectSkill: (id: string | null) => void;
  onBasicAttack: () => void;
  onUseSkill: () => void;
  onPass: () => void;
  onBack: () => void;
}

const STATUS_LABELS: Record<StatusType, string> = {
  burn: "queimadura",
  stun: "atordoamento",
  guard: "guarda",
  nyx: "Nyx",
  knockdown: "derrubado",
  float: "flutuando",
  repel: "repelido",
  heavy_wound: "ferimento grave"
};

export default function CombatHUD({
  state,
  events,
  encounterTitle,
  encounterLabel,
  selectedTargetId,
  selectedSkillId,
  onSelectTarget,
  onSelectSkill,
  onBasicAttack,
  onUseSkill,
  onPass,
  onBack
}: Props) {
  const [lastComboEvents, setLastComboEvents] = useState<CombatEvent[]>([]);
  useEffect(() => {
    if (events.some(event => event.type === "PURSUIT_TRIGGERED")) setLastComboEvents(events);
  }, [events]);

  const active = state.units.find(unit => unit.instanceId === state.activeUnitId);
  const canAct = state.outcome === "ongoing" && active?.side === "player";
  const skills = active?.skillIds
    ?.map(id => state.skills.find(skill => skill.id === id))
    .filter((skill): skill is NonNullable<typeof skill> => Boolean(skill)) ?? [];
  const targets: CombatUnit[] = active
    ? selectedSkillId
      ? getAvailableTargets(state, active.instanceId, selectedSkillId)
      : state.units.filter(unit => unit.isAlive && unit.side !== active.side)
    : [];
  const effectiveTargetId = targets.some(unit => unit.instanceId === selectedTargetId) ? selectedTargetId : null;
  const selectedSkill = state.skills.find(skill => skill.id === selectedSkillId);
  const pursuitCount = lastComboEvents.filter(event => event.type === "PURSUIT_TRIGGERED").length;
  const comboDamage = lastComboEvents.reduce((total, event) => total + (event.type === "DAMAGE" ? event.amount : 0), 0);
  const comboStates = lastComboEvents
    .filter((event): event is Extract<CombatEvent, { type: "STATUS_APPLIED" }> => event.type === "STATUS_APPLIED")
    .map(event => STATUS_LABELS[event.status.type]);
  const outcome = state.outcome === "victory" ? "Vitória! " + encounterTitle + " concluída."
    : state.outcome === "defeat" ? "Derrota. A equipe precisa se reorganizar."
      : active?.side === "enemy" ? "Turno da equipe inimiga…" : "Turno: " + (active?.name ?? "aguardando");

  return (
    <section className="combat-hud" aria-label="Painel de combate">
      <div className="combat-heading">
        <div>
          <span className="eyebrow">{encounterLabel} · GRADE 3×3</span>
          <strong>{encounterTitle}</strong>
        </div>
        <div className="combat-heading-actions">
          <span>Rodada {state.round}</span>
          <button type="button" className="secondary-button" onClick={onBack}>Voltar à vila</button>
        </div>
      </div>
      <div className="unit-strip">
        {state.units.map(unit => (
          <div className={unit.isAlive ? "unit-card" : "unit-card defeated"} key={unit.instanceId}>
            <b>{unit.name}</b>
            <span>HP {unit.hp}/{unit.maxHp}</span>
            <progress max={unit.maxHp} value={unit.hp} aria-label={"Vida de " + unit.name} />
            <span>Chakra {unit.chakra}/{state.rules.maxChakra}</span>
            <small>{unit.statuses.map(status => status.type).join(" · ") || "Sem status"}</small>
          </div>
        ))}
      </div>
      <p className={state.outcome === "ongoing" ? "turn-label" : "combat-result"} role="status">{outcome}</p>
      {pursuitCount > 0 && (
        <p className="combo-summary" role="status" aria-live="polite">
          Último combo: {pursuitCount} {pursuitCount === 1 ? "perseguição" : "perseguições"} · {comboDamage} de dano
          {comboStates.length > 0 ? " · " + comboStates.join(" → ") : ""}
        </p>
      )}
      {canAct && (
        <>
          <div className="skill-row" aria-label="Habilidades disponíveis">
            {skills.map(skill => (
              <button
                className={selectedSkillId === skill.id ? "skill-button selected" : "skill-button"}
                key={skill.id}
                type="button"
                aria-pressed={selectedSkillId === skill.id}
                disabled={active.chakra < skill.chakraCost}
                onClick={() => onSelectSkill(selectedSkillId === skill.id ? null : skill.id)}
              >
                {skill.name} · {skill.chakraCost} chakra
              </button>
            ))}
          </div>
          <TargetSelector targets={targets} selectedId={effectiveTargetId} onSelect={onSelectTarget} />
        </>
      )}
      <div className="action-row">
        <button
          type="button"
          disabled={!canAct || !effectiveTargetId}
          onClick={() => {
            onSelectSkill(null);
            onBasicAttack();
          }}
        >
          Ataque básico
        </button>
        <button
          type="button"
          disabled={!canAct || !selectedSkill || !effectiveTargetId || active.chakra < (selectedSkill?.chakraCost ?? 0)}
          onClick={onUseSkill}
        >
          {selectedSkill ? "Usar " + selectedSkill.name : "Selecione uma habilidade"}
        </button>
        <button type="button" disabled={!canAct} onClick={onPass}>Passar turno</button>
      </div>
    </section>
  );
}
