'use client';
import dynamic from 'next/dynamic';
import { Plus } from 'lucide-react';
import { Button } from '@games/ui';

const HomeFriends = dynamic(() => import('./HomeFriends').then((m) => m.HomeFriends));

/** House parties, first on the home page: one real room, and the three ways in. */
export function PartyFeature({
  playerId,
  onExplore,
  onHost,
  onJoin,
}: {
  /** Set once this visitor has played, so friends can be shown. */
  playerId?: string;
  onExplore: () => void;
  onHost: () => void;
  onJoin: () => void;
}) {
  return (
    <section className="party-feature" aria-labelledby="party-feature-title">
      <div className="party-feature-picture" aria-hidden="true" />
      <div className="party-feature-body">
        <h2 id="party-feature-title">House party</h2>
        <p>Have friends over online. Walk around, talk to whoever is near, dance and play.</p>
        <nav aria-label="Lounges and parties" className="party-doors">
          <Button onClick={onHost} aria-haspopup="dialog">
            <Plus size={18} aria-hidden="true" />
            Host a party
          </Button>
          <button type="button" onClick={onExplore} aria-haspopup="dialog">
            Explore lounges
          </button>
          <button type="button" onClick={onJoin} aria-haspopup="dialog">
            Join by code
          </button>
        </nav>
        {playerId ? <HomeFriends playerId={playerId} /> : null}
      </div>
    </section>
  );
}
