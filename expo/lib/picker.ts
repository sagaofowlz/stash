// The location chooser is its own screen; this carries the choice back to the screen that opened it.
let pending: ((locationId: string | null) => void) | null = null;

export function awaitLocationChoice(onChoose: (locationId: string | null) => void) {
  pending = onChoose;
}

export function deliverLocationChoice(locationId: string | null) {
  const handler = pending;
  pending = null;
  handler?.(locationId);
}
