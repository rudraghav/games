export const savedReadingRoute = /^v1\/readings\/[\da-f-]{36}$/;
/** Progress reads and reward writes; each may carry the player's UTC offset. */
export const progressRoute =
  /^v1\/(?:progress|rewards\/[a-z0-9-]{1,32}\/redeem|profile\/cosmetics)$/;
/** Minutes east of UTC, inside the range the backend accepts. Anything else is dropped. */
export function utcOffset(values: readonly string[]) {
  if (values.length !== 1 || !/^-?\d{1,3}$/.test(values[0])) return null;
  const minutes = Number(values[0]);
  return minutes >= -720 && minutes <= 840 ? String(minutes) : null;
}
export const playerSearchRoute = /^v1\/players\/search$/;
/** The host removes a member (a person or a bot); `?ban=true` is the only query passed on. */
export const roomMemberRoute =
  /^v1\/rooms\/[\da-f-]{36}\/members\/(?:[\da-f-]{36}|bot:[a-f0-9]{32})$/;
/** One person's Secret Santa draw. The token is the whole secret: a single URL-safe segment. */
export const santaRevealRoute = /^v1\/secret-santa\/[A-Za-z0-9_-]{20,120}$/;
const routes: [RegExp, readonly string[]][] = [
  [/^v1\/games$/, ['GET']],
  [/^v1\/games\/[a-z][a-z0-9-]{0,31}\/play$/, ['POST']],
  [/^v1\/me$/, ['GET']],
  [/^v1\/profile$/, ['PUT']],
  [/^v1\/profile\/username$/, ['PUT', 'DELETE']],
  // A player's own photo, and the photos of people they can see (ids in the body).
  [/^v1\/profile\/photo$/, ['PUT', 'DELETE']],
  [/^v1\/photos$/, ['POST']],
  [/^v1\/progress$/, ['GET']],
  [/^v1\/rewards\/[a-z0-9-]{1,32}\/redeem$/, ['POST']],
  [/^v1\/profile\/cosmetics$/, ['PUT']],
  [playerSearchRoute, ['GET']],
  [/^v1\/invitations\/[\da-f-]{36}\/accept$/, ['POST']],
  [/^v1\/invitations\/[\da-f-]{36}$/, ['DELETE']],
  [savedReadingRoute, ['GET']],
  [/^v1\/chance-sessions\/[\da-f-]{36}$/, ['GET']],
  [/^v1\/rooms$/, ['POST']],
  [/^v1\/rooms\/join$/, ['POST']],
  [/^v1\/rooms\/party\/requests$/, ['POST']],
  // A 6-digit code, an older 8-character code or an invite token; never a path.
  [/^v1\/rooms\/lookup\/[A-Za-z0-9_-]{6,128}$/, ['GET']],
  [/^v1\/rooms\/[\da-f-]{36}$/, ['GET']],
  // A room's shared screen: public state only, for members.
  [/^v1\/rooms\/[\da-f-]{36}\/screen$/, ['GET']],
  [/^v1\/rooms\/[\da-f-]{36}\/reading$/, ['GET', 'POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/astrology\/(places|chart)$/, ['POST']],
  // The organiser's links, and one person's own draw. Both are read-only.
  [/^v1\/rooms\/[\da-f-]{36}\/secret-santa\/links$/, ['GET']],
  [santaRevealRoute, ['GET']],
  [
    /^v1\/rooms\/[\da-f-]{36}\/(heartbeat|countdown|start|actions|chat|claim-host|invite|abandon|leave|adult-confirmation)$/,
    ['POST'],
  ],
  [/^v1\/rooms\/[\da-f-]{36}\/(ready|settings|party)$/, ['PUT']],
  [/^v1\/rooms\/[\da-f-]{36}\/party\/(pulse|circle|house|run|question|requests|enter)$/, ['POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/party\/record$/, ['PUT']],
  [/^v1\/rooms\/[\da-f-]{36}\/party\/keepsake$/, ['GET']],
  [/^v1\/rooms\/[\da-f-]{36}\/party\/friends$/, ['GET', 'POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/party\/tables(?:\/[\da-f-]{36}\/(?:join|close))?$/, ['POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/party\/voice(?:\/leave)?$/, ['POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/bots(?:\/drive)?$/, ['POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/bots\/bot:[a-f0-9]{32}$/, ['PATCH']],
  [/^v1\/rooms\/[\da-f-]{36}\/invites$/, ['POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/invites\/[a-z0-9_]{3,20}$/, ['DELETE']],
  [roomMemberRoute, ['DELETE']],
  // The host's room ban list, and lifting one ban.
  [/^v1\/rooms\/[\da-f-]{36}\/bans$/, ['GET']],
  [/^v1\/rooms\/[\da-f-]{36}\/bans\/[\da-f-]{36}$/, ['DELETE']],
  [/^v1\/rooms\/[\da-f-]{36}\/(?:listing|watching)$/, ['POST']],
  // The live lounge (docs/LOUNGE.md). Zone ids are short lowercase words.
  [/^v1\/lounge\/zones$/, ['GET']],
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/(?:enter|renew|leave|say|kick|bans)$/, ['POST']],
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/(?:people|tables|bans)$/, ['GET']],
  // Start a game at a lounge table, and watch a table's public view.
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/tables\/t\d{1,2}\/start$/, ['POST']],
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/tables\/t\d{1,2}\/screen$/, ['GET']],
  // Cheer from the rail: one of six reactions to a table you may watch.
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/tables\/t\d{1,2}\/cheers$/, ['POST']],
  // Moderators lift a zone ban and read reports here too: on a hosted site this proxy is
  // the only way to the API, and the API itself refuses everyone but a moderator (403).
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/bans\/[\da-f-]{36}$/, ['DELETE']],
  // The salon's guestbook (house-party B8): read and sign it; remove a line by its id.
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/guestbook$/, ['GET', 'PUT']],
  [/^v1\/lounge\/zones\/[a-z]{1,32}\/guestbook\/[\da-f-]{36}$/, ['DELETE']],
  // A moderator takes down someone's photo.
  [/^v1\/lounge\/photos\/[\da-f-]{36}$/, ['DELETE']],
  [/^v1\/lounge\/blocks$/, ['GET', 'POST']],
  [/^v1\/lounge\/blocks\/[\da-f-]{36}$/, ['DELETE']],
  [/^v1\/lounge\/reports$/, ['GET', 'POST']],
  // Friends, and this browser's alerts (docs/FRIENDS.md).
  [/^v1\/friends$/, ['GET', 'POST']],
  [/^v1\/friends\/[\da-f-]{36}$/, ['DELETE']],
  [/^v1\/alerts$/, ['PUT']],
  [/^v1\/alerts\/off$/, ['POST']],
];
export function isBackendRoute(path: string, method: string) {
  return routes.some(([pattern, methods]) => pattern.test(path) && methods.includes(method));
}
