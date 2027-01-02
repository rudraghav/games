import { z } from 'zod';
import { ApiError } from './api-error';

/**
 * A rejected field carries the server's own sentence after "Value error, ".
 * Schema-level complaints ("String should have at least…") stay generic.
 */
function validationMessage(error: unknown) {
  const parsed = z
    .object({ detail: z.array(z.object({ msg: z.string() })).min(1) })
    .safeParse(error);
  if (!parsed.success) return null;
  const prefix = 'Value error, ';
  const message = parsed.data.detail.find((item) => item.msg.startsWith(prefix))?.msg;
  return message ? message.slice(prefix.length).slice(0, 200) : null;
}

/** Internal: a response's data, or an `ApiError` in the server's words. */
export function unwrap<T>({
  data,
  error,
  response,
}: {
  data?: T;
  error?: unknown;
  response: Response;
}): T {
  if (!response.ok || data === undefined) {
    const detail = z.object({ detail: z.string() }).safeParse(error);
    const invalid = response.status === 422 ? validationMessage(error) : null;
    const message =
      response.status < 500 && detail.success
        ? detail.data.detail
        : invalid
          ? invalid
          : response.status === 401
            ? 'Please reconnect your player session.'
            : 'We could not reach the table. Please try again.';
    throw new ApiError(response.status, message);
  }
  return data;
}

/**
 * For a call that answers 204: there is no body to return, so `data: null` lets success
 * through and still raises the API's message.
 */
export function unwrapEmpty({ error, response }: { error?: unknown; response: Response }): void {
  unwrap({ data: null, error, response });
}
