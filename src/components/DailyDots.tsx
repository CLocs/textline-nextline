import { DAILY_SIZE } from "../lib/game/dailyPick";
import { ProgressBubbles } from "./ProgressBubbles";

type Props = {
  /** How many of today's three are answered, 0 to 3. */
  done: number;
  /** Height in px. */
  height?: number;
  className?: string;
};

/** Three small bubbles, ticked green as today's dailies are answered. */
export function DailyDots({ done, height = 20, className }: Props) {
  const filled = Math.max(0, Math.min(DAILY_SIZE, Math.floor(done)));
  return (
    <ProgressBubbles
      states={Array.from({ length: DAILY_SIZE }, (_, index) => (index < filled ? "correct" : "upcoming"))}
      height={height}
      label={`${filled} of ${DAILY_SIZE} daily quotes done`}
      className={["daily-dots", className].filter(Boolean).join(" ")}
    />
  );
}
