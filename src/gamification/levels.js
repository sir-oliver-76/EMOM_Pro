/**
 * XP level progression math.
 */

export function xpForNextLevel(level) {
  return Math.round(150 * Math.pow(level, 1.35));
}

export function calcLevelInfo(totalXp, getRankFn) {
  let level = 1;
  let rem = Math.max(0, Math.floor(Number(totalXp) || 0));
  while (rem >= xpForNextLevel(level)) {
    rem -= xpForNextLevel(level);
    level++;
  }
  const nextXp = xpForNextLevel(level);
  const pct = Math.min(100, Math.max(0, Math.round((rem / nextXp) * 100)));
  const rank = typeof getRankFn === 'function' ? getRankFn(level) : null;
  return { level, currentXp: rem, nextXp, pct, rank };
}
