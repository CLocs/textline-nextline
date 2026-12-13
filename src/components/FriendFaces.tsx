import { useEffect, useRef, useState } from "react";
import { fetchAvatarObjectUrl } from "../lib/auth/api";
import { friendFaceLabel, friendInitials } from "../lib/friends/faces";
import type { FriendListItem } from "../lib/friends/api";
import type { PlayCounts } from "../lib/stats/counts";
import { StatusMarks } from "./StatusMarks";
import { Cue } from "./Cue";

type Props = {
  friends: FriendListItem[];
  label?: string;
  className?: string;
  note?: string;
  /** Home row: one line of cards, with an arrow when more sit off to the side. */
  scroll?: boolean;
  /** Open every card on all six marks. */
  startOpen?: boolean;
  onAllFriends?: () => void;
};

function countsOf(friend: FriendListItem): PlayCounts | null {
  if (!friend.countsKnown) return null;
  return {
    minisPlayed: friend.minisPlayed,
    dailiesPlayed: friend.dailiesPlayed,
    perfectWeight: friend.perfectWeight,
    dmsCorrect: friend.dmsCorrect,
    sharpPlays: friend.sharpPlays,
    sharpKnown: true,
  };
}

function FriendFace({ friend, brief }: { friend: FriendListItem; brief: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const text = friend.doneToday ? `${friendFaceLabel(friend)}, finished today` : friendFaceLabel(friend);

  useEffect(() => {
    if (!friend.avatarAt) {
      setSrc(null);
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    void fetchAvatarObjectUrl(friend.userId).then((next) => {
      if (cancelled) {
        if (next) URL.revokeObjectURL(next);
        return;
      }
      url = next;
      setSrc(next);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [friend.userId, friend.avatarAt]);

  return (
    <article className="friend-status" aria-label={text}>
      <span className="friend-face" aria-hidden="true">
        {src ? (
          <img className="friend-face-photo" src={src} alt="" />
        ) : (
          <span className="friend-face-initials">{friendInitials(friend.displayName)}</span>
        )}
        {friend.doneToday ? <Cue mood="done" size={18} headOnly className="friend-face-cue" /> : null}
      </span>
      <span className="friend-status-name">{friend.displayName}</span>
      <StatusMarks streak={friend.streak} counts={countsOf(friend)} compact brief={brief} />
    </article>
  );
}

export function FriendFaces({
  friends,
  label = "Friends",
  className,
  note,
  scroll = false,
  startOpen = false,
  onAllFriends,
}: Props) {
  const [open, setOpen] = useState(startOpen);
  const scroller = useRef<HTMLUListElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el || !scroll) return;
    function measure() {
      const row = scroller.current;
      if (!row) return;
      setCanLeft(row.scrollLeft > 4);
      setCanRight(row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
    }
    measure();
    const frame = requestAnimationFrame(measure);
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [friends, open, scroll]);

  if (friends.length === 0) return null;
  const classes = className ? `friend-faces ${className}` : "friend-faces";
  const canExpand = friends.some((friend) => friend.countsKnown);

  function scrollByCard(direction: 1 | -1) {
    const row = scroller.current;
    if (!row) return;
    const card = row.querySelector("li");
    const width = card ? card.getBoundingClientRect().width + 10 : row.clientWidth * 0.8;
    row.scrollBy({ left: direction * width, behavior: "smooth" });
  }

  const list = (
    <ul ref={scroller} className={classes} aria-label={label}>
      {friends.map((friend) => (
        <li key={friend.userId}>
          <FriendFace friend={friend} brief={!open} />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="friend-faces-block">
      <div className="friend-faces-bar">
        {note ? <p className="muted friend-faces-note">{note}</p> : <span />}
        <div className="friend-faces-actions">
          {canExpand ? (
            <button
              type="button"
              className="button ghost"
              aria-expanded={open}
              onClick={() => setOpen((next) => !next)}
            >
              {open ? "Fewer marks" : "All marks"}
            </button>
          ) : null}
          {onAllFriends ? (
            <button type="button" className="button ghost" onClick={onAllFriends}>
              All friends
            </button>
          ) : null}
        </div>
      </div>
      {scroll ? (
        <div className="friend-row">
          {canLeft ? (
            <button
              type="button"
              className="friend-row-arrow is-left"
              aria-label="Previous friends"
              onClick={() => scrollByCard(-1)}
            >
              ‹
            </button>
          ) : null}
          {list}
          {canRight ? (
            <button
              type="button"
              className="friend-row-arrow is-right"
              aria-label="More friends"
              onClick={() => scrollByCard(1)}
            >
              ›
            </button>
          ) : null}
        </div>
      ) : (
        list
      )}
    </div>
  );
}
