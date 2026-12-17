export type AnimationCommand =
  | { kind: "attack"; sourceId: string; targetId: string; amount?: number }
  | { kind: "damage"; targetId: string; amount: number }
  | { kind: "defeat"; targetId: string }
  | { kind: "status"; targetId: string; status: string }
  | { kind: "turn"; actorId: string }
  | { kind: "pursuit"; sourceId: string; targetId: string }
  | { kind: "result"; result: "victory" | "defeat" }
  | { kind: "notice"; message: string };
