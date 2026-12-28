import { seam, steel, trim, type Brush } from './actor-paint';
import type { bossFor } from './bosses';

type Boss = ReturnType<typeof bossFor>['id'];
type Ink = {
  a: string;
  b: string;
  d: string;
  s: string;
  p: string;
  m: string;
  i: string;
  E: string;
};
const brass = '#cf9442';
const bone = '#edddad';

// All stances use a common shoulder pivot and the same forward axis, so
// switching to a locked charge never changes the centre of the hit circle.
export function infected(
  b: Brush,
  ink: Ink,
  variant: number,
  pose: number,
  map: string,
  boss: Boss,
) {
  const shoulder = variant === 17;
  const skin = shoulder ? 6 : variant;
  const { c, shape, oval, line, box, dome, shade } = b;
  // The attack frames keep their fixed bearing. In a lateral hit the
  // shoulder on the struck side folds in, the far hand fans out and the
  // head follows the projectile. These two stances are atlas entries.
  const jolt = pose === 10 ? -1 : pose === 11 ? 1 : 0;
  const crouch = pose === 8,
    leap = pose === 9;
  const swing = pose < 8 ? Math.sin((pose * Math.PI) / 4) : 0;
  const foot = pose < 8 ? Math.cos((pose * Math.PI) / 4) : 0;
  const runner = skin === 4 || skin === 11;
  const crawl = skin === 10;
  const titan = skin === 8 || skin === 9;
  const heavy = skin === 6 || skin === 7 || titan;
  const span = heavy ? 9 : crawl ? 8 : runner ? 6.3 : skin === 2 ? 7.8 : skin === 1 ? 6.6 : 7;
  const drag = skin === 3 ? 1.6 : skin === 1 ? 0.85 : 0;

  const skinTone = dome(0, 0, 5, ink.p, ink.s, ink.m);
  const cloth = shade(-8, 16, ink.b, ink.a, ink.d);
  const sleeve = shade(-3, 6, ink.b, ink.a, ink.d);
  const muscle = shade(-3, 6, ink.p, ink.s, ink.m);
  const metal = shade(-4, 8, trim, steel, '#26303c');
  for (const side of [-1, 1]) {
    const stride = swing * side;
    c.save();
    c.translate(-4 + (crawl ? -7 + 1.5 * stride : stride * (5 - drag)), side * (crawl ? 2 : 3.5));
    c.rotate(side * (crawl ? 0.2 : 0.1 * foot));
    box(-6, -2.1, 10, 4.2, 2, crawl ? muscle : '#2c313b');
    line(-4.5, -1.3, -4.5, 1.3, crawl ? ink.m : steel);
    c.restore();
  }
  for (const side of [-1, 1]) {
    const stride = side * swing;
    c.save();
    c.scale(1, side);
    const thrown = side * jolt;
    c.translate(-0.5 + 1.25 * thrown, span - Math.abs(jolt));
    c.rotate(
      crouch
        ? 0.43
        : leap
          ? -0.25
          : thrown
            ? thrown < 0
              ? 0.81
              : 0.42
            : stride * (runner ? 0.29 : 0.11) + (skin === 1 && side < 0 ? 0.32 : 0),
    );
    const reach =
      (crawl ? 12 : heavy ? 10 : 9) -
      stride * (runner ? 4 : crawl ? 3 : 1.8) +
      (leap ? 3 : crouch ? -2 : thrown < 0 ? -3 : skin === 3 && side > 0 ? -2.4 : 0);
    box(-2.5, -2.3, reach + 4, 4.6, 2.2, muscle);
    // Uneven forearms and long knuckle planes point toward the attack.
    line(3, -1.4, reach - 0.5, -1.2, ink.p, 0.92);
    line(4, 1.45, reach, 1.6, ink.m, 0.86);
    if (!crawl) {
      shape('M-3-2Q1-4 5-2L6 0L4 0L5 2L2 2.4L0 3L-4 2Q-6 0-3-2Z', sleeve);
      line(1, -2, 3, -1, ink.b);
    }
    if (heavy) {
      oval(0, 0, 5.2, 3.9, skin === 6 ? muscle : sleeve);
      line(-3, 0.6, 3, 0.6, ink.d, 1.1);
    }
    if (skin === 6) {
      // Cabled biceps and the metal ribs of a broken bracer.
      shape('M-6 -1L-3 -4L1 -3L4 -1L2 2L-2 5L-6 3Z', sleeve);
      line(-5, 1.9, -1.4, 3, ink.b, 1.3);
      for (const x of [4, 6]) {
        line(x, -2, x - 0.6, 2.4, seam, 1.85);
        line(x, -1.7, x - 0.6, 1.1, trim, 0.9);
      }
      // Salvaged road guard with the same slashed panel as the rig.
      shape(
        'M-7-2L-3-4L2-3L3 3L-4 5L-7 3Z',
        shade(-4, 9, '#fac775', '#c47625', '#723c26'),
        seam,
        0.9,
      );
      line(-4, -2, -1.5, 3.1, '#28252a', 2.3);
    } else if (skin === 4) {
      // Paired swept fins on runners. The ragged tips stay behind the elbows.
      shape('M2 -2L-5 -3L-14 3L-8 2L-11 5L1 3Z', sleeve, seam, 0.9);
      line(-9, 1, -4, -1, ink.b, 1.15);
      line(reach - 3, -2, reach - 2, 2, bone, 1.7);
    } else if (skin === 3 && side < 0) {
      for (const x of [4.1, 5.8, 7.5]) line(x, -1.9, x - 0.8, 1.7, bone, 1.15);
    } else if (skin === 1 && side > 0) {
      shape('M-6 -1Q-4 -4 1 -3L3 2L-1 4L-3 2L-5 4Z', sleeve);
      line(-4, -1, -2.5, 2, ink.b, 0.98);
    } else if (skin === 5) {
      const sac = crouch ? 5.8 : 4.1;
      oval(-1, 1, sac, sac * 0.86, dome(-1, 1, sac, '#eaffaa', '#78bb46', '#2b5a45'));
      oval(-4.4, -1, 2.4, 2.1, '#7bb74f');
      oval(-2.1, -0.4, 1.2, 0.86, crouch ? '#ffffdd' : '#ccfb82', seam, 0);
    }
    if (skin === 11) {
      shape('M4 1Q-4 7-17 3L-10 2L-16 0Q-8 1-4-2Z', sleeve);
      line(-7, 1, -2, 1, '#f4dcad', 1);
    }
    c.translate(reach, 0);
    c.rotate(-0.19 + 0.14 * stride);
    if (heavy) {
      box(-0.5, -3, 5.8, 6, 2.4, muscle);
      for (let i = -1; i <= 1; i++) line(3, i * 1.4, 4.9, i * 1.4 + 0.2, ink.m);
      box(-2.6, -2.8, 2, 5.6, 0.65, sleeve);
    } else {
      shape('M-1-1.7L1.8-2.7L3.7-1.3L3.4 1.4L1 2.4L-1.5 1.9Z', muscle);
      line(0, -1.4, 1.8, -1.8, ink.p, 0.95);
      for (let i = -1; i <= 1; i++) {
        const tip = (crawl ? 7.2 : runner ? 6.8 : 5.8) - Math.abs(i);
        line(1.3, i * 1.2, tip, i * 2.1, seam, 2.25);
        line(1.3, i * 1.2, tip, i * 2.1, ink.p, 1.1);
      }
    }
    c.restore();
  }

  if (crawl) {
    shape('M-15-1L-7-3Q3-10 7-3L7 3Q3 9-8 3L-15 1Z', cloth);
    for (let n = -3; n <= 1; n++) {
      line(n * 2, 0, n * 2 + 1, -3, ink.s, 1.1);
      line(n * 2, 0, n * 2 + 1, 3, ink.s, 1.1);
    }
    line(-11, 0, 2, 0, ink.p, 1.6);
    for (const x of [-8, -5, -2]) oval(x, 0, 1.1, 1.3, bone, ink.m, 0.43);
  } else {
    shape('M-8-4Q-6-10 1-9L5-6L6 3L4 8Q-3 12-8 5L-7 3L-9 1L-7-1Z', cloth);
    // Raised collar, exposed lining and the neck's occlusion shadow.
    shape('M-7.6-4.3Q-4.5-10.3 1-8.4L3-6.3L-1-7L-4-5L-5.5-3Z', ink.b, ink.d, 0.55);
    shape('M-4 0Q-3 9 3 7L4.5 5L-0.5-1Z', ink.d, seam, 0.48);
    shape('M-7.7-2L-11 0L-9 0.6L-10 3.6L-5 2.6L-4-2Z', sleeve, seam, 0.7);
    // The back seam and exposed undershirt give the torn cloth a
    // different silhouette and surface from the operator's armour.
    shape('M-7-3 L-4-4.4 L-1-3 L-1 1 L-5 3 L-7 2 L-6 1 L-8 0 Z', ink.d, seam, 0.4);
    line(-4, -7, -1, -5.8, ink.d, 1.1);
    line(-3.6, -7.4, -0.6, -6.2, ink.b, 0.6);
    line(-5, -2.5, -3, -3.3, ink.s, 1);
    line(-7, 0, -4.8, 1.4, '#843b37', 1.4);
    line(-6, -4, -3, -6, ink.b, 0.9);
    line(-6, 3, -3, 6, ink.d, 1.2);
    if (skin === 3 || skin === 6 || skin === 11) {
      line(-7, -5, -3, 6, '#242730', 2.25);
      line(-7, -5, -3, 6, skin === 11 ? bone : steel, 0.95);
    }
    // Break the common walker oval with four recognisable backs. Keep
    // the strongest highlights behind the face so the eyes stay visible.
    if (skin === 0) {
      shape('M-5 -5Q-11 -3 -15 -7L-13 -3L-16 -2L-10 0L-7 3Z', cloth);
      line(-13, -4, -8, -2, ink.b, 1);
      line(-7.4, -1.5, -5, 4.2, ink.p, 1.15);
    } else if (skin === 1) {
      shape('M-8 -6L-5 -4L-7 4L-11 9L-10 5L-14 6L-10 0Z', sleeve);
      line(-9, -2, -9, 3.5, ink.b, 1.5);
      line(-7, -4, -4.5, 2, ink.d, 1.65);
      line(-8.1, 3, -6.6, 4.2, trim, 1.35);
    } else if (skin === 2) {
      shape(
        'M-4 -6L-9 -8L-13 -5L-10 -5L-15 1L-10 2L-11 4L-5 7L-1 5Z',
        shade(-8, 14, ink.b, ink.a, ink.d),
        seam,
        0.9,
      );
      shape('M-12 0L-8 -5L-5 -5L-8 0L-6 4L-10 1Z', ink.d, seam, 0);
      line(-7, 4, -4.5, 5.4, ink.b, 0.9);
    } else if (skin === 3) {
      box(-10.4, -6, 5.9, 9, 1.5, sleeve, seam, 0.83);
      line(-9.9, -1.5, -5, -2, seam, 1.55);
      box(-8.5, -2.9, 1.65, 2.6, 0.28, bone, seam, 0.42);
    }
    if (skin === 4) {
      shape('M-3-3Q-7-3-13 1L-8 1L-12 5L-2 3Z', sleeve);
      line(-9, 1, -6, 0, ink.b, 1.3);
    }
  }
  // The skull has a fixed eye line and articulated neck. Muted planes with
  // two luminous sockets keep the facing readable over dark terrain.
  c.save();
  c.translate(
    (crawl ? 5 : 2) + (leap ? 1.4 : crouch ? -1.6 : jolt ? -1.2 : 0) + foot * 0.5,
    swing * 0.7 + 1.8 * jolt,
  );
  c.rotate(jolt * 0.31 + (skin <= 4 ? 0.12 * swing : 0));
  // Asymmetric cheekbones and a protruding lower jaw keep the silhouette
  // distinct from the operator's round shell, even on the smallest view.
  shape(
    'M-5.9-1.6Q-4.1-6.3 0.9-5.4L3.2-4.3L5.6-4.1L6-2.3L6.6 0L5.2 3.8L2.9 3.8L0.6 5.5Q-5.5 5.4-5.9-1.6Z',
    skinTone,
    seam,
    1,
  );
  shape('M-4.8-2Q-3.2-5.7 1-4.7L2-4L-0.6-3.8L-3.9-1.4Z', ink.p, seam, 0);
  shape('M-4.4 2.8Q-0.5 4.1 2 2.5L3.2 3.9L0.6 5Q-3.5 4.7-4.4 2.8Z', ink.m, seam, 0);
  shape('M-4-2Q-2-5 1-4L3-3L1-2Q-1-4-4-2Z', ink.p, seam, 0);
  line(-2, 3, 0, 2, '#794647', 0.9);
  line(-1, 3, 0, 3.5, '#693641', 0.7);
  for (const side of [-1, 1]) {
    oval(4.3, side * 2.1, 1.98, 1.79, seam, seam, 0);
    line(4.65, side * 1.35, 4.1, side * 2.92, ink.i, 1.78);
    line(4.65, side * 1.75, 4.45, side * 2.38, ink.E, 0.9);
    line(3.3, side * 1.15, 2.6, side * 3.8, ink.m, 1.05);
    line(3.4, side * 1.25, 2.7, side * 3.4, ink.p, 0.52);
  }
  shape('M5.1-1.6L7.1-1.35L7.2 1.15L5.1 1.7Z', '#553138', seam, 0.68);
  for (const y of [-0.9, 0, 0.8]) line(5.4, y, 6.5, y, bone, 0.57);
  line(-3, -2, -1, -0.4, ink.m, 0.52);
  line(-1.3, -0.8, -0.8, -1.8, ink.m, 0.4);
  if (skin === 1) {
    shape('M-3 -4L-6 -5L-4 -3L-9 -4L-7 -1L-10 2L-7 2L-8 5L-2 4Z', '#30323d');
    shape('M2-4L-1-3L0-2L-2 0L0 2L-2 2L2 5L-2 5L-6 2L-6-1L-5-4L-2-5Z', '#2d3641');
    line(-4, -3, -1, -4, steel);
  }
  if (skin === 2 || skin === 5) {
    shape('M4-4Q-3-9-7-1Q-7 5 3 5Q-3 0 4-4Z', cloth);
    if (skin === 2) {
      shape('M-5 -2Q-3 -6 3 -4L0 -2L-1 1L1 4Q-5 3 -5 -2Z', ink.d, seam, 0.42);
      line(-5, -2.5, -2, -4.2, ink.b, 1.05);
    } else if (skin === 5) oval(-2, 0, 3, 2.8, dome(-2, 0, 3.1, '#e9f97a', '#79b140', '#265c32'));
  }
  if (skin === 3) {
    for (const x of [-2, 0]) line(x - 1, -4, x + 1, 4, '#dad5b7', 1.35);
  }
  if (skin === 4 || skin === 11) {
    shape('M-6-1L-2-3L-1-2L2-3L2 2Q-2 3-6 1Z', cloth);
    line(-5, 0, 1, 0, skin === 11 ? '#fff2cb' : ink.b, 1.45);
    shape('M1-2L-4-3L-3-1L-9-2L-6 0L-10 1L-4 2L-2 1Z', cloth, seam, 0.6);
    line(-6.5, -0.6, -2.2, -1, ink.b, 0.85);
  }
  if (skin === 0) {
    if (map === 'ward') {
      box(-6, -4.4, 7.8, 8.8, 2.5, '#c9dfd7');
      line(-2, -2.4, -2, 2.4, '#93383a', 1.7);
      line(-4.2, 0, 0, 0, '#93383a', 1.7);
    } else if (map === 'base' || map === 'yard') {
      oval(-1.5, 0, 5.7, 5.7, dome(-2, 0, 6, ink.b, ink.a, ink.d));
      line(-1, -5.3, -1, 5.3, seam, 1.45);
      box(1, -4.7, 2, 9.4, 0.6, metal);
    } else if (map === 'farm') {
      oval(-3, 0, 6.1, 6.7, '#97713e');
      oval(-3, 0, 4.7, 4.8, dome(-3, 0, 5, '#c7ac78', '#a18752', '#67503d'));
      line(-1, -4, -1, 4, '#4b3c2e', 1.2);
    } else if (map === 'hollow') {
      shape('M4-4Q-3-8-9 0Q-3 8 4 4L2 2L1 0L2-2Z', shade(-5, 10, '#b6aa9e', '#625867', '#292534'));
      line(-5, -3, 0, -4.5, '#cabda2');
    }
  }
  c.restore();
  if (skin === 7) {
    // A charger carries two tusks, leaving the breaker's crown to the boss.
    for (const side of [-1, 1]) {
      c.save();
      c.scale(1, side);
      c.translate(crouch ? -2 : leap ? 3 : 0, 8);
      c.rotate(crouch ? 0.33 : leap ? -0.15 : 0.1);
      shape(
        'M-6 -3L1 -4Q7 -4 14 2Q4 0 0 4L-5 4Z',
        shade(-4, 8, '#fff3c8', '#de9957', '#6f382a'),
        seam,
        1.15,
      );
      shape('M-6 -3L-2 -5L2 -4L0 4L-5 5Z', cloth);
      line(-2.2, -2.6, -3.1, 2.6, crouch ? '#fff3b9' : '#ff8235', 1.8);
      c.restore();
    }
  }
  if (titan) regalia(b, boss, ink, skin === 9, crouch);
  if (skin >= 12) kit(b, skin, ink, crouch);
  if (shoulder) {
    // A salvaged, striped road guard. The leading shoulder tucks under
    // the head as the brute braces and swings out ahead on release.
    c.save();
    c.translate(leap ? 10 : crouch ? 5 : jolt ? -3 : 0, leap ? -5 : -8);
    c.rotate(leap ? 0.46 : crouch ? 0.22 : jolt ? -0.68 : -0.12);
    shape(
      'M-6-4L2-6L7-3L8 3L-1 5L-7 2Z',
      shade(-6, 11, '#ffe0a2', '#cb741e', '#7e3521'),
      seam,
      1.25,
    );
    shape('M-4-4L-1-4L-4 3L-6 2Z M2-5L5-3L1 4L-2 4Z', '#28252a', seam, 0);
    line(-4, -4, 2, -5, '#ffedba', 1.1);
    line(7, -2, 7, 2, crouch ? '#fff3b9' : steel, 1.55);
    oval(4.6, 1.9, 1, 1, trim);
    c.restore();
  }
}

