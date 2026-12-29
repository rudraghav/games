'use client';
import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Me, Profile } from '@games/api-client';
import { Avatar, Button } from '@games/ui';
import { Camera, ImagePlus } from 'lucide-react';
import { api } from '@/lib/session';
import { cropSquare, photoLetters, settled, WHOLE, type Crop } from './photo-crop';
import { keys } from './query-keys';

interface Draft {
  source: CanvasImageSource;
  width: number;
  height: number;
  release(): void;
}

const VIEW = 240;

async function openPicture(file: File): Promise<Draft> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('This browser can’t open that file. Please choose a JPEG or PNG photo.');
  }
  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    release: () => URL.revokeObjectURL(url),
  };
}

/** Move and zoom the picture behind the circle everyone will see. */
function Cropper({
  draft,
  crop,
  onCrop,
}: {
  draft: Draft;
  crop: Crop;
  onCrop: (crop: Crop) => void;
}) {
  const id = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const { left, top, side } = cropSquare(draft.width, draft.height, crop);
    context.imageSmoothingQuality = 'high';
    context.clearRect(0, 0, VIEW * 2, VIEW * 2);
    context.drawImage(draft.source, left, top, side, side, 0, 0, VIEW * 2, VIEW * 2);
  }, [draft, crop]);
  const move = (next: Crop) => onCrop(settled(draft.width, draft.height, next));
  const { side } = cropSquare(draft.width, draft.height, crop);
  function onMove(event: PointerEvent<HTMLCanvasElement>) {
    const from = drag.current;
    if (!from) return;
    const scale = side / event.currentTarget.getBoundingClientRect().width;
    move({
      ...from.crop,
      x: from.crop.x - ((event.clientX - from.x) * scale) / draft.width,
      y: from.crop.y - ((event.clientY - from.y) * scale) / draft.height,
    });
  }
  return (
    <div className="photo-cropper">
      <canvas
        ref={canvas}
        width={VIEW * 2}
        height={VIEW * 2}
        tabIndex={0}
        role="img"
        aria-label="Your photo in its circle. Drag it, or use the arrow keys, to move it."
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, crop };
        }}
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(event) => {
          const step = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }[event.key];
          if (!step) return;
          event.preventDefault();
          move({
            ...crop,
            x: crop.x + (step[0] * side * 0.05) / draft.width,
            y: crop.y + (step[1] * side * 0.05) / draft.height,
          });
        }}
      />
      <label htmlFor={id}>Zoom</label>
      <input
        id={id}
        type="range"
        min={1}
        max={4}
        step={0.05}
        value={crop.zoom}
        onChange={(event) => move({ ...crop, zoom: Number(event.target.value) })}
      />
    </div>
  );
}

