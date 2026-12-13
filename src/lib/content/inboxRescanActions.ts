import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadProtectedTitleIds } from "./starsPush.js";
import {
  commitPathsOk,
  inboxPrCopy,
  planInboxFile,
  srtCueStats,
  type InboxPlan,
  type InboxPrCopy,
} from "./inboxRescan.js";

const SUBTITLE = /\.(srt|vtt|sub)$/i;

export type InboxScan = {
  plans: InboxPlan[];
  newCount: number;
  skipped: InboxPlan[];
  already: number;
};

export type InboxImportResult = {
  imported: { titleId: string; display: string; lineCount: number }[];
  pr: InboxPrCopy;
};

function catalogIds(root: string): { id: string; title: string; year: number | null }[] {
  const raw = JSON.parse(readFileSync(join(root, "content", "catalog.json"), "utf8")) as {
    titles?: { id: string; title: string; meta?: { year?: number } }[];
  };
  return (raw.titles ?? []).map((entry) => ({
    id: entry.id,
    title: entry.title,
    year: entry.meta?.year ?? null,
  }));
}

export function scanInbox(root: string): InboxScan {
  const dir = join(root, "inbox", "srt");
  const names = existsSync(dir)
    ? readdirSync(dir).filter((name) => SUBTITLE.test(name) && !name.startsWith("."))
    : [];
  const catalog = catalogIds(root);
  const protectedIds = new Set(loadProtectedTitleIds(join(root, "content", "stars-protected.json")));
  const plans = names.map((file) => {
    const text = readFileSync(join(dir, file), "utf8");
    return planInboxFile(file, srtCueStats(text), catalog, protectedIds);
  });
  const fresh = plans.filter((plan) => plan.status === "new");
  return {
    plans,
    newCount: fresh.length,
    skipped: plans.filter((plan) => plan.status !== "new" && plan.status !== "imported"),
    already: plans.filter((plan) => plan.status === "imported").length,
  };
}

function tsx(root: string, args: string[]): void {
  execFileSync(process.execPath, [join(root, "node_modules", "tsx", "dist", "cli.mjs"), ...args], {
    cwd: root,
    stdio: "pipe",
    encoding: "utf8",
  });
}

export function importInboxPlans(root: string, files: string[]): InboxImportResult {
  const scan = scanInbox(root);
  const wanted = new Set(files);
  const plans = scan.plans.filter((plan) => plan.status === "new" && wanted.has(plan.file));
  if (plans.length === 0) throw new Error("Nothing new to import.");
  mkdirSync(join(root, "imports"), { recursive: true });
  const script = join(root, ".cursor", "skills", "watch-highlight", "scripts", "export-srt.ts");
  for (const plan of plans) {
    const args = [
      script,
      "--srt",
      join(root, "inbox", "srt", plan.file),
      "--out",
      join(root, "imports", plan.importFile),
      "--title",
      plan.display,
      "--source",
      plan.source,
    ];
    if (plan.year != null) args.push("--year", String(plan.year));
    tsx(root, args);
    tsx(root, [join(root, "scripts", "import.ts"), join(root, "imports", plan.importFile)]);
  }
  const catalog = new Map(catalogIds(root).map((entry) => [entry.id, entry]));
  const imported = plans.map((plan) => {
    const row = catalog.get(plan.titleId);
    const titlePath = join(root, "content", "titles", `${plan.titleId}.json`);
    const lineCount = existsSync(titlePath)
      ? (JSON.parse(readFileSync(titlePath, "utf8")) as { lineCount?: number }).lineCount ?? 0
      : 0;
    return { titleId: plan.titleId, display: row?.title ?? plan.display, lineCount };
  });
  return { imported, pr: inboxPrCopy(imported) };
}

function porcelainPaths(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.slice(3).trim().replace(/^"|"$/g, ""))
    .filter(Boolean);
}

