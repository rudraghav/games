import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { mapRoom } from '@games/api-client/mappers';
import { cardBackIds } from '@games/api-client';
import { games } from '@games/api-client/catalog';
import { fixtures } from '@/stories/generated/rooms';
import { PlayingCard, StandardDeckProvider, type CardPresentation } from '@games/ui';
import {
  SALON_CARD_BACK,
  salonTableGames,
  tableCardBack,
  tableDeck,
  tableTheme,
} from '@/games/table-themes';
import { SALON_FACES, salonFaceFile, salonStandardDeck } from '@/games/salon-deck';
import { chipFace } from '@/games/casino/casino-pots';
import { TableDecor } from '@/games/shared/TableDecor';
import { BluffTable } from '@/games/bluff/BluffTable';
import { CasinoTable } from '@/games/casino/CasinoTable';
import type { TableProps } from '@/games/types';

const css = readFileSync('packages/ui/src/styles/salon-table.css', 'utf8');
const face = (
  card: Pick<CardPresentation, 'id' | 'label' | 'value' | 'suit'>,
): CardPresentation => ({
  color: '',
  subtitle: '',
  ...card,
});

function fromFixture(label: string): TableProps {
  const fixture = fixtures.find((item) => item.label === label)!;
  const room = mapRoom(fixture.room);
  return { room, match: room.game!, selfId: fixture.selfId, pending: false, onAction: () => {} };
}

