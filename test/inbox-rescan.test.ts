import { describe, expect, it } from "vitest";
import {
  commitPathsOk,
  inboxPrCopy,
  planInboxFile,
  releaseFromFilename,
  srtCueStats,
} from "../src/lib/content/inboxRescan.js";

const catalog = [{ id: "heat-1995", title: "Heat (1995)", year: 1995 }];

function cues(n: number, first = "00:02:10,800"): string {
  return Array.from({ length: n }, (_, i) => `${i + 1}\n${first} --> 00:02:12,000\nLine ${i}\n`).join("\n");
}

describe("releaseFromFilename", () => {
  it("reads a release-group movie name", () => {
    expect(releaseFromFilename("Sicario.2015.1080p.BluRay.x264.[YTS.AG]-en.srt")).toEqual({
      episode: false,
      title: "Sicario",
      year: 2015,
    });
  });

  it("keeps a dotted title before the year", () => {
    expect(releaseFromFilename("The.Great.Escape.1963.en.srt")).toEqual({
      episode: false,
      title: "The Great Escape",
      year: 1963,
    });
  });

  it("marks an episode filename", () => {
    expect(releaseFromFilename("The Simpsons - 4x01 - Kamp Krusty.en.srt").episode).toBe(true);
  });
});

describe("planInboxFile", () => {
  it("plans a new movie and skips a short track", () => {
    const text = cues(600);
    const stats = srtCueStats(text);
    expect(planInboxFile("Barbie.2023.eng.srt", stats, catalog, new Set()).status).toBe("new");
    expect(planInboxFile("Barbie.2023.eng.srt", srtCueStats(cues(12)), catalog, new Set()).status).toBe(
      "short",
    );
  });

  it("treats Part 2 and Part Two as the same film", () => {
    const plan = planInboxFile(
      "Dune- Part 2 (2024) [2160p BluRay].eng-en.srt",
      srtCueStats(cues(800)),
      [{ id: "dune-part-two-2024", title: "Dune: Part Two (2024)", year: 2024 }],
      new Set(),
    );
    expect(plan.status).toBe("imported");
  });

  it("treats a catalog title as already imported", () => {
    const plan = planInboxFile("Heat.1995.eng.srt", srtCueStats(cues(800)), catalog, new Set());
    expect(plan.status).toBe("imported");
  });

  it("leaves a protected title alone", () => {
    const plan = planInboxFile(
      "Heat.1995.eng.srt",
      srtCueStats(cues(800)),
      [],
      new Set(["heat-1995"]),
    );
    expect(plan.status).toBe("protected");
  });
});

describe("inbox PR copy", () => {
  it("uses one commit line and refuses extra paths", () => {
    const copy = inboxPrCopy([{ display: "Sicario (2015)", lineCount: 929 }]);
    expect(copy.commit).toBe("Import Sicario (2015) from the English subtitle.");
    expect(copy.title).toContain("Sicario (2015)");
    expect(copy.body).toContain("## Test plan");
    expect(
      commitPathsOk(
        ["content/catalog.json", "content/titles/sicario-2015.json", "imports/Sicario-2015.json"],
        ["sicario-2015"],
      ),
    ).toBe(true);
    expect(commitPathsOk(["src/components/CurateScreen.tsx"], ["sicario-2015"])).toBe(false);
  });
});
