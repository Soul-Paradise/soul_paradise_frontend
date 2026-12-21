/** Benzy's class codes, as customers read them. */
const CABIN_NAMES: Record<string, string> = {
  E: 'Economy',
  PE: 'Premium Economy',
  B: 'Business',
  F: 'First Class',
};

/** "PE" -> "Premium Economy"; empty when the class is missing or unknown. */
export function cabinName(code?: string | null): string {
  return CABIN_NAMES[(code || '').trim().toUpperCase()] ?? '';
}
