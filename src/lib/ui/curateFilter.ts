/** A typed filter matches the cue. Sync ignores the lead-in lines above it. */
export function curateLineMatchesQuery(
  lineText: string,
  leadInTexts: readonly string[],
  query: string,
  syncing: boolean,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (lineText.toLowerCase().includes(needle)) return true;
  if (syncing) return false;
  return leadInTexts.some((text) => text.toLowerCase().includes(needle));
}
