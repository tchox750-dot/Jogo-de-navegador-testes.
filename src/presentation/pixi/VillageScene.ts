import { Application, Container, Graphics, Text } from "pixi.js";

type Point = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };
type VillageNpc = { name: string; x: number; y: number; color: number };

const NPCS: VillageNpc[] = [
  { name: "Mira", x: 820, y: 520, color: 0x7f9dc8 },
  { name: "Mercador", x: 1260, y: 760, color: 0xc99d65 }
];
const INTERACTION_RADIUS = 100;

export class VillageScene {
  constructor(
    private readonly onNpcInteract: (npcName: string) => void = () => undefined,
    private readonly onNearbyNpcChange: (npcName: string | null) => void = () => undefined
  ) {}
  private app = new Application();
  private world = new Container();
  private actors = new Container();
  private player = new Container();
  private playerPosition: Point = { x: 560, y: 560 };
  private moveTarget: Point | null = null;
  private keys = new Set<string>();
  private obstacles: Rect[] = [];
  private nearbyNpcName: string | null = null;
  private pendingNpcName: string | null = null;
  private mounted = false;
  private destroyed = false;
  private initialized = false;
  private pointerDown = (event: PointerEvent) => {
    const rect = this.app.canvas.getBoundingClientRect();
    const screenX = (event.clientX - rect.left) * (this.app.screen.width / rect.width);
    const screenY = (event.clientY - rect.top) * (this.app.screen.height / rect.height);
    const target = { x: screenX - this.world.x, y: screenY - this.world.y };
    const npc = NPCS.find(candidate => Math.hypot(target.x - candidate.x, target.y - candidate.y) <= 90);
    this.pendingNpcName = npc?.name ?? null;
    this.moveTarget = npc ? { x: npc.x, y: npc.y + 52 } : target;
  };
  private keyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (key === "e") {
      if (this.nearbyNpcName) this.interactWithNpc(this.nearbyNpcName);
      return;
    }
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(key)) {
      this.moveTarget = null;
      event.preventDefault();
      this.keys.add(key);
    }
  };
  private keyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase());

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({ background: 0x9db7a1, resizeTo: host, antialias: true });
    if (this.destroyed) {
      this.app.destroy(true, true);
      return;
    }
    this.initialized = true;
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.world.addChild(new Graphics().rect(0, 0, 2400, 1600).fill({ color: 0x8eaa91 }));
    this.drawGround();
    this.actors.sortableChildren = true;
    this.world.addChild(this.actors);
    for (const npc of NPCS) this.createNpc(npc.x, npc.y, npc.name, npc.color);
    this.createPlayer();
    this.app.canvas.addEventListener("pointerdown", this.pointerDown);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    this.app.ticker.add(this.update);
    this.mounted = true;
  }

  private drawGround(): void {
    const ground = new Graphics();
    ground.rect(0, 0, 2400, 1600).fill({ color: 0x91ad91 });
    for (let i = 0; i < 16; i++) {
      ground.roundRect(80 + i * 140, 0, 38, 1600, 18).fill({ color: 0xa9bea0, alpha: 0.18 });
    }
    ground.roundRect(0, 680, 2400, 190, 30).fill({ color: 0xc9b88e });
    ground.roundRect(1020, 0, 190, 1600, 24).fill({ color: 0xc9b88e });
    this.world.addChild(ground);

    const buildings: Rect[] = [
      { x: 250, y: 240, width: 220, height: 180 },
      { x: 760, y: 180, width: 250, height: 190 },
      { x: 1390, y: 280, width: 260, height: 200 },
      { x: 350, y: 1050, width: 250, height: 190 },
      { x: 1550, y: 1000, width: 270, height: 210 }
    ];
    // Collision is restricted to the building base, where the character's feet meet the structure.
    this.obstacles = buildings.map(rect => ({
      x: rect.x, y: rect.y + rect.height - 36, width: rect.width, height: 36
    }));
    for (const rect of buildings) {
      const house = new Graphics()
        .roundRect(rect.x, rect.y, rect.width, rect.height, 20)
        .fill({ color: 0xe0d1ae })
        .stroke({ color: 0x725e4a, width: 8 });
      house.roundRect(rect.x - 14, rect.y - 28, rect.width + 28, 55, 16).fill({ color: 0x765f55 });
      house.roundRect(rect.x + rect.width * 0.42, rect.y + rect.height - 70, 44, 70, 8).fill({ color: 0x795b48 });
      this.world.addChild(house);
    }
    for (let i = 0; i < 24; i++) {
      const x = 120 + (i * 193) % 2150;
      const y = 120 + (i * 317) % 1370;
      if (buildings.some(o => x > o.x - 60 && x < o.x + o.width + 60 && y > o.y - 60 && y < o.y + o.height + 60)) continue;
      const tree = new Container();
      tree.position.set(x, y);
      tree.addChild(new Graphics().rect(-7, -5, 14, 45).fill({ color: 0x6e5942 }));
      tree.addChild(new Graphics().circle(0, -18, 38).fill({ color: 0x527b5c }));
      tree.zIndex = y;
      this.actors.addChild(tree);
    }
  }

  private createNpc(x: number, y: number, name: string, color: number): void {
    const npc = new Container();
    npc.position.set(x, y);
    npc.zIndex = y;
    npc.addChild(new Graphics().ellipse(0, 0, 17, 7).fill({ color: 0x334238, alpha: 0.35 }));
    npc.addChild(new Graphics().roundRect(-13, -52, 26, 48, 9).fill({ color }));
    npc.addChild(new Graphics().circle(0, -61, 13).fill({ color: 0xe8c7a5 }));
    const label = new Text({ text: name, style: { fill: 0x26362d, fontSize: 14, fontWeight: "bold", stroke: { color: 0xe9edda, width: 3 } } });
    label.anchor.set(0.5);
    label.position.set(0, -82);
    npc.addChild(label);
    this.actors.addChild(npc);
  }

  private interactWithNpc(name: string): void {
    this.pendingNpcName = null;
    this.onNpcInteract(name);
  }

  private createPlayer(): void {
    this.player.position.set(this.playerPosition.x, this.playerPosition.y);
    this.player.addChild(new Graphics().ellipse(0, 0, 18, 8).fill({ color: 0x334238, alpha: 0.4 }));
    this.player.addChild(new Graphics().roundRect(-14, -54, 28, 50, 10).fill({ color: 0x344d77 }));
    this.player.addChild(new Graphics().circle(0, -64, 14).fill({ color: 0xe8c7a5 }));
    const label = new Text({ text: "Portador", style: { fill: 0x172b40, fontSize: 13, fontWeight: "bold", stroke: { color: 0xe9edda, width: 3 } } });
    label.anchor.set(0.5);
    label.position.set(0, -88);
    this.player.addChild(label);
    this.player.zIndex = this.playerPosition.y;
    this.actors.addChild(this.player);
  }

  private update = (ticker: { deltaTime: number }): void => {
    if (!this.mounted) return;
    const speed = this.keys.has("shift") ? 5.2 : 3.2;
    let dx = 0;
    let dy = 0;
    if (this.keys.has("a") || this.keys.has("arrowleft")) dx -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) dx += 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) dy -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) dy += 1;
    if (dx === 0 && dy === 0 && this.moveTarget) {
      const tx = this.moveTarget.x - this.playerPosition.x;
      const ty = this.moveTarget.y - this.playerPosition.y;
      if (Math.hypot(tx, ty) < 9) this.moveTarget = null;
      else { dx = tx; dy = ty; }
    }
    const length = Math.hypot(dx, dy) || 1;
    dx = dx / length * speed * ticker.deltaTime;
    dy = dy / length * speed * ticker.deltaTime;
    const next = { x: this.playerPosition.x + dx, y: this.playerPosition.y + dy };
    const collides = (point: Point) => this.obstacles.some(o =>
      point.x > o.x - 20 && point.x < o.x + o.width + 20 &&
      point.y > o.y - 12 && point.y < o.y + o.height + 12
    );
    const bounded = {
      x: Math.max(30, Math.min(2370, next.x)),
      y: Math.max(30, Math.min(1570, next.y))
    };
    if (!collides(bounded)) this.playerPosition = bounded;
    else {
      const horizontal = { ...this.playerPosition, x: bounded.x };
      const vertical = { ...this.playerPosition, y: bounded.y };
      if (!collides(horizontal)) this.playerPosition.x = horizontal.x;
      if (!collides(vertical)) this.playerPosition.y = vertical.y;
    }
    this.player.position.set(this.playerPosition.x, this.playerPosition.y);
    this.player.zIndex = this.playerPosition.y;
    this.actors.sortableChildren = true;
    const nearbyNpc = NPCS.find(npc =>
      Math.hypot(this.playerPosition.x - npc.x, this.playerPosition.y - npc.y) <= INTERACTION_RADIUS
    )?.name ?? null;
    if (nearbyNpc !== this.nearbyNpcName) {
      this.nearbyNpcName = nearbyNpc;
      this.onNearbyNpcChange(nearbyNpc);
    }
    if (this.pendingNpcName && nearbyNpc === this.pendingNpcName) this.interactWithNpc(this.pendingNpcName);
    const targetX = Math.max(0, Math.min(2400 - this.app.screen.width, this.playerPosition.x - this.app.screen.width / 2));
    const targetY = Math.max(0, Math.min(1600 - this.app.screen.height, this.playerPosition.y - this.app.screen.height / 2));
    this.world.x += ( -targetX - this.world.x) * 0.08;
    this.world.y += ( -targetY - this.world.y) * 0.08;
  };

  destroy(): void {
    this.destroyed = true;
    this.mounted = false;
    if (this.initialized) {
      this.app.canvas.removeEventListener("pointerdown", this.pointerDown);
      window.removeEventListener("keydown", this.keyDown);
      window.removeEventListener("keyup", this.keyUp);
      this.app.ticker.remove(this.update);
      this.app.destroy(true, { children: true });
      this.initialized = false;
    }
  }
}
