'use client';
import { useEffect, useMemo, useState } from 'react';
import { Camera, Download, Share2 } from 'lucide-react';
import { Button, Modal, buttonClass } from '@games/ui';
import { errorWords } from '@/shared/error-words';
import type { AtlasPerson } from './avatar-atlas';
import type { LoungeWorld } from './lounge-world';
import {
  CALL,
  PHOTO_GRACE_MS,
  PHOTO_MS,
  photoAnswer,
  photoOffer,
  photoPeople,
  secondsLeft,
  yourPhoto,
  type PhotoOffer,
  type YourPhoto,
} from './model/photo';
import { loadPersonPhotos, personPhoto } from '@/shared/person-photos';
import { takePicture, type Picture } from './photo-picture';

/**
 * The photo booth (house-party B9) in the interface: calling a photo, getting in and stepping
 * out (all through `say`), the countdown, the flash and the finished picture. Who is in each
 * picture is decided by `model/photo.ts` from what this device heard; the picture is drawn here
 * by `photo-picture.ts` and never leaves the device unless its owner saves or shares it.
 */

export interface SentMessage {
  id: string;
  userId: string;
  body: string;
  sentAt: number;
}

export interface PhotoBooth {
  /** A photo you could get in now, with its caller's name. */
  offer: (PhotoOffer & { name: string }) | null;
  /** The photo you are in, with the seconds left (0 once the shutter has gone). */
  mine: (YourPhoto & { seconds: number }) | null;
  /** The shutter has gone and the picture is being drawn. */
  developing: boolean;
  flash: boolean;
  picture: Picture | null;
  /** A short line when something went wrong ("That photo was already taken."). */
  note: string | null;
  /** What a screen reader hears as the photo goes. */
  announce: string;
  pending: boolean;
  call(): Promise<void>;
  join(): Promise<void>;
  leave(): Promise<void>;
  closePicture(): void;
}

function personFor(world: LoungeWorld, id: string): AtlasPerson & { photoId?: string | null } {
  const known = id === world.selfId ? world.profile : world.server.get(id);
  return {
    name: known?.name ?? 'Guest',
    avatar: known?.avatar ?? 0,
    picture: null,
    frame: known?.frame ?? null,
    photoId: known?.photo,
  };
}

/**
 * The photo booth's state for the salon screen. It reads the world as it renders (the screen
 * re-renders whenever the world changes) and ticks its own clock only while a photo is near.
 */
export function usePhotoBooth(
  world: LoungeWorld,
  say: (body: string) => Promise<SentMessage | null>,
  reducedMotion: boolean,
): PhotoBooth {
  // The clock this hook reads: ticked four times a second while a photo is near you, and moved
  // on by the world whenever a photo message arrives (`photoClock`), so a fresh call is never
  // read against an old time.
  const [ticked, setTicked] = useState(() => performance.now());
  const [developing, setDeveloping] = useState(false);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [pending, setPending] = useState(false);

  const now = Math.max(ticked, world.photoClock);
  const yours = yourPhoto(world.photos, world.selfId, world.inPictures);
  const mine = yours ? { ...yours, seconds: secondsLeft(yours.until, now) } : null;
  const near = photoOffer(world.photos, world.selfId, now, world.inPictures);
  const nearName = near ? world.server.get(near.host)?.name : null;
  const offer = near && nearName ? { ...near, name: nearName } : null;

  const active = Boolean(mine || offer);
  useEffect(() => {
    if (!active) return;
    const tick = () => setTicked(performance.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [active]);

  // Once the countdown is over and late answers have arrived, draw the picture, once.
  const callId = mine?.call ?? null;
  const takeAt = mine ? mine.until + PHOTO_GRACE_MS : null;
  useEffect(() => {
    if (!callId || takeAt === null) return;
    const timer = window.setTimeout(() => {
      world.photos.taken.add(callId);
      const call = world.photos.calls.get(callId);
      const people = photoPeople(world.photos, callId, world.inPictures);
      setTicked(performance.now());
      if (!call || !people?.includes(world.selfId)) return;
      setDeveloping(true);
      const inIt = people.map((id) => personFor(world, id));
      loadPersonPhotos(inIt.map((person) => person.photoId))
        .then(() =>
          takePicture(
            inIt.map((person) => ({ ...person, photo: personPhoto(person.photoId) })),
            call.sentAt,
            world.zone,
          ),
        )
        .then((taken) =>
          setPicture((previous) => {
            if (previous) URL.revokeObjectURL(previous.url);
            return taken;
          }),
        )
        .catch((error: unknown) => setNote(errorWords(error, 'The picture couldn’t be drawn.')))
        .finally(() => setDeveloping(false));
    }, Math.max(0, takeAt - performance.now()));
    return () => window.clearTimeout(timer);
  }, [callId, takeAt, world]);

  // A note fades after a few seconds.
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(null), 4000);
    return () => window.clearTimeout(timer);
  }, [note]);

  const shutter = Boolean(mine && mine.seconds === 0);
  // What a screen reader hears: each stage once (the countdown's number is not read out).
  const announce = picture
    ? ''
    : shutter || developing
      ? 'Photo taken.'
      : mine
        ? mine.yours
          ? `You called a group photo. It is taken in ${PHOTO_MS / 1000} seconds; people near you can get in.`
          : 'You’re in the photo.'
        : offer
          ? `${offer.name} is taking a group photo. Get in with the button below.`
          : said;

  async function send(body: string) {
    setNote(null);
    setSaid('');
    setPending(true);
    try {
      const message = await say(body);
      if (message) world.photoSent(message, performance.now());
      return message;
    } finally {
      setPending(false);
    }
  }

  return {
    offer,
    mine,
    developing,
    // The shutter's flash (none under reduced motion); its fade is the stylesheet's.
    flash: shutter && !reducedMotion,
    picture,
    note,
    announce,
    pending,
    async call() {
      await send(CALL);
    },
    async join() {
      if (!offer) return;
      if (!(await send(photoAnswer('join', offer.call)))) return;
      // Tapped as the countdown ended: the server's clock says it came too late.
      if (!yourPhoto(world.photos, world.selfId, world.inPictures)) setNote('That photo was already taken.');
    },
    async leave() {
      if (!mine) return;
      if (await send(photoAnswer('leave', mine.call))) setSaid(mine.yours ? 'Photo cancelled.' : 'You stepped out of the photo.');
    },
    closePicture() {
      setPicture((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return null;
      });
    },
  };
}

