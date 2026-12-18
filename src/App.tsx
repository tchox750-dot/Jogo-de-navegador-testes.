import { useCallback, useEffect, useRef, useState } from "react";
import { advanceQuest, createInitialQuest } from "./domain/quest/quest.engine";
import type { QuestState } from "./domain/quest/quest.types";
import { VillageScene } from "./presentation/pixi/VillageScene";

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const questRef = useRef<QuestState>(createInitialQuest());
  const [quest, setQuest] = useState(questRef.current);
  const [nearbyNpc, setNearbyNpc] = useState<string | null>(null);
  const [dialogue, setDialogue] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(true);

  const interactWithNpc = useCallback((npcName: string) => {
    const current = questRef.current;
    const npcId = npcName === "Mira" ? "mira" : "merchant";
    const transition = advanceQuest(current, { type: "TALK_TO_NPC", npcId });
    questRef.current = transition.state;
    setQuest(transition.state);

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
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new VillageScene(interactWithNpc, setNearbyNpc);
    void scene.mount(host);
    return () => scene.destroy();
  }, [interactWithNpc]);

  const questObjective = quest.status === "available"
    ? "Encontre Mira e aceite o chamado para iniciar sua jornada."
    : quest.status === "active"
      ? "Fale com o Mercador para preparar sua equipe."
      : "Missão concluída. O campo de treinamento está liberado.";

  return (
    <main className="game-shell">
      <div className="world-view" ref={hostRef} />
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
        <div className="quest-progress" aria-label={`Etapa da missão: ${quest.stage === "talk_to_mira" ? "falar com Mira" : quest.stage === "talk_to_merchant" ? "falar com o Mercador" : "concluída"}`}>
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
      {nearbyNpc && <button className="interaction-prompt" onClick={() => interactWithNpc(nearbyNpc)}>Falar com {nearbyNpc} · E</button>}
      {quest.combatUnlocked && <div className="unlock-toast">Campo de treinamento liberado · próximo: conectar o combate 3×3</div>}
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
