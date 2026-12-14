import type { ReportReason } from '@games/api-client/lounge-access';

/**
 * The moderation dialogs and the listing toggle as data: what each choice says and what it
 * sends. Pure, so the mapping from a choice to a request is unit-tested.
 */

export const reasonLabels: Record<ReportReason, string> = {
  harassment: 'Harassment or bullying',
  hate: 'Hate or slurs',
  sexual: 'Sexual content',
  spam: 'Spam or scams',
  cheating: 'Cheating',
  other: 'Something else',
};

export const NOTE_LIMIT = 500;

export interface ReportDraft {
  reason: ReportReason | null;
  note: string;
}

/** Whether this person may send a report, and if not, why in words. */
export function reportAccess(anonymous: boolean) {
  return anonymous
    ? {
        allowed: false as const,
        why: 'Reports need a Google-linked account, so one person can’t send many under fresh guest names. You can still mute or block straight away.',
      }
    : { allowed: true as const, why: null };
}

/** The request a report dialog sends, or the first problem to fix. */
export function reportRequest(
  draft: ReportDraft,
  target: string,
  place: { zone: string } | { roomId: string },
  messages: { userId: string; body: string; sentAt: number }[] = [],
) {
  if (!draft.reason) return { error: 'Choose what happened.' } as const;
  const note = draft.note.trim();
  if (note.length > NOTE_LIMIT) return { error: `Keep the note to ${NOTE_LIMIT} characters.` } as const;
  return {
    request: {
      userId: target,
      reason: draft.reason,
      note,
      ...('zone' in place ? { zone: place.zone, messages: messages.slice(-20) } : { roomId: place.roomId }),
    },
  } as const;
}

/** Zone ban lengths a moderator picks from; `null` lasts until lifted. */
export const banChoices = [
  { id: 'hour', label: '1 hour', minutes: 60 },
  { id: 'day', label: '1 day', minutes: 60 * 24 },
  { id: 'week', label: '1 week', minutes: 60 * 24 * 7 },
  { id: 'month', label: '30 days', minutes: 60 * 24 * 30 },
  { id: 'lifted', label: 'Until I lift it', minutes: null },
] as const;
export type BanChoice = (typeof banChoices)[number]['id'];

export function banMinutes(choice: BanChoice) {
  return banChoices.find((entry) => entry.id === choice)?.minutes ?? null;
}

/**
 * When a ban ends, in words: a time today, or a day and time later on. `null` means it
 * lasts until a moderator lifts it.
 */
export function banEnds(until: number | null, now = Date.now(), locale?: string) {
  if (until === null) return 'until a moderator lifts it';
  const end = new Date(until * 1000);
  const today = new Date(now);
  const sameDay = end.toDateString() === today.toDateString();
  const time = end.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return `until ${time} today`;
  const day = end.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  return `until ${day}, ${time}`;
}

/** What a banned person reads: the ban and when it ends, never "not open yet". */
export function banNotice(until: number | null, now = Date.now(), locale?: string, zone = 'salon') {
  return `A moderator banned you from ${zone === 'salon' ? 'the salon' : 'this space'} ${banEnds(until, now, locale)}.`;
}
