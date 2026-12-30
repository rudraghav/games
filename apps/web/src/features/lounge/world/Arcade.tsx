'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Radio, Play, Gamepad2, Eye, Footprints, ArrowLeft, Users } from 'lucide-react';
import { Button, Modal } from '@games/ui';
import type { PartyCircle } from '@games/api-client';
import type { LoungeWorld } from './lounge-world';
import type { LoungeSession } from './lounge-session';
import type { SpectatorFrame } from '@/games/last-local/spectator';
import type { Crew } from '@/games/last-local/duo-crew';
import { setSounds, soundsOn } from '@/shared/sound';
import {
  cabinetOf,
  releaseMotion,
  call,
  challenge,
  offers,
  seedFor,
  nearby,
  interested,
  nextFrame,
  type Offer,
} from './arcade-relay';
import { TEAM_SIZE, type TeamSession, type TeamState } from './model/team-run';
import './arcade.css';

type Play =
  | { kind: 'solo' }
  | { kind: 'team'; crew: Crew }
  | { kind: 'race' | 'host' | 'watch'; offer: Offer };
type Props = {
  world: LoungeWorld;
  session?: LoungeSession;
  live: boolean;
  instant: boolean;
  open: boolean;
  toggle: (open: boolean) => void;
  circle?: PartyCircle | null;
  send?: (text: string) => Promise<Offer | null>;
  voice?: boolean;
  /** Up to four guests of a private party in one run. */
  team?: TeamSession;
};
const alone = () => () => undefined;
const noTeam = (): TeamState | null => null;

function Player({
  mode,
  close,
  session,
}: {
  mode: Play;
  close: () => void;
  session?: LoungeSession;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const host = slot.current;
    if (!host) return;
    let done = false;
    let dispose: (() => void) | undefined;
    let stop: (() => void) | undefined;
    let last = -Infinity,
      seq = 0,
      until = 0;
    void Promise.all([
      import('@/games/last-local/arcade-entry'),
      import('@/games/last-local/spectator'),
    ])
      .then(([{ mount }, { projectRun }]) => {
        if (done) return;
        if (mode.kind === 'host') {
          stop = session?.presence?.observeRadar?.((value) => {
            if (interested(value, mode.offer.id)) until = performance.now() + 4200;
          });
        }
        dispose = mount(host, {
          soundsOn,
          setSounds,
          back: close,
          crew: mode.kind === 'team' ? mode.crew : undefined,
          challenge:
            mode.kind === 'solo' || mode.kind === 'team'
              ? undefined
              : {
                  seed: seedFor(mode.offer.id),
                  observe:
                    mode.kind !== 'host'
                      ? undefined
                      : (state, now) => {
                          if (
                            done ||
                            now >= until ||
                            (!state.over && now - last < 334) ||
                            !session?.presence
                          )
                            return;
                          last = now;
                          session.presence.radar?.({
                            run: mode.offer.id,
                            seq: ++seq,
                            frame: projectRun(state),
                          });
                        },
                },
        });
        setPhase('ready');
        host
          .querySelector<HTMLElement>('.ll-back-games, [data-action=pause]')
          ?.focus({ preventScroll: true });
      })
      .catch(() => {
        if (!done) {
          host.replaceChildren();
          setPhase('error');
        }
      });
    return () => {
      done = true;
      stop?.();
      dispose?.();
    };
  }, [session, mode, close]);
  return (
    <div className="cab-player">
      <div ref={slot} />
      {phase !== 'ready' && (
        <>
          <span role="status">
            {phase === 'error'
              ? 'The game couldn’t open. Try again from the arcade.'
              : 'Loading Last Local…'}
          </span>
          <Button variant="secondary" onClick={close}>
            Back to lounge
          </Button>
        </>
      )}
    </div>
  );
}

