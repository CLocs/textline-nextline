import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { loadTitle, readJsonFile, contentDir } from "../src/lib/content/load.js";
import {
  mergeApprovedEdit,
  type LineEditFile,
  type StoredLineEdit,
} from "../src/lib/content/lineEditMatch.js";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const editsPath = join(contentDir(), "line-edits.json");

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function loadEdits(): LineEditFile {
  const file = readJsonFile<LineEditFile>(editsPath);
  return { version: 1, edits: Array.isArray(file.edits) ? file.edits : [] };
}

export function checkLineEdits(edits: StoredLineEdit[], titleIds?: string[]): { edits: StoredLineEdit[]; notes: string[] } {
  const now = new Date().toISOString();
  const limit = titleIds ? new Set(titleIds) : null;
  const notes: string[] = [];
  const next = edits.map((edit) => {
    if (edit.status !== "approved") return edit;
    if (limit && !limit.has(edit.titleId)) return edit;
    let lines;
    try {
      const title = loadTitle(edit.titleId);
      lines = title.lines.map((line) => ({ index: line.index, text: line.text, startMs: line.startMs }));
    } catch {
      const detached = { ...edit, status: "detached" as const, updatedAt: now };
      notes.push(`${edit.titleId}: detached. The title file is gone.`);
      return detached;
    }
    const result = mergeApprovedEdit(edit, lines, now);
    if (result.note) notes.push(result.note);
    return result.edit;
  });
  return { edits: next, notes };
}

export function printLineEditReport(titleIds: string[]): void {
  try {
    const file = loadEdits();
    const watching = new Set(titleIds);
    if (!file.edits.some((edit) => edit.status === "approved" && watching.has(edit.titleId))) return;
    const { notes } = checkLineEdits(file.edits, titleIds);
    if (notes.length === 0) console.log("Line corrections: every approved cue on this import still matches.");
    else {
      notes.forEach((note) => console.log(note));
      console.log("Run npm run content:line-edits -- --write to record absorb and detach.");
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`Line corrections: skipped (${message}).`);
  }
}

function changed(before: StoredLineEdit[], after: StoredLineEdit[]): StoredLineEdit[] {
  const prior = new Map(before.map((edit) => [edit.id, edit]));
  return after.filter((edit) => {
    const old = prior.get(edit.id);
    if (!old) return false;
    return (
      old.status !== edit.status || old.lineIndex !== edit.lineIndex || old.startMs !== edit.startMs
    );
  });
}

function main(): void {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const remote = args.includes("--remote");
  const file = loadEdits();
  const { edits, notes } = checkLineEdits(file.edits);
  if (notes.length === 0) console.log("Line corrections: every approved cue still matches.");
  else notes.forEach((note) => console.log(note));

  const updates = changed(file.edits, edits);
  if (!write) {
    if (updates.length > 0) console.log(`${updates.length} row(s) would change. Re-run with --write to record them.`);
    return;
  }
  writeFileSync(editsPath, `${JSON.stringify({ version: 1, edits }, null, 2)}\n`, "utf8");
  console.log(`Wrote ${editsPath}`);
  if (!remote || updates.length === 0) return;

  const sql = updates
    .map(
      (edit) =>
        `UPDATE line_edits SET status = ${sqlString(edit.status)}, line_index = ${edit.lineIndex}, start_ms = ${edit.startMs}, updated_at = ${sqlString(edit.updatedAt)} WHERE id = ${sqlString(edit.id)};`,
    )
    .join("\n");
  const sqlPath = join(tmpdir(), "textline-line-edits.sql");
  writeFileSync(sqlPath, sql, "utf8");
  const result = spawnSync(
    "npx",
    ["wrangler", "d1", "execute", "textline-stars", "--remote", "--yes", `--file=${sqlPath}`],
    { cwd: join(packageRoot, "api"), stdio: "inherit", shell: true },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const isDirect = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1].replace(/\\/g, "/");
if (isDirect || process.argv[1]?.endsWith("line-edits-check.ts")) main();
