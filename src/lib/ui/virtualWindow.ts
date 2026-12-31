/** Pixel gap between curate rows. The list is absolutely positioned, so this is the only gap. */
export const VIRTUAL_LIST_GAP = 4;
/** Room left under a row that is scrolled up into view from below. */
export const REVEAL_BOTTOM_PAD = 8;

/** Scroll offset that puts a row's bottom on the viewport bottom. */
export function revealBelowScrollTop(lineTop: number, lineHeight: number, viewportHeight: number): number {
  if (viewportHeight <= 0) return Math.max(0, lineTop);
  return Math.max(0, lineTop + lineHeight - viewportHeight + REVEAL_BOTTOM_PAD);
}

/**
 * Scroll offset that centers the live row, so the lines behind and ahead both show. It stays
 * within what the list can scroll to, because a target out of reach would read as a manual scroll.
 */
export function followScrollTop(
  lineTop: number,
  lineHeight: number,
  viewportHeight: number,
  contentHeight: number,
): number {
  const space = Math.max(0, viewportHeight - lineHeight);
  const furthest = Math.max(0, contentHeight - viewportHeight);
  return Math.min(furthest, Math.max(0, lineTop - space / 2));
}

export function offsetsForSizes(sizes: number[], gap: number): number[] {
  const offsets = new Array(sizes.length + 1);
  offsets[0] = 0;
  for (let i = 0; i < sizes.length; i++) {
    offsets[i + 1] = offsets[i] + sizes[i] + gap;
  }
  return offsets;
}

function firstIndexWhere(offsets: number[], compare: (value: number) => boolean): number {
  let lo = 0;
  let hi = offsets.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (compare(offsets[mid])) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * Inclusive start / exclusive end of items that intersect the viewport,
 * expanded by `overscan` rows and clamped to the list.
 */
export function visibleWindow(
  offsets: number[],
  scrollTop: number,
  viewportHeight: number,
  overscan: number,
): { start: number; end: number } {
  const count = Math.max(0, offsets.length - 1);
  if (count === 0) return { start: 0, end: 0 };

  const firstGreaterThanScroll = firstIndexWhere(offsets, (value) => value > scrollTop);
  let start = firstGreaterThanScroll - 1;
  if (start < 0) start = 0;
  if (start >= count) start = count - 1;

  const bottom = scrollTop + Math.max(0, viewportHeight);
  let end = firstIndexWhere(offsets, (value) => value >= bottom);
  if (end < start) end = start;
  if (end > count) end = count;

  start = Math.max(0, start - overscan);
  end = Math.min(count, end + overscan);
  return { start, end };
}
