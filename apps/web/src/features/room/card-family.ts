const cardFamilies: Record<string, 'property' | 'shedding' | 'grid' | 'standard'> = {
  property: 'property',
  shedding: 'shedding',
  grid: 'grid',
  casino: 'standard',
  rummy: 'standard',
  palace: 'standard',
  'cooperative-poker': 'standard',
};

/** The card face a game's public moves are drawn with, or null when it plays without cards. */
export const cardFamilyOf = (family: string) => cardFamilies[family] ?? null;
