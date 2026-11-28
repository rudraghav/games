'use client';
import dynamic from 'next/dynamic';

/**
 * Client-only and lazy: the preview (and three.js inside it) loads only on this route, so it
 * adds nothing to any other page's bundle.
 */
const LoungePreview = dynamic(() => import('./LoungePreview'), {
  ssr: false,
  loading: () => (
    <p className="page-width" role="status" style={{ padding: 'var(--space-6) var(--space-4)' }}>
      Opening the salon…
    </p>
  ),
});

export function LoungePreviewEntry() {
  return <LoungePreview />;
}
