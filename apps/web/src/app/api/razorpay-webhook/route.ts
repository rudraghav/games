/**
 * Razorpay's webhook, passed through untouched. It carries no player session: the
 * backend checks Razorpay's signature over these exact bytes, so the body is never
 * parsed or re-encoded here, and only the two Razorpay headers travel on.
 */
const MAX_BODY_BYTES = 64 * 1024;
const FORWARDED = ['x-razorpay-signature', 'x-razorpay-event-id'] as const;

export async function POST(request: Request) {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  const headers = new Headers({ 'Content-Type': 'application/json' });
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const target = new URL(
    '/v1/billing/razorpay/webhook',
    process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:8217',
  );
  try {
    // Razorpay treats an answer slower than 5 seconds as a failure and retries.
    const response = await fetch(target, {
      method: 'POST',
      headers,
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    });
    return new Response(null, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
