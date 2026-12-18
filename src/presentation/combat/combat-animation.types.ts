export type AnimationCommand =
  | { kind: "attack"; sourceId: string; targetId: string }
  | { kind: "damage"; targetId: string; amount: number }
  | { kind: "defeat"; targetId: string }
  | { kind: "status"; targetId: string; status: string }
  | { kind: "turn"; actorId: string }
  | { kind: "pursuit"; sourceId: string; targetId: string; depth: number }
  | { kind: "result"; result: "victory" | "defeat" }
  | { kind: "notice"; message: string };