function Viewer({
  world,
  session,
  offer,
  close,
}: {
  world: LoungeWorld;
  session: LoungeSession;
  offer: Offer;
  close: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [frame, show] = useState<SpectatorFrame>();
  const [retry, reconnect] = useState(0);
  const [message, notice] = useState('Waiting for the first wave…');
  useEffect(() => {
    let disposed = false,
      finish: (() => void) | undefined;
    void import('@/games/last-local/spectator')
      .then(({ watchRun, readRun }) => {
        if (disposed || !canvas.current) return;
        const radar = watchRun(canvas.current);
        const link = session.presence;
        let seq = 0,
          last = performance.now(),
          ended = false;
        const permitted = () =>
          !disposed && !ended && !!link && link === session.presence && nearby(world, offer.userId);
        const off = link?.observeRadar?.((value) => {
          if (!permitted() || document.hidden) return;
          const packet = nextFrame(value, offer.id, seq);
          if (!packet) return;
          const current = readRun(packet.frame);
          if (!current) return;
          seq = packet.seq;
          last = performance.now();
          radar.push(current);
          show(current);
          ended = current.over;
          notice(ended ? 'Run over' : 'Live radar');
        });
        const poll = () => {
          if (ended) return;
          if (!permitted()) {
            ended = true;
            notice('This player left earshot.');
            return;
          }
          if (document.hidden) return;
          if (performance.now() - last > 15000) {
            ended = true;
            notice('Run paused or ended.');
            return;
          }
          if (performance.now() - last > 3500) notice('Waiting for the player…');
          link?.radar?.({ run: offer.id, watch: true });
        };
        poll();
        const clock = window.setInterval(poll, 1800);
        finish = () => {
          off?.();
          window.clearInterval(clock);
          radar.dispose();
        };
      })
      .catch(() => {
        if (!disposed) notice('Couldn’t load radar.');
      });
    return () => {
      disposed = true;
      finish?.();
    };
  }, [world, session, offer, retry]);
  return (
    <div className="cab-view">
      <div>
        <Button variant="secondary" onClick={close}>
          <ArrowLeft size={16} />
          Back to lounge
        </Button>
        <strong>
          {world.server.get(offer.userId)?.name ?? 'Guest'} · {message}
        </strong>
      </div>
      <canvas aria-label="Open Field spectator radar" ref={canvas} />
      <div>
        {frame && (
          <span>
            Wave {frame.wave} · {frame.kills} kills · {frame.hp} HP
          </span>
        )}
        {message === 'Run paused or ended.' && (
          <Button
            variant="secondary"
            onClick={() => {
              notice('Waiting for the player…');
              reconnect((n) => n + 1);
            }}
          >
            Check again
          </Button>
        )}
        <span>Gold guns · Mint ammo · Red infected</span>
      </div>
    </div>
  );
}

export function Arcade({
  world,
  session,
  live,
  open,
  toggle,
  instant,
  send,
  circle,
  voice,
  team,
}: Props) {
  const [chosen, setPlay] = useState<Play>();
  // Being in a team is what puts its game on the screen, so leaving always closes it.
  const teams = useSyncExternalStore(
    team?.subscribe ?? alone,
    team?.snapshot ?? noTeam,
    team?.snapshot ?? noTeam,
  );
  const crew = teams?.crew;
  const together = useMemo<Play | undefined>(
    () => (crew ? { kind: 'team', crew } : undefined),
    [crew],
  );
  const play = together ?? chosen;
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, explain] = useState('');
  const [exit] = useState(() => () => {
    team?.leave();
    setPlay(undefined);
  });
  const floor = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const area = button.current?.closest('.house-floor');
    if (!area || !live) return;
    const enter = () => toggle(true);
    area.addEventListener('games:arcade', enter);
    return () => area.removeEventListener('games:arcade', enter);
  }, [live, play, toggle]);
  const attempt = useRef(0);
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    if (!session || play) return;
    const timer = window.setInterval(() => setNow(Date.now() / 1000), open ? 1000 : 5000);
    return () => window.clearInterval(timer);
  }, [open, session, play]);
  useEffect(() => {
    const node = floor.current;
    if (!play || !node) return;
    const surface = node.closest<HTMLElement>('.lounge-world,.house-floor');
    if (!surface) return;
    const restore = document.activeElement;
    const targets = [...surface.querySelectorAll<HTMLElement>(':scope > *')].filter(
      (item) => !item.contains(node),
    );
    const initial = targets.map((item) => item.inert);
    surface.setAttribute('data-arcade-playing', '');
    for (const item of targets) item.inert = true;
    releaseMotion(world);
    toggle(false);
    const onEscape = (e: KeyboardEvent) => {
      if (play.kind === 'watch' && e.key === 'Escape') exit();
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      surface.removeAttribute('data-arcade-playing');
      targets.forEach((item, i) => {
        item.inert = initial[i];
      });
      window.removeEventListener('keydown', onEscape);
      const focus =
        restore instanceof HTMLElement && surface.contains(restore) && restore.isConnected
          ? restore
          : surface.querySelector<HTMLElement>(
              '.house-switches .cab-open, [aria-label="Quick join"], .lounge-map',
            );
      focus?.focus({ preventScroll: true });
    };
  }, [world, play, exit, toggle]);
  function enter(mode: Play) {
    setPlay(mode);
    toggle(false);
    explain('');
    setBusy(false);
    setShare(false);
  }
  const invitations = session
    ? offers(world, now)
    : (circle?.notes ?? [])
        .filter(
          (n) =>
            n.userId !== world.selfId &&
            n.text === challenge &&
            circle?.memberIds.includes(n.userId),
        )
        .map((n) => ({ id: n.id, userId: n.userId, body: n.text, sentAt: 0 }));
  const close = (value: boolean) => {
    toggle(value);
    if (!value) {
      setBusy(false);
      setShare(false);
      explain('');
      attempt.current++;
    }
  };
  const canInvite =
    live &&
    !!send &&
    !!(session
      ? [...world.server.keys()].some((id) => nearby(world, id))
      : circle?.id && circle.memberIds.length > 1);
  async function invite() {
    if (!canInvite || !send || busy) return;
    setBusy(true);
    explain('');
    const ticket = ++attempt.current;
    const body = share && session ? call : challenge;
    try {
      const offer = await send(body);
      if (attempt.current !== ticket || !button.current?.isConnected) return;
      if (!offer || offer.body !== body || offer.userId !== world.selfId) throw new Error();
      enter({ kind: body === call ? 'host' : 'race', offer });
    } catch {
      if (attempt.current === ticket) {
        setBusy(false);
        explain(
          'The invitation didn’t send. Check who’s nearby or wait a minute before repeating it.',
        );
      }
    }
  }
  if (play)
    return (
      <div
        ref={floor}
        className="cab-screen"
        role="dialog"
        aria-modal="true"
        aria-label="Last Local arcade"
      >
        {play.kind === 'watch' && session ? (
          <Viewer world={world} session={session} offer={play.offer} close={exit} />
        ) : (
          <Player session={session} mode={play} close={exit} />
        )}
      </div>
    );
  const cabinet = cabinetOf(world);
  const atCabinet = Math.hypot(world.position.x - cabinet.x, world.position.z - cabinet.z) < 1.6;
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={session ? 'Last Local challenge' : 'Last Local arcade'}
        className="cab-open"
        disabled={!live}
        title="Last Local arcade"
        aria-haspopup="dialog"
        onClick={() => toggle(true)}
      >
        <Gamepad2 size={20} aria-hidden />
        <span>Arcade</span>
        {invitations.length > 0 && <b aria-label="Challenge available" />}
      </button>
      <Modal open={open} onOpenChange={close} title="Last Local" description="Arcade cabinet">
        <div className="cab-options">
          <div className="cab-art">
            <div>
              <strong>Open Field</strong>
              <span>Swarm · First Light</span>
            </div>
          </div>
          {team && teams?.available && (
            <section className="cab-teams" aria-labelledby="cab-teams">
              <strong id="cab-teams">Play together</strong>
              <p>Up to four friends in one run, each on your own screen.</p>
              {teams.runs.map((run) => (
                <div key={run.id} className="cab-team">
                  <span>
                    <b>
                      <bdi>{run.seats[0].name}</bdi>’s team
                    </b>
                    <small>
                      {run.seats.length} of {TEAM_SIZE}
                      {run.playing && ' · Playing now'}
                    </small>
                  </span>
                  <Button
                    variant="secondary"
                    aria-label={'Join ' + run.seats[0].name + '’s team'}
                    disabled={!live || teams.joining || run.seats.length >= TEAM_SIZE}
                    onClick={() => void team.enter(run.id)}
                  >
                    {run.seats.length < TEAM_SIZE ? 'Join' : 'Full'}
                  </Button>
                </div>
              ))}
              <Button disabled={!live} pending={teams.joining} onClick={() => void team.enter()}>
                <Users size={16} />
                Start a team
              </Button>
              {teams.problem && <p role="alert">{teams.problem}</p>}
            </section>
          )}
          <Button
            variant={teams?.available ? 'secondary' : 'primary'}
            disabled={!live || busy}
            onClick={() => enter({ kind: 'solo' })}
          >
            <Play size={16} />
            Play solo or with a bot
          </Button>
          {!atCabinet && (
            <Button
              disabled={!live || busy}
              variant="secondary"
              onClick={() => {
                world.walkTo(cabinet, instant);
                close(false);
              }}
            >
              <Footprints size={16} />
              Walk to the cabinet
            </Button>
          )}
          {invitations.map((offer) => (
            <div key={offer.id} className="cab-offer">
              <strong>
                <bdi>{world.server.get(offer.userId)?.name ?? 'A friend'}</bdi> challenged you
              </strong>
              <div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!live || busy}
                  onClick={() => enter({ kind: 'race', offer })}
                >
                  Try their wave
                </Button>
                {offer.body === call && session && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!live || busy}
                    onClick={() => enter({ kind: 'watch', offer })}
                  >
                    <Eye size={16} />
                    Watch radar
                  </Button>
                )}
              </div>
            </div>
          ))}
          <div className="cab-rules">
            <strong>Same horde challenge</strong>
            <p>Start separate runs with the same gun and wave. Compare kills when you return.</p>
            {canInvite ? (
              <>
                {session && (
                  <label>
                    <input
                      type="checkbox"
                      checked={share}
                      disabled={busy}
                      onChange={(e) => setShare(e.target.checked)}
                    />
                    Share my live radar with this lounge
                  </label>
                )}
                <p>
                  {session
                    ? 'Sends a chat bubble to people in earshot.'
                    : 'Sends a note to your current circle.'}
                </p>
                <Button variant="secondary" onClick={() => void invite()} pending={busy}>
                  <Radio size={16} />
                  {session ? 'Invite nearby players' : 'Invite my circle'}
                </Button>
              </>
            ) : (
              <p>
                {session
                  ? 'Bring a friend within earshot to invite them.'
                  : 'Join a conversation circle with a friend to invite them.'}
              </p>
            )}
            {voice && <p>Party voice stays connected. Use Hold to talk if your mic is ready.</p>}
            {problem && <p role="alert">{problem}</p>}
          </div>
        </div>
      </Modal>
    </>
  );
}
