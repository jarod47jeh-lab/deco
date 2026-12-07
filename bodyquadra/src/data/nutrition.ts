import type { Goal } from '../lib/store'

/** Protéines en g par kg de poids et par jour, selon l'objectif (repères généraux pour adultes actifs). */
export const PROTEIN: Record<Goal, [number, number]> = { muscle: [1.6, 2], tonus: [1.3, 1.6], cardio: [1.2, 1.5], forme: [1, 1.3] }

export const HABITS: [string, string][] = [
  ['prot', 'Des protéines à chaque repas'],
  ['leg', 'Des légumes à 2 repas'],
  ['fruit', '1 à 2 fruits'],
  ['sucre', 'Pas de boisson sucrée'],
  ['som', '7 h de sommeil ou plus'],
]

/** Portions courantes et protéines approximatives. */
export const FOODS: [string, string, number][] = [
  ['oeufs', '2 œufs', 12],
  ['poulet', '100 g de poulet ou dinde', 25],
  ['poisson', '100 g de poisson ou thon', 23],
  ['skyr', '150 g de skyr ou fromage blanc', 15],
  ['yaourt', '1 yaourt nature', 5],
  ['lentilles', '200 g de lentilles ou pois chiches cuits', 16],
  ['tofu', '100 g de tofu', 13],
  ['lait', '25 cl de lait ou boisson soja', 8],
  ['fromage', '30 g de fromage', 7],
  ['amandes', '30 g d\'amandes ou cacahuètes', 7],
  ['jambon', '2 tranches de jambon', 12],
  ['viande', '100 g de bœuf ou porc maigre', 24],
]

/** Assiette type : parts sur 4. */
export const PLATE: Record<Goal, { leg: number; prot: number; fec: number; note: string }> = {
  muscle: { leg: 1.5, prot: 1.25, fec: 1.25, note: 'Un peu plus de féculents les jours d\'entraînement.' },
  tonus: { leg: 2, prot: 1, fec: 1, note: 'La moitié de légumes, un quart de protéines, un quart de féculents.' },
  cardio: { leg: 1.5, prot: 1, fec: 1.5, note: 'Les féculents apportent l\'énergie pour l\'effort : ne les supprime pas.' },
  forme: { leg: 2, prot: 1, fec: 1, note: 'La moitié de légumes, un quart de protéines, un quart de féculents.' },
}

export const MEALS: Record<Goal, { n: string; d: string }[]> = {
  muscle: [
    { n: 'Petit-déjeuner', d: 'Flocons d\'avoine au lait, skyr, banane et une poignée d\'amandes.' },
    { n: 'Déjeuner', d: 'Riz, poulet, légumes poêlés, filet d\'huile d\'olive.' },
    { n: 'Après la séance', d: 'Fromage blanc et fruit, ou tartine de pain complet et 2 œufs.' },
    { n: 'Dîner', d: 'Pâtes complètes, thon, tomates et courgettes.' },
  ],
  tonus: [
    { n: 'Petit-déjeuner', d: 'Pain complet, 2 œufs, un fruit.' },
    { n: 'Déjeuner', d: 'Salade de lentilles, légumes croquants, feta.' },
    { n: 'Collation', d: 'Yaourt nature et quelques noix.' },
    { n: 'Dîner', d: 'Poisson, légumes au four, un peu de quinoa.' },
  ],
  cardio: [
    { n: 'Petit-déjeuner', d: 'Porridge, fruits rouges, lait ou boisson soja.' },
    { n: 'Déjeuner', d: 'Pâtes, sauce tomate, dinde, salade verte.' },
    { n: 'Avant l\'effort', d: 'Une banane ou une compote, 1 h avant.' },
    { n: 'Dîner', d: 'Riz, pois chiches, légumes, yaourt.' },
  ],
  forme: [
    { n: 'Petit-déjeuner', d: 'Pain complet, fromage blanc, un fruit.' },
    { n: 'Déjeuner', d: 'Légumes, une viande ou un poisson, pommes de terre.' },
    { n: 'Collation', d: 'Un fruit et une poignée d\'amandes.' },
    { n: 'Dîner', d: 'Soupe de légumes, omelette, pain complet.' },
  ],
}
