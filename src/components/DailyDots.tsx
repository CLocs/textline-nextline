import { DAILY_SIZE } from "../lib/game/dailyPick";

type Props = {
  /** How many of today's three are answered, 0 to 3. */
  done: number;
  /** Width in px. The art is 124 by 40. */
  size?: number;
  className?: string;
};

function bubblePath(x: number): string {
  return `M${x + 4} 4 H${x + 26} C${x + 31} 4 ${x + 34} 7 ${x + 34} 12 V22 C${x + 34} 27 ${x + 31} 30 ${x + 26} 30 H${x + 12} L${x + 5} 37 L${x + 6} 30 C${x + 2} 29 ${x} 26 ${x} 22 V12 C${x} 7 ${x + 1} 4 ${x + 4} 4 Z`;
}

/** Three small bubbles, ticked green as today's dailies are answered. Port of design/mascot-v1/dailies-*.svg. */
export function DailyDots({ done, size = 105, className }: Props) {
  const filled = Math.max(0, Math.min(DAILY_SIZE, Math.floor(done)));
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 124 40"
      width={size}
      height={Math.round((size * 40) / 124)}
      role="img"
      aria-label={`${filled} of ${DAILY_SIZE} daily quotes done`}
      focusable="false"
      className={["daily-dots", className].filter(Boolean).join(" ")}
    >
      {Array.from({ length: DAILY_SIZE }, (_, index) => {
        const x = 6 + index * 40;
        const isDone = index < filled;
        return (
          <g key={index}>
            <path
              d={bubblePath(x)}
              fill={isDone ? "#8BC53E" : "#fff"}
              stroke={isDone ? "#4E7A1E" : "#9AA29B"}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {isDone ? (
              <path
                d={`M${x + 10} 17 L${x + 15} 22 L${x + 24} 12`}
                fill="none"
                stroke="#fff"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
