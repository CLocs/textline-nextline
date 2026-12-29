/**
 * Links typed in a line note. `[[` finds a title and `((` finds a line.
 *
 * Saved form, inside the note's plain text:
 *   [[Barbie (2023)|barbie-2023]]
 *   ((Hello, Barbie.|barbie-2023:12))
 * The words are a copy from when the link was made, so a note still reads if its target goes away.
 * While editing, the target is hidden: `[[Barbie (2023)]]` and `((Hello, Barbie.))`.
 */
export type NoteLink =
  | { kind: "title"; titleId: string; label: string }
  | { kind: "line"; titleId: string; lineIndex: number; label: string };

/** What the editor shows for each link, and where it points. */
export type DraftLinks = ReadonlyMap<string, NoteLink>;

export type LinkQuery = {
  kind: NoteLink["kind"];
  /** Where the `[[` or `((` starts. */
  start: number;
  query: string;
};

const MAX_QUERY_CHARS = 80;
const BRACKETS = { title: ["[[", "]]"], line: ["((", "))"] } as const;

// The label never holds an opener, so stray brackets typed earlier are not swallowed.
const SAVED_LINK =
  /\[\[(?!\[)((?:(?!\[\[)[^|\n])+)\|([^|\s[\]()]+)\]\]|\(\((?!\()((?:(?!\(\()[^|\n])+)\|([^|\s[\]():]+):(\d+)\)\)/g;

/** Words that cannot be mistaken for the link's own punctuation. */
function cleanLabel(label: string): string {
  return label
    .replace(/\|/g, "/")
    .replace(/([[\]()])\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function encodeNoteLink(link: NoteLink): string {
  const [open, close] = BRACKETS[link.kind];
  const label = cleanLabel(link.label);
  // "(SIGHS) No" would otherwise open with three brackets.
  const gap = label.startsWith(open[0]!) ? " " : "";
  const target = link.kind === "title" ? link.titleId : `${link.titleId}:${link.lineIndex}`;
  return `${open}${gap}${label}|${target}${close}`;
}

/** A saved note as plain words and links, in order. */
export function splitNoteLinks(text: string): Array<string | NoteLink> {
  const parts: Array<string | NoteLink> = [];
  let end = 0;
  for (const match of text.matchAll(SAVED_LINK)) {
    if (match.index > end) parts.push(text.slice(end, match.index));
    end = match.index + match[0].length;
    const [, titleLabel, titleId, lineLabel, lineTitleId, lineIndex] = match;
    parts.push(
      titleId
        ? { kind: "title", titleId, label: titleLabel!.trim() }
        : {
            kind: "line",
            titleId: lineTitleId!,
            lineIndex: Number(lineIndex),
            label: lineLabel!.trim(),
          },
    );
  }
  if (end < text.length) parts.push(text.slice(end));
  return parts;
}

function sameTarget(a: NoteLink, b: NoteLink): boolean {
  if (a.titleId !== b.titleId) return false;
  if (a.kind === "title" || b.kind === "title") return a.kind === b.kind;
  return a.lineIndex === b.lineIndex;
}

/** The editor's text for a link. Two targets with the same words get a number. */
function draftToken(link: NoteLink, links: DraftLinks): string {
  const [open, close] = BRACKETS[link.kind];
  const label = cleanLabel(link.label);
  for (let n = 1; ; n += 1) {
    const token = `${open}${label}${n > 1 ? ` #${n}` : ""}${close}`;
    const taken = links.get(token);
    if (!taken || sameTarget(taken, link)) return token;
  }
}

export function openNoteDraft(text: string): { draft: string; links: DraftLinks } {
  const links = new Map<string, NoteLink>();
  let draft = "";
  for (const part of splitNoteLinks(text)) {
    if (typeof part === "string") {
      draft += part;
      continue;
    }
    const token = draftToken(part, links);
    links.set(token, part);
    draft += token;
  }
  return { draft, links };
}

function findDraftLinks(
  draft: string,
  links: DraftLinks,
): Array<{ start: number; token: string; link: NoteLink }> {
  if (links.size === 0) return [];
  const tokens = [...links.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    tokens.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
    "g",
  );
  return [...draft.matchAll(pattern)].map((match) => ({
    start: match.index,
    token: match[0],
    link: links.get(match[0])!,
  }));
}

/** The words to save. A link whose words were edited by hand becomes plain words. */
export function closeNoteDraft(draft: string, links: DraftLinks): string {
  let text = "";
  let end = 0;
  for (const { start, token, link } of findDraftLinks(draft, links)) {
    text += draft.slice(end, start) + encodeNoteLink(link);
    end = start + token.length;
  }
  return text + draft.slice(end);
}

/** The link being typed at the caret, or null. */
export function linkQueryAt(draft: string, caret: number, links: DraftLinks): LinkQuery | null {
  const before = draft.slice(0, caret);
  const title = before.lastIndexOf(BRACKETS.title[0]);
  const line = before.lastIndexOf(BRACKETS.line[0]);
  const start = Math.max(title, line);
  if (start < 0) return null;
  const kind = title > line ? "title" : "line";
  const query = before.slice(start + 2);
  if (query.length > MAX_QUERY_CHARS || query.includes("\n")) return null;
  if (query.includes(BRACKETS[kind][1])) return null;
  const insideLink = findDraftLinks(draft, links).some(
    (found) => found.start <= start && start < found.start + found.token.length,
  );
  return insideLink ? null : { kind, start, query };
}

/** Swap the typed `[[words` for the picked link. */
export function insertNoteLink(
  draft: string,
  caret: number,
  start: number,
  link: NoteLink,
  links: DraftLinks,
): { draft: string; caret: number; links: DraftLinks } {
  const token = draftToken(link, links);
  const close = BRACKETS[link.kind][1];
  let after = draft.slice(caret);
  if (after.startsWith(close)) after = after.slice(close.length);
  return {
    draft: draft.slice(0, start) + token + after,
    caret: start + token.length,
    links: new Map(links).set(token, link),
  };
}
