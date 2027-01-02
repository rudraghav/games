/** The error's own sentence, or this one when something that is not an error was thrown. */
export const errorWords = (error: unknown, fallback = 'Please try again.') =>
  error instanceof Error ? error.message : fallback;

/**
 * Only the server's own sentence. For places where a raw browser or network message
 * ("Failed to fetch") would mean nothing to a player. It goes by the error's name so
 * that scenes which load no API client can use it.
 */
export const serverWords = (error: unknown, fallback: string) =>
  error instanceof Error && error.name === 'ApiError' ? error.message : fallback;
