import type { Game } from '@games/api-client/catalog';

/**
 * Games that run wholly in the browser. They belong in discovery, and outside the room, session
 * and server registries. One entry here puts a game on the home page, in search and in Solo;
 * `cover` may point at another picture. `BrowserGame.tsx` holds the matching code loaders, so this
 * file stays tiny for the home page.
 */
export type BrowserGame = Game & {
  href: string;
  /** Cover picture in `public/game-art`. */
  cover: string;
  /** Extra search words: other names, the kind of game, what is in it. */
  words: string;
};

const solo = {
  family: 'arcade',
  minPlayers: 1,
  maxPlayers: 1,
  minutes: '5–10',
  icon: 'crosshair',
  botsSupported: false,
  playMode: 'solo',
  scoreOrder: 'none',
  rulesVersion: 'local-1',
  settings: [],
  rules: [],
} satisfies Partial<Game>;

const entries = {
  'last-local': {
    ...solo,
    name: 'Last Local',
    subtitle: 'Fight through waves of zombies in a twin-stick shooter',
    color: 'plum',
    scoreLabel: 'Kills',
    words:
      'lastlocal zombies shooter shooting arcade twin stick top down survival hordes siege guns swarms action 2d 3d world tour',
  },
  'cinder-cross': {
    ...solo,
    name: 'Cinder Cross',
    subtitle: 'Defend a burning market town in a first-person zombie shooter',
    color: 'coral',
    scoreLabel: 'Kills',
    words:
      'cindercross zombies shooter shooting arcade first person fps survival rounds guns action 3d town taproom forge mira',
  },
  'tanker-yard': {
    ...solo,
    name: 'Tanker Yard',
    subtitle: 'Board up a highway dhaba and hold it in a first-person zombie shooter',
    color: 'ochre',
    scoreLabel: 'Waves',
    words:
      'tankeryard zombies shooter shooting arcade first person fps survival waves guns action 3d dhaba highway soaked boards',
  },
  bay06: {
    ...solo,
    name: 'Bay 06',
    subtitle: 'Customise cars and build your own garage',
    color: 'sky',
    scoreLabel: 'Builds',
    cover: '/bay06/cover.webp',
    words:
      'bay06 bay 6 bay6 cars car customisation customization customize tuning tuner garage vehicles mechanic body kits paint decals wraps wheels rims racing simulator automotive',
  },
} satisfies Record<string, Omit<BrowserGame, 'id' | 'href' | 'cover'> & { cover?: string }>;

// The garage uses its own account-gated page, separate from the arcade canvas host.
export type BrowserGameId = Exclude<keyof typeof entries, 'bay06'>;

const byId: ReadonlyMap<string, BrowserGame> = new Map(
  Object.entries(entries).map(([id, entry]) => [
    id,
    { id, href: `/games/${id}`, cover: `/game-art/${id}.webp`, ...entry },
  ]),
);

export const browserGames: readonly BrowserGame[] = [...byId.values()];

/** The browser-only game with this id, or undefined for a game the server runs. */
export const browserGame = (id: string) => byId.get(id);