function git(root: string, args: string[]): string {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function refExists(root: string, ref: string): boolean {
  try {
    execFileSync("git", ["show-ref", "--verify", "--quiet", ref], { cwd: root, stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function pickBranch(root: string, titleIds: string[]): string {
  const base = titleIds.length === 1 ? `ingest/${titleIds[0]}` : `ingest/inbox-${dateSlug()}`;
  if (!refExists(root, `refs/heads/${base}`) && !refExists(root, `refs/remotes/origin/${base}`)) {
    return base;
  }
  for (let n = 2; n < 20; n += 1) {
    const name = `${base}-${n}`;
    if (!refExists(root, `refs/heads/${name}`) && !refExists(root, `refs/remotes/origin/${name}`)) {
      return name;
    }
  }
  return `${base}-${Date.now()}`;
}

function dateSlug(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}${month}${day}`;
}

export type OpenPrResult = {
  branch: string;
  commit: string;
  opened: boolean;
  url: string;
};

export function openInboxPullRequest(root: string, titleIds: string[], pr: InboxPrCopy): OpenPrResult {
  if (titleIds.length === 0) throw new Error("Name the titles to put on the pull request.");
  git(root, ["fetch", "origin", "main"]);
  const branch = pickBranch(root, titleIds);
  const dir = mkdtempSync(join(tmpdir(), "tlnl-inbox-"));
  try {
    git(root, ["worktree", "add", "-b", branch, dir, "origin/main"]);
    try {
      git(dir, ["branch", "--unset-upstream"]);
    } catch {
      /* worktree add from origin/main may already have no upstream */
    }
    const modules = join(root, "node_modules");
    if (existsSync(modules) && !existsSync(join(dir, "node_modules"))) {
      symlinkSync(modules, join(dir, "node_modules"));
    }
    const scan = scanInbox(root);
    const plans = scan.plans.filter((plan) => titleIds.includes(plan.titleId));
    if (plans.length !== titleIds.length) {
      throw new Error("Those subtitles are no longer in inbox/srt.");
    }
    mkdirSync(join(dir, "imports"), { recursive: true });
    for (const plan of plans) {
      const from = join(root, "imports", plan.importFile);
      if (!existsSync(from)) throw new Error(`Missing export ${plan.importFile}. Import it first.`);
      const dest = join(dir, "imports", plan.importFile);
      copyFileSync(from, dest);
      tsx(dir, [join(dir, "scripts", "import.ts"), dest]);
    }
    const paths = porcelainPaths(git(dir, ["status", "--porcelain"]));
    if (!commitPathsOk(paths, titleIds)) {
      throw new Error(`Refusing to commit unexpected files: ${paths.join(", ")}`);
    }
    git(dir, ["add", "--", ...paths]);
    const staged = git(dir, ["diff", "--cached", "--name-only"]).split("\n").filter(Boolean);
    if (!commitPathsOk(staged, titleIds)) {
      throw new Error(`Refusing to commit unexpected files: ${staged.join(", ")}`);
    }
    git(dir, ["commit", "-m", pr.commit]);
    git(dir, ["push", "-u", "origin", `HEAD:${branch}`]);
    const compare = compareUrl(root, branch, pr);
    try {
      const url = execFileSync(
        "gh",
        ["pr", "create", "--base", "main", "--head", branch, "--title", pr.title, "--body", pr.body],
        { cwd: dir, encoding: "utf8" },
      ).trim();
      return { branch, commit: pr.commit, opened: true, url };
    } catch {
      return { branch, commit: pr.commit, opened: false, url: compare };
    }
  } finally {
    try {
      git(root, ["worktree", "remove", "--force", dir]);
    } catch {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

function compareUrl(root: string, branch: string, pr: InboxPrCopy): string {
  let remote = "CLocs/textline-nextline";
  try {
    const url = git(root, ["remote", "get-url", "origin"]);
    const match = url.match(/[:/]([^/]+)\/([^/]+?)(?:\.git)?$/);
    if (match) remote = `${match[1]}/${match[2]}`;
  } catch {
    /* keep the default repo */
  }
  const params = new URLSearchParams({
    quick_pull: "1",
    title: pr.title,
    body: pr.body,
  });
  return `https://github.com/${remote}/compare/main...${branch}?${params.toString()}`;
}