/** The camera for one still photo. It is switched off as soon as the photo is taken or closed. */
function TakePhoto({ onTaken, onClose }: { onTaken: (draft: Draft) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let stream: MediaStream | null = null;
    let closed = false;
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        });
        if (closed) return stream.getTracks().forEach((track) => track.stop());
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        setReady(true);
      } catch {
        if (!closed)
          setError('The camera didn’t open. Allow it in your browser, or choose a photo instead.');
      }
    })();
    return () => {
      closed = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  function take() {
    const element = video.current;
    if (!element?.videoWidth) return;
    const still = document.createElement('canvas');
    still.width = element.videoWidth;
    still.height = element.videoHeight;
    const context = still.getContext('2d');
    if (!context) return setError('This browser can’t take the photo. Please choose one instead.');
    // The preview is a mirror, so the photo is kept the same way round.
    context.translate(still.width, 0);
    context.scale(-1, 1);
    context.drawImage(element, 0, 0);
    onTaken({ source: still, width: still.width, height: still.height, release: () => undefined });
  }
  return (
    <div className="photo-cropper">
      {error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : (
        <video ref={video} muted playsInline aria-label="Your camera" />
      )}
      <div className="photo-actions">
        {error ? null : (
          <Button type="button" disabled={!ready} onClick={take}>
            {ready ? 'Take photo' : 'Opening camera…'}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/**
 * Add, change or remove the player's own photo. It starts out visible only to people in their
 * own rooms and parties; showing it to strangers in public lounges is a separate choice for
 * adults signed in with Google.
 */
export function PhotoField({ onSaved }: { onSaved?: (profile: Profile) => void }) {
  const id = useId();
  const cache = useQueryClient();
  const me = useQuery({ queryKey: keys.me, queryFn: () => api.me() });
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [crop, setCrop] = useState(WHOLE);
  const [camera, setCamera] = useState(false);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState<'save' | 'remove' | 'audience' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => () => draft?.release(), [draft]);
  const profile = me.data?.profile;
  if (me.isPending) return <p className="small muted">Loading…</p>;
  if (!profile) return <p className="small muted">Save your name first, then add a photo.</p>;
  const linked = me.data?.anonymous === false;
  function begin(next: Draft) {
    setError('');
    setNotice('');
    setCamera(false);
    setCrop(WHOLE);
    setDraft(next);
  }
  async function run(
    kind: 'save' | 'remove' | 'audience',
    act: () => Promise<Profile>,
    done: string,
  ) {
    setError('');
    setNotice('');
    setBusy(kind);
    try {
      const saved = await act();
      cache.setQueryData<Me>(keys.me, (known) => (known ? { ...known, profile: saved } : known));
      setDraft(null);
      setNotice(done);
      onSaved?.(saved);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Please try again.');
    } finally {
      setBusy(null);
    }
  }
  const audience = (on: boolean) =>
    run(
      'audience',
      () => api.setPhoto({ public: on, confirmedAdult: on && adult }),
      on
        ? 'People in public lounges can now see your photo.'
        : 'Your photo is hidden in public lounges.',
    );
  return (
    <div className="photo-field">
      <input
        ref={picker}
        id={`${id}-file`}
        className="sr-only"
        type="file"
        accept="image/*"
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          try {
            begin(await openPicture(file));
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : 'Please try another photo.');
          }
        }}
      />
      {camera ? (
        <TakePhoto onTaken={begin} onClose={() => setCamera(false)} />
      ) : draft ? (
        <>
          <Cropper draft={draft} crop={crop} onCrop={setCrop} />
          <div className="photo-actions">
            <Button
              type="button"
              pending={busy === 'save'}
              onClick={() =>
                void run(
                  'save',
                  async () =>
                    api.setPhoto({
                      image: await photoLetters(draft.source, draft.width, draft.height, crop),
                      public: false,
                      confirmedAdult: false,
                    }),
                  'Photo saved. People in your rooms and parties can see it.',
                )
              }
            >
              Use this photo
            </Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <div className="photo-now">
          <Avatar name={profile.name} seed={profile.avatar} photo={profile.photo} size="lg" />
          <div className="photo-actions">
            <Button type="button" variant="secondary" onClick={() => picker.current?.click()}>
              <ImagePlus size={17} aria-hidden="true" />
              {profile.photo ? 'Change photo' : 'Choose a photo'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setCamera(true)}>
              <Camera size={17} aria-hidden="true" />
              Take a photo
            </Button>
            {profile.photo ? (
              <Button
                type="button"
                variant="ghost"
                pending={busy === 'remove'}
                onClick={() => void run('remove', () => api.removePhoto(), 'Photo removed.')}
              >
                Remove photo
              </Button>
            ) : null}
          </div>
        </div>
      )}
      <p className="small muted">
        Your friends, and people in your rooms and parties, see it in your circle. Hidden details, such as where it was
        taken, are removed.
      </p>
      {profile.photo && !draft && !camera ? (
        profile.photoPublic ? (
          <Button
            type="button"
            variant="secondary"
            pending={busy === 'audience'}
            onClick={() => void audience(false)}
          >
            Hide it in public lounges
          </Button>
        ) : linked ? (
          <div className="photo-audience">
            <label className="photo-adult">
              <input
                type="checkbox"
                checked={adult}
                onChange={(event) => setAdult(event.target.checked)}
              />
              I am 18 or older, and strangers may see my photo
            </label>
            <Button
              type="button"
              variant="secondary"
              disabled={!adult}
              pending={busy === 'audience'}
              onClick={() => void audience(true)}
            >
              Show it in public lounges
            </Button>
          </div>
        ) : null
      ) : null}
      {notice ? (
        <p className="small" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
