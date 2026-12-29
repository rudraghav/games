import type { RunLink } from '@/games/last-local/duo-crew';
import { loadLiveKit } from './livekit-loader';

const TOPIC = 'last-local';
/** LiveKit's numbers for a pass that was taken back and a room that was closed. */
const ENDED = [4, 5];

type Options = { url: string; token: string; link: string; signal: AbortSignal };

/**
 * One Last Local run's own data channel. It uses the relay that carries party voice, but its pass
 * allows no sound and no picture, and it holds nobody except the players in this run.
 */
export async function connectRun({ url, token, link, signal }: Options) {
  signal.throwIfAborted();
  const sdk = await loadLiveKit();
  signal.throwIfAborted();
  sdk.setLogLevel('silent');
  // A phone that changes network finds its way back while the run waits for it.
  const room = new sdk.Room({ adaptiveStream: false, dynacast: false, webAudioMix: false });
  const data = new Set<Parameters<RunLink['onData']>[0]>();
  const leave = new Set<Parameters<RunLink['onLeave']>[0]>();
  const lost = new Set<Parameters<RunLink['onLost']>[0]>();
  const listen = <T>(listeners: Set<T>, listener: T) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  let over = false;

  /** Safe to call twice. Nobody hears from this link again. */
  function close() {
    if (over) return;
    over = true;
    signal.removeEventListener('abort', close);
    data.clear();
    leave.clear();
    lost.clear();
    void room.disconnect().catch(() => undefined);
  }
  function end(closed: boolean) {
    if (over) return;
    const told = [...lost];
    close();
    for (const listener of told) listener(closed);
  }
  signal.addEventListener('abort', close, { once: true });
  room.on('dataReceived', (bytes, from, _, topic) => {
    // A message without a sender comes from the relay's owner, never from a player.
    if (over || !from || topic !== TOPIC) return;
    for (const listener of [...data]) listener(from.identity, bytes);
  });
  /** Also called when the party itself says so, in case the relay is slower or silent. */
  function gone(who: string) {
    if (!over) for (const listener of [...leave]) listener(who);
  }
  room.on('participantDisconnected', ({ identity }) => gone(identity));
  room.on('disconnected', (reason) => end(ENDED.includes(reason ?? 0)));

  try {
    await room.connect(url, token, { autoSubscribe: false });
    signal.throwIfAborted();
  } catch {
    close();
    throw new Error('Couldn’t reach your friends. Try again.');
  }
  return {
    self: link,
    send(bytes: Uint8Array, sure: boolean) {
      if (over) return;
      // A run outlives one lost message, and a lost connection is reported by its own event.
      room.localParticipant.publishData(bytes, { reliable: sure, topic: TOPIC }).catch(() => {});
    },
    onData: (listener) => listen(data, listener),
    onLeave: (listener) => listen(leave, listener),
    onLost: (listener) => listen(lost, listener),
    gone,
    end,
    close,
  } satisfies RunLink & {
    gone(who: string): void;
    end(closed: boolean): void;
    close(): void;
  };
}
export type RunConnection = Awaited<ReturnType<typeof connectRun>>;
