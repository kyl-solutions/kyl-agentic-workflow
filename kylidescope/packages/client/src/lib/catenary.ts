/**
 * Generate a cubic Bezier SVG path for a cable with natural droop.
 * Droop increases proportionally to horizontal distance (like a real patch cable).
 */
export function cablePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  baseDropop: number = 40
): string {
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const distance = Math.sqrt(dx * dx + dy * dy);

  // Droop scales with distance — adjacent modules get minimal sag
  const droop = baseDropop + distance * 0.15;

  const cp1x = x1 + (x2 - x1) * 0.35;
  const cp1y = Math.max(y1, y2) + droop * 0.7;
  const cp2x = x1 + (x2 - x1) * 0.65;
  const cp2y = Math.max(y1, y2) + droop * 0.7;

  return `M ${x1} ${y1} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${x2} ${y2}`;
}
