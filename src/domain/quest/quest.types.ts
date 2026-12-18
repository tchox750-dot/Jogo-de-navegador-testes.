export type QuestStatus = "available" | "active" | "completed";
export type QuestStage = "talk_to_mira" | "talk_to_merchant" | "complete";
export type QuestNpcId = "mira" | "merchant";

export interface QuestState {
  id: "first_steps";
  status: QuestStatus;
  stage: QuestStage;
  combatUnlocked: boolean;
}

export type QuestAction = { type: "TALK_TO_NPC"; npcId: QuestNpcId };

export type QuestEvent =
  | { type: "QUEST_ACCEPTED"; questId: QuestState["id"] }
  | { type: "QUEST_STAGE_CHANGED"; questId: QuestState["id"]; stage: QuestStage }
  | { type: "QUEST_COMPLETED"; questId: QuestState["id"] }
  | { type: "COMBAT_UNLOCKED" };

export interface QuestTransition {
  state: QuestState;
  events: QuestEvent[];
}
