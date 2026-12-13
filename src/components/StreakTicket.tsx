type Props = {
  count: number;
  /** Width in px. The art is 120 by 72. */
  size?: number;
  /** Ticket shape only, for a count drawn beside it (like the Android tile). */
  bare?: boolean;
  className?: string;
};

const TICKET =
  "M8 6 H112 A4 4 0 0 1 116 10 V26 A10 10 0 0 0 116 46 V62 A4 4 0 0 1 112 66 H8 A4 4 0 0 1 4 62 V46 A10 10 0 0 0 4 26 V10 A4 4 0 0 1 8 6 Z";

/** Admit-one ticket with the streak count. Port of design/mascot-v1/streak-ticket.svg. */
export function StreakTicket({ count, size = 120, bare = false, className }: Props) {
  const shown = Math.max(0, Math.floor(count));
  const digits = String(shown).length;
  const fontSize = digits >= 4 ? 20 : digits === 3 ? 26 : 34;
  const baseline = digits >= 4 ? 44 : digits === 3 ? 46 : 50;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 72"
      width={size}
      height={Math.round((size * 72) / 120)}
      role="img"
      aria-label={`${shown}-day streak`}
      focusable="false"
      className={["streak-ticket", className].filter(Boolean).join(" ")}
    >
      <path d={TICKET} fill="#912F56" stroke="#5E1B36" strokeWidth="3" strokeLinejoin="round" />
      <path d="M86 12 V60" stroke="#fff" strokeWidth="2" strokeDasharray="4 4" opacity=".7" />
      {bare ? null : (
        <>
          <text
            x="46"
            y={baseline}
            textAnchor="middle"
            fontFamily="Arial Black,Arial,Helvetica,sans-serif"
            fontWeight="900"
            fontSize={fontSize}
            fill="#fff"
          >
            {shown}
          </text>
          <text
            x="101"
            y="40"
            textAnchor="middle"
            fontFamily="Arial,Helvetica,sans-serif"
            fontWeight="800"
            fontSize="10"
            fill="#fff"
            transform="rotate(-90 101 36)"
          >
            {shown === 1 ? "DAY" : "DAYS"}
          </text>
        </>
      )}
    </svg>
  );
}