function kit(b: Brush, skin: number, ink: Ink, crouch: boolean) {
  const { c, shape, oval, line, box, dome, shade } = b;
  const plate = shade(-6, 12, ink.b, ink.a, ink.d);
  const shield = skin === 12 || skin === 15;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    if (shield || skin === 13) {
      box(-6, 6, 8.3, 6.1, 2, plate);
      line(-4, 10.7, 0, 10.7, ink.b, 1.3);
      if (skin === 15) line(-4, 8.2, 0, 8.2, ink.b, 1.3);
    } else if (skin === 14) {
      oval(-6, 6.8, 5.4, 5.4, dome(-6, 6.8, 5.4, trim, ink.a, ink.d));
      oval(-6, 6.8, crouch ? 4 : 3.4, crouch ? 4 : 3.4, '#23232c', ink.b);
      oval(-6, 6.8, 1.7, 1.7, crouch ? '#ffe0aa' : '#8e3531');
    } else if (skin === 16) {
      shape('M-4 8L1 6L6 12L-1 14Z', plate);
      oval(3, 12, 4.8, 2, seam, brass, 1.45);
    }
    c.restore();
  }
  if (shield) {
    oval(0, 0, 6, 5.7, dome(0, 0, 6, ink.b, ink.a, ink.d));
    box(1.8, -4.6, 3.7, 9.2, 1.4, seam);
    line(4, -2.2, 4, 2.2, ink.E, 1.2);
    c.save();
    c.translate(crouch ? 1 : 0, 0);
    shape(
      'M6-11L10-10Q16 0 10 10L6 11Q9 0 6-11Z',
      shade(-10, 20, trim, ink.a, '#253446'),
      seam,
      1.2,
    );
    line(9, -7, 9, -3, ink.b, 1.5);
    line(9, 3, 9, 7, ink.b, 1.5);
    if (skin === 15) line(10, -1, 10, 1, ink.i, 1.8);
    c.restore();
  } else if (skin === 13) {
    shape('M-7-4Q-4-7 1-5L-1-2L-3-3L-5 2L-8 1Z', plate);
  }
}

