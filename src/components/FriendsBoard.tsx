import { useEffect, useState } from "react";
import { fetchFriends, type FriendListItem } from "../lib/friends/api";
import { friendsToShow } from "../lib/friends/faces";
import { FriendFaces } from "./FriendFaces";

type Props = {
  onBack: () => void;
};

export function FriendsBoard({ onBack }: Props) {
  const [friends, setFriends] = useState<FriendListItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetchFriends().then((list) => {
      if (cancelled) return;
      setFriends(friendsToShow(list, import.meta.env.DEV));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const samples = friends.some((friend) => friend.userId.startsWith("sample-"));

  return (
    <section className="panel friends-board">
      <button type="button" className="button ghost back-link" onClick={onBack}>
        ← Home
      </button>
      <h2>All friends</h2>
      {friends.length === 0 ? (
        <p className="muted">No friends yet.</p>
      ) : (
        <FriendFaces
          friends={friends}
          label="All friends"
          className="friend-faces-board"
          startOpen
          note={samples ? "Sample friends on this computer" : undefined}
        />
      )}
    </section>
  );
}
