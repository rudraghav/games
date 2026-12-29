'use client';
import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { ApiError } from '@games/api-client/api-error';
import { AvatarPhotos } from '@games/ui/avatar-photo';
import { readPhotosWith, usePersonPhoto } from '@/shared/person-photos';
import { TooltipLayer } from '@/shared/TooltipLayer';

// Loaded with the first photo, so a page without people stays light.
readPhotosWith(async (ids) => (await import('@/lib/session')).api.photos(ids));

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30000,
            refetchOnWindowFocus: false,
            retry: (count, error) =>
              !(error instanceof ApiError && error.status < 500) && count < 2,
          },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <AvatarPhotos use={usePersonPhoto}>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </AvatarPhotos>
      <TooltipLayer />
    </QueryClientProvider>
  );
}
