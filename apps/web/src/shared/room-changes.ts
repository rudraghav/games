interface ChannelReads {
  revision(): number | undefined;
  // A query shared with a read already in flight may predate a new notification.
  refreshing(): boolean;
  saving(): boolean;
  visible(): boolean;
  refresh(): Promise<boolean>;
}

/** A private notification can request a read. It can never supply the room state. */
export function roomChanges(id: string, reads: ChannelReads) {
  let stopped = false;
  let reading = false;
  let latest = -1;
  let force = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function flush() {
    if (reading || stopped || !reads.visible()) return;
    reading = true;
    let followedSharedRead = false;
    try {
      // One response can cover many notifications. Recheck only if the
      // latest revision or an explicit reconnect remains outstanding.
      while (!stopped && reads.visible() && (force || latest > (reads.revision() ?? -1))) {
        const target = latest;
        const reconnect = force;
        const shared = reads.refreshing();
        latest = -1;
        force = false;
        if (!(await reads.refresh())) break;
        if (shared && !followedSharedRead) {
          followedSharedRead = true;
          force ||= reconnect;
          latest = Math.max(latest, target);
        }
      }
    } finally {
      reading = false;
    }
  }

  return {
    changed(payload: unknown) {
      if (stopped || !reads.visible() || !payload || typeof payload !== 'object') return;
      if (!('roomId' in payload) || payload.roomId !== id || !('version' in payload)) return;
      const version = payload.version;
      if (typeof version !== 'number' || !Number.isSafeInteger(version)) return;
      if (version <= (reads.revision() ?? -1)) return;
      latest = Math.max(latest, version);
      // Our own action often returns the same revision just after its
      // notification. Give it a short head start, never delay other players.
      if (reads.saving() && !reading) {
        timer ??= setTimeout(() => {
          timer = undefined;
          void flush();
        }, 75);
      } else void flush();
    },
    reconnect() {
      if (stopped || !reads.visible()) return;
      force = true;
      void flush();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
