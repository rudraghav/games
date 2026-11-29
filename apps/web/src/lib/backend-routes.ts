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
/** One person's Secret Santa draw. The token is the whole secret: a single URL-safe segment. */
export const santaRevealRoute = /^v1\/secret-santa\/[A-Za-z0-9_-]{20,120}$/;
const routes: [RegExp, readonly string[]][] = [
  [/^v1\/games$/, ['GET']],
  [/^v1\/games\/[a-z][a-z0-9-]{0,31}\/play$/, ['POST']],
  [/^v1\/me$/, ['GET']],
  [/^v1\/profile$/, ['PUT']],
  [/^v1\/profile\/username$/, ['PUT', 'DELETE']],
  [/^v1\/progress$/, ['GET']],
  [/^v1\/rewards\/[a-z0-9-]{1,32}\/redeem$/, ['POST']],
  [/^v1\/profile\/cosmetics$/, ['PUT']],
  // Fast Tarot readings. Razorpay's webhook has its own route (/api/razorpay-webhook).
  [/^v1\/billing\/tarot-fast$/, ['GET']],
  [/^v1\/billing\/tarot-fast\/(checkout|verify)$/, ['POST']],
  [playerSearchRoute, ['GET']],
  [/^v1\/invitations\/[\da-f-]{36}\/accept$/, ['POST']],
  [/^v1\/invitations\/[\da-f-]{36}$/, ['DELETE']],
  [savedReadingRoute, ['GET']],
  [/^v1\/chance-sessions\/[\da-f-]{36}$/, ['GET']],
  [/^v1\/rooms$/, ['POST']],
  [/^v1\/rooms\/join$/, ['POST']],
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
    /^v1\/rooms\/[\da-f-]{36}\/(heartbeat|start|actions|chat|claim-host|invite|abandon|leave|adult-confirmation)$/,
    ['POST'],
  ],
  [/^v1\/rooms\/[\da-f-]{36}\/(ready|settings)$/, ['PUT']],
  [/^v1\/rooms\/[\da-f-]{36}\/bots(?:\/drive)?$/, ['POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/bots\/bot:[a-f0-9]{32}$/, ['PATCH']],
  [/^v1\/rooms\/[\da-f-]{36}\/invites$/, ['POST']],
  [/^v1\/rooms\/[\da-f-]{36}\/invites\/[a-z0-9_]{3,20}$/, ['DELETE']],
  [/^v1\/rooms\/[\da-f-]{36}\/members\/(?:[\da-f-]{36}|bot:[a-f0-9]{32})$/, ['DELETE']],
];
export function isBackendRoute(path: string, method: string) {
  return routes.some(([pattern, methods]) => pattern.test(path) && methods.includes(method));
}
