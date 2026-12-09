import seedFile from "../../../content/line-edits.json";
import {
  applyEditsToLines,
  type LineEditFile,
  type StoredLineEdit,
} from "./lineEditMatch.js";
import type { Title } from "../../types/content.js";

const seed = seedFile as LineEditFile;

type Listener = () => void;

let generation = 0;
let approved: StoredLineEdit[] = approvedRows(seed.edits ?? []);
const byTitle = indexApproved(approved);
const listeners = new Set<Listener>();
const cache = new Map<string, { gen: number; title: Title }>();

function approvedRows(edits: StoredLineEdit[]): StoredLineEdit[] {
  return edits.filter((edit) => edit.status === "approved");
}

function indexApproved(edits: StoredLineEdit[]): Map<string, StoredLineEdit[]> {
  const map = new Map<string, StoredLineEdit[]>();
  for (const edit of edits) {
    const list = map.get(edit.titleId);
    if (list) list.push(edit);
    else map.set(edit.titleId, [edit]);
  }
  return map;
}

export function lineEditGeneration(): number {
  return generation;
}

export function subscribeLineEdits(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Replace the live approved set. A failed fetch should leave the backup in place. */
export function installApprovedEdits(edits: StoredLineEdit[]): void {
  approved = approvedRows(edits);
  byTitle.clear();
  for (const [id, rows] of indexApproved(approved)) byTitle.set(id, rows);
  cache.clear();
  generation += 1;
  for (const listener of listeners) listener();
}

export function titleWithEdits(title: Title): Title {
  const rows = byTitle.get(title.id);
  if (!rows || rows.length === 0) return title;
  const hit = cache.get(title.id);
  if (hit && hit.gen === generation) return hit.title;
  const lines = applyEditsToLines(title.lines, rows);
  const next = lines === title.lines ? title : { ...title, lines };
  cache.set(title.id, { gen: generation, title: next });
  return next;
}
