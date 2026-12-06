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

function FriendFace({ friend }: { friend: FriendListItem }) {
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
      <StatusMarks streak={friend.streak} counts={countsOf(friend)} compact />
    </article>
  );
}

export function FriendFaces({ friends, label = "Friends", className }: Props) {
  if (friends.length === 0) return null;
  const classes = className ? `friend-faces ${className}` : "friend-faces";
  return (
    <ul className={classes} aria-label={label}>
      {friends.map((friend) => (
        <li key={friend.userId}>
          <FriendFace friend={friend} />
        </li>
      ))}
    </ul>
  );
}
