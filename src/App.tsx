import { useCallback, useEffect, useRef, useState } from "react";
import { executeAction, getActiveUnit } from "./domain/combat/combat.engine";
import { chooseEnemyAction } from "./domain/combat/enemy-ai";
import type { CombatAction, CombatEvent } from "./domain/combat/combat.types";
import {
  createInitialGameSession,
  transitionGameSession
} from "./domain/game/game-session";
import type { GameSessionAction, GameSessionState } from "./domain/game/game-session";
import { VillageScene } from "./presentation/pixi/VillageScene";
import CombatView from "./presentation/ui/CombatView";

export default function App() {
  const villageHostRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<GameSessionState>(createInitialGameSession());
  const [session, setSession] = useState(sessionRef.current);
  const [nearbyNpc, setNearbyNpc] = useState<string | null>(null);
  const [dialogue, setDialogue] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(true);
  const [combatEvents, setCombatEvents] = useState<CombatEvent[]>([]);

  const updateSession = useCallback((action: GameSessionAction) => {
    const next = transitionGameSession(sessionRef.current, action);
    sessionRef.current = next;
    setSession(next);
    return next;
  }, []);

  const interactWithNpc = useCallback((npcName: string) => {
    const current = sessionRef.current.quest;
    const npcId = npcName === "Mira" ? "mira" : "merchant";
    updateSession({ type: "TALK_TO_NPC", npcId });

    if (npcName === "Mira") {
      setDialogue(current.status === "available"
        ? "Mira: Os Véus estão inquietos e a vila precisa da sua ajuda. Aceite este primeiro chamado e procure o Mercador para preparar sua equipe."
        : current.status === "active"
          ? "Mira: O Mercador está esperando por você no caminho ao sul."
          : "Mira: A vila está pronta. O campo de treinamento está liberado quando você quiser testar sua equipe.");
      return;
    }

    setDialogue(current.status === "active"
      ? "Mercador: Equipamento conferido! Sua equipe está pronta. O campo de treinamento foi liberado."
      : current.status === "completed"
        ? "Mercador: Boa sorte no campo de treinamento, Portador."
        : "Mercador: Mira costuma ter tarefas para quem está começando. Fale com ela primeiro.");
  }, [updateSession]);

  useEffect(() => {
    if (session.screen !== "village") return;
    const host = villageHostRef.current;
    if (!host) return;
    const scene = new VillageScene(interactWithNpc, setNearbyNpc);
    void scene.mount(host);
    return () => scene.destroy();
  }, [session.screen, interactWithNpc]);

  const battle = session.battle;
  useEffect(() => {
    if (session.screen !== "combat" || !battle || battle.outcome !== "ongoing") return;
    const active = getActiveUnit(battle);
    if (!active || active.side !== "enemy") return;

    const timer = window.setTimeout(() => {
      const action = chooseEnemyAction(battle) ?? { type: "PASS" as const, actorId: active.instanceId };
      let result = executeAction(battle, action);
      if (!result.accepted) {
        result = executeAction(battle, { type: "PASS", actorId: active.instanceId });
      }
      if (result.accepted) {
        updateSession({ type: "BATTLE_UPDATED", battle: result.state });
        setCombatEvents(result.events);
      }
    }, 550);
    return () => window.clearTimeout(timer);
  }, [session.screen, battle, updateSession]);

  const performCombatAction = useCallback((action: CombatAction) => {
    const current = sessionRef.current;
    const active = current.battle ? getActiveUnit(current.battle) : undefined;
    if (current.screen !== "combat" || !current.battle || active?.side !== "player") return;
    const result = executeAction(current.battle, action);
    updateSession({ type: "BATTLE_UPDATED", battle: result.state });
    setCombatEvents(result.events);
  }, [updateSession]);

  const enterTraining = () => {
    const next = updateSession({ type: "ENTER_TRAINING" });
    if (next.screen === "combat") {
      setNearbyNpc(null);
      setDialogue(null);
      setCombatEvents([]);
    }
  };

  const enterProgressionBattle = () => {
    const next = updateSession({ type: "ENTER_PROGRESSION_BATTLE" });
    if (next.screen === "combat") {
      setNearbyNpc(null);
      setDialogue(null);
      setCombatEvents([]);
    }
  };

  const returnToVillage = () => {
    const encounter = sessionRef.current.encounter;
    const outcome = sessionRef.current.battle?.outcome;
    const returned = updateSession({ type: "RETURN_TO_VILLAGE" });
    setNearbyNpc(null);
    setCombatEvents([]);
    if (outcome === "victory") {
      setDialogue(encounter === "first_progression"
        ? "Patrulha concluída. A primeira batalha de progressão foi registrada."
        : "Treinamento concluído. A Emboscada na Fronteira foi liberada.");
    } else if (outcome === "defeat") {
      setDialogue("A equipe retornou à vila. Você pode reorganizar as ações e tentar novamente.");
    }
    return returned;
  };

  if (session.screen === "combat" && session.battle) {
    return (
      <main className="game-shell combat-shell">
        <CombatView
          state={session.battle}
          events={combatEvents}
          encounterTitle={session.encounter === "first_progression" ? "Emboscada na Fronteira" : "Confronto dos Véus"}
          encounterLabel={session.encounter === "first_progression" ? "PRIMEIRA BATALHA DE PROGRESSÃO" : "CAMPO DE TREINAMENTO"}
          onAction={performCombatAction}
          onBack={returnToVillage}
        />
      </main>
    );
  }

  const quest = session.quest;
  const questObjective = quest.status === "available"
    ? "Encontre Mira e aceite o chamado para iniciar sua jornada."
    : quest.status === "active"
      ? "Fale com o Mercador para preparar sua equipe."
      : session.progression.firstProgressionBattleCleared
        ? "Emboscada concluída. A patrulha da fronteira foi repelida."
        : session.progression.firstProgressionBattleUnlocked
          ? "Treino concluído. A patrulha inimiga aguarda na fronteira."
          : session.progression.trainingCleared
            ? "Treinamento concluído. A Emboscada na Fronteira foi liberada."
            : "Missão concluída. O campo de treinamento está liberado.";

  return (
    <main className="game-shell">
      <div className="world-view" ref={villageHostRef} />
      <header className="top-hud">
        <div>
          <span className="eyebrow">VÉUS · CRÔNICAS DO VALE SERENO</span>
          <strong>Vila do Vale Sereno</strong>
        </div>
        <div className="player-pill"><span className="online-dot" /> Portador · Nv. 1</div>
      </header>
      <aside className="quest-panel">
        <span className="eyebrow">{quest.status === "completed" ? "MISSÃO CONCLUÍDA" : "MISSÃO PRINCIPAL"}</span>
        <strong>Um chamado no vale</strong>
        <p>{questObjective}</p>
        <div className="quest-progress" aria-label={"Etapa da missão: " + (quest.stage === "talk_to_mira" ? "falar com Mira" : quest.stage === "talk_to_merchant" ? "falar com o Mercador" : "concluída")}>
          <span className={quest.status !== "available" ? "step complete" : "step current"}>1 · Mira</span>
          <span className={quest.status === "completed" ? "step complete" : quest.status === "active" ? "step current" : "step"}>2 · Mercador</span>
        </div>
      </aside>
      <footer className="bottom-hud">
        <span>WASD / setas · mover</span>
        <span>Shift · correr</span>
        <span>E · conversar</span>
        <span>Clique ou toque · caminhar</span>
        <button onClick={() => setShowHelp(value => !value)}>Controles</button>
      </footer>
      {nearbyNpc && !dialogue && <button className="interaction-prompt" onClick={() => interactWithNpc(nearbyNpc)}>Falar com {nearbyNpc} · E</button>}
      {quest.combatUnlocked && (
        <section className="unlock-panel">
          <p>{session.progression.firstProgressionBattleCleared
            ? "Patrulha repelida. Você pode repetir o treinamento ou a batalha de progressão."
            : session.progression.firstProgressionBattleUnlocked
              ? "Treino aprovado. A primeira patrulha inimiga ameaça a fronteira."
              : "Prepare sua equipe no treinamento 3×3 para liberar a patrulha da fronteira."}</p>
          <div className="encounter-actions">
            <button type="button" onClick={enterTraining}>{session.progression.trainingCleared ? "Repetir treinamento" : "Entrar no Campo de Treinamento"}</button>
            {session.progression.firstProgressionBattleUnlocked && (
              <button type="button" onClick={enterProgressionBattle}>
                {session.progression.firstProgressionBattleCleared ? "Repetir Emboscada na Fronteira" : "Enfrentar a patrulha da fronteira"}
              </button>
            )}
          </div>
        </section>
      )}
      {showHelp && !nearbyNpc && <div className="help-toast">Clique ou toque no chão para caminhar. Ao chegar perto de Mira ou do Mercador, use E ou o botão de conversa.</div>}
      {dialogue && (
        <div className="dialogue-backdrop" onClick={() => setDialogue(null)}>
          <section className="dialogue-card" role="dialog" aria-modal="true" aria-label="Conversa na vila" onClick={event => event.stopPropagation()}>
            <span className="eyebrow">{dialogue.startsWith("Mira:") ? "MIRA · GUIA DA VILA" : "MERCADOR · VILA"}</span>
            <p>{dialogue}</p>
            <button onClick={() => setDialogue(null)}>Continuar</button>
          </section>
        </div>
      )}
    </main>
  );
}
