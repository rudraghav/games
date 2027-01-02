export type Gun = 'rifle' | 'pistol' | 'shotgun';
export type Input = {
  forward: number;
  right: number;
  yaw: number;
  pitch: number;
  fire: boolean;
  aim: boolean;
  sprint: boolean;
  reload: boolean;
  use: boolean;
  swap: boolean;
};
export const idle = (yaw = 0, pitch = 0): Input => ({
  forward: 0,
  right: 0,
  yaw,
  pitch,
  fire: false,
  aim: false,
  sprint: false,
  reload: false,
  use: false,
  swap: false,
});
export type Body = {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walk: number;
  hp: number;
  hit: number;
};
export type Player = Body & {
  pitch: number;
  gun: Gun;
  primary: 'rifle' | 'shotgun';
  upgraded: boolean;
  perk: boolean;
  mag: number;
  reserve: number;
  pistol: number;
  reload: number;
  cooldown: number;
  shots: number;
  lastHitYaw: number;
  kills: number;
  cash: number;
  forge: number;
  revive: number;
  hurt: number;
  hitmark: number;
  head: boolean;
};
export type Zombie = Body & { attack: number; fall: number; speed: number; target: number };
export type World = {
  time: number;
  round: number;
  remaining: number;
  rest: number;
  gate: boolean;
  over: boolean;
  players: Player[];
  zombies: Zombie[];
};
