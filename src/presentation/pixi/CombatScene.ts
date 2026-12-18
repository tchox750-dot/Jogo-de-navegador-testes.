import { Application, Container, Graphics, Text } from "pixi.js";
import type { BattleState, CombatEvent, CombatUnit } from "../../domain/combat/combat.types";
import { createFormationCells, formationToPixel } from "./FormationGrid";
import { CombatAnimator } from "./CombatAnimator";
import { adaptCombatEvent } from "../combat/combat-event.adapter";
import type { AnimationCommand } from "../combat/combat-animation.types";

export class CombatScene {
  private app = new Application();
  private root = new Container();
  private unitLayer = new Container();
  private effectLayer = new Container();
  private initialized = false;
  private destroyed = false;
  private unitViews = new Map<string, Container>();
  private animator?: CombatAnimator;
  private playerLayout = { x: 64, y: 190, cellWidth: 88, cellHeight: 82, gap: 12 };
  private enemyLayout = { ...this.playerLayout, x: 648 };

  async mount(host: HTMLElement, state: BattleState): Promise<boolean> {
    await this.app.init({ background: 0x101d22, resizeTo: host, antialias: true });
    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return false;
    }

    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.root);
    this.root.addChild(new Graphics().rect(0, 0, 1000, 700).fill({ color: 0x17272a }));
    const narrow = this.app.screen.width < 760;
    const margin = narrow ? 24 : 64;
    const gap = narrow ? 8 : 12;
    const centerGap = narrow ? 20 : 64;
    const availableTeamWidth = (this.app.screen.width - margin * 2 - centerGap) / 2;
    const cellWidth = Math.max(42, Math.min(88, (availableTeamWidth - gap * 2) / 3));
    const cellHeight = Math.min(cellWidth, narrow ? 54 : 82);
    const gridY = narrow ? 76 : Math.max(135, this.app.screen.height * 0.24);
    this.playerLayout = { x: margin, y: gridY, cellWidth, cellHeight, gap };
    this.enemyLayout = {
      ...this.playerLayout,
      x: this.app.screen.width - margin - (cellWidth * 3 + gap * 2)
    };
    this.root.addChild(createFormationCells(this.playerLayout));
    this.root.addChild(createFormationCells(this.enemyLayout));
    const labelY = narrow ? 48 : gridY - 34;
    const playerLabel = new Text({ text: "EQUIPE DO PORTADOR", style: { fill: 0xa8d1bd, fontSize: narrow ? 10 : 13, fontWeight: "bold" } });
    playerLabel.position.set(this.playerLayout.x, labelY);
    this.root.addChild(playerLabel);
    const enemyLabel = new Text({ text: "EQUIPE DE TREINO", style: { fill: 0xe4a99a, fontSize: narrow ? 10 : 13, fontWeight: "bold" } });
    enemyLabel.position.set(this.enemyLayout.x, labelY);
    this.root.addChild(enemyLabel);
    const title = new Text({ text: "CAMPO DE TREINAMENTO · FORMAÇÃO 3×3", style: { fill: 0xe7d9b6, fontSize: narrow ? 16 : 24, fontWeight: "bold" } });
    title.anchor.set(0.5, 0);
    title.position.set(this.app.screen.width / 2, narrow ? 16 : 48);
    this.root.addChild(title);
    this.root.addChild(this.unitLayer, this.effectLayer);
    this.animator = new CombatAnimator(this.effectLayer);
    this.initialized = true;
    this.render(state);
    return true;
  }

  render(state: BattleState, events: CombatEvent[] = []): void {
    if (!this.initialized) return;
    for (const view of this.unitLayer.removeChildren()) view.destroy({ children: true });
    this.unitViews.clear();
    for (const unit of state.units) this.renderUnit(state, unit);
    for (const event of events) {
      for (const command of adaptCombatEvent(event)) this.playEvent(command);
    }
  }

  playEvent(command: AnimationCommand): void {
    const sourceId = command.kind === "attack" || command.kind === "pursuit" ? command.sourceId :
      command.kind === "turn" ? command.actorId : undefined;
    const targetId = "targetId" in command ? command.targetId : undefined;
    const source = sourceId ? this.unitViews.get(sourceId)?.position : undefined;
    const target = targetId ? this.unitViews.get(targetId)?.position : undefined;
    this.animator?.play(command, { source, target });
  }

  destroy(): void {
    this.destroyed = true;
    if (this.initialized) {
      this.animator?.destroy();
      this.app.destroy(true, { children: true });
      this.initialized = false;
    }
    this.unitViews.clear();
  }

  private renderUnit(state: BattleState, unit: CombatUnit): void {
    const layout = unit.side === "player" ? this.playerLayout : this.enemyLayout;
    const position = formationToPixel(unit.position, layout);
    const view = new Container();
    view.position.set(position.x, position.y);
    view.scale.set(Math.min(1, layout.cellWidth / 80, layout.cellHeight / 72));
    const color = unit.side === "player" ? 0x73b8a2 : 0xc77c70;
    view.addChild(new Graphics()
      .roundRect(-25, -27, 50, 54, 13)
      .fill({ color, alpha: unit.isAlive ? 1 : 0.28 }));
    const label = new Text({ text: unit.name, style: { fill: 0xffffff, fontSize: 11, fontWeight: "bold" } });
    label.anchor.set(0.5);
    label.position.set(0, 36);
    view.addChild(label);
    view.addChild(new Graphics().roundRect(-29, -39, 58, 6, 3).fill({ color: 0x301e22 }));
    view.addChild(new Graphics().roundRect(-29, -39, 58 * (unit.hp / unit.maxHp), 6, 3).fill({ color: 0x8bc58d }));
    view.addChild(new Graphics().roundRect(-29, -31, 58, 4, 2).fill({ color: 0x263c4a }));
    view.addChild(new Graphics().roundRect(-29, -31, 58 * (unit.chakra / state.rules.maxChakra), 4, 2).fill({ color: 0x74bce0 }));
    if (unit.statuses.length > 0) {
      const statusText = new Text({ text: unit.statuses.map(status => status.type.toUpperCase()).join(" · "), style: { fill: 0xf3d78d, fontSize: 8, fontWeight: "bold" } });
      statusText.anchor.set(0.5);
      statusText.position.set(0, -48);
      view.addChild(statusText);
    }
    if (state.activeUnitId === unit.instanceId) {
      view.addChild(new Graphics().roundRect(-31, -46, 62, 89, 15).stroke({ color: 0xf3d78d, width: 3 }));
    }
    this.unitLayer.addChild(view);
    this.unitViews.set(unit.instanceId, view);
  }
}
