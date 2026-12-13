import { daysLabel, dmsLabel, minisLabel, perfectLabel, sharpLabel } from "../stats/badges.js";
import type { FriendListItem } from "./api.js";

export const HOME_FRIEND_LIMIT = 5;

export function friendInitials(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.slice(0, 2).map((word) => word.slice(0, 1));
  return letters.join("").toUpperCase();
}

export function friendFaceLabel(friend: FriendListItem): string {
  const streak = friend.streak > 0 ? `${friend.streak}-day streak` : "no streak";
  if (!friend.countsKnown) return `${friend.displayName}, ${streak}`;
  return [
    friend.displayName,
    streak,
    daysLabel(friend.dailiesPlayed),
    sharpLabel(friend.sharpPlays),
    minisLabel(friend.minisPlayed),
    perfectLabel(friend.perfectWeight),
    dmsLabel(friend.dmsCorrect),
  ].join(", ");
}

/** Highest current streak first. Ties follow the display name. */
export function bestFriends(friends: FriendListItem[], limit = HOME_FRIEND_LIMIT): FriendListItem[] {
  return [...friends]
    .sort(
      (a, b) =>
        b.streak - a.streak || a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" }),
    )
    .slice(0, limit);
}

/** Stand-ins for a dev server with no friend rows. Not used in a production build. */
export function sampleFriends(): FriendListItem[] {
  return [
    {
      userId: "sample-ada",
      displayName: "Ada Sample",
      streak: 8,
      avatarAt: null,
      minisPlayed: 14,
      dailiesPlayed: 21,
      perfectWeight: 40,
      dmsCorrect: 2,
      sharpPlays: 9,
      countsKnown: true,
    },
    {
      userId: "sample-bea",
      displayName: "Bea Sample",
      streak: 2,
      avatarAt: null,
      minisPlayed: 4,
      dailiesPlayed: 6,
      perfectWeight: 10,
      dmsCorrect: 0,
      sharpPlays: 1,
      countsKnown: true,
    },
    {
      userId: "sample-nico",
      displayName: "Nico Sample",
      streak: 30,
      doneToday: true,
      avatarAt: null,
      minisPlayed: 40,
      dailiesPlayed: 48,
      perfectWeight: 210,
      dmsCorrect: 5,
      sharpPlays: 22,
      countsKnown: true,
    },
  ];
}

/** Every friend, highest streak first. An empty dev list uses the samples. */
export function friendsToShow(list: FriendListItem[] | { error: string }, dev: boolean): FriendListItem[] {
  const real = Array.isArray(list) ? list : [];
  const people = real.length === 0 && dev ? sampleFriends() : real;
  return bestFriends(people, Math.max(people.length, 1));
}
