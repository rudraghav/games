import type { FastReadings } from '@games/api-client';

export function rupees(paise: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function when(seconds: number) {
  return new Intl.DateTimeFormat('en', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(seconds * 1000));
}

/** How many fast readings this person has had in the rolling window. */
export function fastUsage(status: FastReadings) {
  return `${status.used} of ${status.limit} fast readings used in the past ${status.window_days} days.`;
}

/** When every slot is taken: when the next one frees up, if a finished reading holds it. */
export function nextFastReading(status: FastReadings) {
  if (status.used < status.limit) return null;
  return status.next_slot_at
    ? `Your next fast reading is available from ${when(status.next_slot_at)}.`
    : 'Your next fast reading is available once the reading in progress finishes.';
}

/** A pass holder whose next reading should go to the paid reader. */
export function fastReadingLikely(status: FastReadings | undefined) {
  return Boolean(status?.entitled && status.fast_reader && status.used < status.limit);
}

/**
 * The one line the Tarot question form shows a pass holder, or null for everyone else.
 * The server still decides each reading; this only says what it will most likely do.
 */
export function fastReadingNote(status: FastReadings | undefined) {
  if (!status?.entitled) return null;
  if (!status.fast_reader)
    return 'Fast readings are paused for now, so this reading uses the standard reader.';
  if (status.used < status.limit) return `Fast reading. ${fastUsage(status)}`;
  return `You’ve had ${status.limit} fast readings in the past ${status.window_days} days, so this one uses the standard reader. ${nextFastReading(status)}`;
}
