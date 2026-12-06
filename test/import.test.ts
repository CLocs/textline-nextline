import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formatBlockText, stripSpeakerDash } from "../src/lib/text.js";
import {
  ImportError,
  parseTranscriptMakerWork,
  workToTitle,
} from "../src/lib/import/transcriptMaker.js";

const fixturePath = join(import.meta.dirname, "fixtures", "sample-work.json");

describe("stripSpeakerDash", () => {
  it("removes hyphen speaker prefixes", () => {
    expect(stripSpeakerDash("- Hello there.")).toBe("Hello there.");
  });
});

describe("formatBlockText", () => {
  it("joins multi-line blocks and strips dashes", () => {
    expect(formatBlockText("- Hello.\n- Goodbye.")).toBe("Hello. Goodbye.");
  });
});

describe("workToTitle", () => {
  it("imports a transcript_maker export into playable lines", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    const title = workToTitle(raw);

    expect(title.id).toBe("sample-episode");
    expect(title.title).toBe("Sample Episode");
    expect(title.lineCount).toBe(4);
    expect(title.lines[0]?.text).toBe("D'oh!");
    expect(title.lines[1]?.text).toBe("Why you little—");
    expect(title.lines[2]?.kind).toBe("sdh");
    expect(title.meta?.year).toBe(1990);
  });

  it("drops a trailing .en from the name and keeps it in the id", () => {
    const title = workToTitle({
      title: "The Simpsons - 4x01 - Kamp Krusty.en",
      sourceFilename: "The Simpsons - 4x01 - Kamp Krusty.en.srt",
      film: { tmdbId: 456, title: "The Simpsons", year: 1992 },
      transcript: {
        generatedAt: 0,
        options: {},
        blocks: [
          { startMs: 0, endMs: 1000, cueIndices: [1], text: "One.", kind: "dialogue" },
          { startMs: 1000, endMs: 2000, cueIndices: [2], text: "Two.", kind: "dialogue" },
        ],
      },
    });
    expect(title.title).toBe("The Simpsons - 4x01 - Kamp Krusty");
    expect(title.id).toBe("the-simpsons---4x01---kamp-krustyen");
    expect(title.meta).toEqual({
      show: "The Simpsons",
      season: 4,
      episode: 1,
      year: 1992,
      tmdbId: 456,
    });
  });

  it("fills a movie year from the title when the export omits one", () => {
    const title = workToTitle({
      title: "The Great Escape (1963)",
      sourceFilename: "The.Great.Escape.1963.srt",
      transcript: {
        generatedAt: 0,
        options: {},
        blocks: [
          { startMs: 0, endMs: 1000, cueIndices: [1], text: "One.", kind: "dialogue" },
          { startMs: 1000, endMs: 2000, cueIndices: [2], text: "Two.", kind: "dialogue" },
        ],
      },
    });
    expect(title.id).toBe("the-great-escape-1963");
    expect(title.meta?.year).toBe(1963);
    expect(title.meta?.tmdbId).toBeUndefined();
  });

  it("parses show/season/episode from title", () => {
    const title = workToTitle({
      title: "The Simpsons - 5x01 - Homer's Barbershop Quartet",
      sourceFilename: "The Simpsons - 5x01 - Homer's Barbershop Quartet.en.sub",
      transcript: {
        generatedAt: 0,
        options: {},
        blocks: [
          { startMs: 0, endMs: 1000, cueIndices: [1], text: "One.", kind: "dialogue" },
          { startMs: 1000, endMs: 2000, cueIndices: [2], text: "Two.", kind: "dialogue" },
        ],
      },
    });
    expect(title.meta).toEqual({ show: "The Simpsons", season: 5, episode: 1 });
  });

  it("rejects exports without a generated transcript", () => {
    expect(() =>
      workToTitle({
        title: "Empty",
        sourceFilename: "empty.srt",
        transcript: null,
      }),
    ).toThrow(ImportError);
  });

  it("rejects transcripts with fewer than two lines", () => {
    expect(() =>
      workToTitle({
        title: "Tiny",
        sourceFilename: "tiny.srt",
        transcript: {
          generatedAt: 0,
          options: {},
          blocks: [
            {
              startMs: 0,
              endMs: 1000,
              cueIndices: [1],
              text: "Only one.",
              kind: "dialogue",
            },
          ],
        },
      }),
    ).toThrow(ImportError);
  });
});

describe("parseTranscriptMakerWork", () => {
  it("validates required fields", () => {
    expect(() => parseTranscriptMakerWork({})).toThrow(ImportError);
  });
});
