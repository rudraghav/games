import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { cn } from '@games/ui';
import { Lounge } from '@/features/lounge/Lounge';
import { ShortRoomLink } from '@/features/room/ShortRoomLink';

const loaded = vi.hoisted(() => ({ join: false, setup: false }));
vi.mock('@/features/room/Join', async (original) => {
  loaded.join = true;
  return original();
});
vi.mock('@/shared/RoomDialog', async (original) => {
  loaded.setup = true;
  return original();
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

it('shows the catalogue and checks membership without importing the room setup form', async () => {
  const client = new QueryClient();
  const home = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Lounge />
    </QueryClientProvider>,
  );
  expect(home).toContain('Choose a game');
  expect(home).toContain('Join a room');
  const checking = renderToStaticMarkup(<ShortRoomLink code="482913" />);
  expect(checking).toContain('Opening your room…');
  expect(checking).not.toContain('482913');
  expect(loaded).toEqual({ join: false, setup: false });

  // A guest's join path must still reach the original room form.
  await import('@/features/room/Join');
  expect(loaded).toEqual({ join: true, setup: true });
});

it('preserves utility conflict resolution for explicit users of the shared cn helper', () => {
  expect(cn('button', false, ['px-2', { 'px-4': true }])).toBe('button px-4');
});
