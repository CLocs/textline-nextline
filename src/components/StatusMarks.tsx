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
  /** Home, when the widget reads Start a streak: open today's three. */
  onStartStreak?: () => void;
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
  onStartStreak,
}: Props) {
  const streakText = compact ? streakCompactLabel(streak) : streakLabel(streak, doneToday);
  const marksClass = ["status-marks", compact ? "is-compact" : "", hero ? "is-hero" : ""]
    .filter(Boolean)
    .join(" ");
  const startStreak = hero && streak <= 0 && onStartStreak != null;
  const streakClass = "streak-badge status-mark status-mark-streak";
  return (
    <div className={marksClass}>
      {startStreak ? (
        <button
          type="button"
          className={streakClass}
          {...tierProps(markTier(streak, STREAK_MARKS))}
          onClick={onStartStreak}
        >
          {streakText}
        </button>
      ) : (
        <p className={streakClass} {...tierProps(markTier(streak, STREAK_MARKS))}>
          {streakText}
        </p>
      )}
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
