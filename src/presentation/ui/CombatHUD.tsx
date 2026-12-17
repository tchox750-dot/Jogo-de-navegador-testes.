import type { BattleState, CombatUnit } from "../../domain/combat/combat.types";
import TargetSelector from "./TargetSelector";

interface Props {
  state: BattleState;
  selectedTargetId: string | null;
  onSelectTarget: (id: string) => void;
  onBasicAttack: () => void;
  onPass: () => void;
}

export default function CombatHUD({
  state, selectedTargetId, onSelectTarget, onBasicAttack, onPass
}: Props) {
  const active = state.units.find(unit => unit.instanceId === state.activeUnitId);
  const targets: CombatUnit[] = state.units.filter(unit =>
    unit.isAlive && active && unit.side !== active.side
  );

  return (
    <section className="combat-hud">
      <div className="combat-heading">
        <strong>Confronto dos Véus</strong>
        <span>Rodada {state.round}</span>
      </div>
      <div className="unit-strip">
        {state.units.map(unit => (
          <div className={unit.isAlive ? "unit-card" : "unit-card defeated"} key={unit.instanceId}>
            <b>{unit.name}</b>
            <span>HP {unit.hp}/{unit.maxHp}</span>
            <span>Chakra {unit.chakra}/100</span>
            <small>{unit.statuses.map(status => status.type).join(" · ") || "Sem status"}</small>
          </div>
        ))}
      </div>
      <p className="turn-label">Turno: {active?.name ?? "Finalizado"}</p>
      <TargetSelector targets={targets} selectedId={selectedTargetId} onSelect={onSelectTarget} />
      <div className="action-row">
        <button disabled={!active || !selectedTargetId || state.outcome !== "ongoing"} onClick={onBasicAttack}>Ataque básico</button>
        <button disabled={!active || state.outcome !== "ongoing"} onClick={onPass}>Passar turno</button>
      </div>
    </section>
  );
}
