import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  extractHighlights,
  matchDocsToCatalog,
  matchDocsToQueue,
  parseReadwiseArticles,
  parseReadwiseMarkdown,
  scanReadwiseVault,
  titleFromSourceUrl,
} from "../src/lib/content/readwise.js";
import { matchHighlightsToTitles } from "../src/lib/content/starSeed.js";
import { parseEpisodeHint, parseTitleYear, pickBestTitleMatch, titlesLikelyMatch } from "../src/lib/content/titleMatch.js";
import type { QueueFilm } from "../src/types/contentQueue.js";
import type { Title } from "../src/types/content.js";

const vaultDir = join(import.meta.dirname, "fixtures", "readwise");

describe("parseTitleYear", () => {
  it("reads a parenthetical year and strips transcript suffixes", () => {
    expect(parseTitleYear("The Great Escape (1963) - Full Transcript")).toEqual({
      title: "The Great Escape",
      year: 1963,
    });
  });

  it("reads a year glued to a release-group filename", () => {
    expect(parseTitleYear("Friday1995DirectorsCut720pBluRayx264")).toEqual({
      title: "Friday",
      year: 1995,
    });
  });
});

describe("parseReadwiseMarkdown", () => {
  it("extracts highlights and notes from a Readwise export note", () => {
    const text = readFileSync(
      join(vaultDir, "Articles", "The Great Escape (1963) - Full Transcript.md"),
      "utf8",
    );
    const doc = parseReadwiseMarkdown(text, "escape.md");
    expect(doc?.title).toBe("The Great Escape");
    expect(doc?.year).toBe(1963);
    expect(doc?.highlights).toHaveLength(2);
    expect(doc?.highlights[0]?.text).toContain("Cooler.");
    expect(doc?.highlights[0]?.note).toBe("Pleasure.");
    expect(doc?.highlights[1]?.text).toContain("madness in their method");
  });
});

describe("extractHighlights", () => {
  it("ignores notes without a Highlights section", () => {
    expect(extractHighlights("# Essay\n\nNo quotes here.\n")).toEqual([]);
  });
});

describe("matchDocsToQueue", () => {
  it("attaches Readwise docs to the Letterboxd film when title+year match", () => {
    const docs = scanReadwiseVault(vaultDir);
    const films: QueueFilm[] = [
      {
        title: "The Great Escape",
        year: 1963,
        letterboxdUri: "https://boxd.it/escape",
        liked: true,
        rating: 5,
        priority: 1,
        playCount: 2,
        highlightCount: 0,
        tmdbId: null,
        srt: "missing",
        converted: false,
        imported: false,
      },
    ];
    const matches = matchDocsToQueue(docs, films);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.highlights).toHaveLength(2);
  });

  it("uses a source URL when the Readwise title is a generic Movie Scripts dump", () => {
    const docs = parseReadwiseArticles(
      readFileSync(join(vaultDir, "Articles", "Movie Scripts.md"), "utf8"),
      "scripts.md",
    );
    expect(docs).toHaveLength(2);
    expect(docs[0]?.titleHints[0]).toEqual({ title: "payback", year: null });

    const films: QueueFilm[] = [
      {
        title: "Payback",
        year: 1999,
        letterboxdUri: "https://boxd.it/payback",
        liked: true,
        rating: 5,
        priority: 1,
        playCount: 3,
        highlightCount: 0,
        tmdbId: null,
        srt: "manual",
        converted: true,
        imported: true,
      },
      {
        title: "The Great Escape",
        year: 1963,
        letterboxdUri: "https://boxd.it/escape",
        liked: true,
        rating: 5,
        priority: 1,
        playCount: 0,
        highlightCount: 0,
        tmdbId: null,
        srt: "missing",
        converted: false,
        imported: false,
      },
    ];
    const matches = matchDocsToQueue(docs, films);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.title).toBe("Payback");
    expect(matches[0]?.highlights.some((h) => h.text.includes("I cured you"))).toBe(true);
    expect(matches[0]?.highlights.some((h) => h.text.includes("Ethyl"))).toBe(false);
  });

  it("picks Empire when Star Wars is also on the queue", () => {
    const films: QueueFilm[] = [
      {
        title: "Star Wars",
        year: 1977,
        letterboxdUri: "https://boxd.it/sw",
        liked: true,
        rating: 5,
        priority: 1,
        playCount: 2,
        highlightCount: 0,
        tmdbId: null,
        srt: "manual",
        converted: true,
        imported: true,
      },
      {
        title: "The Empire Strikes Back",
        year: 1980,
        letterboxdUri: "https://boxd.it/esb",
        liked: true,
        rating: 5,
        priority: 1,
        playCount: 2,
        highlightCount: 0,
        tmdbId: null,
        srt: "manual",
        converted: true,
        imported: true,
      },
    ];
    const docs = parseReadwiseArticles(
      `# Star Wars The Empire Strikes Back\n\n## Highlights\n- The Force is with you, young Skywalker. ([View Highlight](https://example.com/a))\n`,
      "empire.md",
    );
    const matches = matchDocsToQueue(docs, films);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.title).toBe("The Empire Strikes Back");
  });
});

