import { slugify } from "../slug.js";
import { foldNumberWords, normalizeTitle, titlesLikelyMatch } from "./titleMatch.js";

const JUNK = new Set([
  "1080p",
  "720p",
  "2160p",
  "480p",
  "4k",
  "bluray",
  "blu-ray",
  "bdrip",
  "brrip",
  "webrip",
  "web-dl",
  "webdl",
  "hdtv",
  "hdrip",
  "dvdrip",
  "x264",
  "x265",
  "h264",
  "h265",
  "aac",
  "dts",
  "yify",
  "yts",
  "proper",
  "repack",
  "remux",
  "hdr",
  "10bit",
  "8bit",
  "amzn",
  "ddp",
  "ddp5",
  "atmos",
]);

export const MIN_MOVIE_CUES = 500;
export const LATE_START_MS = 20 * 60 * 1000;

export type InboxPlanStatus = "new" | "imported" | "protected" | "short" | "late" | "episode" | "unnamed";

export type InboxPlan = {
  file: string;
  title: string;
  year: number | null;
  titleId: string;
  display: string;
  source: string;
  importFile: string;
  cues: number;
  firstStartMs: number | null;
  status: InboxPlanStatus;
};

export type CatalogId = { id: string; title: string; year: number | null };

export function srtCueStats(text: string): { cues: number; firstStartMs: number | null } {
  const cues = text.split(/\r?\n/).filter((line) => line.includes("-->")).length;
  const match = text.match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
  if (!match) return { cues, firstStartMs: null };
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = Number(match[4]);
  return { cues, firstStartMs: ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis };
}

export function releaseFromFilename(filename: string): {
  episode: boolean;
  title: string;
  year: number | null;
} {
  const base = filename.replace(/^.*[\\/]/, "").replace(/\.(srt|vtt|sub)$/i, "");
  if (/\bS\d{1,2}E\d{1,2}\b/i.test(base) || /\b\d{1,2}x\d{2}\b/.test(base)) {
    return { episode: true, title: base, year: null };
  }
  let text = base.replace(/\[[^\]]*\]/g, " ").replace(/\([^)]*\)/g, (group) => {
    return /\d{4}/.test(group) ? group : " ";
  });
  text = text.replace(/[._]+/g, " ").replace(/\s+/g, " ").trim();
  text = text.replace(/\s+-?(?:en-us|eng|en|english)$/i, "").trim();
  const yearMatch = text.match(/\b(?:19|20)\d{2}\b/);
  const year = yearMatch ? Number(yearMatch[0]) : null;
  const before = yearMatch ? text.slice(0, yearMatch.index).trim() : text;
  const words = before
    .split(" ")
    .map((word) => word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ""))
    .filter((word) => word && !JUNK.has(word.toLowerCase()));
  const title = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
  return { episode: false, title, year };
}

function sameFilm(
  file: { title: string; year: number | null },
  entry: { title: string; year: number | null },
): boolean {
  if (titlesLikelyMatch(file, entry)) return true;
  if (file.year !== null && entry.year !== null && file.year !== entry.year) return false;
  const left = foldInboxTitle(file.title);
  const right = foldInboxTitle(entry.title);
  return left.length >= 5 && left === right;
}

function foldInboxTitle(title: string): string {
  return foldNumberWords(normalizeTitle(title))
    .replace(/\btwo\b/g, "2")
    .replace(/\bthree\b/g, "3")
    .replace(/\bfour\b/g, "4");
}

export function planInboxFile(
  file: string,
  stats: { cues: number; firstStartMs: number | null },
  catalog: CatalogId[],
  protectedIds: ReadonlySet<string>,
): InboxPlan {
  const release = releaseFromFilename(file);
  const display = release.year ? `${release.title} (${release.year})` : release.title;
  const titleId = slugify(display);
  const source = release.year
    ? `${release.title.replace(/\s+/g, ".")}.${release.year}.eng.srt`
    : `${release.title.replace(/\s+/g, ".")}.eng.srt`;
  const importFile = `${display.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "")}.json`;
  let status: InboxPlanStatus = "new";
  if (release.episode) status = "episode";
  else if (!release.title) status = "unnamed";
  else if (protectedIds.has(titleId)) status = "protected";
  else if (
    catalog.some(
      (entry) =>
        entry.id === titleId ||
        sameFilm(
          { title: release.title, year: release.year },
          { title: entry.title, year: entry.year },
        ),
    )
  ) {
    status = "imported";
  } else if (stats.cues < MIN_MOVIE_CUES) status = "short";
  else if (stats.firstStartMs != null && stats.firstStartMs >= LATE_START_MS) status = "late";

  return {
    file,
    title: release.title,
    year: release.year,
    titleId,
    display,
    source,
    importFile,
    cues: stats.cues,
    firstStartMs: stats.firstStartMs,
    status,
  };
}

export type InboxPrCopy = { commit: string; title: string; body: string };

export function inboxPrCopy(
  imported: { display: string; lineCount: number }[],
): InboxPrCopy {
  const names = imported.map((row) => row.display);
  const commit =
    names.length === 1
      ? `Import ${names[0]} from the English subtitle.`
      : `Import ${names.join(" and ")} from inbox subtitles.`;
  const title =
    names.length === 1
      ? `Import ${names[0]} into the playable catalog`
      : `Import ${names.length} movies from inbox subtitles`;
  const what =
    names.length === 1
      ? `${names[0]} is now a catalog title, imported from the English subtitle (${imported[0]?.lineCount ?? 0} lines). The Letterboxd queue row is marked imported when that film was already on the queue.`
      : imported.map((row) => `${row.display} (${row.lineCount} lines)`).join(", ") +
        " are now catalog titles, imported from the inbox subtitles.";
  const body = `## What changed, why it changed
${what} After this deploys, the film can be opened from Browse full library.

## Features added: technical implementation
Each new file is a transcript export under imports/, a content/titles json, and a catalog row. The queue flips a matching Letterboxd film from missing to imported.

## Logical meaning
${names.length === 1 ? names[0] : "These movies"} can be played and highlighted.

## User experience before and after
Before, the title was absent from the catalog. After a Pages deploy, Browse full library lists it. Home still only shows titles that already have plays.

## Overall impact estimation
Catalog-only. No API or stills change. The live site stays the same until Pages deploys.

## Test plan
- [ ] After Pages deploy, open Browse full library and find ${names.length === 1 ? names[0] : "each new title"}.
- [ ] Play an early line and a late line.
`;
  return { commit, title, body };
}

export function commitPathsOk(paths: string[], titleIds: string[]): boolean {
  if (paths.length === 0) return false;
  const titles = new Set(titleIds.map((id) => `content/titles/${id}.json`));
  const allowed = new Set(["content/catalog.json", "content/queue.json", "content/queue.md"]);
  return paths.every(
    (path) => allowed.has(path) || titles.has(path) || /^imports\/[^/]+\.json$/.test(path),
  );
}
