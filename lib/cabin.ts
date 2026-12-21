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

/** The API's note that the searched class was not available. */
export interface ClassChange {
  requested: string;
  /** Classes shown instead, highest first. */
  shown: string[];
  /** Flights of the trip without the requested class (0-based). */
  missingLegs: number[];
  /** true: the whole trip is shown in the other class, not just those flights. */
  wholeTrip: boolean;
}

const cabinPhrase = (code: string) => (code === 'F' ? 'First Class' : code === 'B' ? 'Business Class' : cabinName(code));

/** What the customer reads. `legLabels`: each flight, as "Kolkata → Delhi". */
export function classChangeText(change: ClassChange, legLabels: string[]): { title: string; message: string } {
  const wanted = cabinPhrase(change.requested);
  const shown = change.shown.map(cabinPhrase).join(' and ');
  if (change.missingLegs.length >= legLabels.length) {
    return {
      title: `No ${wanted} flights available`,
      message: `We couldn't find any ${wanted} flights for this search, so we're showing ${shown} flights instead.`,
    };
  }
  const where = change.missingLegs.map((i) => legLabels[i]).join(' and ');
  return {
    title: `${wanted} is not available on every flight`,
    message: change.wholeTrip
      ? `There are no ${wanted} flights for ${where}, so we're showing ${shown} flights for your whole trip.`
      : `There are no ${wanted} flights for ${where}, so we're showing ${shown} flights there. ${wanted} is still available on the rest of your trip.`,
  };
}
