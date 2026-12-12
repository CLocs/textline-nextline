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
  /** Home record card: the streak is a widget, half the card, centered on top. */
  hero?: boolean;
};

function tierProps(tier: number): { "data-tier"?: number } {
  return tier > 0 ? { "data-tier": tier } : {};
}

export function StatusMarks({
  streak,
  doneToday = false,
  counts,
  compact = false,
  brief = false,
  hero = false,
}: Props) {
  const streakText = compact ? streakCompactLabel(streak) : streakLabel(streak, doneToday);
  const marksClass = ["status-marks", compact ? "is-compact" : "", hero ? "is-hero" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={marksClass}>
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
