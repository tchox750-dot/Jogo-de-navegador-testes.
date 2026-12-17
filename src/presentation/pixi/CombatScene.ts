import { Application, Container, Graphics, Text } from "pixi.js";
import type { BattleState } from "../../domain/combat/combat.types";
import { createFormationCells, formationToPixel } from "./FormationGrid";
import { CombatAnimator } from "./CombatAnimator";

export class CombatScene {
  private app = new Application();
  private root = new Container();
  private unitLayer = new Container();
  private initialized = false;
  private unitViews = new Map<string, Container>();
  private animator?: CombatAnimator;

  async mount(host: HTMLElement, state: BattleState): Promise<void> {
    await this.app.init({ background: 0x101d22, resizeTo: host, antialias: true });
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.root);
    this.root.addChild(new Graphics().rect(0, 0, 1000, 700).fill({ color: 0x17272a }));
    const layout = { x: 110, y: 130, cellWidth: 190, cellHeight: 125, gap: 18 };
    this.root.addChild(createFormationCells(layout));
    this.root.addChild(createFormationCells({ ...layout, x: 650 }));
    this.root.addChild(this.unitLayer);
    this.animator = new CombatAnimator(this.unitLayer);
    const title = new Text({ text: "CONFRONTO DOS VÉUS", style: { fill: 0xe7d9b6, fontSize: 24, fontWeight: "bold" } });
    title.position.set(110, 55);
    this.root.addChild(title);
    this.initialized = true;
    this.render(state);
  }

  render(state: BattleState): void {
    if (!this.initialized) return;
    this.unitLayer.removeChildren();
    this.unitViews.clear();
    for (const unit of state.units) {
      const layout = unit.side === "player"
        ? { x: 110, y: 130, cellWidth: 190, cellHeight: 125, gap: 18 }
        : { x: 650, y: 130, cellWidth: 190, cellHeight: 125, gap: 18 };
      const pos = formationToPixel(unit.position, layout);
      const view = new Container();
      view.position.set(pos.x, pos.y);
      const color = unit.side === "player" ? 0x73b8a2 : 0xc77c70;
      view.addChild(new Graphics().roundRect(-28, -38, 56, 76, 15).fill({ color, alpha: unit.isAlive ? 1 : 0.25 }));
      const label = new Text({ text: unit.name, style: { fill: 0xffffff, fontSize: 13, fontWeight: "bold" } });
      label.anchor.set(0.5);
      label.position.set(0, 49);
      view.addChild(label);
      const hpBg = new Graphics().roundRect(-35, -52, 70, 7, 3).fill({ color: 0x301e22 });
      const hp = new Graphics().roundRect(-35, -52, 70 * (unit.hp / unit.maxHp), 7, 3).fill({ color: 0x8bc58d });
      view.addChild(hpBg, hp);
      if (state.activeUnitId === unit.instanceId) {
        view.addChild(new Graphics().roundRect(-36, -60, 72, 108, 18).stroke({ color: 0xf3d78d, width: 3 }));
      }
      this.unitLayer.addChild(view);
      this.unitViews.set(unit.instanceId, view);
    }
  }

  playEvent(command: Parameters<CombatAnimator["play"]>[0]): void {
    this.animator?.play(command);
  }

  destroy(): void {
    this.initialized = false;
    this.app.destroy(true, { children: true });
    this.unitViews.clear();
  }
}
