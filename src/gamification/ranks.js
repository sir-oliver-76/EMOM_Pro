/**
 * Rank definitions, artwork URIs, and emblem SVG/HTML builders.
 */
import { esc } from '../core/utils.js';
import { rankNameLabel } from '../data/defaults.js';

export const RANKS = [
  { idx: 0, min: 1, max: 4, name: 'Einsteiger', color: '#60a5fa' },
  { idx: 1, min: 5, max: 9, name: 'Taktgeber', color: '#d97706' },
  { idx: 2, min: 10, max: 19, name: 'Maschine', color: '#94a3b8' },
  { idx: 3, min: 20, max: 34, name: 'Unaufhaltsam', color: '#a855f7' },
  { idx: 4, min: 35, max: 49, name: 'Eisenlunge', color: '#22d3ee' },
  { idx: 5, min: 50, max: Infinity, name: 'EMOM-Legende', color: '#f59e0b' }
];

export const RANK_BADGE_URIS = [
  '/assets/ranks/rank_0_einsteiger.webp?v=2',
  '/assets/ranks/rank_1_taktgeber.webp',
  '/assets/ranks/rank_2_maschine.webp',
  '/assets/ranks/rank_3_unaufhaltsam.webp',
  '/assets/ranks/rank_4_eisenlunge.webp',
  '/assets/ranks/rank_5_emom_legende.webp'
];

export function getRank(level) {
  return RANKS.find((r) => level >= r.min && level <= r.max) || RANKS[0];
}

export function getNextRank(level) {
  const cur = getRank(level);
  return RANKS[cur.idx + 1] || null;
}

export function buildRankFallbackSvg(rank, size, aura) {
  const s = Math.max(18, Math.round(Number(size) || 48));
  const col = (rank && rank.color) || '#94a3b8';
  const isBeginner = Boolean(rank && rank.idx === 0);
  const glyph = isBeginner
    ? `<text x="32" y="34" text-anchor="middle" dominant-baseline="central" font-family="Georgia,'Times New Roman',serif" font-size="26" font-weight="900" fill="${esc(col)}">I</text>`
    : `<path d="M22 28l10 10 10-10" stroke="${esc(col)}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg class="rank-emblem${aura}" width="${s}" height="${s}" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="32,2.5 57.5,17.2 57.5,46.8 32,61.5 6.5,46.8 6.5,17.2" fill="#0d1016" stroke="var(--accent,${esc(col)})" stroke-opacity=".58" stroke-width="1.4"/><polygon points="32,6 54.5,19 54.5,45 32,58 9.5,45 9.5,19" fill="#141821" stroke="${esc(col)}" stroke-width="2.2"/><polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill="#1d222d" stroke="rgba(255,255,255,0.16)" stroke-width="1.1"/>${glyph}</svg>`;
}

export function installRankImageFallback() {
  if (typeof window !== 'undefined' && !window.__emomRankImgFallback) {
    window.__emomRankImgFallback = function (img) {
      if (!img) return;
      const cur = img.getAttribute('src') || '';
      if (!img.dataset.retried && cur.startsWith('/')) {
        img.dataset.retried = '1';
        img.setAttribute('src', cur.slice(1));
        return;
      }
      img.onerror = null;
      const idx = Number(img.dataset.rankIdx) || 0;
      const sz = Number(img.dataset.rankSize) || 48;
      const r = RANKS[idx] || RANKS[0];
      const aura = img.classList.contains('rank-aura-legend') ? ' rank-aura-legend' : '';
      const wrap = document.createElement('span');
      wrap.innerHTML = buildRankFallbackSvg(r, sz, aura);
      const svg = wrap.firstElementChild;
      if (svg && img.parentNode) {
        const parent = img.parentNode;
        if (parent.classList && parent.classList.contains('rank-emblem-wrap') && parent.parentNode) {
          parent.parentNode.replaceChild(svg, parent);
        } else {
          parent.replaceChild(svg, img);
        }
      }
    };
  }
}

export function getRankBadgeSVG(rankOrIdx, size = 48, scope = 'em', allowAura = true) {
  const r = typeof rankOrIdx === 'number' ? (RANKS[rankOrIdx] || RANKS[0]) : (rankOrIdx || RANKS[0]);
  const idx = typeof r.idx === 'number' ? r.idx : RANKS.findIndex((x) => x.name === r.name);
  const safeIdx = idx >= 0 && idx < RANK_BADGE_URIS.length ? idx : 0;
  const aura = allowAura && safeIdx === 5 ? ' rank-aura-legend' : '';
  const s = Math.max(18, Math.round(Number(size) || 48));
  const sz = `width="${s}" height="${s}"`;
  return `<img class="rank-emblem${aura}" ${sz} src="${RANK_BADGE_URIS[safeIdx]}" data-rank-idx="${safeIdx}" data-rank-size="${s}" alt="${esc(rankNameLabel(r))}" draggable="false" loading="eager" decoding="sync" fetchpriority="high" referrerpolicy="no-referrer" onerror="window.__emomRankImgFallback&&window.__emomRankImgFallback(this)">`;
}

export function getRankEmblemSvg(rankOrIdx, size = 48, scope = 'em', allowAura = true) {
  return getRankBadgeSVG(rankOrIdx, size, scope, allowAura);
}

export function getRankBadgeUri(rankOrIdx) {
  const r = typeof rankOrIdx === 'number' ? (RANKS[rankOrIdx] || RANKS[0]) : (rankOrIdx || RANKS[0]);
  const idx = typeof r.idx === 'number' ? r.idx : RANKS.findIndex((x) => x.name === r.name);
  const safeIdx = idx >= 0 && idx < RANK_BADGE_URIS.length ? idx : 0;
  return RANK_BADGE_URIS[safeIdx];
}

export function getRankBadgeUris() {
  return RANK_BADGE_URIS.slice();
}
