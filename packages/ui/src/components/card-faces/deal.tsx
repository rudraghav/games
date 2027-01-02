import type { CSSProperties } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  Cake,
  CloudLightning,
  Coins,
  CopyPlus,
  Gavel,
  Hand,
  HandCoins,
  Hotel,
  House,
  KeyRound,
  Landmark,
  Layers,
  Magnet,
  Repeat1,
  Scale,
  ShieldX,
  Sparkles,
  Tent,
  TrendingDown,
  Vault,
} from 'lucide-react';
import {
  dealPropertyNames as propertyNames,
  dealCardInstructions as dealInstructions,
} from '../../lib/deal-card-info';
import type { CardFace, CardPresentation } from './types';

const effectIcons = {
  pass_go: ArrowRight,
  no: ShieldX,
  debt: Coins,
  birthday: Cake,
  sly: Hand,
  forced: ArrowLeftRight,
  breaker: KeyRound,
  house: House,
  hotel: Hotel,
  double: CopyPlus,
  rent: Banknote,
  rent_double: Banknote,
  forced_debt: HandCoins,
  go_again: Repeat1,
  heist: Vault,
  crash: TrendingDown,
  fill: Layers,
  repossession: Gavel,
  shack: Tent,
  super_sly: Sparkles,
  tax: Landmark,
  tough: CloudLightning,
  unfair: Scale,
  yoink: Magnet,
};

const dealVar = (color: string) => `var(--deal-${color})`;
/** Two printed colours as CSS variables; ten (any colour) use the stylesheet's spectrum. */
function dealBlend(first?: string, second?: string) {
  return first && second
    ? ({ '--deal-a': dealVar(first), '--deal-b': dealVar(second) } as CSSProperties)
    : undefined;
}

/** A property's colour header. A wild leads with the colour it is being played as. */
function PropertyBands({ colors, active }: { colors: readonly string[]; active?: string }) {
  const other = colors.find((color) => color !== active);
  return (
    <span
      className="property-band"
      data-wild={active ? 'true' : undefined}
      data-count={colors.length || undefined}
      style={colors.length === 2 ? dealBlend(active, other) : undefined}
      aria-hidden="true"
    >
      {colors.map((color) => (
        <span key={color} data-property-color={color} data-active={color === active} />
      ))}
    </span>
  );
}
/** Rent is an action: an action header carrying a ribbon of the colours it charges. */
function RentBand({ colors }: { colors: readonly string[] }) {
  return (
    <span
      className="property-band deal-rent-band"
      data-count={colors.length}
      style={colors.length === 2 ? dealBlend(colors[0], colors[1]) : undefined}
      aria-hidden="true"
    >
      {colors.map((color) => (
        <span key={color} data-property-color={color} />
      ))}
    </span>
  );
}

/** What a Deal card is, before its colours or effect. */
function dealKind(card: CardPresentation) {
  if (card.subtitle === 'MONEY') return 'money';
  return card.suit === 'property' ? 'property' : 'action';
}

