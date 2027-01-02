# First-person games

Cinder Cross and Tanker Yard are two separate single-player zombie shooters that run wholly in the
browser. They sit beside [Last Local](LAST_LOCAL.md) on the home page, each with its own cover, page
and rules. None of the three saves a result to an account, and none needs a room or the server.

|             | Last Local                      | Cinder Cross                                   | Tanker Yard                              |
| ----------- | ------------------------------- | ---------------------------------------------- | ---------------------------------------- |
| Page        | `/games/last-local`             | `/games/cinder-cross`                          | `/games/tanker-yard`                     |
| View        | From above, 2D or 3D            | First person                                   | First person                             |
| Place       | 34 destinations                 | A burning market town                          | One room of a highway dhaba              |
| What you do | Keep moving and change guns     | Circle the streets, open the roof, forge a gun | Board up three ways in and hold the room |
| Partner     | Bot or team run in some modes   | Mira, a bot                                    | None                                     |
| Code        | `apps/web/src/games/last-local` | `apps/web/src/games/cinder-cross`              | `apps/web/src/games/tanker-yard`         |

All places, characters, guns, sounds and art are original.

## How they are put together

- `apps/web/src/games/browser-games.ts` has one entry per game: name, line, search words. The home page, search, the Solo filter and the tests read it.
- `apps/web/src/games/BrowserGame.tsx` is the one page host. It downloads a game only when its page opens, lends it the site's sound choice and frees it on leaving.
- `apps/web/src/games/arcade-kit/` holds what the games share. Games import the kit and never each other.
- `packages/ui/src/styles/arcade-base.css` has the shared dark tokens, root and plain controls. Each game adds its own stylesheet after it.

To add another browser-only game: write its `start(host, sound)` function, add an entry and a loader,
a cover at `apps/web/public/game-art/<id>.webp` (640 x 360) and a three-line page. TypeScript reports a
missing loader, and `dashboard-discovery.test.tsx` reports a missing cover.

## Cinder Cross

Choose **Play solo** or **Play with bot**. There is no saved run or online matchmaking.

- Move with WASD, sprint forward with Shift, aim with the mouse and hold left click to fire. Hold right click to sight in. Without mouse capture, drag to look or use the arrows and Space. R reloads, Q switches to the Keepsake and E uses nearby equipment. Esc or P opens the menu. The game pauses when you leave the tab.
- On a touchscreen drag the left side to move, the right side to look and the crosshair to aim while firing. Tap the sights, reload, swap or station prompt. Turning the phone sideways gives a wider view.
- Circle the Hill Line wreck, defend one of three taproom entrances or open the stair gate at the far end of the outside steps. Zombies climb after you. Drop from the roof into another street. Rounds have seven seconds of rest between them. Runners join from round three.
- Kills pay 20 scrap, or 25 for a headshot. The gate costs 50. Ammunition inside the bar costs 30, roof armour 100, and a shotgun in exchange for the rifle 110. Armour raises maximum health to 150. Health returns after four seconds without damage.
- The fuel beside the bus burns for 7.5 seconds of every 12. Leave the primary and 200 scrap at the forge for six seconds. Use the pistol, which has unlimited spare rounds, until you return for the stronger weapon. Trading a forged rifle for the shotgun gives a standard shotgun.
- Stay beside a fallen partner for 1.5 seconds to revive them. The run ends when everyone is down.

Friends on one trusted Wi-Fi network can play together from a Mac. See the
[Cinder Cross notes](../apps/web/src/games/cinder-cross/README.md). The public site does not offer this.

## Tanker Yard

- Walk with WASD, sprint with Shift, look with the mouse, fire with the left button and aim with the right. R reloads. Hold E to mend boards or buy ammunition. Esc pauses.
- On a touchscreen the left thumb walks (push far to sprint), the right thumb looks, and buttons fire, aim, reload and use.
- The Soaked tear the boards off the window, the front door and the back door. Hits pay rupees; an ammunition refill at the counter costs rupees.
- Head shots do the most damage. Shots to the legs can bring one down to a crawl.
- Every wave is larger and tougher. The best number of waves held is kept on the device.
- The pause screen has look speed, less camera shake and sound.
