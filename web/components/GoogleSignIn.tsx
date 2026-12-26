'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential?: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';
const SCRIPT_ID = 'google-identity';

/** Google Identity Services button. Falls back to a clear hint when the client id is missing. */
export function GoogleSignIn({
  onCredential,
  onError,
}: {
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
}) {
  const holder = useRef<HTMLDivElement | null>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) return;
    if (window.google?.accounts?.id) {
      setScriptReady(true);
      return;
    }
    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    const onLoad = () => setScriptReady(true);
    const onFail = () => setFailed(true);
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onFail);
    return () => {
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onFail);
    };
  }, []);

  useEffect(() => {
    if (!scriptReady || !CLIENT_ID || !holder.current || !window.google?.accounts?.id) return;
    window.google.accounts.id.initialize({
      client_id: CLIENT_ID,
      callback: (response) => {
        if (response.credential) onCredential(response.credential);
        else onError('Google did not return a credential. Try again.');
      },
    });
    window.google.accounts.id.renderButton(holder.current, {
      theme: 'outline',
      size: 'large',
      width: 320,
      text: 'continue_with',
      shape: 'pill',
    });
  }, [scriptReady, onCredential, onError]);

  if (!CLIENT_ID || failed) {
    return (
      <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-3 text-center">
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] py-2.5 text-sm font-semibold text-muted"
        >
          <GoogleMark /> Continue with Google
        </button>
        <p className="mt-1.5 flex items-center justify-center gap-1 text-[10px] text-muted">
          <AlertCircle className="h-3 w-3" />
          {CLIENT_ID ? 'Google sign-in is unavailable right now. Use email below.' : 'Google sign-in is not set up yet. Use email below.'}
        </p>
      </div>
    );
  }

  return <div ref={holder} className="flex justify-center" aria-label="Continue with Google" />;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z" />
      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1c.9-2.8 3.5-4.9 6.6-4.9Z" />
    </svg>
  );
}
