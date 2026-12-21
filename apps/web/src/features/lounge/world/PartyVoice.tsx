'use client';

import { useId, useLayoutEffect, useState } from 'react';
import { AudioLines, Headphones, LockKeyhole, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { Button, Modal } from '@games/ui';
import { PartyMic, type MicView } from './model/party-mic';
import './party-voice.css';

interface Props {
  circleNames?: readonly string[];
  status: 'idle' | 'joining' | 'live' | 'error';
  error: string | null;
  peers: readonly { id: string; name: string; muted: boolean; speaking: boolean }[];
  playbackBlocked: boolean;
  join: (headphones: boolean) => void;
  leave: () => void;
  toggleMute: (id: string) => void;
  resumeAudio: () => Promise<void>;
  publish: (track: MediaStreamTrack) => Promise<void>;
  onTalking: (talking: boolean) => void;
}

function VoiceEntry({
  status,
  error,
  join,
  circleNames,
}: Pick<Props, 'status' | 'error' | 'join' | 'circleNames'>) {
  const [confirmed, setConfirmed] = useState(false);
  const [headphones, setHeadphones] = useState(false);
  const pending = status === 'joining';
  if (circleNames?.length === 0)
    return <p>When a friend accepts, you can join circle voice together.</p>;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <label className="party-voice-adult">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={pending}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        I’m 18 or older
      </label>
      {!circleNames && (
        <label className="party-voice-adult">
          <input
            type="checkbox"
            checked={headphones}
            disabled={pending}
            onChange={(event) => setHeadphones(event.target.checked)}
          />
          Use stereo with headphones
        </label>
      )}
      <Button pending={pending} disabled={!confirmed} onClick={() => join(headphones)}>
        {pending ? 'Joining voice…' : circleNames ? 'Join circle voice' : 'Join voice'}
      </Button>
    </>
  );
}

