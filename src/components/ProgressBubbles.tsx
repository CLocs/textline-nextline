import type { SlotState } from "../lib/game/progressMap";

type Props = {
  states: SlotState[];
  /** Streak link to the next bubble, by index. */
  connected?: boolean[];
  /** Height in px. Each bubble is 40 by 40 in the art. */
  height?: number;
  label?: string;
  className?: string;
};

const STEP = 40;

/** Speech-bubble outline, 34 wide, with its tail at the bottom left. From design/mascot-v1/dailies-*.svg. */
export function bubblePath(x: number): string {
  return `M${x + 4} 4 H${x + 26} C${x + 31} 4 ${x + 34} 7 ${x + 34} 12 V22 C${x + 34} 27 ${x + 31} 30 ${x + 26} 30 H${x + 12} L${x + 5} 37 L${x + 6} 30 C${x + 2} 29 ${x} 26 ${x} 22 V12 C${x} 7 ${x + 1} 4 ${x + 4} 4 Z`;
}

const LOOK: Record<SlotState, { fill: string; stroke: string; width: number }> = {
  correct: { fill: "#8BC53E", stroke: "#4E7A1E", width: 2.5 },
  skip: { fill: "#D9A5BA", stroke: "#B06A87", width: 2.5 },
  miss: { fill: "#D9A5BA", stroke: "#B06A87", width: 2.5 },
  current: { fill: "#fff", stroke: "#29ABE2", width: 3.5 },
  upcoming: { fill: "#fff", stroke: "#9AA29B", width: 2.5 },
};

function Mark({ state, x }: { state: SlotState; x: number }) {
  const line = { fill: "none", stroke: "#fff", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (state === "correct") return <path d={`M${x + 10} 17 L${x + 15} 22 L${x + 24} 12`} {...line} />;
  if (state === "skip") return <path d={`M${x + 11} 17 H${x + 23}`} {...line} />;
  if (state === "miss") return <path d={`M${x + 12} 12 L${x + 22} 22 M${x + 22} 12 L${x + 12} 22`} {...line} />;
  return null;
}

/** A row of quote bubbles for a short run: green tick, blue outline for the current one, empty ahead. */
export function ProgressBubbles({ states, connected = [], height = 32, label, className }: Props) {
  const width = states.length * STEP + 4;
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} 40`}
      width={Math.round((height * width) / 40)}
      height={height}
      focusable="false"
      className={["progress-bubbles", className].filter(Boolean).join(" ")}
      {...a11y}
    >
      {states.map((state, index) => {
        const x = 6 + index * STEP;
        const look = LOOK[state];
        return (
          <g key={index}>
            {connected[index] && index < states.length - 1 ? (
              <path d={`M${x + 34} 17 H${x + STEP}`} stroke="#636661" strokeWidth="2" strokeLinecap="round" opacity=".6" />
            ) : null}
            <path
              d={bubblePath(x)}
              fill={look.fill}
              stroke={look.stroke}
              strokeWidth={look.width}
              strokeLinejoin="round"
            />
            <Mark state={state} x={x} />
          </g>
        );
      })}
    </svg>
  );
}
