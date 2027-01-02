'use client';
import { useState } from 'react';

/**
 * Copying and sharing an invite link, with a line that says what happened. `copied` is the
 * key of the thing just copied; it and its line clear after four seconds unless something
 * newer has replaced them.
 */
export function useCopyShare() {
  const [copied, setCopied] = useState('');
  const [status, setStatus] = useState('');
  // Nothing may be awaited before either browser call, or the tap no longer counts as one.
  async function copy(key: string, text: string, done: string, refused: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setCopied('');
      setStatus(refused);
      return false;
    }
    setCopied(key);
    setStatus(done);
    window.setTimeout(() => {
      setCopied((current) => (current === key ? '' : current));
      setStatus((current) => (current === done ? '' : current));
    }, 4000);
    return true;
  }
  async function share(data: ShareData, done: string) {
    try {
      await navigator.share(data);
      setStatus(done);
    } catch (failure) {
      // Closing the share sheet is a choice, not a problem to report.
      if (failure instanceof DOMException && failure.name === 'AbortError') return;
      setStatus('Sharing didn’t open. Copy the link instead.');
    }
  }
  return { copied, status, copy, share };
}
