'use client';
import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { ApiError } from '@games/api-client';
import { AvatarPhotos } from '@games/ui';
import { api } from '@/lib/session';
import { readPhotosWith, usePersonPhoto } from '@/shared/person-photos';
import { TooltipLayer } from '@/shared/TooltipLayer';

readPhotosWith((ids) => api.photos(ids));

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