/** Who is in it so far: "just you", "3 in it". */
function inIt(mine: NonNullable<PhotoBooth['mine']>) {
  return mine.people.length === 1 ? 'just you' : `${mine.people.length} in it`;
}

/** Stepping out of the photo you are in, or cancelling the one you called: short on screen, whole when spoken. */
function leaveWords(mine: NonNullable<PhotoBooth['mine']>) {
  return mine.yours ? { label: 'Cancel', spoken: 'Cancel the photo' } : { label: 'Step out', spoken: 'Step out of the photo' };
}

/** The countdown card for the photo you are in: "Photo in 9 · 3 in it", short enough for a 320 px phone. */
export function PhotoStatus({ booth }: { booth: PhotoBooth }) {
  const { mine, developing } = booth;
  if (!mine && !developing) return null;
  const counting = mine && mine.seconds > 0;
  return (
    <div className="lounge-arrival lounge-photo-status">
      <Camera size={16} aria-hidden="true" />
      <span aria-hidden="true">
        {counting ? (
          <>
            Photo in <strong>{mine.seconds}</strong> · {inIt(mine)}
          </>
        ) : (
          'Taking the picture…'
        )}
      </span>
      {counting ? (
        <button
          type="button"
          className="lounge-arrival-wave lounge-arrival-quiet"
          aria-label={leaveWords(mine).spoken}
          disabled={booth.pending}
          onClick={() => void booth.leave()}
        >
          {leaveWords(mine).label}
        </button>
      ) : null}
    </div>
  );
}

/**
 * The list view's line for the photo booth: the countdown of the photo you are in, or a photo
 * near you to get in (the map shows these as its top card and a chip).
 */
export function PhotoListLine({ booth }: { booth: PhotoBooth }) {
  const { mine, developing, offer } = booth;
  if (mine || developing) {
    const counting = mine && mine.seconds > 0;
    return (
      <p className="lounge-notice lounge-photo-line">
        <Camera size={16} aria-hidden="true" />
        <span>{counting ? `Photo in ${mine.seconds} · ${inIt(mine)}` : 'Taking the picture…'}</span>
        {counting ? (
          <Button variant="secondary" size="sm" aria-label={leaveWords(mine).spoken} disabled={booth.pending} onClick={() => void booth.leave()}>
            {leaveWords(mine).label}
          </Button>
        ) : null}
      </p>
    );
  }
  if (!offer) return booth.note ? <p className="lounge-notice">{booth.note}</p> : null;
  return (
    <p className="lounge-notice lounge-photo-line">
      <Camera size={16} aria-hidden="true" />
      <span>{offer.name} is taking a group photo</span>
      <Button variant="primary" size="sm" disabled={booth.pending} onClick={() => void booth.join()}>
        Get in the photo
      </Button>
    </p>
  );
}

/** The finished picture: save it, or share it where the device can share files. */
export function PhotoDialog({ booth }: { booth: PhotoBooth }) {
  const { picture } = booth;
  const file = useMemo(
    () => (picture ? new File([picture.blob], picture.fileName, { type: 'image/jpeg' }) : null),
    [picture],
  );
  const canShare = Boolean(
    file && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }),
  );
  const [shareError, setShareError] = useState<string | null>(null);
  async function share() {
    if (!file) return;
    setShareError(null);
    try {
      await navigator.share({ files: [file], title: 'Group photo from the lounge' });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setShareError('That didn’t share. Save the picture instead.');
    }
  }
  return (
    <Modal open={Boolean(picture)} onOpenChange={(open) => (open ? undefined : booth.closePicture())} title="Group photo">
      {picture ? (
        <div className="lounge-photo">
          {/* A blob made on this device: next/image has nothing to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="lounge-photo-picture" src={picture.url} alt={picture.alt} width={1080} height={1080} />
          <div className="lounge-photo-actions">
            <a className={buttonClass({ variant: 'primary' })} href={picture.url} download={picture.fileName}>
              <Download size={16} aria-hidden="true" />
              Save picture
            </a>
            {canShare ? (
              <Button variant="secondary" onClick={() => void share()}>
                <Share2 size={16} aria-hidden="true" />
                Share
              </Button>
            ) : null}
          </div>
          {shareError ? (
            <p className="lounge-photo-error" role="alert">
              {shareError}
            </p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
