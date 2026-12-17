import { Container, Graphics, Text } from "pixi.js";
import type { AnimationCommand } from "../combat/combat-animation.types";

export class CombatAnimator {
  constructor(private readonly layer: Container) {}

  play(command: AnimationCommand): void {
    if (command.kind === "damage") {
      const text = new Text({
        text: "-" + command.amount,
        style: { fill: 0xffb1a4, fontSize: 24, fontWeight: "bold", stroke: { color: 0x301d24, width: 4 } }
      });
      text.anchor.set(0.5);
      text.position.set(0, -24);
      const badge = new Container();
      badge.addChild(text);
      this.layer.addChild(badge);
      let elapsed = 0;
      const ticker = (ticker: { deltaTime: number }) => {
        elapsed += ticker.deltaTime;
        badge.y -= ticker.deltaTime * 0.8;
        badge.alpha = Math.max(0, 1 - elapsed / 45);
        if (elapsed >= 45) {
          this.layer.removeChild(badge);
          badge.destroy({ children: true });
          this.layer.off("tick", ticker);
        }
      };
      this.layer.on("tick", ticker);
      return;
    }
    if (command.kind === "defeat") {
      const mark = new Graphics().circle(0, 0, 30).stroke({ color: 0x777777, width: 3, alpha: 0.8 });
      this.layer.addChild(mark);
      mark.alpha = 0.7;
      return;
    }
    if (command.kind === "status") {
      const color = command.status === "burn" ? 0xff774c : command.status === "stun" ? 0xf5d66c : 0x9a9bff;
      this.layer.addChild(new Graphics().circle(0, 0, 7).fill({ color }));
      return;
    }
  }
}
