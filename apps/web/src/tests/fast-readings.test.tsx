import { describe, expect, it } from 'vitest';
import { isBackendRoute } from '@/lib/backend-routes';
import {
  fastReadingLikely,
  fastReadingNote,
  nextFastReading,
  rupees,
} from '@/shared/fast-readings/fast-reading-text';
import { mapCheckout, mapFastReadings } from '@games/api-client/billing';

const base = {
  on_sale: true,
  fast_reader: true,
  google_linked: true,
  entitled: true,
  price_paise: 500000,
  currency: 'INR' as const,
  used: 3,
  limit: 10,
  window_days: 7,
  next_slot_at: null,
  granted_at: 1764400000,
};

describe('fast Tarot readings', () => {
  it('formats the price in rupees', () => {
    expect(rupees(500000)).toBe('₹5,000');
  });

  it('tells only a pass holder what this reading will use', () => {
    expect(fastReadingNote(undefined)).toBeNull();
    expect(fastReadingNote(mapFastReadings({ ...base, entitled: false }))).toBeNull();
    expect(fastReadingNote(mapFastReadings(base))).toBe(
      'Fast reading. 3 of 10 fast readings used in the past 7 days.',
    );
    expect(fastReadingNote(mapFastReadings({ ...base, fast_reader: false }))).toMatch(
      /paused for now/,
    );
  });

  it('at the cap, says the reading uses the standard reader and when a slot frees up', () => {
    const full = mapFastReadings({ ...base, used: 10, next_slot_at: 1764600000 });
    expect(fastReadingNote(full)).toMatch(/^You’ve had 10 fast readings in the past 7 days/);
    expect(nextFastReading(full)).toMatch(/^Your next fast reading is available from /);
    expect(nextFastReading(mapFastReadings({ ...base, used: 10 }))).toMatch(/in progress/);
  });

  it('expects the paid reader only while a holder has a free slot and a paid key is set', () => {
    expect(fastReadingLikely(mapFastReadings(base))).toBe(true);
    expect(fastReadingLikely(mapFastReadings({ ...base, used: 10 }))).toBe(false);
    expect(fastReadingLikely(mapFastReadings({ ...base, fast_reader: false }))).toBe(false);
    expect(fastReadingLikely(mapFastReadings({ ...base, entitled: false }))).toBe(false);
    expect(fastReadingLikely(undefined)).toBe(false);
  });

  it('accepts only a test key and a Razorpay order id at the client boundary', () => {
    const order = {
      order_id: 'order_Abc123456789',
      key_id: 'rzp_test_Abc123',
      amount_paise: 500000,
      currency: 'INR' as const,
      name: 'Games',
      description: 'Lifetime fast Tarot readings',
    };
    expect(mapCheckout(order).order_id).toBe('order_Abc123456789');
    expect(() => mapCheckout({ ...order, key_id: 'rzp_live_Abc123' })).toThrow();
    expect(() => mapCheckout({ ...order, order_id: '../orders' })).toThrow();
  });

  it('proxies the billing reads and writes, but not the webhook', () => {
    expect(isBackendRoute('v1/billing/tarot-fast', 'GET')).toBe(true);
    expect(isBackendRoute('v1/billing/tarot-fast/checkout', 'POST')).toBe(true);
    expect(isBackendRoute('v1/billing/tarot-fast/verify', 'POST')).toBe(true);
    expect(isBackendRoute('v1/billing/tarot-fast', 'POST')).toBe(false);
    expect(isBackendRoute('v1/billing/razorpay/webhook', 'POST')).toBe(false);
  });
});
