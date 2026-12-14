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

export function PartyEntry({ id }: { id: string }) {
  return <Party id={id} />;
}
