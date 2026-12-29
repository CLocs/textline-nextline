import {
  popularKey,
  searchCatalog,
  tokenizeQuery,
  type SearchIndex,
  type SearchLineHit,
} from "../content/globalSearch.js";
import type { NoteLink } from "./noteLinks.js";

export type NoteLinkHit = {
  key: string;
  link: NoteLink;
  /** The title a line comes from. Null on a title hit. */
  from: string | null;
};

export type NoteLinkSearchData = {
  index: SearchIndex;
  starredKeys: ReadonlySet<string>;
  popularCounts: Map<string, number>;
};

const MAX_HITS = 8;

/**
 * Global search, cut down for the note picker.
 * Titles that start with the words come first. For lines, your stars come first, then
 * the words in the order typed. `((` with nothing after it lists only your stars.
 */
export function searchNoteLinks(
  kind: NoteLink["kind"],
  query: string,
  { index, starredKeys, popularCounts }: NoteLinkSearchData,
): NoteLinkHit[] {
  const words = tokenizeQuery(query).join(" ");
  if (kind === "title") {
    if (!words) return [];
    const starts = new Set(
      index.titles.filter((row) => row.hay.startsWith(words)).map((row) => row.titleId),
    );
    const { titles } = searchCatalog({
      query,
      mode: "popular",
      entries: [],
      index: { titles: index.titles, lines: [] },
      titleCap: Infinity,
    });
    return titles
      .sort((a, b) => Number(starts.has(b.titleId)) - Number(starts.has(a.titleId)))
      .slice(0, MAX_HITS)
      .map((hit) => ({
        key: hit.titleId,
        link: { kind: "title", titleId: hit.titleId, label: hit.label },
        from: null,
      }));
  }

  const phrase = new Set(
    words
      ? index.lines
          .filter((row) => row.hay.includes(words))
          .map((row) => popularKey(row.titleId, row.lineIndex))
      : [],
  );
  const { lines } = searchCatalog({
    query,
    mode: words ? "popular" : "mine",
    entries: [],
    index,
    starredKeys,
    popularCounts,
    lineCap: Infinity,
  });
  const rank = (hit: SearchLineHit) =>
    (hit.starred ? 2 : 0) + (phrase.has(popularKey(hit.titleId, hit.lineIndex)) ? 1 : 0);
  return lines
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, MAX_HITS)
    .map((hit) => ({
      key: popularKey(hit.titleId, hit.lineIndex),
      link: { kind: "line", titleId: hit.titleId, lineIndex: hit.lineIndex, label: hit.text },
      from: hit.label,
    }));
}
