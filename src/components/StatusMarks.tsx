import { DAY_MARKS, SHARP_MARKS, STREAK_MARKS, markTier, streakLabel } from "../lib/stats/badges";
import type { PlayCounts } from "../lib/stats/counts";
import type { CSSProperties } from "react";
import { CUE_MOOD_COLORS, cueMoodLine, type CueMood } from "../lib/game/cueMood";
import { Cue } from "./Cue";
import { StatMark, isStatMarkName } from "./Icon";
import { StreakTicket } from "./StreakTicket";

type Props = {
  streak: number;
  doneToday?: boolean;
  counts: PlayCounts | null;
  /** Friend card: equal-width chips stacked under the name. */
  compact?: boolean;
  /** Friend card closed: streak and mini-As only. */
  brief?: boolean;
  /** Home and Profile record card: Cue's streak card on top, stat tiles below. */
  hero?: boolean;
  /** Home, when the widget reads Start a streak: open today's three. */
  onStartStreak?: () => void;
  /** Cue's face on the streak card. */
  mood?: CueMood;
  /** Small muted second line on the streak card, wide screens only (e.g. "2 of 3 today"). */
  subline?: string;
};

type Stat = {
  key: string;
  value: number;
  one: string;
  many: string;
  tier: number;
  accent?: "blue" | "wine";
};

/** The record's counts, in a fixed order. mini-As only when the API sent that tally. */
function statsOf(counts: PlayCounts): Stat[] {
  const stats: Stat[] = [
    {
      key: "dailies",
      value: counts.dailiesPlayed,
      one: "daily",
      many: "dailies",
      tier: markTier(counts.dailiesPlayed, DAY_MARKS),
      accent: "blue",
    },
  ];
  if (counts.sharpKnown) {
    stats.push({
      key: "sharp",
      value: counts.sharpPlays,
      one: "mini-A",
      many: "mini-As",
      tier: markTier(counts.sharpPlays, SHARP_MARKS),
      accent: "wine",
    });
  }
  stats.push(
    { key: "minis", value: counts.minisPlayed, one: "mini", many: "minis", tier: 0 },
    { key: "perfect", value: counts.perfectWeight, one: "Perfect", many: "Perfects", tier: 0 },
    { key: "dms", value: counts.dmsCorrect, one: "DM", many: "DMs", tier: 0 },
  );
  return stats;
}

/** Shown while counts are loading or unavailable, so the record keeps its shape. */
const PLACEHOLDER_STATS: Array<Pick<Stat, "key" | "many">> = [
  { key: "dailies", many: "dailies" },
  { key: "sharp", many: "mini-As" },
  { key: "minis", many: "minis" },
  { key: "perfect", many: "Perfects" },
  { key: "dms", many: "DMs" },
];

function tierProps(tier: number): { "data-tier"?: number } {
  return tier > 0 ? { "data-tier": tier } : {};
}

function StatTiles({ counts }: { counts: PlayCounts | null }) {
  if (!counts) {
    return (
      <ul className="stat-tiles is-pending" aria-label="Counts not available">
        {PLACEHOLDER_STATS.map((stat) => (
          <li key={stat.key} className={`stat-tile stat-tile-${stat.key}`} aria-hidden="true">
            {isStatMarkName(stat.key) ? <StatMark name={stat.key} className="stat-tile-mark" /> : null}
            <span className="stat-tile-num">–</span>
            <span className="stat-tile-label">{stat.many}</span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="stat-tiles">
      {statsOf(counts).map((stat) => (
        <li
          key={stat.key}
          className={`stat-tile stat-tile-${stat.key}${stat.accent ? ` is-${stat.accent}` : ""}`}
          aria-label={`${stat.value} ${stat.value === 1 ? stat.one : stat.many}`}
          {...tierProps(stat.tier)}
        >
          {isStatMarkName(stat.key) ? <StatMark name={stat.key} className="stat-tile-mark" /> : null}
          <span className="stat-tile-num" aria-hidden="true">
            {stat.value}
          </span>
          <span className="stat-tile-label" aria-hidden="true">
            {stat.value === 1 ? stat.one : stat.many}
          </span>
        </li>
      ))}
    </ul>
  );
}

function StatChips({ streak, counts, brief }: { streak: number; counts: PlayCounts | null; brief: boolean }) {
  const stats = counts ? statsOf(counts) : [];
  const shown = brief ? stats.filter((stat) => stat.key === "sharp") : stats;
  return (
    <ul className="stat-chips">
      <li
        className="stat-chip stat-chip-streak"
        aria-label={streak > 0 ? `${streak}-day streak` : "No streak"}
        {...tierProps(markTier(streak, STREAK_MARKS))}
      >
        <span className="stat-chip-num" aria-hidden="true">
          {Math.max(0, streak)}
        </span>
        <span className="stat-chip-label" aria-hidden="true">
          -day
        </span>
      </li>
      {shown.map((stat) => (
        <li
          key={stat.key}
          className={`stat-chip stat-chip-${stat.key}${stat.accent ? ` is-${stat.accent}` : ""}`}
          aria-label={`${stat.value} ${stat.value === 1 ? stat.one : stat.many}`}
          {...tierProps(stat.tier)}
        >
          {isStatMarkName(stat.key) ? <StatMark name={stat.key} className="stat-chip-mark" /> : null}
          <span className="stat-chip-num" aria-hidden="true">
            {stat.value}
          </span>
          <span className="stat-chip-label" aria-hidden="true">
            {stat.value === 1 ? stat.one : stat.many}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The Android tile's color for Cue's mood, as CSS variables for the card. */
function moodStyle(mood: CueMood): CSSProperties {
  const colors = CUE_MOOD_COLORS[mood];
  return { "--mood-bg": colors.bg, "--mood-ink": colors.ink } as CSSProperties;
}

export function StatusMarks({
  streak,
  doneToday = false,
  counts,
  compact = false,
  brief = false,
  hero = false,
  onStartStreak,
  mood = "waiting",
  subline,
}: Props) {
  const marksClass = ["status-marks", compact ? "is-compact" : "", hero ? "is-hero" : ""]
    .filter(Boolean)
    .join(" ");
  const startStreak = hero && streak <= 0 && onStartStreak != null;
  if (hero) {
    return (
      <div className={marksClass}>
        <div className={`streak-card${startStreak ? " has-start" : ""}`} data-mood={mood} style={moodStyle(mood)}>
          <Cue mood={mood} size={72} className="streak-card-cue" />
          <StreakTicket count={streak} size={100} className="streak-card-ticket" />
          <div className="streak-card-text">
            <p className="streak-card-line">
              {startStreak && mood === "asleep" ? "Cue's waiting for your first line" : cueMoodLine(mood)}
            </p>
            {subline ? <p className="streak-card-sub">{subline}</p> : null}
          </div>
          {startStreak ? (
            <button type="button" className="button primary streak-card-start" onClick={onStartStreak}>
              Start a streak
            </button>
          ) : null}
        </div>
        <StatTiles counts={counts} />
      </div>
    );
  }
  if (compact) {
    return (
      <div className={marksClass}>
        <StatChips streak={streak} counts={counts} brief={brief} />
      </div>
    );
  }
  return (
    <div className={marksClass}>
      <p className="streak-badge status-mark status-mark-streak" {...tierProps(markTier(streak, STREAK_MARKS))}>
        {streakLabel(streak, doneToday)}
      </p>
      <StatTiles counts={counts} />
    </div>
  );
}
