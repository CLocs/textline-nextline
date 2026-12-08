import {
  DAY_MARKS,
  SHARP_MARKS,
  STREAK_MARKS,
  daysLabel,
  dmsLabel,
  markTier,
  minisLabel,
  perfectLabel,
  sharpLabel,
  streakCompactLabel,
  streakLabel,
} from "../lib/stats/badges";
import type { PlayCounts } from "../lib/stats/counts";

type Props = {
  streak: number;
  doneToday?: boolean;
  counts: PlayCounts | null;
  /** Friend card: short streak label, in one row under the name. */
  compact?: boolean;
  /** Friend card closed: streak and mini-As only. */
  brief?: boolean;
};

function tierProps(tier: number): { "data-tier"?: number } {
  return tier > 0 ? { "data-tier": tier } : {};
}

export function StatusMarks({ streak, doneToday = false, counts, compact = false, brief = false }: Props) {
  const streakText = compact ? streakCompactLabel(streak) : streakLabel(streak, doneToday);
  return (
    <div className={compact ? "status-marks is-compact" : "status-marks"}>
      <p
        className="streak-badge status-mark status-mark-streak"
        {...tierProps(markTier(streak, STREAK_MARKS))}
      >
        {streakText}
      </p>
      {counts ? (
        <ul className="status-mark-list">
          {!brief ? (
            <li
              className="status-mark status-mark-days"
              {...tierProps(markTier(counts.dailiesPlayed, DAY_MARKS))}
            >
              {daysLabel(counts.dailiesPlayed)}
            </li>
          ) : null}
          {counts.sharpKnown ? (
            <li
              className="status-mark status-mark-sharp"
              {...tierProps(markTier(counts.sharpPlays, SHARP_MARKS))}
            >
              {sharpLabel(counts.sharpPlays)}
            </li>
          ) : null}
          {!brief ? (
            <>
              <li className="status-mark">{minisLabel(counts.minisPlayed)}</li>
              <li className="status-mark">{perfectLabel(counts.perfectWeight)}</li>
              <li className="status-mark">{dmsLabel(counts.dmsCorrect)}</li>
            </>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
