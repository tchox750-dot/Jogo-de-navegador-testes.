import { describe, expect, it, vi } from "vitest";

vi.mock("pixi.js", () => ({
  Application: class {
    get canvas(): never {
      throw new Error("canvas ainda não inicializado");
    }
  },
  Container: class {}
}));

import { VillageScene } from "../../src/presentation/pixi/VillageScene";

describe("ciclo de vida da vila", () => {
  it("permite limpeza antes da inicialização assíncrona do Pixi terminar", () => {
    const scene = new VillageScene();

    expect(() => scene.destroy()).not.toThrow();
  });
});
