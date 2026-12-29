'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { drawKeepsake } from './keepsake-picture';
import { PICTURE, keepsakeAlt, keepsakeFile, type Night } from './model/party-keepsake';
import './party-keepsake.css';

export type Kept = {
  night: Night;
  at: number;
  /** The party ended, or you left it. */
  ended: boolean;
  /** Where the evening goes on, when the party stood round a game. */
  next?: { href: string; label: string };
};

/** One card to take home. The picture is made here, on this device. */
export function PartyKeepsake({ kept }: { kept: Kept }) {
  const { night, at, ended, next } = kept;
  const [picture, setPicture] = useState<{ url: string } | { failed: string }>();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The floor has gone, and focus with it.
    title.current?.focus();
    let url = '';
    let gone = false;
    drawKeepsake(night).then(
      (made) => {
        if (gone) return URL.revokeObjectURL(made);
        url = made;
        setPicture({ url });
      },
      (problem: unknown) => {
        if (!gone)
          setPicture({
            failed: problem instanceof Error ? problem.message : 'The picture didn’t load.',
          });
      },
    );
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [night]);
  const away = next ?? { href: '/', label: 'Back to games' };
  return (
    <main className="party-keepsake">
      <h1 ref={title} tabIndex={-1} className="heading-md">
        {ended ? 'That’s the end of the party' : 'Thanks for coming'}
      </h1>
      {picture && 'url' in picture ? (
        // A picture made on this device: next/image has nothing to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.url} alt={keepsakeAlt(night)} {...PICTURE} />
      ) : (
        <div className="party-keepsake-blank" role="status">
          {picture ? picture.failed : 'Making your picture…'}
        </div>
      )}
      <div className="party-keepsake-actions">
        {picture && 'url' in picture ? (
          <a
            className="button button--primary button--md"
            href={picture.url}
            download={keepsakeFile(night, at)}
          >
            <Download size={16} aria-hidden="true" />
            Save picture
          </a>
        ) : null}
        <Link className="button button--secondary button--md" href={away.href}>
          {away.label}
        </Link>
      </div>
    </main>
  );
}
