'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@games/ui';
import { api } from '@/lib/session';
import { keys } from '@/shared/query-keys';
import { fastUsage, nextFastReading, rupees } from './fast-reading-text';
import { CheckoutClosed, payWithRazorpay } from './razorpay-checkout';

/**
 * The profile's fast Tarot readings: buy the lifetime pass, or see this week's slots.
 * Hidden entirely until the pass is on sale or held, so nothing shows before launch.
 */
export function FastReadingsPanel() {
  const cache = useQueryClient();
  const [notice, setNotice] = useState('');
  const status = useQuery({ queryKey: keys.fastReadings, queryFn: () => api.fastReadings() });
  const buy = useMutation({
    mutationFn: async () => {
      setNotice('');
      const order = await api.fastCheckout();
      const paid = await payWithRazorpay(order);
      return api.fastVerify(paid);
    },
    onSuccess: (next) => {
      cache.setQueryData(keys.fastReadings, next);
      setNotice(
        next.entitled
          ? 'Your lifetime pass is active. Your next Tarot reading is a fast one.'
          : 'Payment received. Confirming it can take a minute; this page updates when it does.',
      );
      if (!next.entitled)
        setTimeout(() => void cache.invalidateQueries({ queryKey: keys.fastReadings }), 15000);
    },
  });
  const data = status.data;
  if (!data || (!data.on_sale && !data.entitled)) return null;
  const closed = buy.error instanceof CheckoutClosed;
  return (
    <section className="account-link" aria-labelledby="fast-readings-title">
      <h3 className="heading-sm" id="fast-readings-title">
        Fast Tarot readings
      </h3>
      {data.entitled ? (
        <>
          <p className="small muted">
            Lifetime pass
            {data.granted_at
              ? ` since ${new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(data.granted_at * 1000))}`
              : ''}
            . Up to {data.limit} readings in any {data.window_days} days use Google’s paid Gemini
            models.
          </p>
          <p className="small tabular-nums">
            {data.fast_reader
              ? fastUsage(data)
              : 'Fast readings are paused for now; readings use the standard reader.'}
            {data.fast_reader && nextFastReading(data) ? ` ${nextFastReading(data)}` : null}
          </p>
        </>
      ) : (
        <>
          <p className="small muted">
            Tarot readings from Google’s paid Gemini models, up to {data.limit} in any{' '}
            {data.window_days} days, for life. {rupees(data.price_paise)} once. After {data.limit},
            readings use the standard reader until one is over {data.window_days} days old.
          </p>
          <p className="small">Test mode: no real money is charged.</p>
          {data.google_linked ? (
            <Button
              variant="secondary"
              pending={buy.isPending}
              disabled={buy.isPending}
              onClick={() => buy.mutate()}
            >
              {buy.isPending ? 'Waiting for payment…' : `Buy for ${rupees(data.price_paise)}`}
            </Button>
          ) : (
            <p className="small">Continue with Google first, so your pass follows you to any device.</p>
          )}
        </>
      )}
      {notice ? (
        <p className="small profile-notice" role="status">
          {notice}
        </p>
      ) : null}
      {buy.error && !closed ? (
        <p className="error-note" role="alert">
          {buy.error.message}
        </p>
      ) : null}
    </section>
  );
}
