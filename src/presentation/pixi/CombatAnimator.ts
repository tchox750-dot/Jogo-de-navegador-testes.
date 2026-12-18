import { Container, Graphics, Text } from "pixi.js";
import type { AnimationCommand } from "../combat/combat-animation.types";

type Point = { x: number; y: number };

export class CombatAnimator {
  private timers = new Set<number>();

  constructor(private readonly layer: Container) {}

  play(command: AnimationCommand, positions: { source?: Point; target?: Point } = {}): void {
    if (command.kind === "attack") {
      if (!positions.source || !positions.target) return;
      const slash = new Graphics()
        .moveTo(positions.source.x, positions.source.y)
        .lineTo(positions.target.x, positions.target.y)
        .stroke({ color: 0xe8d18a, width: 5, alpha: 0.8 });
      this.layer.addChild(slash);
      this.removeAfter(slash, 180);
      return;
    }

    if (command.kind === "damage") {
      const text = new Text({
        text: "-" + command.amount,
        style: { fill: 0xffb1a4, fontSize: 24, fontWeight: "bold", stroke: { color: 0x301d24, width: 4 } }
      });
      text.anchor.set(0.5);
      text.position.set(positions.target?.x ?? 500, (positions.target?.y ?? 350) - 42);
      this.layer.addChild(text);
      this.removeAfter(text, 900);
      return;
    }

    if (command.kind === "defeat") {
      const mark = new Text({
        text: "×",
        style: { fill: 0xd3c8b1, fontSize: 42, fontWeight: "bold", stroke: { color: 0x28342e, width: 4 } }
      });
      mark.anchor.set(0.5);
      mark.position.set(positions.target?.x ?? 500, positions.target?.y ?? 350);
      this.layer.addChild(mark);
      this.removeAfter(mark, 1600);
      return;
    }

    if (command.kind === "status") {
      const color = command.status === "burn" ? 0xff774c : command.status === "stun" ? 0xf5d66c : 0x9a9bff;
      const marker = new Graphics().circle(0, 0, 8).fill({ color });
      marker.position.set(positions.target?.x ?? 500, (positions.target?.y ?? 350) - 54);
      this.layer.addChild(marker);
      this.removeAfter(marker, 1200);
      return;
    }

    if (command.kind === "pursuit") {
      const label = new Text({ text: "SEGUIDA · ELO " + command.depth, style: { fill: 0xf0d58f, fontSize: 12, fontWeight: "bold" } });
      label.anchor.set(0.5);
      label.position.set(positions.source?.x ?? 500, (positions.source?.y ?? 350) - 48);
      this.layer.addChild(label);
      this.removeAfter(label, 600);
      return;
    }

    if (command.kind === "notice" || command.kind === "result") {
      const message = command.kind === "notice"
        ? command.message
        : command.result === "victory" ? "VITÓRIA" : "DERROTA";
      const label = new Text({
        text: message,
        style: {
          fill: command.kind === "result" ? 0xf0d58f : 0xe8e2d1,
          fontSize: 22,
          fontWeight: "bold",
          stroke: { color: 0x15211d, width: 5 }
        }
      });
      label.anchor.set(0.5);
      label.position.set(500, 94);
      this.layer.addChild(label);
      this.removeAfter(label, command.kind === "result" ? 3000 : 1200);
    }
  }

  destroy(): void {
    for (const timer of this.timers) window.clearTimeout(timer);
    this.timers.clear();
    this.layer.removeChildren();
  }

  private removeAfter(display: Container | Graphics | Text, duration: number): void {
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      display.destroy({ children: true });
    }, duration);
    this.timers.add(timer);
  }
}
