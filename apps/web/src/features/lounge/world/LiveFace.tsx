'use client';

import { useEffect, useRef } from 'react';

interface Props {
  stream: MediaStream;
  /** Your own face reads like a mirror. Everyone else sees you the right way round. */
  mirrored?: boolean;
  label: string;
}

/** A person's camera in a round frame. Always silent: voices arrive by their own path. */
export function LiveFace({ stream, mirrored, label }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    element.srcObject = stream;
    void element.play().catch(() => {});
    return () => {
      element.srcObject = null;
    };
  }, [stream]);
  return (
    <video
      ref={video}
      className="live-face"
      data-mirrored={mirrored || undefined}
      aria-label={label}
      autoPlay
      muted
      playsInline
      disablePictureInPicture
    />
  );
}
