import { useEffect, useRef, useState } from "react";
import { VillageScene } from "./presentation/pixi/VillageScene";

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [dialogue, setDialogue] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new VillageScene((npcName) => {
      setDialogue(npcName === "Mira"
        ? "Mira: Bem-vindo ao Vale Sereno, Portador. Os Véus estão inquietos. Fale comigo para iniciar sua jornada."
        : "Mercador: Ainda estou organizando meus produtos. Volte em breve.");
    });
    void scene.mount(host);
    return () => scene.destroy();
  }, []);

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
        <span className="eyebrow">MISSÃO PRINCIPAL</span>
        <strong>Um chamado no vale</strong>
        <p>Encontre Mira perto do caminho central.</p>
        <button onClick={() => setDialogue("Mira está aguardando você. Explore a vila e fale com ela.")}>Diário de missões</button>
      </aside>
      <footer className="bottom-hud">
        <span>WASD / Setas · mover</span>
        <span>Shift · correr</span>
        <span>E · conversar</span>
        <button onClick={() => setShowHelp(value => !value)}>Controles</button>
      </footer>
      {showHelp && <div className="help-toast">Explore a vila. Os personagens e edifícios são placeholders iniciais.</div>}
      {dialogue && (
        <div className="dialogue-backdrop" onClick={() => setDialogue(null)}>
          <section className="dialogue-card" onClick={event => event.stopPropagation()}>
            <span className="eyebrow">MIRA · GUIA DA VILA</span>
            <p>{dialogue}</p>
            <button onClick={() => setDialogue(null)}>Continuar</button>
          </section>
        </div>
      )}
    </main>
  );
}