function regalia(b: Brush, boss: Boss, ink: Ink, enraged: boolean, crouch: boolean) {
  const { c, shape, oval, line, box, dome, shade } = b;
  const gold = shade(0, 11, bone, ink.a, ink.d);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    c.translate(0, crouch ? 2 : 0);
    switch (boss) {
      case 'breaker':
        shape('M-4 7Q5 10 15 12Q10 5 2 4L-4 5Z', shade(5, 8, bone, brass, '#622934'), seam, 1);
        line(1, 6, 8, 9, '#fff0c3', 0.8);
        break;
      case 'bellkeeper':
        shape('M-8 7Q-3 0 2 5L6 7V13L2 15Q-7 17-8 7Z', dome(-1, 10, 7.5, bone, brass, '#532832'));
        oval(5, 10, 2.4, 6, seam, ink.b);
        oval(6, 10, 1.7, 1.7, brass);
        break;
      case 'mirage':
        shape('M-13 13L-7 5L2 3L6 6L2 12L-13 13Z', gold);
        shape('M-13 13L-4 8L5 6L1 12Z', ink.a, ink.b, 0.55);
        break;
      case 'undertow':
        shape('M3 5Q-4 4-15 9L-9 10L-12 15L-5 12L-3 14L4 10Z', gold);
        line(-10, 9, 1, 7, ink.b);
        line(-9, 13, 1, 8, ink.b);
        break;
      case 'headliner':
        box(-6, 5, 11, 9, 3, gold);
        oval(-1, 9.5, 3.8, 3.8, seam, steel);
        oval(-1, 9.5, 2.2, 2.2, ink.a);
        break;
    }
    c.restore();
  }
  shape(
    'M-6-5L-2-4L1-6L2-4L6-4L5 0L6 4L2 4L1 6L-2 4L-6 5Q-4 0-6-5Z',
    dome(-1, 0, 7, ink.b, ink.a, ink.d),
  );
  box(2, -4, 5, 8, 1.6, seam);
  line(5, -2, 5, 2, enraged ? '#fff4cf' : ink.b, 1.6);
  if (enraged) shape('M-6 0L-2-3L1 0L-2 3Z', '#fff2c7', '#eb582b', 1);
}
