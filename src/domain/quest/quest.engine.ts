import type { QuestAction, QuestState, QuestTransition } from "./quest.types";

export function createInitialQuest(): QuestState {
  return {
    id: "first_steps",
    status: "available",
    stage: "talk_to_mira",
    combatUnlocked: false
  };
}

export function advanceQuest(state: QuestState, action: QuestAction): QuestTransition {
  if (state.status === "available" && action.npcId === "mira") {
    return {
      state: { ...state, status: "active", stage: "talk_to_merchant" },
      events: [
        { type: "QUEST_ACCEPTED", questId: state.id },
        { type: "QUEST_STAGE_CHANGED", questId: state.id, stage: "talk_to_merchant" }
      ]
    };
  }

  if (state.status === "active" && state.stage === "talk_to_merchant" && action.npcId === "merchant") {
    return {
      state: { ...state, status: "completed", stage: "complete", combatUnlocked: true },
      events: [
        { type: "QUEST_COMPLETED", questId: state.id },
        { type: "COMBAT_UNLOCKED" }
      ]
    };
  }

  return { state, events: [] };
}
