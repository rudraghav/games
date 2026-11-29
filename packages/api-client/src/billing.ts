import { z } from 'zod';
import type { components } from './generated/schema';

type Wire = components['schemas'];

const fastReadings = z.object({
  on_sale: z.boolean(),
  fast_reader: z.boolean(),
  google_linked: z.boolean(),
  entitled: z.boolean(),
  price_paise: z.number().int().positive(),
  currency: z.literal('INR'),
  used: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  window_days: z.number().int().positive(),
  next_slot_at: z.number().nullable().optional(),
  granted_at: z.number().nullable().optional(),
});

const checkout = z.object({
  order_id: z.string().regex(/^order_[A-Za-z0-9]{6,40}$/),
  // Only test keys can reach the browser in this build.
  key_id: z.string().startsWith('rzp_test_'),
  amount_paise: z.number().int().positive(),
  currency: z.literal('INR'),
  name: z.string(),
  description: z.string(),
});

/** What one person can see about their fast Tarot readings. Derived on the server only. */
export function mapFastReadings(wire: Wire['FastReadingsView']) {
  const parsed = fastReadings.parse(wire);
  return { ...parsed, next_slot_at: parsed.next_slot_at ?? null, granted_at: parsed.granted_at ?? null };
}

export function mapCheckout(wire: Wire['CheckoutView']) {
  return checkout.parse(wire);
}

export type FastReadings = ReturnType<typeof mapFastReadings>;
export type Checkout = ReturnType<typeof mapCheckout>;
export type PaymentResult = Wire['VerifyPayment'];
