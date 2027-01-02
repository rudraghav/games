import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Metadata } from 'next';
import { ImageResponse } from 'next/og';
import { findGame } from '@games/api-client/catalog';
import { fetchInviteCard, inviteCardLines } from '@games/api-client/invite-card';
import { roomJoinPath } from '@/shared/room-invite';
import { playerCount } from '@/shared/words';

/**
 * The card a host's secret invite link shows in a chat app (house-party C11), drawn on Codex's
 * carved frame: the game in the turquoise inset, then who invites you and the seats left on
 * the teak field, in the colours Codex measured for contrast (17:1 and 13:1). Server only: the
 * web server reads the card from the backend, which answers for the secret link and nothing
 * else, so a short link or a guessed one previews only the site.
 */

const BACKEND = process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:8217';
/**
 * Codex's frame with its cut corners filled, read once (1200 × 630). Reduced to 128 colours,
 * which looks the same and keeps the finished card small enough for chat apps' previews.
 */
const frame = readFile(join(process.cwd(), 'assets/invite-card-frame.png'), 'base64').then(
  (data) => `data:image/png;base64,${data}`,
);
/**
 * The site's two fonts, read once: Fraunces for the game and the title, DM Sans for the lines
 * under them. ImageResponse reads only static TTF, OTF or WOFF files, so these are fixed cuts of
 * the fonts the site loads through next/font (see `assets/fonts/README.md`). One array for
 * every card, so the fonts are parsed once.
 */
const fonts = Promise.all([
  readFile(join(process.cwd(), 'assets/fonts/Fraunces-Medium.ttf')),
  readFile(join(process.cwd(), 'assets/fonts/DMSans-Medium.ttf')),
]).then(([fraunces, dmSans]) => [
  { name: 'Fraunces', data: fraunces, weight: 500 as const, style: 'normal' as const },
  { name: 'DM Sans', data: dmSans, weight: 500 as const, style: 'normal' as const },
]);
/** The catalogue's game colours (the theme's tokens), for the glow behind the game. */
const COLOURS: Record<string, [number, number, number]> = {
  coral: [219, 101, 77],
  ochre: [167, 132, 66],
  pine: [33, 73, 60],
  plum: [105, 80, 109],
  sage: [77, 101, 80],
  sky: [93, 132, 148],
};
const CREAM = '#fffcf7';
const WARM = '#ffd9a8';

async function cardFor(token: string) {
  const invite = await fetchInviteCard(BACKEND, token);
  if (!invite) return null;
  const game = findGame(invite.gameId);
  if (!game) return null;
  return { game, ...inviteCardLines(invite, game.name) };
}

/** The link preview's tags for a secret invite link; nothing (the site's own) for any other. */
export async function inviteCardMetadata(token: string, origin: string): Promise<Metadata> {
  const card = await cardFor(token);
  if (!card) return {};
  const image = {
    url: `${origin}${roomJoinPath(token)}/card`,
    width: 1200,
    height: 630,
    alt: `${card.title}. ${card.details}.`,
  };
  return {
    title: card.title,
    description: card.details,
    openGraph: { type: 'website', title: card.title, description: card.details, images: [image] },
    twitter: {
      card: 'summary_large_image',
      title: card.title,
      description: card.details,
      images: [image],
    },
  };
}

/** The card itself, a 1200 × 630 PNG; 404 for a link with no card. */
export async function inviteCardImage(token: string): Promise<Response> {
  const card = await cardFor(token);
  if (!card) return new Response('No preview for that link.', { status: 404 });
  const { game, title, details } = card;
  const [r, g, b] = COLOURS[game.color] ?? [47, 127, 122];
  const players = playerCount(game.minPlayers, game.maxPlayers);
  // The game's name fills the inset; a long one steps down a size or two.
  const nameSize = game.name.length > 18 ? 44 : game.name.length > 11 ? 54 : 68;
  // A name that wraps gets balanced lines ("Two truths / and a lie"). Not a one-word name: Satori
  // narrows a balanced box to half the width of a word it cannot break, which drew "Uno" right of
  // the inset's centre (seen live in release 8).
  const nameWrap = /\s/.test(game.name) ? 'balance' : 'wrap';
  // The title keeps to two lines (Codex's field fits two): longer ones are set smaller. The
  // steps were measured in Fraunces for every game with a 16-character host name, the longest.
  const titleSize =
    title.length <= 27 ? 50 : title.length <= 35 ? 42 : title.length <= 47 ? 38 : 34;
  // The seats line keeps to one line: "Table full · ask for the next round" is set smaller.
  const detailsSize = details.length <= 27 ? 34 : 28;
  return new ImageResponse(
    <div
      style={{
        width: 1200,
        height: 630,
        display: 'flex',
        position: 'relative',
        backgroundColor: '#1c1310',
        fontFamily: 'DM Sans',
      }}
    >
      {/* Satori draws plain images only; next/image does not apply here. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={await frame}
        alt=""
        width={1200}
        height={630}
        style={{ position: 'absolute', left: 0, top: 0 }}
      />
      <div
        style={{
          position: 'absolute',
          left: 86,
          top: 138,
          width: 480,
          height: 360,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 44px',
          // The game's colour glows behind its name and fades out inside the inset.
          backgroundImage: `radial-gradient(ellipse closest-side at 50% 50%, rgba(${r}, ${g}, ${b}, 0.8) 0%, rgba(${r}, ${g}, ${b}, 0) 100%)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            textAlign: 'center',
            textWrap: nameWrap,
            fontFamily: 'Fraunces',
            fontSize: nameSize,
            lineHeight: 1.1,
            color: CREAM,
          }}
        >
          {game.name}
        </div>
        <div style={{ display: 'flex', marginTop: 18, fontSize: 28, color: WARM }}>{players}</div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 640,
          top: 193,
          width: 470,
          height: 146,
          display: 'flex',
          alignItems: 'flex-end',
          fontFamily: 'Fraunces',
          fontSize: titleSize,
          textWrap: 'balance',
          lineHeight: 1.12,
          color: CREAM,
        }}
      >
        {title}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 640,
          top: 362,
          width: 470,
          height: 65,
          display: 'flex',
          alignItems: 'center',
          fontSize: detailsSize,
          color: WARM,
        }}
      >
        {details}
      </div>
    </div>,
    // Chat apps fetch a card once; the seats it shows may be five minutes old.
    {
      width: 1200,
      height: 630,
      fonts: await fonts,
      headers: { 'cache-control': 'public, max-age=300, s-maxage=300' },
    },
  );
}
