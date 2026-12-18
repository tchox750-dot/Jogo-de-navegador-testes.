import { Container, Graphics, Text } from "pixi.js";
import type { FormationPosition } from "../../domain/combat/combat.types";

export interface GridLayout {
  x: number;
  y: number;
  cellWidth: number;
  cellHeight: number;
  gap: number;
}

export interface BattlefieldLayout {
  player: GridLayout;
  enemy: GridLayout;
  narrow: boolean;
  labelY: number;
  titleY: number;
  hudTop: number;
}

export function createBattlefieldLayout(screenWidth: number, screenHeight: number): BattlefieldLayout {
  const narrow = screenWidth < 760;
  const margin = narrow ? 24 : 64;
  const gap = narrow ? 8 : 12;
  const centerGap = narrow ? 20 : 64;
  const availableTeamWidth = (screenWidth - margin * 2 - centerGap) / 2;
  const cellWidth = Math.max(32, Math.min(88, (availableTeamWidth - gap * 2) / 3));
  const gridY = narrow ? 76 : Math.max(108, Math.min(155, screenHeight * 0.15));
  const hudBottom = narrow ? 6 : 14;
  const hudTop = screenHeight * (narrow ? 0.45 : 0.52) - hudBottom;
  const availableGridHeight = hudTop - gridY - 20;
  const cellHeight = Math.max(30, Math.min(cellWidth, narrow ? 54 : 82, (availableGridHeight - gap * 2) / 3));
  const player: GridLayout = { x: margin, y: gridY, cellWidth, cellHeight, gap };
  const enemy: GridLayout = {
    ...player,
    x: screenWidth - margin - (cellWidth * 3 + gap * 2)
  };

  return {
    player,
    enemy,
    narrow,
    labelY: narrow ? 48 : gridY - 34,
    titleY: narrow ? 16 : 48,
    hudTop
  };
}

export function formationToPixel(position: FormationPosition, layout: GridLayout): { x: number; y: number } {
  return {
    x: layout.x + position.column * (layout.cellWidth + layout.gap) + layout.cellWidth / 2,
    y: layout.y + position.row * (layout.cellHeight + layout.gap) + layout.cellHeight / 2
  };
}

export function createFormationCells(layout: GridLayout): Container {
  const root = new Container();
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      const x = layout.x + column * (layout.cellWidth + layout.gap);
      const y = layout.y + row * (layout.cellHeight + layout.gap);
      const cell = new Graphics()
        .roundRect(x, y, layout.cellWidth, layout.cellHeight, 12)
        .fill({ color: 0x263a38, alpha: 0.42 })
        .stroke({ color: 0x9bb5a3, alpha: 0.32, width: 2 });
      root.addChild(cell);
      const label = new Text({
        text: String(row * 3 + column + 1),
        style: { fill: 0xd7e2d4, fontSize: 11 }
      });
      label.alpha = 0.55;
      label.position.set(x + 8, y + 6);
      root.addChild(label);
    }
  }
  return root;
}
