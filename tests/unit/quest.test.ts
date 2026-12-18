import { describe, expect, it } from "vitest";
import { advanceQuest, createInitialQuest } from "../../src/domain/quest/quest.engine";

describe("missão inicial", () => {
  it("aceita o chamado de Mira e orienta falar com o Mercador", () => {
    const result = advanceQuest(createInitialQuest(), { type: "TALK_TO_NPC", npcId: "mira" });

    expect(result.state.status).toBe("active");
    expect(result.state.stage).toBe("talk_to_merchant");
    expect(result.events.map(event => event.type)).toEqual(["QUEST_ACCEPTED", "QUEST_STAGE_CHANGED"]);
  });

  it("só libera combate depois de falar com o Mercador", () => {
    const accepted = advanceQuest(createInitialQuest(), { type: "TALK_TO_NPC", npcId: "mira" });
    const result = advanceQuest(accepted.state, { type: "TALK_TO_NPC", npcId: "merchant" });

    expect(result.state.status).toBe("completed");
    expect(result.state.combatUnlocked).toBe(true);
    expect(result.events.map(event => event.type)).toEqual(["QUEST_COMPLETED", "COMBAT_UNLOCKED"]);
  });

  it("ignora conversas fora da etapa atual sem mutar o estado", () => {
    const state = createInitialQuest();
    const result = advanceQuest(state, { type: "TALK_TO_NPC", npcId: "merchant" });

    expect(result.state).toEqual(state);
    expect(result.events).toEqual([]);
  });
});
