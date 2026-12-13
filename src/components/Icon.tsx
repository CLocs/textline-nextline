/**
 * Textline icon set v1. Drawn to match Cue; source art and generator in design/icons-v1.
 * Line icons are 24px, 2px round stroke, currentColor. Stat marks are 32px, two-tone like Cue.
 */
const LINE_ICONS = {
  home: (
    <>
      <path d="M3.5 11 L12 4 L20.5 11" /><path d="M5.5 9.5 V19 A1 1 0 0 0 6.5 20 H17.5 A1 1 0 0 0 18.5 19 V9.5" /><path d="M10 20 V15.5 A2 2 0 0 1 14 15.5 V20" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 L20.5 20.5" /><circle cx="8" cy="10.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="10.5" cy="10.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="13" cy="10.5" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  library: (
    <>
      <rect x="3.5" y="5" width="4.5" height="15" rx="1" /><rect x="9.5" y="5" width="4.5" height="15" rx="1" /><path d="M15.3 6.6 L19.4 5.5 L22.6 18.6 L18.5 19.7 Z" /><path d="M5.75 9 V10 M11.75 9 V10" />
    </>
  ),
  catalog: (
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="M8 8.5 H16 M8 12 H16 M8 15.5 H12.5" />
    </>
  ),
  chats: (
    <>
      <path d="M4 5.5 A2 2 0 0 1 6 3.5 H15 A2 2 0 0 1 17 5.5 V11 A2 2 0 0 1 15 13 H9 L5.5 16 V13 A2 2 0 0 1 4 11 Z" /><path d="M19.5 8.5 A1.5 1.5 0 0 1 20.5 10 V15 A2 2 0 0 1 19 17 V20 L15.5 17 H11.5 A2 2 0 0 1 9.5 15.5" />
    </>
  ),
  back: (
    <>
      <path d="M14.5 5.5 L8 12 L14.5 18.5" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8.5" r="4" /><path d="M4.5 20 C5.5 15.8 8.5 14 12 14 S18.5 15.8 19.5 20" />
    </>
  ),
  skip: (
    <>
      <path d="M3.5 17 C5.5 9 15.5 6.5 20 13" /><path d="M20.5 8.5 L20 13 L15.6 12.4" /><circle cx="12" cy="18.5" r="1.4" fill="currentColor" />
    </>
  ),
  reveal: (
    <>
      <path d="M2.5 12 C4.5 8 8 5.5 12 5.5 S19.5 8 21.5 12 C19.5 16 16 18.5 12 18.5 S4.5 16 2.5 12 Z" /><circle cx="12" cy="12" r="3" />
    </>
  ),
  share: (
    <>
      <path d="M8.5 9.5 H6.5 A2 2 0 0 0 4.5 11.5 V18.5 A2 2 0 0 0 6.5 20.5 H17.5 A2 2 0 0 0 19.5 18.5 V11.5 A2 2 0 0 0 17.5 9.5 H15.5" /><path d="M12 14.5 V3.5 M8 7.5 L12 3.5 L16 7.5" />
    </>
  ),
  previous: (
    <>
      <path d="M9 5 L4 10 L9 15" /><path d="M4 10 H14 A5.5 5.5 0 0 1 14 21 H11" />
    </>
  ),
  transcript: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.5 8 H15.5 M8.5 11.5 H15.5 M8.5 15 H13" />
    </>
  ),
  star: (
    <>
      <path d="M12 3.8 L14.4 8.8 L19.8 9.5 L15.8 13.2 L16.9 18.6 L12 16 L7.1 18.6 L8.2 13.2 L4.2 9.5 L9.6 8.8 Z" />
    </>
  ),
  love: (
    <>
      <path d="M12 19.5 C6 15.5 3.5 12.5 3.5 9.3 A4.3 4.3 0 0 1 12 7.6 A4.3 4.3 0 0 1 20.5 9.3 C20.5 12.5 18 15.5 12 19.5 Z" />
    </>
  ),
  quote: (
    <>
      <path fill="currentColor" stroke="none" d="M10 7 C7 8 5.5 10.5 5.5 13.5 V17 H10 V12.5 H7.6 C7.8 10.8 8.8 9.6 10.4 9 Z M18.5 7 C15.5 8 14 10.5 14 13.5 V17 H18.5 V12.5 H16.1 C16.3 10.8 17.3 9.6 18.9 9 Z" />
    </>
  ),
  right: (
    <>
      <path d="M5 12.5 L10 17.5 L19.5 7" />
    </>
  ),
  wrong: (
    <>
      <path d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5" />
    </>
  ),
};

