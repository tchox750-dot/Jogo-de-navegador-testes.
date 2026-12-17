import { Container, Graphics, Text } from "pixi.js";
import type { FormationPosition } from "../../domain/combat/combat.types";

export interface GridLayout {
  x: number;
  y: number;
  cellWidth: number;
  cellHeight: number;
  gap: number;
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
