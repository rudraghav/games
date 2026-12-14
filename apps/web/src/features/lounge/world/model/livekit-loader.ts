import type { LiveKitSdk } from './party-voice-transport';

// Prebuilt by scripts/install_party_voice.mjs. Keep silent parties independent
// of the SDK. A missing or malformed build-time hash never relaxes integrity.
const integrity = process.env.NEXT_PUBLIC_PARTY_VOICE_INTEGRITY ?? '';
const asset = '/vendor/livekit-client-2.26.3/livekit-client.umd.js';
export const voiceSdkConfigured = /^sha384-[A-Za-z0-9+/]{64}$/.test(integrity);
let loading: Promise<LiveKitSdk> | undefined;

function requestSdk(): Promise<LiveKitSdk> {
  return new Promise((resolve, reject) => {
    const browser = window as Window & { LivekitClient?: LiveKitSdk };
    const previous = browser.LivekitClient;
    const script = document.createElement('script');
    if (!('integrity' in script)) throw new Error('Voice needs script integrity support.');
    const cleanup = () => {
      window.clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
    };
    const fail = () => {
      cleanup();
      reject(new Error('Voice could not load. Try again.'));
    };
    const timer = window.setTimeout(fail, 12000);
    script.onload = () => {
      const sdk = browser.LivekitClient;
      if (
        !sdk ||
        sdk === previous ||
        typeof sdk.Room !== 'function' ||
        typeof sdk.setLogLevel !== 'function'
      )
        return fail();
      cleanup();
      resolve(sdk);
    };
    script.onerror = fail;
    script.integrity = integrity;
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    script.src = asset;
    document.head.appendChild(script);
  });
}

/** Only called from an explicit voice join. No third-party script or token in the URL. */
export function loadLiveKit(): Promise<LiveKitSdk> {
  if (!voiceSdkConfigured) return Promise.reject(new Error('Voice is unavailable.'));
  loading ??= requestSdk().catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
