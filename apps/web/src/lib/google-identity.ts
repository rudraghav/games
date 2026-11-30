'use client';

/**
 * Google's own sign-in button (Google Identity Services), drawn on this site so Google
 * names the Games site, not the Supabase project. Google allows it only on the origins
 * listed for the Games client, so `GoogleSignIn` loads this module only where
 * `NEXT_PUBLIC_GOOGLE_ORIGIN` matches the page; elsewhere it keeps the redirect flow.
 */
const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const SCRIPT = 'https://accounts.google.com/gsi/client';

export type GoogleButtonOptions = {
  theme: 'outline';
  size: 'large';
  text: 'continue_with' | 'signin_with';
  shape: 'pill';
  logo_alignment: 'left';
  width: number;
};

type GoogleIdentity = {
  accounts: {
    id: {
      initialize(config: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
        nonce: string;
        ux_mode: 'popup';
        context: 'signin';
        use_fedcm_for_button: boolean;
        itp_support: boolean;
      }): void;
      renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
      cancel(): void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let loading: Promise<GoogleIdentity> | null = null;

export function loadGoogleIdentity(timeoutMs = 8000): Promise<GoogleIdentity> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    const timer = window.setTimeout(() => fail(), timeoutMs);
    function fail() {
      window.clearTimeout(timer);
      loading = null;
      script.remove();
      reject(new Error('Google sign-in did not load.'));
    }
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.google?.accounts?.id) resolve(window.google);
      else fail();
    };
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

/** A fresh nonce: the raw value goes to Supabase, its SHA-256 (hex) to Google. */
export async function googleNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return { raw, hashed };
}

/** Draws Google's button into `parent`; `onToken` receives each ID token and its raw nonce. */
export async function renderGoogleButton(
  parent: HTMLElement,
  options: GoogleButtonOptions,
  onToken: (token: string, nonce: string) => void,
) {
  const google = await loadGoogleIdentity();
  const nonce = await googleNonce();
  google.accounts.id.initialize({
    client_id: clientId!,
    nonce: nonce.hashed,
    ux_mode: 'popup',
    context: 'signin',
    // Chrome's built-in dialog (FedCM) for the button did nothing when clicked on
    // production in Chromium (30 November 2026); the popup opens and names the site.
    use_fedcm_for_button: false,
    itp_support: true,
    callback: ({ credential }) => {
      if (credential) onToken(credential, nonce.raw);
    },
  });
  parent.replaceChildren();
  google.accounts.id.renderButton(parent, options);
}
