import { describe, expect, it } from "vitest";
import type { CatalogEntry, Title } from "../src/types/content.js";
import {
  buildSearchIndex,
  popularKey,
  searchCatalog,
  tokenizeQuery,
} from "../src/lib/content/globalSearch.js";

function entry(partial: Partial<CatalogEntry> & Pick<CatalogEntry, "id" | "title">): CatalogEntry {
  return {
    lineCount: 3,
    sourceFilename: `${partial.id}.srt`,
    importedAt: "2024-01-01",
    ...partial,
  };
}

function title(id: string, name: string, texts: string[]): Title {
  return {
    id,
    title: name,
    sourceFilename: `${id}.srt`,
    importedAt: "2024-01-01",
    lineCount: texts.length,
    lines: texts.map((text, index) => ({
      index,
      text,
      kind: "dialogue" as const,
      startMs: index * 1000,
      endMs: index * 1000 + 900,
    })),
  };
}

const entries: CatalogEntry[] = [
  entry({ id: "oceans", title: "Ocean's Thirteen (2007)", meta: { year: 2007 } }),
  entry({
    id: "homer",
    title: "The Simpsons - 4x03 - Homer the Heretic.en",
    meta: { show: "The Simpsons", season: 4, episode: 3 },
  }),
];

const titles: Record<string, Title> = {
  oceans: title("oceans", "Ocean's Thirteen (2007)", [
    "Let 'em watch.",
    "We should go.",
    "Something else entirely.",
  ]),
  homer: title("homer", "The Simpsons - 4x03 - Homer the Heretic.en", [
    "I'm not going.",
    "Church is boring.",
    "Let 'em watch the game.",
  ]),
};

function resolveTitle(id: string) {
  return titles[id];
}

describe("tokenizeQuery", () => {
  it("normalizes punctuation and case", () => {
    expect(tokenizeQuery("  Let 'em  WATCH! ")).toEqual(["let", "'em", "watch"]);
  });
});

describe("searchCatalog", () => {
  it("matches titles and lines", () => {
    const result = searchCatalog({
      query: "ocean",
      mode: "popular",
      entries,
      resolveTitle,
    });
    expect(result.titles.map((hit) => hit.titleId)).toEqual(["oceans"]);
    expect(result.lines).toEqual([]);
  });

  it("finds lines across titles and ranks by popular counts", () => {
    const popularCounts = new Map<string, number>([
      [popularKey("homer", 2), 5],
      [popularKey("oceans", 0), 2],
    ]);
    const result = searchCatalog({
      query: "let em watch",
      mode: "popular",
      entries,
      resolveTitle,
      popularCounts,
    });
    expect(result.lines.map((hit) => `${hit.titleId}:${hit.lineIndex}`)).toEqual([
      "homer:2",
      "oceans:0",
    ]);
  });

  describe("query words split between the title and the line", () => {
    const lineKeys = (query: string, extra: Partial<Parameters<typeof searchCatalog>[0]> = {}) => {
      const options = { query, mode: "popular" as const, entries, resolveTitle, ...extra };
      const live = searchCatalog(options);
      const indexed = searchCatalog({ ...options, index: buildSearchIndex(entries, resolveTitle) });
      expect(indexed).toEqual(live);
      return live.lines.map((hit) => `${hit.titleId}:${hit.lineIndex}`);
    };

    it("finds a line by a word from it plus a word from its title", () => {
      expect(lineKeys("watch ocean")).toEqual(["oceans:0"]);
      expect(lineKeys("simpsons watch")).toEqual(["homer:2"]);
    });

    it("accepts the title with or without its apostrophe, and numbers as digits", () => {
      expect(lineKeys("watch oceans 13")).toEqual(["oceans:0"]);
      expect(lineKeys("watch ocean's thirteen")).toEqual(["oceans:0"]);
    });

    it("does not list a title's lines when the query is only the title", () => {
      expect(lineKeys("oceans 13")).toEqual([]);
    });

    it("does not treat a common word as naming a title", () => {
      expect(lineKeys("the boring")).toEqual([]);
    });

    it("puts lines holding every word ahead of split matches", () => {
      const popularCounts = new Map([[popularKey("homer", 0), 9]]);
      const withHomer: Record<string, Title> = {
        ...titles,
        oceans: title("oceans", "Ocean's Thirteen (2007)", ["Homer is not going."]),
      };
      expect(
        searchCatalog({
          query: "homer going",
          mode: "popular",
          entries,
          resolveTitle: (id) => withHomer[id],
          popularCounts,
        }).lines.map((hit) => `${hit.titleId}:${hit.lineIndex}`),
      ).toEqual(["oceans:0", "homer:0"]);
    });

    it("still limits mine mode to starred lines", () => {
      expect(lineKeys("watch ocean", { mode: "mine", isStarred: () => false })).toEqual([]);
    });
  });

  it("filters to starred lines in mine mode", () => {
    const result = searchCatalog({
      query: "watch",
      mode: "mine",
      entries,
      resolveTitle,
      isStarred: (titleId, lineIndex) => titleId === "oceans" && lineIndex === 0,
    });
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({ titleId: "oceans", lineIndex: 0, starred: true });
  });

  it("browses popular lines when the query is empty", () => {
    const popularCounts = new Map<string, number>([[popularKey("oceans", 0), 9]]);
    const result = searchCatalog({
      query: "",
      mode: "popular",
      entries,
      resolveTitle,
      popularCounts,
    });
    expect(result.titles).toEqual([]);
    expect(result.lines).toEqual([
      expect.objectContaining({
        titleId: "oceans",
        lineIndex: 0,
        text: "Let 'em watch.",
        popularCount: 9,
      }),
    ]);
  });

  it("does not full-scan the catalog when popular data is missing", () => {
    const result = searchCatalog({
      query: "",
      mode: "popular",
      entries,
      resolveTitle,
    });
    expect(result).toEqual({ titles: [], lines: [] });
  });

  it("searches a prebuilt index without live title walks", () => {
    const index = {
      titles: [
        { titleId: "oceans", label: "Ocean's Thirteen (2007)", hay: "ocean's thirteen 2007" },
        {
          titleId: "homer",
          label: "The Simpsons · 4x03 Homer the Heretic",
          hay: "the simpsons 4x03 homer the heretic",
        },
      ],
      lines: [
        {
          titleId: "oceans",
          label: "Ocean's Thirteen (2007)",
          lineIndex: 0,
          text: "Let 'em watch.",
          hay: "let 'em watch",
        },
        {
          titleId: "homer",
          label: "The Simpsons · 4x03 Homer the Heretic",
          lineIndex: 2,
          text: "Let 'em watch the game.",
          hay: "let 'em watch the game",
        },
      ],
    };
    const result = searchCatalog({
      query: "watch",
      mode: "popular",
      entries,
      index,
      popularCounts: new Map([[popularKey("homer", 2), 4]]),
    });
    expect(result.lines[0]).toMatchObject({ titleId: "homer", lineIndex: 2 });
  });
});