describe("matchDocsToCatalog", () => {
  const college: Title = {
    id: "the-simpsons---5x03---homer-goes-to-college",
    title: "The Simpsons - 5x03 - Homer Goes to College",
    sourceFilename: "college.sub",
    importedAt: "2026-01-01T00:00:00.000Z",
    lineCount: 2,
    lines: [
      { index: 0, text: "I am so smart.", kind: "dialogue", startMs: 0, endMs: 1 },
      { index: 1, text: "S-M-R-T.", kind: "dialogue", startMs: 2, endMs: 3 },
    ],
    meta: { show: "The Simpsons", season: 5, episode: 3 },
  };
  const pringfield: Title = {
    id: "the-simpsons---5x10---pringfield",
    title: "The Simpsons - 5x10 - $pringfield",
    sourceFilename: "pringfield.sub",
    importedAt: "2026-01-01T00:00:00.000Z",
    lineCount: 2,
    lines: [
      { index: 0, text: "Welcome to the casino.", kind: "dialogue", startMs: 0, endMs: 1 },
      { index: 1, text: "Blackjack.", kind: "dialogue", startMs: 2, endMs: 3 },
    ],
    meta: { show: "The Simpsons", season: 5, episode: 10 },
  };

  it("matches an episode-name-only Readwise note", () => {
    const docs = parseReadwiseArticles(
      `# Homer Goes to College\n\n## Highlights\n- I am so smart. ([View Highlight](https://example.com/a))\n`,
      "college.md",
    );
    const matches = matchDocsToCatalog(docs, [college, pringfield]);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.title).toBe("The Simpsons - 5x03 - Homer Goes to College");
  });

  it("matches Season N, Episode M transcript notes", () => {
    const docs = parseReadwiseArticles(
      `# The Simpsons (1989–…): Season 5, Episode 10 - $Pringfield (Or, How I Learned to Stop Worrying and Love Legalized Gambling) - Full Transcript\n\n## Highlights\n- Welcome to the casino. ([View Highlight](https://example.com/b))\n`,
      "pringfield.md",
    );
    const matches = matchDocsToCatalog(docs, [college, pringfield]);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.title).toBe("The Simpsons - 5x10 - $pringfield");
  });

  it("uses Summary Part One vs Part Two to split a two-parter", () => {
    const partOne: Title = {
      id: "the-simpsons---6x25---who-shot-mr-burns",
      title: "The Simpsons - 6x25 - Who Shot Mr Burns (Part One)",
      sourceFilename: "burns-1.srt",
      importedAt: "2026-01-01T00:00:00.000Z",
      lineCount: 2,
      lines: [
        { index: 0, text: "Priority? Precisely.", kind: "dialogue", startMs: 0, endMs: 1 },
        { index: 1, text: "Here's your package, Mr. Burns.", kind: "dialogue", startMs: 2, endMs: 3 },
      ],
      meta: { show: "The Simpsons", season: 6, episode: 25 },
    };
    const partTwo: Title = {
      id: "the-simpsons---7x01---who-shot-mr-burns",
      title: "The Simpsons - 7x01 - Who Shot Mr Burns (Part Two)",
      sourceFilename: "burns-2.srt",
      importedAt: "2026-01-01T00:00:00.000Z",
      lineCount: 2,
      lines: [
        { index: 0, text: "It was Maggie.", kind: "dialogue", startMs: 0, endMs: 1 },
        { index: 1, text: "This gun is registered to Smithers.", kind: "dialogue", startMs: 2, endMs: 3 },
      ],
      meta: { show: "The Simpsons", season: 7, episode: 1 },
    };
    const docs = parseReadwiseArticles(
      `# Who Shot Mr. Burns?\n\n## Metadata\n- Full Title: Who Shot Mr. Burns?\n- Summary: Who Shot Mr. Burns? (Part One)\n\n## Highlights\n- Priority? Precisely. ([View Highlight](https://example.com/c))\n`,
      "burns.md",
    );
    const matches = matchDocsToCatalog(docs, [partOne, partTwo]);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.letterboxdUri).toBe("catalog:the-simpsons---6x25---who-shot-mr-burns");
  });
});

describe("titlesLikelyMatch", () => {
  it("rejects the same title in a different year", () => {
    expect(
      titlesLikelyMatch(
        { title: "Dune", year: 2021 },
        { title: "Dune", year: 1984 },
      ),
    ).toBe(false);
  });

  it("treats Ocean's Eleven and Oceans Eleven as the same film", () => {
    expect(
      titlesLikelyMatch(
        { title: "Ocean's Eleven", year: 2001 },
        { title: "Oceans Eleven (2001)", year: 2001 },
      ),
    ).toBe(true);
  });

  it("matches a Readwise transcript title to Dune: Part Two", () => {
    expect(
      titlesLikelyMatch(
        { title: "Dune: Part Two |", year: 2024 },
        { title: "Dune: Part Two (2024)", year: 2024 },
      ),
    ).toBe(true);
  });

  it("treats Ocean's 11 Script as Ocean's Eleven", () => {
    expect(
      titlesLikelyMatch(
        { title: "Ocean's 11 Script", year: null },
        { title: "Oceans Eleven (2001)", year: 2001 },
      ),
    ).toBe(true);
  });
});

