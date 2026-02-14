/**
 * Returns a sort key for media query params to order from smallest to largest viewport.
 * Used by mergeMQ to sort: max-width first (ascending), then ranges, then min-width (ascending).
 */
export function getMediaQuerySortKey(params) {
  const normalized = params.trim().toLowerCase();
  const maxMatch = normalized.match(/max-width:\s*(\d+)/);
  const minMatch = normalized.match(/min-width:\s*(\d+)/);
  const hasAnd = normalized.includes(' and ');

  if (maxMatch && !minMatch) {
    return [0, parseInt(maxMatch[1], 10)];
  }
  if (minMatch && maxMatch && hasAnd) {
    return [0.5, parseInt(minMatch[1], 10), parseInt(maxMatch[1], 10)];
  }
  if (minMatch) {
    return [1, parseInt(minMatch[1], 10)];
  }
  return [2, 0];
}
