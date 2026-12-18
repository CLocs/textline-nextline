/** A typed filter matches the cue. Hidden previous lines are not part of the filter. */
export function curateLineMatchesQuery(
  lineText: string,
  leadInTexts: readonly string[],
  query: string,
  ignoreLeadIn: boolean,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (lineText.toLowerCase().includes(needle)) return true;
  if (ignoreLeadIn) return false;
  return leadInTexts.some((text) => text.toLowerCase().includes(needle));
}
