/** Deterministic, dependency-free token estimate for ranking and budgeting. */
export function estimateTokens(source) {
  const text = String(source ?? '');
  if (!text.trim()) return 0;
  const pieces = text.match(/[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g) ?? [];
  let total = 0;
  for (const piece of pieces) {
    if (/^[A-Za-z0-9_]+$/.test(piece)) {
      total += Math.max(1, Math.ceil(piece.length / 4));
    } else {
      total += 1;
    }
  }
  return total;
}

export function formatCompact(number) {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(number);
}