describe("pickBestTitleMatch", () => {
  const films = [
    { title: "Star Wars", year: 1977 },
    { title: "The Empire Strikes Back", year: 1980 },
    { title: "Return of the Jedi", year: 1983 },
  ];

  it("prefers Empire over the parent Star Wars title", () => {
    expect(pickBestTitleMatch({ title: "Star Wars The Empire Strikes Back", year: null }, films)?.title).toBe(
      "The Empire Strikes Back",
    );
  });
});

describe("parseEpisodeHint", () => {
  it("reads Show - 5x03 - Name", () => {
    expect(parseEpisodeHint("The Simpsons - 5x03 - Homer Goes to College")).toEqual({
      show: "The Simpsons",
      season: 5,
      episode: 3,
      episodeTitle: "Homer Goes to College",
    });
  });

  it("reads Season N, Episode M notes", () => {
    expect(
      parseEpisodeHint(
        "The Simpsons (1989–…): Season 5, Episode 10 - $Pringfield (Or, How I Learned to Stop Worrying and Love Legalized Gambling) - Full Transcript",
      ),
    ).toEqual({
      show: "The Simpsons",
      season: 5,
      episode: 10,
      episodeTitle: "$Pringfield",
    });
  });
});

describe("titleFromSourceUrl", () => {
  it("reads a stockq payback.php slug", () => {
    expect(titleFromSourceUrl("https://stockq.org/moviescript/P/payback.php")).toEqual({
      title: "payback",
      year: null,
    });
  });
});

describe("matchHighlightsToTitles", () => {
  it("stars a catalog line that contains the highlight", () => {
    const title: Title = {
      id: "the-great-escape-1963",
      title: "The Great Escape (1963)",
      sourceFilename: "escape.srt",
      importedAt: "2026-01-01T00:00:00.000Z",
      lineCount: 2,
      lines: [
        { index: 0, text: "Cooler. Name? Ives.", kind: "dialogue", startMs: 0, endMs: 1 },
        { index: 1, text: "There's madness in their method.", kind: "dialogue", startMs: 2, endMs: 3 },
      ],
      meta: { year: 1963 },
    };
    const seeds = matchHighlightsToTitles(
      [
        {
          letterboxdUri: "https://boxd.it/escape",
          title: "The Great Escape",
          year: 1963,
          sourcePath: "escape.md",
          highlights: [{ text: "There's madness in their method.", note: null }],
        },
      ],
      [title],
    );
    expect(seeds).toHaveLength(1);
    expect(seeds[0]?.lineIndex).toBe(1);
    expect(seeds[0]?.score).toBe("exact");
    expect(seeds[0]?.prevText).toBe("Cooler. Name? Ives.");
    expect(seeds[0]?.nextText).toBeNull();
  });

  it("matches a censored Readwise span across consecutive subtitle cues", () => {
    const title: Title = {
      id: "the-gentlemen-2019",
      title: "The Gentlemen (2019)",
      sourceFilename: "gentlemen.srt",
      importedAt: "2026-01-01T00:00:00.000Z",
      lineCount: 4,
      lines: [
        { index: 0, text: "Enter our protagonist.", kind: "dialogue", startMs: 0, endMs: 1 },
        { index: 1, text: "He's good-looking, he's gorgeous,", kind: "dialogue", startMs: 2, endMs: 3 },
        { index: 2, text: "he's golden age, he's a proper handsome cunt.", kind: "dialogue", startMs: 4, endMs: 5 },
        { index: 3, text: "I said, play a fucking game with me, Ray.", kind: "dialogue", startMs: 6, endMs: 7 },
      ],
      meta: { year: 2019 },
    };
    const seeds = matchHighlightsToTitles(
      [
        {
          letterboxdUri: "https://boxd.it/gents",
          title: "The Gentlemen",
          year: 2019,
          sourcePath: "gents.md",
          highlights: [
            {
              text: "Enter our protagonist. He's good-looking, he's gorgeous, he's golden age, he's a proper handsome c**t.",
              note: "A proper handsome cunt.",
            },
            {
              text: "I said play a f*cking game with me, Ray.",
              note: null,
            },
          ],
        },
      ],
      [title],
    );
    expect(seeds.map((s) => s.lineIndex)).toEqual([0, 3]);
    expect(seeds[0]?.score).toBe("window");
    expect(seeds[1]?.score).toBe("contains");
  });
});
