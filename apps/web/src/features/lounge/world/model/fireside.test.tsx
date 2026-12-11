import { describe, expect, it } from 'vitest';
import { salon } from './layout';
import { FAR, NEAR, crackleAt, crackleLevel, firePoint } from './fireside';

/** House-party B5's crackle and B8's stand, as the salon's layout places them. */
describe('the fire’s crackle', () => {
  it('is full by the hearth, fades with distance and stops halfway across the room', () => {
    expect(crackleLevel(0)).toBe(1);
    expect(crackleLevel(NEAR)).toBe(1);
    expect(crackleLevel(FAR)).toBe(0);
    expect(crackleLevel(30)).toBe(0);
    expect(crackleLevel(Number.NaN)).toBe(0);
    const fading = [3, 4, 6, 8, 9.9].map(crackleLevel);
    for (let index = 1; index < fading.length; index++) expect(fading[index]).toBeLessThan(fading[index - 1]);
  });

  it('is heard on the hearth cushions, not at the door, and never from a hidden tab', () => {
    const hearth = salon.anchors.filter((anchor) => anchor.kind === 'hearth');
    expect(hearth).toHaveLength(2);
    for (const seat of hearth) expect(crackleAt(salon, seat, false)).toBeGreaterThan(0.6);
    expect(crackleAt(salon, salon.spawn, false)).toBe(0);
    expect(crackleAt(salon, hearth[0], true)).toBe(0);
    expect(firePoint(salon).z).toBeLessThan(salon.bounds.minZ + 1);
  });
});

describe('the guestbook’s stand', () => {
  it('stands against the east wall just south of the door, and nobody walks through it', () => {
    const { guestbook, portal, jukebox, obstacles, bounds } = salon;
    // South of the doorway's opening, and clear of the jukebox on the other side.
    expect(guestbook.z - guestbook.width / 2).toBeGreaterThan(portal.z + portal.width / 2);
    expect(Math.abs(guestbook.z - jukebox.z)).toBeGreaterThan(5);
    const blocks = obstacles.filter(
      (entry) => entry.kind === 'rect' && entry.rect.maxX >= bounds.maxX - 0.3 && entry.rect.minZ <= guestbook.z && entry.rect.maxZ >= guestbook.z,
    );
    expect(blocks).toHaveLength(1);
    // The door stays open: the stand's footprint never reaches the doorway.
    for (const entry of blocks) if (entry.kind === 'rect') expect(entry.rect.minZ).toBeGreaterThan(portal.z + portal.width / 2);
  });
});

describe('the stand’s two pictures', () => {
  it('shows the plain page, then the lit page once someone signed today, and back', async () => {
    const { Texture } = await import('three');
    const { SalonNook } = await import('../salon-nook');
    const textures = { nook: new Texture(), fire: new Texture(), jukebox: new Texture(), guestbook: new Texture(), glow: new Texture() };
    const nook = new SalonNook(salon, textures);
    const stand = textures.guestbook;
    // One 248 px cell of the 512 × 256 sheet, the first (plain) one.
    expect(stand.repeat.x).toBeCloseTo(248 / 512);
    expect(stand.offset.x).toBeCloseTo(4 / 512);
    expect(nook.guestbookLit).toBe(false);
    nook.lightGuestbook(true);
    expect(stand.offset.x).toBeCloseTo(260 / 512);
    expect(nook.guestbookLit).toBe(true);
    nook.lightGuestbook(false);
    expect(stand.offset.x).toBeCloseTo(4 / 512);
    nook.dispose();
  });
});
