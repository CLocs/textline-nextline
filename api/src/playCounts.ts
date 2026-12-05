/** Personal counts for later badges. Not shown in the app yet. */

export const DAILY_QUESTION_CAP = 3;

export type ScoreLine = {
  correctCount: number;
  wrongCount: number;
  skipCount: number;
  questionTotal: number;
};

export type RunLine = ScoreLine & {
  length: string;
};

export type PlayCounts = {
  minisPlayed: number;
  dailiesPlayed: number;
  perfectWeight: number;
  dmsCorrect: number;
  /** Finished minis with 9 or 10 correct. A retry still counts. A perfect is separate. */
  sharpPlays: number;
};

export const EMPTY_PLAY_COUNTS: PlayCounts = {
  minisPlayed: 0,
  dailiesPlayed: 0,
  perfectWeight: 0,
  dmsCorrect: 0,
  sharpPlays: 0,
};

type RunRow = {
  length: string;
  correct_count: number;
  wrong_count: number;
  skip_count: number;
  question_total: number;
};

type DailyRow = {
  correct_count: number;
  wrong_count: number;
  skip_count: number;
  question_total: number;
};

function isNonNegInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** A finished mini whose score line is 9 or 10 correct. Shorter games never reach it. */
export function isSharpMini(line: { length: string; correctCount: number }): boolean {
  return line.length === "mini" && (line.correctCount === 9 || line.correctCount === 10);
}

/** Every question right, first try, with no miss and no skip. */
export function isPerfectLine(line: ScoreLine): boolean {
  return (
    line.questionTotal > 0 &&
    line.correctCount === line.questionTotal &&
    line.wrongCount === 0 &&
    line.skipCount === 0
  );
}

/**
 * Mini-games are length "mini" only. Full episodes stay out, and so does the weight
 * of a perfect full episode. Daily games are separate rows. A perfect adds its
 * correct answers, so a perfect 10 outweighs a perfect 3. A sharp mini is 9 or 10
 * correct, including a second try. That does not add to the perfect weight.
 */
export function playCounts(input: {
  runs: RunLine[];
  dailies: ScoreLine[];
  dmsCorrect: number;
}): PlayCounts {
  let minisPlayed = 0;
  let perfectWeight = 0;
  let sharpPlays = 0;
  for (const run of input.runs) {
    if (run.length !== "mini") continue;
    minisPlayed += 1;
    if (isSharpMini(run)) sharpPlays += 1;
    if (isPerfectLine(run)) perfectWeight += run.correctCount;
  }
  for (const daily of input.dailies) {
    if (isPerfectLine(daily)) perfectWeight += daily.correctCount;
  }
  return {
    minisPlayed,
    dailiesPlayed: input.dailies.length,
    perfectWeight,
    dmsCorrect: input.dmsCorrect,
    sharpPlays,
  };
}

/** Score fields omitted → null (streak only). Present but illegal → invalid. */
export function parseDailyScore(
  body: unknown,
): { ok: true; score: ScoreLine | null } | { ok: false } {
  if (!body || typeof body !== "object") return { ok: true, score: null };
  const record = body as Record<string, unknown>;
  const keys = ["correctCount", "wrongCount", "skipCount", "questionTotal"] as const;
  const present = keys.filter((key) => record[key] !== undefined);
  if (present.length === 0) return { ok: true, score: null };
  if (present.length !== keys.length) return { ok: false };
  const correctCount = record.correctCount;
  const wrongCount = record.wrongCount;
  const skipCount = record.skipCount;
  const questionTotal = record.questionTotal;
  if (
    !isNonNegInt(correctCount) ||
    !isNonNegInt(wrongCount) ||
    !isNonNegInt(skipCount) ||
    !isNonNegInt(questionTotal)
  ) {
    return { ok: false };
  }
  if (questionTotal > DAILY_QUESTION_CAP) return { ok: false };
  if (correctCount > questionTotal || skipCount > questionTotal) return { ok: false };
  if (correctCount + skipCount > questionTotal) return { ok: false };
  if (wrongCount > 99) return { ok: false };
  if (questionTotal === 0) return { ok: true, score: null };
  return {
    ok: true,
    score: { correctCount, wrongCount, skipCount, questionTotal },
  };
}

