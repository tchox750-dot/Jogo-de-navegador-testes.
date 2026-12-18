import { describe, expect, it } from "vitest";
import { createBattlefieldLayout, formationToPixel } from "../../src/presentation/pixi/FormationGrid";

describe("layout da grade de combate", () => {
  it.each([
    { width: 1280, height: 720 },
    { width: 640, height: 640 }
  ])("mantém as duas formações visíveis acima do HUD em $width×$height", ({ width, height }) => {
    const layout = createBattlefieldLayout(width, height);
    const lastPlayerCell = formationToPixel({ row: 2, column: 2 }, layout.player);
    const lastEnemyCell = formationToPixel({ row: 2, column: 2 }, layout.enemy);
    const gridBottom = Math.max(lastPlayerCell.y, lastEnemyCell.y) + layout.player.cellHeight / 2;

    expect(gridBottom).toBeLessThanOrEqual(layout.hudTop - 16);
    expect(layout.player.x).toBeGreaterThanOrEqual(0);
    expect(layout.enemy.x + layout.enemy.cellWidth * 3 + layout.enemy.gap * 2).toBeLessThanOrEqual(width);
  });
});
