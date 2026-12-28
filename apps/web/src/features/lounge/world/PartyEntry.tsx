'use client';

import dynamic from 'next/dynamic';

// Keep the private party controls and room dependencies off the first-load
// path. The 3D floor is requested only after membership has been confirmed.
const Party = dynamic(() => import('./PrivateParty').then((m) => m.PrivateParty), {
  ssr: false,
  loading: () => (
    <main className="center-state" role="status">
      Opening the party…
    </main>
  ),
});

export type PartyProps = {
  id: string;
  renderGame?: (table: string, back: () => void) => React.ReactNode;
};

export function PartyEntry(props: PartyProps) {
  return <Party {...props} />;
}