function DealFace({ card }: { card: CardPresentation }) {
  const colors = card.colors?.length ? card.colors : card.suit === 'property' ? [card.color] : [];
  const property = card.suit === 'property';
  const wild = property && colors.length > 1;
  const money = dealKind(card) === 'money';
  const effect = card.effect || '';
  const rent = !property && effect.startsWith('rent');
  const Icon = effectIcons[effect as keyof typeof effectIcons] || HandCoins;
  const ladder = card.rentLadder || card.rent_ladder || [];
  const setSize = card.setSize || card.set_size;
  const noCashValue = card.value === '✧';
  const spectrum = colors.length === 10;
  const colorLabel = spectrum
    ? 'Any colour'
    : colors.map((color) => propertyNames[color] || color).join(' / ');
  return (
    <>
      {rent ? (
        <RentBand colors={colors} />
      ) : (
        <PropertyBands colors={colors} active={wild ? card.color : undefined} />
      )}
      <span
        className="deal-card-meta"
        data-property-color={property && !spectrum ? card.color : undefined}
        data-spectrum={property && spectrum ? 'true' : undefined}
      >
        <span>
          {money ? 'BANK' : property ? (wild ? 'WILD' : 'PROPERTY') : rent ? 'RENT' : 'ACTION'}
        </span>
        <span className="property-value" data-no-cash={noCashValue || undefined}>
          {noCashValue ? (
            <>
              <span className="deal-no-cash-glyph" aria-hidden="true">
                {card.value}{' '}
              </span>
              No cash value
            </>
          ) : (
            card.value
          )}
        </span>
      </span>
      <span className="deal-card-body">
        {money ? (
          <span className="money-art" aria-hidden="true">
            <svg viewBox="0 0 80 60">
              <ellipse cx="40" cy="30" rx="36" ry="26" />
              <ellipse cx="40" cy="30" rx="30" ry="22" />
              <path d="M4 17Q40 2 76 17M4 43Q40 58 76 43" />
            </svg>
            <strong>{card.value}</strong>
          </span>
        ) : (
          <>
            {!property ? (
              <span
                className="deal-action-art"
                data-effect={effect || 'legacy-action'}
                data-rent={rent ? (spectrum ? 'spectrum' : 'pair') : undefined}
                style={rent && colors.length === 2 ? dealBlend(colors[0], colors[1]) : undefined}
                aria-hidden="true"
              >
                <Icon />
                {effect === 'rent_double' || effect === 'double' ? <b>×2</b> : null}
              </span>
            ) : null}
            <span className="property-name">{card.label}</span>
            {colors.length > 0 ? (
              <span
                className="property-color-label"
                data-property-color={property && !wild ? card.color : undefined}
              >
                {colorLabel}
              </span>
            ) : null}
            {wild ? (
              <span className="property-active-label" data-property-color={card.color}>
                {propertyNames[card.color] || card.color} active
              </span>
            ) : null}
            {!property ? (
              <span className="deal-card-instruction">
                {dealInstructions[effect] || card.subtitle}
              </span>
            ) : null}
          </>
        )}
      </span>
      <span className="deal-card-foot" data-property-color={property ? card.color : undefined}>
        {property && ladder.length ? (
          <>
            <span className="deal-rent-label">RENT · {setSize} TO COMPLETE</span>
            <span className="deal-rent-ladder">
              {ladder.map((rent, index) => (
                <span key={index} data-full={index === ladder.length - 1 || undefined}>
                  <small>{index + 1}</small>
                  <b>{rent}M</b>
                </span>
              ))}
            </span>
          </>
        ) : (
          <span>{money ? 'Money' : 'Play it or bank it'}</span>
        )}
      </span>
    </>
  );
}

function propertyAccessibleName(card: CardPresentation) {
  const colors = card.colors || [];
  const value = card.value === '✧' ? 'not bankable' : `bank value ${card.value}`;
  const allowed = colors.length
    ? `, ${colors.length === 10 ? 'any colour: ' : ''}${colors.map((color) => propertyNames[color] || color).join(', ')}`
    : '';
  return `${card.label}, ${value}${allowed}${card.suit === 'property' && colors.length > 1 ? `; ${propertyNames[card.color] || card.color} active` : ''}`;
}

export const dealFace: CardFace = {
  Face: DealFace,
  attributes(card, { compact }) {
    const kind = dealKind(card);
    return {
      // Compact faces have no room for their instruction; a tooltip carries it.
      'data-tip': compact
        ? [card.label, dealInstructions[card.effect || '']].filter(Boolean).join(' · ')
        : undefined,
      'data-effect': card.effect,
      'data-denomination': kind === 'money' ? card.value : undefined,
      'data-card-kind': kind,
    };
  },
  accessibleName: propertyAccessibleName,
};
