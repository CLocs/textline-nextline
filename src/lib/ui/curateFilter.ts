/** A typed filter matches the line itself. Previous lines are never searched, shown or not. */
export function curateLineMatchesQuery(lineText: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return !needle || lineText.toLowerCase().includes(needle);
}
