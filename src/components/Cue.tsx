import type { CueMood } from "../lib/game/cueMood";

type Props = {
  mood: CueMood;
  /** Width in px. The art is 124 by 114. */
  size?: number;
  /** Spoken name. Without it Cue is decorative and hidden from screen readers. */
  title?: string;
  /** Head only: no corner badge, cropped to the bubble. For tiny inline marks. */
  headOnly?: boolean;
  className?: string;
};

const INK = "#2A3728";
const BUBBLE = "M44 14 H76 C97 14 108 27 108 46 V56 C108 75 97 88 76 88 H50 L30 106 L35 86 C20 82 12 71 12 56 V46 C12 27 23 14 44 14 Z";
const BADGE = "M84 2 H102 C110 2 116 7 116 15 C116 23 110 28 102 28 H96 L90 34 L90 28 C83 27 78 22 78 15 C78 7 83 2 84 2 Z";
const BADGE_TEXT = { textAnchor: "middle", fontFamily: "Arial,Helvetica,sans-serif", fontWeight: 900, fill: "#fff" } as const;

function Face({ mood }: { mood: CueMood }) {
  switch (mood) {
    case "done":
      return (
        <>
          <path d="M37 47 Q46 37 55 47" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M65 47 Q74 37 83 47" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M44 60 Q60 78 76 60 Z" fill={INK} />
          <path d="M50 66 Q60 73 70 66 Q60 70 50 66Z" fill="#F96F5D" />
          <ellipse cx="33" cy="58" rx="6" ry="4" fill="#FF9AAE" opacity=".8" />
          <ellipse cx="87" cy="58" rx="6" ry="4" fill="#FF9AAE" opacity=".8" />
        </>
      );
    case "asleep":
      return (
        <>
          <path d="M37 49 Q46 55 55 49" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M65 49 Q74 55 83 49" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="60" cy="69" rx="5" ry="4" fill={INK} />
        </>
      );
    case "urgent":
      return (
        <>
          <ellipse cx="46" cy="47" rx="10" ry="11" fill="#fff" />
          <ellipse cx="74" cy="47" rx="10" ry="11" fill="#fff" />
          <circle cx="48" cy="49" r="5" fill={INK} />
          <circle cx="72" cy="49" r="5" fill={INK} />
          <path d="M34 32 L55 39" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M86 32 L65 39" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M47 72 Q60 62 73 72" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </>
      );
    case "worried":
      return (
        <>
          <ellipse cx="46" cy="46" rx="10" ry="12" fill="#fff" />
          <circle cx="46" cy="50" r="5.5" fill={INK} />
          <circle cx="48" cy="48" r="1.8" fill="#fff" />
          <ellipse cx="74" cy="46" rx="10" ry="12" fill="#fff" />
          <circle cx="74" cy="50" r="5.5" fill={INK} />
          <circle cx="76" cy="48" r="1.8" fill="#fff" />
          <path d="M36 33 L54 29" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M66 29 L84 33" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M48 70 Q54 65 60 70 Q66 75 72 70" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M99 44 C95 51 95 55 99 56 C103 55 103 51 99 44 Z" fill="#CDEFFC" stroke="#1A6E94" strokeWidth="1.5" />
        </>
      );
    default:
      return (
        <>
          <ellipse cx="46" cy="46" rx="10" ry="12" fill="#fff" />
          <circle cx="47" cy="49" r="5.5" fill={INK} />
          <circle cx="49" cy="47" r="1.8" fill="#fff" />
          <ellipse cx="74" cy="46" rx="10" ry="12" fill="#fff" />
          <circle cx="75" cy="49" r="5.5" fill={INK} />
          <circle cx="77" cy="47" r="1.8" fill="#fff" />
          <circle cx="49" cy="68" r="4" fill={INK} />
          <circle cx="60" cy="68" r="4" fill={INK} />
          <circle cx="71" cy="68" r="4" fill={INK} />
        </>
      );
  }
}

function Badge({ mood }: { mood: CueMood }) {
  switch (mood) {
    case "done":
      return (
        <g>
          <path d={BADGE} fill="#8BC53E" stroke="#4E7A1E" strokeWidth="3" strokeLinejoin="round" />
          <path d="M90 15 L95 20 L104 10" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "asleep":
      return (
        <g>
          <path d={BADGE} fill="#A9B0AA" stroke="#6F7670" strokeWidth="3" strokeLinejoin="round" />
          <text x="97" y="20" fontSize="12" {...BADGE_TEXT}>
            z z
          </text>
        </g>
      );
    case "urgent":
      return (
        <g>
          <path d={BADGE} fill="#F96F5D" stroke="#912F56" strokeWidth="3" strokeLinejoin="round" />
          <text x="97" y="22" fontSize="16" {...BADGE_TEXT}>
            !
          </text>
        </g>
      );
    case "worried":
      return (
        <g>
          <path d={BADGE} fill="#F2B544" stroke="#9A6A12" strokeWidth="3" strokeLinejoin="round" />
          <text x="97" y="21" fontSize="12" {...BADGE_TEXT}>
            2h
          </text>
        </g>
      );
    default:
      return (
        <g>
          <path d={BADGE} fill="#8BC53E" stroke="#4E7A1E" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="90" cy="15" r="2.2" fill="#fff" />
          <circle cx="97" cy="15" r="2.2" fill="#fff" />
          <circle cx="104" cy="15" r="2.2" fill="#fff" />
        </g>
      );
  }
}

/** Cue, the speech-bubble mascot. Port of design/mascot-v1/cue-*.svg. */
export function Cue({ mood, size = 48, title, headOnly = false, className }: Props) {
  const asleep = mood === "asleep";
  const viewBox = headOnly ? "10 12 100 96" : "-2 -2 124 114";
  const height = headOnly ? Math.round((size * 96) / 100) : Math.round((size * 114) / 124);
  const a11y = title ? { role: "img", "aria-label": title } : { "aria-hidden": true as const };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={size}
      height={height}
      focusable="false"
      className={["cue", `cue-${mood}`, className].filter(Boolean).join(" ")}
      {...a11y}
    >
      <path
        d={BUBBLE}
        fill={asleep ? "#BFD9E5" : "#29ABE2"}
        stroke={asleep ? "#6F8E9C" : "#1A6E94"}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <Face mood={mood} />
      {headOnly ? null : <Badge mood={mood} />}
    </svg>
  );
}
