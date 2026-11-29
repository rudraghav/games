import type { Checkout, PaymentResult } from '@games/api-client';

/** Razorpay Standard Checkout, loaded only when someone chooses to buy. */
const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

type Handler = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type Instance = { open(): void };
type Constructor = new (options: Record<string, unknown>) => Instance;

export class CheckoutClosed extends Error {
  constructor() {
    super('Checkout was closed before paying.');
  }
}

let loading: Promise<Constructor> | null = null;

function load(): Promise<Constructor> {
  const existing = (window as unknown as { Razorpay?: Constructor }).Razorpay;
  if (existing) return Promise.resolve(existing);
  loading ??= new Promise<Constructor>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => {
      const loaded = (window as unknown as { Razorpay?: Constructor }).Razorpay;
      if (loaded) resolve(loaded);
      else reject(new Error('Checkout could not load. Try again shortly.'));
    };
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Checkout could not load. Check your connection and try again.'));
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * Open Checkout for a server-created order. Resolves with what the server must verify;
 * nothing here grants access. Rejects with CheckoutClosed when the person closes it.
 */
export async function payWithRazorpay(order: Checkout): Promise<PaymentResult> {
  const Razorpay = await load();
  return new Promise<PaymentResult>((resolve, reject) => {
    const checkout = new Razorpay({
      key: order.key_id,
      amount: order.amount_paise,
      currency: order.currency,
      name: order.name,
      description: order.description,
      order_id: order.order_id,
      handler: (response: Handler) =>
        resolve({
          order_id: order.order_id,
          payment_id: response.razorpay_payment_id,
          signature: response.razorpay_signature,
        }),
      modal: { ondismiss: () => reject(new CheckoutClosed()) },
    });
    // A failed attempt stays inside Checkout, which shows it and lets the person retry.
    checkout.open();
  });
}
