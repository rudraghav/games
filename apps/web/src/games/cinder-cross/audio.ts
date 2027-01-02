import { soundBank } from '../last-local/audio';
import { guns, pistol } from '../last-local/weapons';
import type { Cue } from '../last-local/types';
import type { Player, World } from './model';

export function effects() {
  const bank = soundBank(),
    shotgun = guns.find((g) => g.family === 'Shotgun')!;
  let last: Player[] = [];
  let round = 0,
    alertAt = 0;
  return {
    unlock: bank.unlock,
    suspend: bank.suspend,
    close: bank.close,
    reset() {
      last = [];
      round = alertAt = 0;
    },
    hear(w: World, seat: number) {
      const me = w.players[seat];
      for (const p of w.players) {
        const old = last[p.id];
        const play = (type: Cue['type']) => {
          const x = p.x - me.x,
            z = p.z - me.z;
          const gun = p.gun === 'rifle' ? guns[0] : p.gun === 'pistol' ? pistol : shotgun;
          bank.play(
            {
              type,
              x: x * Math.cos(me.yaw) + z * Math.sin(me.yaw),
              y: z * Math.cos(me.yaw) - x * Math.sin(me.yaw),
              owner: p.id,
            },
            gun,
            p.upgraded,
            undefined,
            { x: 0, y: 0 },
          );
        };
        if (p.shots > (old?.shots ?? 0)) play('shot');
        if (p === me) {
          if (w.round !== round) play('wave');
          if (p.kills > (old?.kills ?? 0)) play('kill');
          else if (p.hitmark > (old?.hitmark ?? 0)) play('hit');
          if (p.reload && !old?.reload) play('reload');
          if (old && p.hp < old.hp) play('hurt');
          if (old && p.cash < old.cash) play('buy');
          if (old?.forge && p.forge === 0) play('upgrade');
          if (w.over) play('over');
        }
      }
      // A short stereo growl warns of an enemy approaching outside the view.
      if (w.time >= alertAt) {
        const threat = w.zombies.find(
          (b) =>
            b.hp &&
            (b.x - me.x) * Math.sin(me.yaw) - (b.z - me.z) * Math.cos(me.yaw) < 0 &&
            Math.hypot(b.x - me.x, b.z - me.z) < 5,
        );
        if (threat) {
          const x = threat.x - me.x,
            z = threat.z - me.z;
          bank.play(
            {
              type: 'message',
              signal: 'guard',
              x: x * Math.cos(me.yaw) + z * Math.sin(me.yaw),
              y: z * Math.cos(me.yaw) - x * Math.sin(me.yaw),
            },
            guns[0],
            false,
            undefined,
            { x: 0, y: 0 },
          );
          alertAt = w.time + 1.8;
        }
      }
      round = w.round;
      last = w.players.map((p) => ({ ...p }));
    },
  };
}
