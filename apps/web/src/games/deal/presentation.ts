import type {
  ActionOption,
  Card,
  DealDetails,
  DealGroup,
  Match,
  Player,
  Room,
} from '@games/api-client';
import { playerName } from '../types';

export const bankValue = (card: Card) => Number.parseInt(card.value, 10) || 0;
export const groupName = (key: string, groups: DealGroup[]) =>
  groups.find((group) => group.color === key.split(':')[0])?.name || key.split(':')[0];
export const pileName = (key: string, groups: DealGroup[]) =>
  `${groupName(key, groups)}${key.includes(':') ? ` · set ${Number(key.split(':')[1]) + 1}` : ''}`;

/** Everything a player has on the table: bank first, then every property set. */
export const tableCards = (player: Player): Card[] => [
  ...player.bank,
  ...Object.values(player.properties).flat(),
];

/** What the set's rent is multiplied by when this card charges it. */
export const rentMultiplierFor = (card: Card, details: DealDetails) =>
  card.effect === 'rent_double' ? 2 : details.rentMultiplier;

/** Union server-authored consequences. The browser never infers building links. */
export function paymentSelection(bundles: DealDetails['paymentBundles'], selected: string[]) {
  const byCard = new Map(bundles.map((bundle) => [bundle.card, bundle]));
  const quoted = new Map(
    selected.flatMap((id) =>
      (byCard.get(id)?.transfers || []).map((card) => [card.id, card.value] as const),
    ),
  );
  return {
    valid: new Set(selected).size === selected.length && selected.every((id) => byCard.has(id)),
    ids: [...quoted.keys()],
    amount: [...quoted.values()].reduce((sum, value) => sum + value, 0),
    carried: [...quoted.keys()].filter((id) => !selected.includes(id)),
  };
}

/** A payment can be sent once it covers the bill, or gives everything that can be paid. */
export const paymentCompletes = (
  details: DealDetails,
  pay: ActionOption,
  quote: ReturnType<typeof paymentSelection>,
) =>
  quote.valid &&
  quote.ids.length > 0 &&
  (quote.amount >= details.paymentAmount ||
    pay.eligibleCards.every((id) => quote.ids.includes(id)));

export function actionLabel(option: ActionOption, match: Match, room: Room, groups: DealGroup[]) {
  const action = option.value;
  const assets = [...match.hand, ...match.players.flatMap(tableCards)];
  const cardName = (id: string) => assets.find((card) => card.id === id)?.label || 'property';
  const parts = [
    action.target ? playerName(room, action.target) : '',
    action.color
      ? pileName(
          action.choice && ['property', 'rearrange'].includes(action.type)
            ? action.choice
            : action.color,
          groups,
        )
      : '',
    action.choice && !['property', 'rearrange'].includes(action.type)
      ? assets.some((card) => card.id === action.choice)
        ? `Take ${cardName(action.choice)}`
        : action.choice
      : '',
    action.cards?.length ? `Give ${action.cards.map(cardName).join(', ')}` : '',
  ].filter(Boolean);
  return parts.join(' · ') || option.label;
}

/** Pick bank cards with the least overpayment. Never auto-select property. */
export function suggestBankPayment(bank: Card[], eligible: string[], due: number): string[] {
  const candidates = bank.filter((card) => eligible.includes(card.id));
  const sums = new Map<number, string[]>([[0, []]]);
  for (const card of candidates) {
    for (const [sum, ids] of [...sums]) {
      const next = sum + bankValue(card);
      if (!sums.has(next)) sums.set(next, [...ids, card.id]);
    }
  }
  const amount = [...sums.keys()].filter((value) => value >= due).sort((a, b) => a - b)[0];
  return amount === undefined ? candidates.map((card) => card.id) : sums.get(amount)!;
}

/** Top up the current payment while preserving every card the player already chose. */
export function bankTopUp(bank: Card[], eligible: string[], paid: string[], remaining: number) {
  if (remaining <= 0) return [];
  return suggestBankPayment(
    bank.filter((card) => !paid.includes(card.id)),
    eligible,
    remaining,
  );
}