export type IconName = keyof typeof LINE_ICONS;

/** Icons whose outline can fill in to show an on state (Starred, Loved). */
const FILLABLE: ReadonlySet<IconName> = new Set<IconName>(["star", "love"]);

type IconProps = {
  name: IconName;
  /** Fill the shape, for an on state. Star and Love only. */
  filled?: boolean;
  className?: string;
};

/** Decorative line icon. Sized by CSS (.icon, 1.15em); the button's text or aria-label names it. */
export function Icon({ name, filled = false, className }: IconProps) {
  return (
    <svg
      className={["icon", `icon-${name}`, className].filter(Boolean).join(" ")}
      viewBox="0 0 24 24"
      fill={filled && FILLABLE.has(name) ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {LINE_ICONS[name]}
    </svg>
  );
}

const STAT_MARKS = {
  streak: (
    <>
      <path d="M4 8 H28 A2 2 0 0 1 30 10 V13 A3 3 0 0 0 30 19 V22 A2 2 0 0 1 28 24 H4 A2 2 0 0 1 2 22 V19 A3 3 0 0 0 2 13 V10 A2 2 0 0 1 4 8 Z" fill="#912F56" stroke="#5E1B36" strokeWidth="2" strokeLinejoin="round" /><path d="M22 11 V21" stroke="#fff" strokeWidth="1.6" strokeDasharray="2 2" opacity=".75" /><path d="M12 11.5 L13.4 14.6 L16.6 15 L14.2 17.2 L14.9 20.4 L12 18.8 L9.1 20.4 L9.8 17.2 L7.4 15 L10.6 14.6 Z" fill="#fff" />
    </>
  ),
  dailies: (
    <>
      <path d="M9 7 H23 Q28 7 28 12 V19 Q28 24 23 24 H14.72 L8.72 29 L10.22 24 H9 Q4 24 4 19 V12 Q4 7 9 7 Z" fill="#29ABE2" stroke="#1A6E94" strokeWidth="2" strokeLinejoin="round" /><rect x="9" y="3.5" width="3" height="6" rx="1.5" fill="#1A6E94" /><rect x="20" y="3.5" width="3" height="6" rx="1.5" fill="#1A6E94" /><path d="M10.5 15.5 L14.5 19 L21.5 12" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  sharp: (
    <>
      <path d="M9 4 H23 Q28 4 28 9 V19 Q28 24 23 24 H14.72 L8.72 29 L10.22 24 H9 Q4 24 4 19 V9 Q4 4 9 4 Z" fill="#912F56" stroke="#5E1B36" strokeWidth="2" strokeLinejoin="round" /><path d="M11 19.5 L16 8.5 L21 19.5 M13 15.5 H19" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  minis: (
    <>
      <path d="M14 3 H25 Q29 3 29 7 V13 Q29 17 25 17 H19.32 L13.32 22 L14.82 17 H14 Q10 17 10 13 V7 Q10 3 14 3 Z" fill="#fff" stroke="#9AA29B" strokeWidth="2" strokeLinejoin="round" /><path d="M7 10 H19 Q23 10 23 14 V21 Q23 25 19 25 H12.600000000000001 L6.600000000000001 30 L8.100000000000001 25 H7 Q3 25 3 21 V14 Q3 10 7 10 Z" fill="#8BC53E" stroke="#4E7A1E" strokeWidth="2" strokeLinejoin="round" /><path d="M11 13.5 L17.5 17.5 L11 21.5 Z" fill="#fff" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
    </>
  ),
  perfect: (
    <>
      <path d="M10 19 L7 30 L11 28 L13 31 L15 21 Z" fill="#912F56" stroke="#5E1B36" strokeWidth="1.6" strokeLinejoin="round" /><path d="M22 19 L25 30 L21 28 L19 31 L17 21 Z" fill="#912F56" stroke="#5E1B36" strokeWidth="1.6" strokeLinejoin="round" /><circle cx="16" cy="13" r="10" fill="#8BC53E" stroke="#4E7A1E" strokeWidth="2" /><path d="M11.5 13.5 L14.8 16.6 L20.5 10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  dms: (
    <>
      <path d="M8 4 H24 Q29 4 29 9 V19 Q29 24 24 24 H14.280000000000001 L8.280000000000001 29 L9.780000000000001 24 H8 Q3 24 3 19 V9 Q3 4 8 4 Z" fill="#29ABE2" stroke="#1A6E94" strokeWidth="2" strokeLinejoin="round" /><rect x="9" y="9" width="14" height="10" rx="1.5" fill="#fff" /><path d="M9.8 9.8 L16 14.6 L22.2 9.8" fill="none" stroke="#1A6E94" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </>
  ),
};

export type StatMarkName = keyof typeof STAT_MARKS;

export function isStatMarkName(value: string): value is StatMarkName {
  return value in STAT_MARKS;
}

/** Two-tone stat mark: ticket, dailies, mini-A, minis, Perfect, DMs. Decorative. */
export function StatMark({ name, className }: { name: StatMarkName; className?: string }) {
  return (
    <svg
      className={["stat-mark", className].filter(Boolean).join(" ")}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      {STAT_MARKS[name]}
    </svg>
  );
}

export type ChoiceState = "idle" | "picked" | "correct" | "missed";

const CHOICE_BUBBLE = "M8 4 H24 Q29 4 29 9 V18 Q29 23 24 23 H14.280000000000001 L8.280000000000001 28 L9.780000000000001 23 H8 Q3 23 3 18 V9 Q3 4 8 4 Z";
const CHOICE_COLORS: Record<ChoiceState, { fill: string; stroke: string; ink: string }> = {
  idle: { fill: "#fff", stroke: "#9AA29B", ink: "#2A3728" },
  picked: { fill: "#E3F4FB", stroke: "#1A6E94", ink: "#1A6E94" },
  correct: { fill: "#8BC53E", stroke: "#4E7A1E", ink: "#fff" },
  missed: { fill: "#912F56", stroke: "#5E1B36", ink: "#fff" },
};

/** The A to D letter in a small Cue bubble: a check when right, a cross when missed. Decorative. */
export function ChoiceBubble({ letter, state }: { letter: string; state: ChoiceState }) {
  const c = CHOICE_COLORS[state];
  return (
    <svg className="choice-bubble" viewBox="0 0 32 32" aria-hidden="true" focusable="false" data-state={state}>
      <path d={CHOICE_BUBBLE} fill={c.fill} stroke={c.stroke} strokeWidth="2" strokeLinejoin="round" />
      {state === "correct" ? (
        <path d="M10.5 14.5 L14.5 18 L21.5 10.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : state === "missed" ? (
        <path d="M11.5 9.5 L20.5 18.5 M20.5 9.5 L11.5 18.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <text x="16" y="19.5" textAnchor="middle" fontFamily="Arial,Helvetica,sans-serif" fontWeight="800" fontSize="12" fill={c.ink}>
          {letter}
        </text>
      )}
    </svg>
  );
}

/** Choice state from the play screen's feedback. */
export function choiceState(opts: { picked: boolean; correct: boolean; missed: boolean }): ChoiceState {
  if (opts.correct) return "correct";
  if (opts.missed) return "missed";
  return opts.picked ? "picked" : "idle";
}