describe('table themes', () => {
  it('puts 29, Teen Patti, Rummy and Bluff in the salon and no other game', () => {
    expect([...salonTableGames].sort()).toEqual(['bluff', 'rummy', 'teen-patti', 'twenty-nine']);
    // 29 is listed before its table exists, so it gets the salon once it is registered.
    expect(tableTheme('twenty-nine')).toBe('salon');
    for (const game of games)
      expect(tableTheme(game.id), game.id).toBe(
        (salonTableGames as readonly string[]).includes(game.id) ? 'salon' : undefined,
      );
    expect(tableTheme('uno')).toBeUndefined();
    expect(tableTheme('holdem')).toBeUndefined();
    expect(tableTheme('blackjack')).toBeUndefined();
    // Object keys never leak in as themes.
    expect(tableTheme('constructor')).toBeUndefined();
    expect(tableTheme('__proto__')).toBeUndefined();
  });

  it('wears an earned card back over the salon back, and the salon back over the standard one', () => {
    for (const worn of cardBackIds) {
      expect(tableCardBack('teen-patti', worn)).toBe(worn);
      expect(tableCardBack('uno', worn)).toBe(worn);
    }
    for (const id of salonTableGames) expect(tableCardBack(id, undefined)).toBe(SALON_CARD_BACK);
    expect(tableCardBack('uno', undefined)).toBeUndefined();
    expect((cardBackIds as readonly string[]).includes(SALON_CARD_BACK)).toBe(false);
  });

  it('draws the Persian back only for its own data-card-back value, never over an earned back', () => {
    const selectors = css.match(/\[data-card-back=[^\]]+\]/g) ?? [];
    expect(selectors.length).toBeGreaterThan(0);
    expect(new Set(selectors)).toEqual(new Set([`[data-card-back='${SALON_CARD_BACK}']`]));
    // The rewards sheet keeps the earned backs and never mentions the salon.
    const rewards = readFileSync('packages/ui/src/styles/rewards.css', 'utf8');
    expect(rewards).not.toContain('salon');
    // The theme sheet is imported after the rewards sheet.
    const theme = readFileSync('packages/ui/src/styles/theme.css', 'utf8');
    expect(theme.indexOf("'./salon-table.css'")).toBeGreaterThan(theme.indexOf("'./rewards.css'"));
  });

  it('references only delivered salon art, small enough to load with the table', () => {
    const urls = [...new Set(css.match(/\/game-art\/persian-salon-v1\/[\w/-]+\.webp/g) ?? [])];
    expect(urls.length).toBe(23);
    let bytes = 0;
    for (const url of urls) {
      const file = `apps/web/public${url}`;
      expect(existsSync(file), url).toBe(true);
      bytes += readFileSync(file).length;
    }
    // Everything a salon table can load besides card faces, and the 54 faces apart.
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
    const faces = readdirSync(`apps/web/public${SALON_FACES}`);
    expect(faces).toHaveLength(54);
    const faceBytes = faces.reduce(
      (total, face) => total + statSync(`apps/web/public${SALON_FACES}/${face}`).size,
      0,
    );
    expect(faceBytes).toBeLessThan(400 * 1024);
    // The owner's masters stay in output/, never in the app.
    const delivered = readdirSync('apps/web/public/game-art/persian-salon-v1', {
      recursive: true,
    }).map(String);
    expect(delivered.filter((file) => !file.endsWith('.webp') && file.includes('.'))).toEqual([]);
  });

  it('maps every standard card, jokers included, to one salon face file', () => {
    const suits = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' } as const;
    const values = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const files = new Set<string>();
    for (const [suit, name] of Object.entries(suits))
      for (const value of values) {
        const card = face({ id: `x:${value}${suit}`, label: `${value}${suit}`, value, suit });
        const asset = salonStandardDeck.asset(card);
        expect(asset).toBe(`${SALON_FACES}/${name}-${value.toLowerCase()}.webp`);
        files.add(asset!);
      }
    const joker = (id: string) => face({ id, label: 'Joker', value: '★', suit: '' });
    expect(salonStandardDeck.asset(joker('JK:0'))).toBe(`${SALON_FACES}/joker-black.webp`);
    expect(salonStandardDeck.asset(joker('JK:1'))).toBe(`${SALON_FACES}/joker-red.webp`);
    expect(
      salonStandardDeck.asset(face({ id: 'x', label: 'Blue 5', value: '5', suit: 'blue' })),
    ).toBe(null);
    for (const file of files) expect(existsSync(`apps/web/public${file}`), file).toBe(true);
    expect(files.size).toBe(52);
    expect(salonFaceFile(face({ id: 'TS:0', label: '10♠', value: '10', suit: '♠' }))).toBe(
      'spades-10',
    );
    expect(tableDeck('rummy')).toBe(salonStandardDeck);
    expect(tableDeck('holdem')).toBeUndefined();
  });

  it('draws a salon face with the same name and index, and leaves other tables on the vector deck', () => {
    const card = face({ id: 'KH:0', label: 'King of hearts', value: 'K', suit: '♥' });
    const salon = renderToStaticMarkup(
      <StandardDeckProvider deck={salonStandardDeck}>
        <PlayingCard card={card} />
      </StandardDeckProvider>,
    );
    const plain = renderToStaticMarkup(<PlayingCard card={card} />);
    expect(salon).toContain(`href="${SALON_FACES}/hearts-k.webp"`);
    expect(plain).not.toContain('persian-salon');
    for (const html of [salon, plain]) {
      expect(html).toContain('aria-label="King of hearts"');
      expect(html).toContain('class="standard-index"');
    }
    expect(salon.replace(/href="[^"]+"|viewBox="[^"]+"|<image[^>]*>/g, '')).toBe(
      plain.replace(/href="[^"]+"|viewBox="[^"]+"|<image[^>]*>/g, ''),
    );
    // A face-down card never asks the deck for a face.
    const back = renderToStaticMarkup(
      <StandardDeckProvider deck={salonStandardDeck}>
        <PlayingCard card={card} faceDown />
      </StandardDeckProvider>,
    );
    expect(back).not.toContain('persian-salon');
    expect(back).not.toContain('King');
  });

  it('shows the chip that fits the amount, never more', () => {
    expect([0, 1, 4, 5, 9, 10, 24, 25, 99, 100, 640].map(chipFace)).toEqual([
      1, 1, 1, 5, 5, 10, 10, 25, 25, 100, 100,
    ]);
  });

  it('keeps decoration empty, hidden from assistive technology and out of the felt tables', () => {
    const decor = renderToStaticMarkup(<TableDecor at="ring" />);
    expect(decor).toMatch(/^<div class="table-decor" data-decor-at="ring" aria-hidden="true">/);
    expect(decor).not.toMatch(/<img|alt=|role=/);
    expect(decor.replace(/<[^>]+>/g, '')).toBe('');
    expect(css).toMatch(/\.table-decor \{\s*display: none;/);
    const bluff = renderToStaticMarkup(<BluffTable {...fromFixture('Bluff · minimum seats')} />);
    expect(bluff).toContain('class="table-decor" data-decor-at="strip" aria-hidden="true"');
  });

  it('never changes what a face-down card says', () => {
    const props = fromFixture('Teen Patti · minimum seats');
    const html = renderToStaticMarkup(<CasinoTable {...props} />);
    expect(html).toContain('class="table-decor" data-decor-at="ring" aria-hidden="true"');
    // The theme is a frame attribute and CSS only: the table's markup has no theme input.
    expect(html).not.toContain('salon');
  });
});
