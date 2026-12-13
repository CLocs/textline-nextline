import { bubbleGroups, type BubbleLink, type SlotState } from "../lib/game/progressMap";

type Props = {
  states: SlotState[];
  /** Sequence link to the next bubble, by index: back-to-back lines of one run. */
  connected?: boolean[];
  /** Height in px. Each bubble is 40 by 40 in the art. */
  height?: number;
  label?: string;
  className?: string;
};

/** Bubble art is 34 wide. */
const BUBBLE = 34;
/** Space between bubbles that stand apart. */
const GAP = 11;
/** Bubbles in one run sit closer, like grouped chat messages. */
const RUN_GAP = 6;

/** Speech-bubble outline, 34 wide, with its tail at the bottom left. From design/mascot-v1/dailies-*.svg. */
export function bubblePath(x: number): string {
  return `M${x + 4} 4 H${x + 26} C${x + 31} 4 ${x + 34} 7 ${x + 34} 12 V22 C${x + 34} 27 ${x + 31} 30 ${x + 26} 30 H${x + 12} L${x + 5} 37 L${x + 6} 30 C${x + 2} 29 ${x} 26 ${x} 22 V12 C${x} 7 ${x + 1} 4 ${x + 4} 4 Z`;
}

/** The same bubble without its tail, for every bubble in a run but the last. */
export function bubblePathNoTail(x: number): string {
  return `M${x + 4} 4 H${x + 26} C${x + 31} 4 ${x + 34} 7 ${x + 34} 12 V22 C${x + 34} 27 ${x + 31} 30 ${x + 26} 30 H${x + 8} C${x + 3} 30 ${x} 27 ${x} 22 V12 C${x} 7 ${x + 1} 4 ${x + 4} 4 Z`;
}

const LOOK: Record<SlotState, { fill: string; stroke: string; width: number }> = {
  correct: { fill: "#8BC53E", stroke: "#4E7A1E", width: 2.5 },
  skip: { fill: "#D9A5BA", stroke: "#B06A87", width: 2.5 },
  miss: { fill: "#D9A5BA", stroke: "#B06A87", width: 2.5 },
  current: { fill: "#fff", stroke: "#29ABE2", width: 3.5 },
  upcoming: { fill: "#fff", stroke: "#9AA29B", width: 2.5 },
};

const LINK_COLOR: Record<Exclude<BubbleLink, "none">, string> = {
  correct: "#4E7A1E",
  missed: "#B06A87",
  current: "#29ABE2",
  neutral: "#9AA29B",
};

function Mark({ state, x }: { state: SlotState; x: number }) {
  const line = { fill: "none", stroke: "#fff", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (state === "correct") return <path d={`M${x + 10} 17 L${x + 15} 22 L${x + 24} 12`} {...line} />;
  if (state === "skip") return <path d={`M${x + 11} 17 H${x + 23}`} {...line} />;
  if (state === "miss") return <path d={`M${x + 12} 12 L${x + 22} 22 M${x + 22} 12 L${x + 12} 22`} {...line} />;
  return null;
}

/**
 * A row of quote bubbles for a short run: green tick, blue outline for the current one, empty ahead.
 * Back-to-back lines (a sequence) sit closer, joined by a bar, and only the last one keeps its tail.
 */
export function ProgressBubbles({ states, connected = [], height = 32, label, className }: Props) {
  const groups = bubbleGroups(states, connected);
  const xs: number[] = [];
  let x = 6;
  for (let i = 0; i < states.length; i += 1) {
    xs.push(x);
    x += BUBBLE + (groups[i]!.link === "none" ? GAP : RUN_GAP);
  }
  const width = (xs[xs.length - 1] ?? 0) + BUBBLE + 4;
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
      {/* Connector bars first, so they sit behind the bubbles and show in the gaps. */}
      {groups.map(({ link }, index) =>
        link === "none" ? null : (
          <path
            key={`link-${index}`}
            className={`progress-bubble-link is-${link}`}
            d={`M${xs[index]! + BUBBLE / 2} 17 H${xs[index + 1]! + BUBBLE / 2}`}
            stroke={LINK_COLOR[link]}
            strokeWidth="4"
            strokeLinecap="round"
          />
        ),
      )}
      {states.map((state, index) => {
        const bx = xs[index]!;
        const look = LOOK[state];
        return (
          <g key={index}>
            <path
              d={groups[index]!.tail ? bubblePath(bx) : bubblePathNoTail(bx)}
              fill={look.fill}
              stroke={look.stroke}
              strokeWidth={look.width}
              strokeLinejoin="round"
            />
            <Mark state={state} x={bx} />
          </g>
        );
      })}
    </svg>
  );
}
