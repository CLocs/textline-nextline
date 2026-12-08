import { useEffect, useState } from "react";
import { fetchAvatarObjectUrl } from "../lib/auth/api";
import { friendFaceLabel, friendInitials } from "../lib/friends/faces";
import type { FriendListItem } from "../lib/friends/api";
import type { PlayCounts } from "../lib/stats/counts";
import { StatusMarks } from "./StatusMarks";

type Props = {
  friends: FriendListItem[];
  label?: string;
  className?: string;
  note?: string;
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
  const text = friendFaceLabel(friend);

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
      </span>
      <span className="friend-status-name">{friend.displayName}</span>
      <StatusMarks streak={friend.streak} counts={countsOf(friend)} compact brief={brief} />
    </article>
  );
}

export function FriendFaces({ friends, label = "Friends", className, note }: Props) {
  const [open, setOpen] = useState(false);
  if (friends.length === 0) return null;
  const classes = className ? `friend-faces ${className}` : "friend-faces";
  const canExpand = friends.some((friend) => friend.countsKnown);
  return (
    <div className="friend-faces-block">
      <div className="friend-faces-bar">
        {note ? <p className="muted friend-faces-note">{note}</p> : <span />}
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
      </div>
      <ul className={classes} aria-label={label}>
        {friends.map((friend) => (
          <li key={friend.userId}>
            <FriendFace friend={friend} brief={!open} />
          </li>
        ))}
      </ul>
    </div>
  );
}
