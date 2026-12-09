export const OPEN_SUGGESTION_CAP = 5;
export const SUGGESTION_HARD_CEILING = 500;

export const LINE_EDIT_STATUSES = [
  "pending",
  "approved",
  "denied",
  "revoked",
  "absorbed",
  "detached",
] as const;

export type LineEditStatus = (typeof LINE_EDIT_STATUSES)[number];

/** One decision about a cue. The title file is not rewritten. */
export type StoredLineEdit = {
  id: string;
  titleId: string;
  lineIndex: number;
  startMs: number;
  originalText: string;
  suggestedText: string;
  userId: string;
  status: LineEditStatus;
  createdAt: string;
  updatedAt: string;
};

export type LineEditFile = {
  version: 1;
  edits: StoredLineEdit[];
};

export type CueText = {
  index: number;
  text: string;
  startMs: number;
};

export type DiffPiece = {
  kind: "same" | "add" | "del";
  text: string;
};

export function suggestionCap(original: string): number {
  const from = original.trim();
  return Math.min(SUGGESTION_HARD_CEILING, Math.max(from.length * 2, from.length + 80));
}

/** Why a suggestion cannot be stored. Null means it can. */
export function suggestionError(original: string, suggested: string): string | null {
  const from = original.trim();
  const to = suggested.trim();
  if (!from) return "Missing the current line";
  if (!to) return "Write the line you heard";
  if (from === to) return "That matches the current line";
  if (to.length > suggestionCap(from)) return "That correction is too long for this line";
  return null;
}

function sameText(a: string, b: string): boolean {
  return a.trim() === b.trim();
}

export type MergeNote = {
  edit: StoredLineEdit;
  note: string | null;
};

/**
 * Decide what an approved row does against the file that import just wrote.
 * Pending and closed rows pass through.
 */
export function mergeApprovedEdit(edit: StoredLineEdit, lines: CueText[], now: string): MergeNote {
  if (edit.status !== "approved") return { edit, note: null };

  const atIndex = lines.find(
    (line) => line.index === edit.lineIndex && sameText(line.text, edit.originalText),
  );
  if (atIndex) {
    const moved = atIndex.startMs !== edit.startMs;
    return {
      edit: moved ? { ...edit, startMs: atIndex.startMs, updatedAt: now } : edit,
      note: moved
        ? `${edit.titleId}: kept line ${edit.lineIndex}, clock moved to ${atIndex.startMs}ms`
        : null,
    };
  }

  const atTime = lines.find(
    (line) => line.startMs === edit.startMs && sameText(line.text, edit.originalText),
  );
  if (atTime) {
    return {
      edit: { ...edit, lineIndex: atTime.index, updatedAt: now },
      note: `${edit.titleId}: reattached ${edit.lineIndex} → ${atTime.index} at ${edit.startMs}ms. Stars stay on the old index.`,
    };
  }

  const already = lines.find(
    (line) =>
      (line.index === edit.lineIndex || line.startMs === edit.startMs) &&
      sameText(line.text, edit.suggestedText),
  );
  if (already) {
    return {
      edit: {
        ...edit,
        status: "absorbed",
        lineIndex: already.index,
        startMs: already.startMs,
        updatedAt: now,
      },
      note: `${edit.titleId}: absorbed at line ${already.index}. The file already says it.`,
    };
  }

  return {
    edit: { ...edit, status: "detached", updatedAt: now },
    note: `${edit.titleId}: detached. Line ${edit.lineIndex} at ${edit.startMs}ms no longer matches.`,
  };
}

export function mergeApprovedEdits(
  edits: StoredLineEdit[],
  linesFor: (titleId: string) => CueText[] | undefined,
  now: string,
): { edits: StoredLineEdit[]; notes: string[] } {
  const notes: string[] = [];
  const next = edits.map((edit) => {
    if (edit.status !== "approved") return edit;
    const lines = linesFor(edit.titleId);
    if (!lines) {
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

/** Approved wording for a cue, or null to keep the file text. Latest update wins. */
export function approvedTextForCue(line: CueText, edits: StoredLineEdit[]): string | null {
  let winner: StoredLineEdit | null = null;
  for (const edit of edits) {
    if (edit.status !== "approved") continue;
    const indexHit = line.index === edit.lineIndex && sameText(line.text, edit.originalText);
    const timeHit = line.startMs === edit.startMs && sameText(line.text, edit.originalText);
    if (!indexHit && !timeHit) continue;
    if (!winner || edit.updatedAt >= winner.updatedAt) winner = edit;
  }
  return winner ? winner.suggestedText.trim() : null;
}

export function applyEditsToLines<T extends CueText>(lines: T[], edits: StoredLineEdit[]): T[] {
  if (edits.length === 0) return lines;
  let changed = false;
  const next = lines.map((line) => {
    const text = approvedTextForCue(line, edits);
    if (text === null || text === line.text) return line;
    changed = true;
    return { ...line, text };
  });
  return changed ? next : lines;
}

export function wordDiff(before: string, after: string): DiffPiece[] {
  const a = before.split(/(\s+)/);
  const b = after.split(/(\s+)/);
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const pieces: DiffPiece[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      pushPiece(pieces, "same", a[i]!);
      i += 1;
      j += 1;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      pushPiece(pieces, "del", a[i]!);
      i += 1;
    } else {
      pushPiece(pieces, "add", b[j]!);
      j += 1;
    }
  }
  while (i < a.length) {
    pushPiece(pieces, "del", a[i]!);
    i += 1;
  }
  while (j < b.length) {
    pushPiece(pieces, "add", b[j]!);
    j += 1;
  }
  return pieces;
}

function pushPiece(pieces: DiffPiece[], kind: DiffPiece["kind"], text: string) {
  const last = pieces[pieces.length - 1];
  if (last && last.kind === kind) last.text += text;
  else pieces.push({ kind, text });
}
