import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { getTitle, listCatalogEntries } from "../lib/content/browser";
import { buildSearchIndexAsync, popularKey } from "../lib/content/globalSearch";
import { catalogLabel } from "../lib/content/libraryGroups";
import { listStars, loadPopularStarsGlobal } from "../lib/stars/sync";
import {
  searchNoteLinks,
  type NoteLinkHit,
  type NoteLinkSearchData,
} from "../lib/watch/noteLinkSearch";
import {
  insertNoteLink,
  linkQueryAt,
  splitNoteLinks,
  type DraftLinks,
  type LinkQuery,
  type NoteLink,
} from "../lib/watch/noteLinks";

const DEBOUNCE_MS = 150;

let popularCounts: Promise<Map<string, number>> | null = null;

async function loadSearchData(): Promise<NoteLinkSearchData> {
  popularCounts ??= loadPopularStarsGlobal(100).catch(() => new Map<string, number>());
  const [index, popular] = await Promise.all([buildSearchIndexAsync(), popularCounts]);
  const starredKeys = new Set(listStars().map((star) => popularKey(star.titleId, star.lineIndex)));
  return { index, popularCounts: popular, starredKeys };
}

type Found = { kind: NoteLink["kind"]; query: string; hits: NoteLinkHit[] };

/** Hits for the link being typed. Null until they match what is typed now. */
function useNoteLinkHits(typing: LinkQuery | null): NoteLinkHit[] | null {
  const kind = typing?.kind;
  const query = typing?.query ?? "";
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    if (!kind) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void loadSearchData().then((data) => {
        if (!cancelled) setFound({ kind, query, hits: searchNoteLinks(kind, query, data) });
      });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [kind, query]);

  return found && found.kind === kind && found.query === query ? found.hits : null;
}

/** The note's text box. `[[` opens a title search under it, and `((` a line search. */
export function NoteLinkTextarea({
  areaRef,
  draft,
  links,
  onChange,
  onKeyDown,
}: {
  areaRef: RefObject<HTMLTextAreaElement | null>;
  draft: string;
  links: DraftLinks;
  onChange: (draft: string, links: DraftLinks) => void;
  /** Keys the picker did not use. */
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const listId = useId();
  const pickerRef = useRef<HTMLDivElement>(null);
  const nextCaretRef = useRef<number | null>(null);
  const [caret, setCaret] = useState<number | null>(null);
  /** Escape closed the picker for the brackets at this position. */
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [active, setActive] = useState(0);

  const query = caret === null ? null : linkQueryAt(draft, caret, links);
  const typing = query && query.start !== dismissedAt ? query : null;
  const hits = useNoteLinkHits(typing);
  const open = typing !== null;

  useEffect(() => setActive(0), [typing?.kind, typing?.query]);

  useEffect(() => {
    if (query === null) setDismissedAt(null);
  }, [query === null]);

  useLayoutEffect(() => {
    const next = nextCaretRef.current;
    if (next === null) return;
    nextCaretRef.current = null;
    areaRef.current?.focus({ preventScroll: true });
    areaRef.current?.setSelectionRange(next, next);
  }, [areaRef, draft]);

  // The row grows to fit the picker, which can push it under the bottom of the list.
  useEffect(() => {
    if (open) pickerRef.current?.scrollIntoView({ block: "nearest" });
  }, [open, hits]);

  useEffect(() => {
    pickerRef.current?.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function pick(hit: NoteLinkHit) {
    if (!typing || caret === null) return;
    const next = insertNoteLink(draft, caret, typing.start, hit.link, links);
    nextCaretRef.current = next.caret;
    setCaret(next.caret);
    onChange(next.draft, next.links);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    if (!typing || !plain || event.nativeEvent.isComposing) {
      onKeyDown(event);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setDismissedAt(typing.start);
      return;
    }
    const isPick = event.key === "Enter" || event.key === "Tab";
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    // Still searching: wait, rather than pick a stale row or break the line.
    if (hits === null && isPick) {
      event.preventDefault();
      return;
    }
    if (!hits || hits.length === 0 || (!isPick && step === 0)) {
      onKeyDown(event);
      return;
    }
    event.preventDefault();
    if (step !== 0) {
      setActive((current) => (current + step + hits.length) % hits.length);
      return;
    }
    const hit = hits[active];
    if (hit) pick(hit);
  }

  const hasHits = hits !== null && hits.length > 0;
  return (
    <>
      <label>
        <span className="sr-only">Note on this line</span>
        <textarea
          ref={areaRef}
          rows={2}
          value={draft}
          data-curate-note="true"
          aria-autocomplete="list"
          aria-controls={hasHits ? listId : undefined}
          aria-activedescendant={hasHits ? `${listId}-${active}` : undefined}
          onChange={(event) => {
            setCaret(event.target.selectionStart);
            onChange(event.target.value, links);
          }}
          onSelect={(event) => {
            const { selectionStart, selectionEnd } = event.currentTarget;
            setCaret(selectionStart === selectionEnd ? selectionStart : null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="What the room said. [[ links a title, (( links a line."
          autoFocus
        />
      </label>
      {typing ? (
        <div className="note-link-picker" ref={pickerRef}>
          {hasHits ? (
            <ul id={listId} role="listbox" aria-label={typing.kind === "title" ? "Titles" : "Lines"}>
              {hits.map((hit, position) => (
                <li
                  key={hit.key}
                  id={`${listId}-${position}`}
                  role="option"
                  aria-selected={position === active}
                  className={position === active ? "is-active" : undefined}
                  // Keep focus, and the caret, in the note.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(hit)}
                >
                  <span>{hit.link.label}</span>
                  {hit.from ? <span className="note-link-from">{hit.from}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted" role="status">
              {hits === null
                ? "Searching…"
                : typing.query.trim()
                  ? "No matches."
                  : typing.kind === "title"
                    ? "Type a title."
                    : "Type words from a line."}
            </p>
          )}
        </div>
      ) : null}
    </>
  );
}

/** A saved note, with its links ready to press. */
export function NoteText({ text, onOpenLink }: { text: string; onOpenLink: (link: NoteLink) => void }) {
  return (
    <p className="curate-note-text">
      {splitNoteLinks(text).map((part, position) =>
        typeof part === "string" ? (
          part
        ) : (
          <NoteLinkButton key={position} link={part} onOpen={() => onOpenLink(part)} />
        ),
      )}
    </p>
  );
}

function NoteLinkButton({ link, onOpen }: { link: NoteLink; onOpen: () => void }) {
  const words = link.kind === "line" ? `“${link.label}”` : link.label;
  // A title can leave the catalog. The words stay readable.
  if (!getTitle(link.titleId)) return <span>{words}</span>;
  const entry =
    link.kind === "line"
      ? listCatalogEntries(true).find((item) => item.id === link.titleId)
      : undefined;
  return (
    <button type="button" className="note-link" onClick={onOpen}>
      {words}
      {entry ? <span className="note-link-from"> {catalogLabel(entry)}</span> : null}
    </button>
  );
}
