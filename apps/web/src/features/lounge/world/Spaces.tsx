'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Copy, Volume2, VolumeX, Compass } from 'lucide-react';
import { Button, Modal } from '@games/ui';
import type { LoungeZone } from '@games/api-client/lounge-access';
import { ButtonLink } from '@/shared/ButtonLink';
import {
  destinations,
  hostPath,
  loungePath,
  signInPath,
  type Destination,
} from '@/shared/lounge-path';
import { setSounds } from '@/shared/sound';
import { places } from './model/destinations';
import { isTopDown, roomMap } from './model/top-down';
import { paintHorizon } from './scenery';

/** A room seen from above shows itself. The others show their horizon. */
export function Preview({ zone }: { zone: Destination }) {
  return isTopDown(zone) ? (
    // eslint-disable-next-line @next/next/no-img-element -- one small picture, already the right size
    <img src={roomMap(zone)} alt="" loading="lazy" width={320} height={160} />
  ) : (
    <Horizon zone={zone} />
  );
}

function Horizon({ zone }: { zone: Destination }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) paintHorizon(canvas.current, zone);
  }, [zone]);
  return <canvas ref={canvas} height={160} width={320} aria-hidden="true" />;
}

export function SpaceTools({ open, sound }: { open: () => void; sound: boolean }) {
  return (
    <div className="space-tools">
      <Button variant="secondary" onClick={open} aria-haspopup="dialog">
        <Compass size={18} aria-hidden />
        Spaces
      </Button>
      <button
        type="button"
        className="icon-button"
        aria-label="Game sounds"
        title={sound ? 'Turn game sounds off' : 'Turn game sounds on'}
        aria-pressed={sound}
        onClick={() => setSounds(!sound)}
      >
        {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>
    </div>
  );
}

/** Counts come from the directory. A link is only a destination, never a pass or private invite. */
export function Spaces({
  current,
  host,
  zones,
  list,
  close,
  visit,
  game,
}: {
  current: Destination;
  host: (() => void) | null;
  zones: readonly LoungeZone[];
  list: boolean;
  close: () => void;
  visit: () => void;
  game: boolean;
}) {
  const [copied, setCopied] = useState<'yes' | 'manual' | null>(null);
  const url = new URL(loungePath(current), window.location.origin).href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied('yes');
    } catch {
      setCopied('manual');
    }
  }
  const here = places[current];
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title="Explore the lounges"
    >
      <section className="space-here">
        <strong>{here.name}</strong>
        <p>
          {here.sound} · {here.landmark}
        </p>
        <div>
          <Button variant="secondary" onClick={visit}>
            {here.walk}
          </Button>
          <Button variant="ghost" onClick={() => void copy()}>
            <Copy size={16} aria-hidden />
            Copy space link
          </Button>
        </div>
        <small role="status">
          {copied === 'yes' ? 'Link copied. ' : ''}Friends need lounge access. This space is shared,
          and a full space can split groups.
        </small>
        {copied === 'manual' ? (
          <input
            aria-label="Space link"
            value={url}
            readOnly
            onFocus={(event) => event.target.select()}
          />
        ) : null}
      </section>
      <div className="space-party">
        {host ? (
          <Button variant="primary" onClick={host}>
            Host a house party
          </Button>
        ) : (
          <ButtonLink variant="secondary" href={signInPath(hostPath(current))}>
            Sign in to host a party
          </ButtonLink>
        )}
        <p>Start a private {here.name} with friends. Pick a game now or open a table later.</p>
      </div>
      {game ? (
        <p className="space-note">
          Moving spaces ends your lounge visit. Your game stays in Your games.
        </p>
      ) : null}
      <nav aria-label="Other lounges" className="space-list">
        {destinations.map((id) => {
          const zone = zones.find((z) => z.id === id);
          if (id === current || !zone) return null;
          const info = places[id];
          const content = (
            <>
              <Preview zone={id} />
              <span>
                <strong>{info.name}</strong>
                <span>
                  {info.games} · {info.act}
                </span>
                <span>
                  {zone.mayEnter
                    ? zone.people === 0
                      ? 'Be the first here'
                      : `${zone.people} here`
                    : 'Unavailable'}
                </span>
              </span>
            </>
          );
          const path = loungePath(id);
          const href = list ? path + (path.includes('?') ? '&' : '?') + 'view=list' : path;
          return zone.mayEnter ? (
            <Link key={id} href={href} prefetch={false}>
              {content}
              <ChevronRight aria-hidden size={18} />
            </Link>
          ) : (
            <div key={id}>{content}</div>
          );
        })}
      </nav>
    </Modal>
  );
}