export async function recordDailyPlay(
  db: D1Database,
  userId: string,
  completedOn: string,
  score: ScoreLine,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO daily_plays (
         user_id, completed_on, correct_count, wrong_count, skip_count, question_total, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, completed_on) DO NOTHING`,
    )
    .bind(
      userId,
      completedOn,
      score.correctCount,
      score.wrongCount,
      score.skipCount,
      score.questionTotal,
      new Date().toISOString(),
    )
    .run();
}

type RunRowWithUser = RunRow & { user_id: string };
type DailyRowWithUser = DailyRow & { user_id: string };

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

/** Same rules as `fetchPlayCounts`, one pass for a friend list. Unknown ids get zeros. */
export async function fetchPlayCountsForUsers(
  db: D1Database,
  userIds: string[],
): Promise<Map<string, PlayCounts>> {
  const grouped = new Map<string, { runs: RunLine[]; dailies: ScoreLine[]; dmsCorrect: number }>();
  for (const userId of userIds) {
    grouped.set(userId, { runs: [], dailies: [], dmsCorrect: 0 });
  }
  if (userIds.length === 0) return new Map();

  const marks = placeholders(userIds.length);
  const runs = await db
    .prepare(
      `SELECT user_id, length, correct_count, wrong_count, skip_count, question_total
       FROM runs WHERE user_id IN (${marks})`,
    )
    .bind(...userIds)
    .all<RunRowWithUser>();
  const dailies = await db
    .prepare(
      `SELECT user_id, correct_count, wrong_count, skip_count, question_total
       FROM daily_plays WHERE user_id IN (${marks})`,
    )
    .bind(...userIds)
    .all<DailyRowWithUser>();
  const dms = await db
    .prepare(
      `SELECT recipient_user_id AS user_id, COUNT(*) AS n
       FROM line_inbox
       WHERE guessed_right = 1 AND recipient_user_id IN (${marks})
       GROUP BY recipient_user_id`,
    )
    .bind(...userIds)
    .all<{ user_id: string; n: number }>();

  for (const row of runs.results ?? []) {
    grouped.get(row.user_id)?.runs.push({
      length: row.length,
      correctCount: Number(row.correct_count) || 0,
      wrongCount: Number(row.wrong_count) || 0,
      skipCount: Number(row.skip_count) || 0,
      questionTotal: Number(row.question_total) || 0,
    });
  }
  for (const row of dailies.results ?? []) {
    grouped.get(row.user_id)?.dailies.push({
      correctCount: Number(row.correct_count) || 0,
      wrongCount: Number(row.wrong_count) || 0,
      skipCount: Number(row.skip_count) || 0,
      questionTotal: Number(row.question_total) || 0,
    });
  }
  for (const row of dms.results ?? []) {
    const bucket = grouped.get(row.user_id);
    if (bucket) bucket.dmsCorrect = Number(row.n) || 0;
  }

  const counts = new Map<string, PlayCounts>();
  for (const [userId, bucket] of grouped) counts.set(userId, playCounts(bucket));
  return counts;
}

export async function fetchPlayCounts(db: D1Database, userId: string): Promise<PlayCounts> {
  const runs = await db
    .prepare(
      `SELECT length, correct_count, wrong_count, skip_count, question_total
       FROM runs WHERE user_id = ?`,
    )
    .bind(userId)
    .all<RunRow>();
  const dailies = await db
    .prepare(
      `SELECT correct_count, wrong_count, skip_count, question_total
       FROM daily_plays WHERE user_id = ?`,
    )
    .bind(userId)
    .all<DailyRow>();
  const dms = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM line_inbox
       WHERE recipient_user_id = ? AND guessed_right = 1`,
    )
    .bind(userId)
    .first<{ n: number }>();

  return playCounts({
    runs: (runs.results ?? []).map((row) => ({
      length: row.length,
      correctCount: Number(row.correct_count) || 0,
      wrongCount: Number(row.wrong_count) || 0,
      skipCount: Number(row.skip_count) || 0,
      questionTotal: Number(row.question_total) || 0,
    })),
    dailies: (dailies.results ?? []).map((row) => ({
      correctCount: Number(row.correct_count) || 0,
      wrongCount: Number(row.wrong_count) || 0,
      skipCount: Number(row.skip_count) || 0,
      questionTotal: Number(row.question_total) || 0,
    })),
    dmsCorrect: Number(dms?.n) || 0,
  });
}
