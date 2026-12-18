import { useEffect, useRef, useState } from "react";
import type { BattleState, CombatAction, CombatEvent } from "../../domain/combat/combat.types";
import { CombatScene } from "../pixi/CombatScene";
import CombatHUD from "./CombatHUD";

interface Props {
  state: BattleState;
  events: CombatEvent[];
  encounterTitle: string;
  encounterLabel: string;
  onAction: (action: CombatAction) => void;
  onBack: () => void;
}

export default function CombatView({ state, events, encounterTitle, encounterLabel, onAction, onBack }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CombatScene | null>(null);
  const latestRef = useRef({ state, events });
  latestRef.current = { state, events };
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new CombatScene();
    let disposed = false;
    void scene.mount(host, latestRef.current.state).then(mounted => {
      if (!mounted || disposed) {
        scene.destroy();
        return;
      }
      sceneRef.current = scene;
      scene.render(latestRef.current.state, latestRef.current.events);
    });
    return () => {
      disposed = true;
      if (sceneRef.current === scene) sceneRef.current = null;
      scene.destroy();
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.render(state, events);
  }, [state, events]);

  const active = state.units.find(unit => unit.instanceId === state.activeUnitId);
  const target = state.units.find(unit => unit.instanceId === selectedTargetId && unit.isAlive);
  const selectedSkill = state.skills.find(skill => skill.id === selectedSkillId);

  return (
    <section className="combat-view">
      <div className="combat-world-view" ref={hostRef} />
      <CombatHUD
        state={state}
        events={events}
        encounterTitle={encounterTitle}
        encounterLabel={encounterLabel}
        selectedTargetId={selectedTargetId}
        selectedSkillId={selectedSkillId}
        onSelectTarget={setSelectedTargetId}
        onSelectSkill={skillId => {
          setSelectedSkillId(skillId);
          setSelectedTargetId(null);
        }}
        onBasicAttack={() => {
          if (!active || !target) return;
          setSelectedTargetId(null);
          onAction({ type: "BASIC_ATTACK", actorId: active.instanceId, targetId: target.instanceId });
        }}
        onUseSkill={() => {
          if (!active || !target || !selectedSkill) return;
          setSelectedTargetId(null);
          setSelectedSkillId(null);
          onAction({
            type: selectedSkill.isUltimate ? "USE_ULTIMATE" : "USE_SKILL",
            actorId: active.instanceId,
            skillId: selectedSkill.id,
            targetId: target.instanceId
          });
        }}
        onPass={() => {
          if (!active) return;
          setSelectedTargetId(null);
          setSelectedSkillId(null);
          onAction({ type: "PASS", actorId: active.instanceId });
        }}
        onBack={onBack}
      />
    </section>
  );
}
