import type { CombatUnit } from "../../domain/combat/combat.types";

interface Props {
  targets: CombatUnit[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function TargetSelector({ targets, selectedId, onSelect }: Props) {
  return (
    <div className="target-list">
      {targets.filter(unit => unit.isAlive).map(unit => (
        <button
          className={selectedId === unit.instanceId ? "target selected" : "target"}
          key={unit.instanceId}
          onClick={() => onSelect(unit.instanceId)}
          type="button"
        >
          {unit.name} · {unit.hp}/{unit.maxHp} HP
        </button>
      ))}
      {targets.length === 0 && <span className="muted">Nenhum alvo válido.</span>}
    </div>
  );
}
