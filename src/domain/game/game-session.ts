import { createTrainingBattle } from "../combat/training-battle";
import type { BattleState } from "../combat/combat.types";
import { advanceQuest, createInitialQuest } from "../quest/quest.engine";
import type { QuestAction, QuestState } from "../quest/quest.types";

export type GameScreen = "village" | "combat";

export interface GameSessionState {
  screen: GameScreen;
  quest: QuestState;
  battle: BattleState | null;
}

export type GameSessionAction =
  | { type: "TALK_TO_NPC"; npcId: QuestAction["npcId"] }
  | { type: "ENTER_TRAINING" }
  | { type: "BATTLE_UPDATED"; battle: BattleState }
  | { type: "RETURN_TO_VILLAGE" };

export function createInitialGameSession(): GameSessionState {
  return { screen: "village", quest: createInitialQuest(), battle: null };
}

export function transitionGameSession(
  state: GameSessionState,
  action: GameSessionAction
): GameSessionState {
  switch (action.type) {
    case "TALK_TO_NPC": {
      if (state.screen !== "village") return state;
      const result = advanceQuest(state.quest, { type: "TALK_TO_NPC", npcId: action.npcId });
      return result.state === state.quest ? state : { ...state, quest: result.state };
    }
    case "ENTER_TRAINING":
      if (state.screen !== "village" || !state.quest.combatUnlocked) return state;
      return { ...state, screen: "combat", battle: createTrainingBattle() };
    case "BATTLE_UPDATED":
      if (state.screen !== "combat" || !state.battle) return state;
      return { ...state, battle: action.battle };
    case "RETURN_TO_VILLAGE":
      if (state.screen !== "combat") return state;
      return { ...state, screen: "village", battle: null };
  }
}
