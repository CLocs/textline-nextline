import { describe, expect, it } from "vitest";
import type { SearchIndex } from "../src/lib/content/globalSearch.js";
import { searchNoteLinks } from "../src/lib/watch/noteLinkSearch.js";
import {
  closeNoteDraft,
  encodeNoteLink,
  insertNoteLink,
  linkQueryAt,
  openNoteDraft,
  splitNoteLinks,
  type NoteLink,
} from "../src/lib/watch/noteLinks.js";

const barbie: NoteLink = { kind: "title", titleId: "barbie-2023", label: "Barbie (2023)" };
const hello: NoteLink = { kind: "line", titleId: "barbie-2023", lineIndex: 12, label: "Hello, Barbie." };
const none = new Map<string, NoteLink>();

describe("saved links", () => {
  it("round-trips a title and a line inside plain words", () => {
    const text = `See ${encodeNoteLink(barbie)} and ${encodeNoteLink(hello)}!`;
    expect(text).toBe("See [[Barbie (2023)|barbie-2023]] and ((Hello, Barbie.|barbie-2023:12))!");
    expect(splitNoteLinks(text)).toEqual(["See ", barbie, " and ", hello, "!"]);
  });

  it("leaves ordinary brackets alone", () => {
    for (const text of ["a [[b]] c", "((aside))", "((a|b))", "[x](y)", ""]) {
      expect(splitNoteLinks(text).join("")).toBe(text);
      expect(splitNoteLinks(text).every((part) => typeof part === "string")).toBe(true);
    }
  });

  it("survives labels and neighbours full of brackets", () => {
    for (const label of ["(SIGHS) No.", "No (SIGHS)", "a | b", "[SHOUTS] ((x)) y", "two\nrows"]) {
      const link = { ...hello, label };
      const parts = splitNoteLinks(`((oops (${encodeNoteLink(link)}) ]]`);
      expect(parts).toHaveLength(3);
      expect(parts[0]).toBe("((oops (");
      expect(parts[1]).toMatchObject({ titleId: "barbie-2023", lineIndex: 12 });
      expect(parts[2]).toBe(") ]]");
    }
  });
});

describe("editing", () => {
  it("hides targets while editing and saves the same text back", () => {
    const text = `${encodeNoteLink(hello)} vs (${encodeNoteLink({ ...hello, label: "(SIGHS) No." })})`;
    const first = openNoteDraft(text);
    expect(first.draft).toBe("((Hello, Barbie.)) vs ((((SIGHS) No.)))");
    expect(closeNoteDraft(first.draft, first.links)).toBe(text);
  });

  it("keeps two targets with the same words apart", () => {
    const text = encodeNoteLink(hello) + encodeNoteLink({ ...hello, lineIndex: 40 });
    const { draft, links } = openNoteDraft(text);
    expect(draft).toBe("((Hello, Barbie.))((Hello, Barbie. #2))");
    const saved = splitNoteLinks(closeNoteDraft(draft, links));
    expect(saved.map((part) => typeof part !== "string" && part.kind === "line" && part.lineIndex)).toEqual([12, 40]);
  });

  it("turns a link edited by hand into plain words", () => {
    const { links } = openNoteDraft(encodeNoteLink(barbie));
    expect(closeNoteDraft("[[Barbie]]", links)).toBe("[[Barbie]]");
  });

  it("finds the link being typed at the caret", () => {
    expect(linkQueryAt("like [[barb", 11, none)).toEqual({ kind: "title", start: 5, query: "barb" });
    expect(linkQueryAt("[[a]] ((hel", 11, none)).toEqual({ kind: "line", start: 6, query: "hel" });
    expect(linkQueryAt("[[a]] b", 7, none)).toBeNull();
    expect(linkQueryAt("[[a\nb", 5, none)).toBeNull();
    const { draft, links } = openNoteDraft(encodeNoteLink(barbie));
    expect(linkQueryAt(draft, 5, links)).toBeNull();
  });

  it("swaps the typed words, and any closing brackets, for the pick", () => {
    const next = insertNoteLink("like [[barb]] a lot", 11, 5, barbie, none);
    expect(next.draft).toBe("like [[Barbie (2023)]] a lot");
    expect(next.caret).toBe(22);
    expect(closeNoteDraft(next.draft, next.links)).toBe("like [[Barbie (2023)|barbie-2023]] a lot");
  });
});

describe("searchNoteLinks", () => {
  const index: SearchIndex = {
    titles: [
      { titleId: "a", label: "A Heat Wave", hay: "a heat wave" },
      { titleId: "h", label: "Heat (1995)", hay: "heat 1995" },
    ],
    lines: [
      { titleId: "a", label: "A Heat Wave", lineIndex: 1, text: "Hello there.", hay: "hello there" },
      { titleId: "h", label: "Heat (1995)", lineIndex: 7, text: "Oh, hello.", hay: "oh hello" },
    ],
  };
  const data = { index, starredKeys: new Set(["h:7"]), popularCounts: new Map([["a:1", 9]]) };

  it("puts titles that start with the words first", () => {
    expect(searchNoteLinks("title", "heat", data).map((hit) => hit.key)).toEqual(["h", "a"]);
  });

  it("puts starred lines first, and lists only those before you type", () => {
    expect(searchNoteLinks("line", "hello", data).map((hit) => hit.key)).toEqual(["h:7", "a:1"]);
    const starless = { ...data, starredKeys: new Set<string>() };
    expect(searchNoteLinks("line", "oh hello", starless).map((hit) => hit.key)).toEqual(["h:7"]);
    expect(searchNoteLinks("line", "", data).map((hit) => hit.key)).toEqual(["h:7"]);
  });
});
