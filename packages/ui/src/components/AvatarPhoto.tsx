'use client';
import { createContext, useContext, type ReactNode } from 'react';

/** Turns a photo's id into a picture to draw, or nothing while it loads or if it may not be seen. */
export type PhotoLookup = (id: string | null | undefined) => string | undefined;

const Lookup = createContext<PhotoLookup>(() => undefined);

/**
 * The app says where photos come from; `use` is a hook, so each circle redraws when its own
 * picture arrives. Without this around them, circles keep their initials.
 */
export function AvatarPhotos({ use, children }: { use: PhotoLookup; children: ReactNode }) {
  return <Lookup.Provider value={use}>{children}</Lookup.Provider>;
}

/** The picture over the initials. The circle itself carries the name for screen readers. */
export function AvatarPhoto({ id }: { id: string }) {
  const usePhoto = useContext(Lookup);
  const src = usePhoto(id);
  return src ? <img className="avatar-photo" src={src} alt="" draggable={false} /> : null;
}
