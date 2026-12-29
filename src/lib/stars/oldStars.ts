import { fetchMe } from "../auth/api.js";
import { getStoredUser, isLocalDevSession } from "../auth/session.js";
import { fetchMyStars, isStarApiEnabled, loveLine, starLine } from "./api.js";
import { isLoved, isStarred, listStars } from "./store.js";

const DONE_KEY = "textline-nextline-old-stars-uploaded";

/** Starring began Aug 30 2026 and the star API on Sep 2. Its deploy was still being fixed on Sep 13. */
const CLOUD_STARS_SINCE = "2026-09-14T00:00:00.000Z";

/**
 * Stars from before the star API exist only in the browser that made them. Send those once.
 * A star that came down from the account has no text here, so it is never sent back.
 */
export async function uploadOldStars(): Promise<void> {
  if (typeof localStorage === "undefined" || !isStarApiEnabled() || isLocalDevSession()) return;
  const userId = getStoredUser()?.id;
  if (!userId || localStorage.getItem(DONE_KEY)) return;

  const old = listStars().filter((star) => star.text && star.starredAt < CLOUD_STARS_SINCE);
  if (old.length > 0) {
    // With a dead session the star API would file these under the anonymous player instead.
    if ((await fetchMe())?.id !== userId) return;
    for (const titleId of new Set(old.map((star) => star.titleId))) {
      const remote = await fetchMyStars(titleId);
      if (!remote) return;
      const saved = new Set(remote.map((star) => star.lineIndex));
      for (const { lineIndex } of old.filter((star) => star.titleId === titleId)) {
        if (saved.has(lineIndex) || !isStarred(titleId, lineIndex)) continue;
        if (getStoredUser()?.id !== userId) return;
        const loved = isLoved(titleId, lineIndex);
        if (!(await starLine(titleId, lineIndex))) return;
        // The account may already hold its five loved lines. The star still counts.
        if (loved) await loveLine(titleId, lineIndex, true);
      }
    }
  }
  localStorage.setItem(DONE_KEY, "1");
}