function Nearby({
  peers,
  toggleMute,
  circleNames,
}: Pick<Props, 'peers' | 'toggleMute' | 'circleNames'>) {
  if (!peers.length)
    return (
      <p className="muted">
        {circleNames
          ? 'You’re the only person in circle voice. You can talk once a friend joins voice.'
          : 'Nobody in earshot yet. Walk closer to a friend who’s joined voice.'}
      </p>
    );
  return (
    <section className="party-voice-near">
      <h3>{circleNames ? 'Listening in your circle' : 'In earshot'}</h3>
      <ul>
        {peers.map(({ id, name, speaking, muted }) => (
          <li key={id}>
            <span>
              {speaking && !muted ? <AudioLines size={16} aria-hidden /> : null}
              {name}
              {speaking && !muted && <small>Speaking</small>}
            </span>
            <Button
              variant="secondary"
              size="sm"
              aria-label={(muted ? 'Unmute ' : 'Mute ') + name}
              onClick={() => toggleMute(id)}
            >
              {muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
              {muted ? 'Unmute' : 'Mute'}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PartyVoice({
  circleNames,
  status,
  error,
  peers,
  playbackBlocked,
  join,
  leave,
  toggleMute,
  resumeAudio,
  publish,
  onTalking,
}: Props) {
  const voiceHint = useId();
  const [open, setOpen] = useState(false);
  const [view, change] = useState<MicView>({ stage: 'off' });
  const [mic] = useState(() => new PartyMic(change));
  const live = status === 'live';
  const alone = !peers.length;
  const talking = view.stage === 'talking';
  const enabled = live && (view.stage === 'ready' || talking);
  const busy = view.stage === 'asking' || view.stage === 'arming';

  useLayoutEffect(() => {
    if (live) return mic.listen();
  }, [live, mic]);
  useLayoutEffect(() => {
    if (alone || open) mic.release();
  }, [alone, open, mic]);

  function exit() {
    mic.stop();
    setOpen(false);
    leave();
  }

  function toggle(next: boolean) {
    if (!next && status === 'joining') return exit();
    if (!next) mic.dismiss();
    setOpen(next);
  }

  const circle = circleNames !== undefined;
  const aloneHint = circle
    ? 'Waiting for a circle member to join voice.'
    : 'Walk closer to someone in voice to talk.';
  const label = playbackBlocked
    ? 'Allow audio'
    : live
      ? circle
        ? 'Circle voice on'
        : 'Voice on'
      : error
        ? 'Retry voice'
        : 'Party voice';
  return (
    <>
      <span className="sr-only" id={voiceHint} role="status">
        {open
          ? ''
          : error ||
            (playbackBlocked
              ? 'Allow audio in Party voice.'
              : enabled && alone
                ? aloneHint
                : live
                  ? label
                  : circle
                    ? 'Circle only'
                    : '')}
      </span>
      <Button
        className="party-voice-switch"
        variant="secondary"
        size="sm"
        aria-haspopup="dialog"
        aria-label="Party voice"
        aria-describedby={voiceHint}
        title={label}
        aria-expanded={open}
        data-live={live || undefined}
        onClick={() => toggle(true)}
      >
        {playbackBlocked ? (
          <VolumeX size={18} aria-hidden />
        ) : circle ? (
          <LockKeyhole size={18} aria-hidden />
        ) : (
          <Headphones size={18} aria-hidden />
        )}
        <span>{label}</span>
      </Button>
      {enabled && (
        <Button
          className="party-voice-hold"
          variant="secondary"
          size="sm"
          aria-label="Hold to talk"
          disabled={alone}
          aria-pressed={talking}
          title={
            alone
              ? aloneHint
              : circle
                ? 'Hold to talk to your circle'
                : 'Hold with a pointer, Space or Enter to talk'
          }
          aria-description={
            circle ? 'Only your circle can hear you.' : 'Nearby guests in voice can hear you.'
          }
          onPointerDown={(event) => {
            if (alone || open || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            mic.press(event.pointerId, onTalking);
          }}
          onLostPointerCapture={(event) => mic.release(event.pointerId)}
          onContextMenu={(event) => event.preventDefault()}
          onBlur={() => mic.release()}
          onKeyDown={(event) => {
            if (event.key === 'Escape') mic.release();
            if (alone || open || (event.key !== ' ' && event.key !== 'Enter')) return;
            event.preventDefault();
            if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey)
              mic.press(event.key, onTalking);
          }}
        >
          {talking ? <Mic size={16} aria-hidden /> : <MicOff size={16} aria-hidden />}
          {alone ? (circle ? 'Waiting' : 'Walk closer') : talking ? 'Talking' : 'Hold to talk'}
        </Button>
      )}
      <Modal
        open={open}
        onOpenChange={toggle}
        title="Party voice"
        description={
          live
            ? enabled
              ? 'Hold the mic in the party header to speak. Your mic goes quiet on release or after 20 seconds.'
              : 'You’re listening. Test your mic here before turning on push to talk.'
            : circle
              ? 'Your circle can talk from anywhere in the party. You join with your mic off.'
              : 'Hear nearby friends as you walk around. You join with your mic off.'
        }
      >
        <div className="party-voice-settings">
          {circleNames && (
            <div className="party-voice-audience">
              <strong>
                <LockKeyhole size={16} aria-hidden /> Circle only
              </strong>
              <p>{['You', ...circleNames].join(' · ')}</p>
              <small>Voice ends if anyone joins or leaves this circle.</small>
            </div>
          )}
          {!live ? (
            <VoiceEntry status={status} error={error} join={join} circleNames={circleNames} />
          ) : (
            <>
              {playbackBlocked && (
                <Button variant="secondary" onClick={() => void resumeAudio().catch(() => {})}>
                  <Volume2 size={16} aria-hidden /> Allow audio
                </Button>
              )}
              {view.message && <p role="status">{view.message}</p>}
              {view.stage === 'testing' && (
                <div className="party-voice-test">
                  <p>Say a few words. This test stays on your device.</p>
                  {view.level !== undefined && (
                    <meter aria-label="Microphone level" value={view.level} />
                  )}
                </div>
              )}
              {enabled ? (
                <Button variant="secondary" onClick={() => mic.stop()}>
                  <MicOff size={16} aria-hidden /> Turn off mic
                </Button>
              ) : view.stage === 'testing' || view.stage === 'arming' ? (
                <Button
                  pending={busy}
                  onClick={async () => {
                    if (await mic.enable(publish)) setOpen(false);
                  }}
                >
                  {busy ? 'Connecting mic…' : 'Enable push to talk'}
                </Button>
              ) : (
                <Button variant="secondary" pending={busy} onClick={() => void mic.test()}>
                  <Mic size={16} aria-hidden />{' '}
                  {busy ? 'Waiting for permission…' : 'Test microphone'}
                </Button>
              )}
              {(view.stage === 'testing' || busy) && (
                <Button variant="ghost" onClick={() => mic.stop()}>
                  Keep listening only
                </Button>
              )}
              <Nearby peers={peers} toggleMute={toggleMute} circleNames={circleNames} />
              <Button variant="secondary" onClick={exit}>
                Leave voice
              </Button>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
