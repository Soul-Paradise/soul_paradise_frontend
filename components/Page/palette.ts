/**
 * Accents for icon tiles, cards and badges: solid and matte, never gradients
 * (client request, checked by lib/matte.test.mjs). The shades themselves are
 * muted in app/matte-palette.css. Literal class names so Tailwind keeps them.
 */
export const SOLIDS = {
  blue: 'bg-blue-600',
  green: 'bg-emerald-600',
  orange: 'bg-orange-600',
  purple: 'bg-purple-600',
  teal: 'bg-teal-600',
  pink: 'bg-pink-600',
  slate: 'bg-slate-700',
} as const;

/** Text colour of each accent. */
export const TEXT_SOLIDS = {
  blue: 'text-blue-600',
  green: 'text-emerald-600',
  orange: 'text-orange-600',
  purple: 'text-purple-600',
  teal: 'text-teal-600',
  pink: 'text-pink-600',
  slate: 'text-slate-700',
} as const;

export type Accent = keyof typeof SOLIDS;

/** Cycle through accents for lists, so neighbours never share a colour. */
export const ACCENT_CYCLE: Accent[] = ['blue', 'green', 'orange', 'purple', 'teal', 'pink'];
