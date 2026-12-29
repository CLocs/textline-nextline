import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { CatalogEntry } from "../types/content";
import type { AuthUser } from "../lib/auth/session";
import {
  fetchDailyMailPreference,
  fetchSharedRuns,
  setDailyMailPreference,
  updateMyDisplayName,
} from "../lib/auth/api";
import { fetchMyRuns, shareCompletedRun, type StoredRun } from "../lib/runs/api";
import { fetchMyParallelPacks, type AnalogyPack } from "../lib/parallels/api";
import { cohortSummary } from "../lib/runs/cohort";
import { historyTitleLabel, summarizeRuns } from "../lib/content/playedRails";
import { gameModeLabel, type GameMode } from "../types/game";
import type { ProfileTab } from "../lib/routing/hash";
import { FriendsPanel } from "./FriendsPanel";
import { ProfileAvatar } from "./ProfileAvatar";
import { ChatsList } from "./ChatsList";
import { useChatsUnreadCount } from "../lib/chats/useChatsUnreadCount";
import { loadStreak, readLocalStreak } from "../lib/game/dailyClient";
import { liveStreak } from "../lib/game/dailyStreak";
import { cueMood } from "../lib/game/cueMood";
import { todayIso } from "../lib/game/dailyPick";
import { fetchPlayCounts, type PlayCounts } from "../lib/stats/counts";
import { syncLineNotes, useLineNoteSync } from "../lib/watch/lineNotesSync";
import { StatusMarks } from "./StatusMarks";
import { Icon } from "./Icon";

type Props = {
  user: AuthUser;
  tab: ProfileTab;
  entries: CatalogEntry[];
  onTab: (tab: ProfileTab) => void;
  onBack: () => void;
  onUpdated: (user: AuthUser) => void;
  onPlayShare: (shareId: string) => void;
  onOpenParallel: (packId: string) => void;
  onOpenDm: (peerUserId: string, displayName: string) => void;
  onOpenGroup: (groupId: string, name: string) => void;
  onLogout: () => void;
};

function modeLabel(mode: GameMode): string {
  return gameModeLabel(mode);
}

function gameLabel(run: StoredRun): string {
  const length = run.length === "mini" ? "Mini" : "Full";
  return `${length} · ${modeLabel(run.mode)}`;
}

function thumbLabel(thumb: StoredRun["thumb"]): string | null {
  if (thumb === "up") return "Thumbs up";
  if (thumb === "down") return "Thumbs down";
  return null;
}

function scoreLabel(run: StoredRun): string {
  const score = `${run.correctCount} / ${run.questionTotal} · ${run.wrongCount} wrong · ${run.skipCount} skip`;
  const thumb = thumbLabel(run.thumb);
  return thumb ? `${score} · ${thumb}` : score;
}

function canShareMini(run: StoredRun): boolean {
  return run.length === "mini" && Boolean(run.shareId || run.questionQueue?.length);
}

function playShareUrl(shareId: string): string {
  return `${window.location.origin}/#/play/${shareId}`;
}

async function copyShareUrl(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}

function HistoryMatchRow({
  run,
  entries,
}: {
  run: StoredRun;
  entries: CatalogEntry[];
}) {
  const [shareId, setShareId] = useState(run.shareId);
  const [cohortLine, setCohortLine] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    setShareId(run.shareId);
  }, [run.shareId]);

  useEffect(() => {
    if (!shareId) {
      setCohortLine(null);
      return;
    }
    let cancelled = false;
    void fetchSharedRuns(shareId).then((players) => {
      if (cancelled) return;
      setCohortLine(cohortSummary(players, run.questionTotal));
    });
    return () => {
      cancelled = true;
    };
  }, [shareId, run.questionTotal]);

  async function handleShare() {
    setShareBusy(true);
    setShareNote(null);
    if (shareId) {
      const url = playShareUrl(shareId);
      const copied = await copyShareUrl(url);
      setShareNote(copied ? `Link copied: ${url}` : url);
      setShareBusy(false);
      return;
    }

    const result = await shareCompletedRun(run.id);
    if ("error" in result) {
      setShareNote(result.error);
      setShareBusy(false);
      return;
    }

    setShareId(result.shareId);
    const copied = await copyShareUrl(result.url);
    setShareNote(copied ? `Link copied: ${result.url}` : result.url);
    setShareBusy(false);
  }

  return (
    <div className="history-match">
      <div className="title-card">
        <span className="title-card-name">
          {gameLabel(run)} · {historyTitleLabel(run.titleId, entries)}
        </span>
        <span className="title-card-meta">{scoreLabel(run)}</span>
      </div>
      {canShareMini(run) && (
        <div className="history-match-footer">
          <button
            type="button"
            className="button ghost"
            disabled={shareBusy}
            onClick={() => void handleShare()}
          >
            {shareBusy ? "Sharing…" : shareId ? "Copy share link" : "Share"}
          </button>
          {cohortLine && <p className="history-match-cohort">{cohortLine}</p>}
          {shareNote && <p className="share-message">{shareNote}</p>}
        </div>
      )}
    </div>
  );
}

function LineNotesStatus() {
  const { phase, total, pending } = useLineNoteSync();
  if (phase === "off" && total === 0) return null;
  const count = (n: number) => `${n} line note${n === 1 ? "" : "s"}`;
  const change = `${pending} line note change${pending === 1 ? "" : "s"}`;
  return (
    <div className="line-notes-status" role="status">
      <p className="muted">
        {phase === "off"
          ? `${count(total)} on this device. Sign in to save them to your account.`
          : phase === "syncing"
            ? "Saving line notes to your account…"
            : phase === "saved"
              ? total === 0
                ? "No line notes yet."
                : `${count(total)} saved to your account.`
              : pending > 0
                ? `${change} only on this device so far.`
                : "Could not check your line notes."}
      </p>
      {phase === "failed" ? (
        <button type="button" className="button ghost" onClick={() => void syncLineNotes()}>
          {pending > 0 ? "Upload now" : "Try again"}
        </button>
      ) : null}
    </div>
  );
}

export function ProfileScreen({
  user,
  tab,
  entries,
  onTab,
  onBack,
  onUpdated,
  onPlayShare,
  onOpenParallel,
  onOpenDm,
  onOpenGroup,
  onLogout,
}: Props) {
  const chatsUnread = useChatsUnreadCount();
  const [runs, setRuns] = useState<StoredRun[]>([]);
  const [packs, setPacks] = useState<AnalogyPack[]>([]);
  const [packsLoading, setPacksLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(user.displayName ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dailyMail, setDailyMail] = useState(false);
  const [dailyMailReady, setDailyMailReady] = useState(false);
  const [dailyMailSaving, setDailyMailSaving] = useState(false);
  const [dailyMailError, setDailyMailError] = useState<string | null>(null);
  const [streak, setStreak] = useState(readLocalStreak);
  const [counts, setCounts] = useState<PlayCounts | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadStreak().then((next) => {
      if (!cancelled) setStreak(next);
    });
    void fetchPlayCounts().then((next) => {
      if (!cancelled) setCounts(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchMyRuns().then((next) => {
      if (cancelled) return;
      setRuns(next);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (tab !== "parallels") return;
    let cancelled = false;
    setPacksLoading(true);
    void fetchMyParallelPacks().then((result) => {
      if (cancelled) return;
      setPacksLoading(false);
      setPacks(Array.isArray(result) ? result : []);
    });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  useEffect(() => {
    setDraft(user.displayName ?? "");
  }, [user.displayName]);

  useEffect(() => {
    if (tab !== "account") return;
    let cancelled = false;
    void fetchDailyMailPreference().then((result) => {
      if (cancelled) return;
      setDailyMailReady(true);
      if ("optedIn" in result) {
        setDailyMail(result.optedIn);
        setDailyMailError(null);
      } else {
        setDailyMailError(result.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  async function handleDailyMail(next: boolean) {
    setDailyMailSaving(true);
    setDailyMailError(null);
    const result = await setDailyMailPreference(next);
    setDailyMailSaving(false);
    if ("error" in result) {
      setDailyMailError(result.error);
      return;
    }
    setDailyMail(result.optedIn);
  }

  const stats = useMemo(() => summarizeRuns(runs, entries), [runs, entries]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const result = await updateMyDisplayName(draft);
    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    onUpdated(result.user);
  }

  return (
    <section className="panel">
      <div className="section-header">
        <button type="button" className="button ghost back-link has-icon" onClick={onBack}>
          <Icon name="back" />
          Library
        </button>
        <h2>Profile</h2>
        <p className="muted">{user.email}</p>
      </div>

      <div className="row">
        <button
          type="button"
          className={tab === "account" ? "button primary" : "button ghost"}
          onClick={() => onTab("account")}
        >
          Account
        </button>
        <button
          type="button"
          className={tab === "history" ? "button primary" : "button ghost"}
          onClick={() => onTab("history")}
        >
          Match history
        </button>
        <button
          type="button"
          className={tab === "stats" ? "button primary" : "button ghost"}
          onClick={() => onTab("stats")}
        >
          Game stats
        </button>
        <button
          type="button"
          className={tab === "friends" ? "button primary" : "button ghost"}
          onClick={() => onTab("friends")}
        >
          Friends
        </button>
        <button
          type="button"
          className={tab === "chats" || tab === "inbox" ? "button primary" : "button ghost"}
          onClick={() => onTab("chats")}
        >
          Chats
          {chatsUnread > 0 ? <span className="inbox-tab-badge">{chatsUnread}</span> : null}
        </button>
        <button
          type="button"
          className={tab === "parallels" ? "button primary" : "button ghost"}
          onClick={() => onTab("parallels")}
        >
          Parallels
        </button>
      </div>

      {tab === "account" && (
        <>
          <section className="status-banner profile-status" aria-label="Your record">
            <StatusMarks
              streak={liveStreak(streak)}
              doneToday={streak.lastCompletedOn === todayIso()}
              counts={counts}
              hero
              mood={cueMood({
                streak: streak.streak,
                lastCompletedOn: streak.lastCompletedOn,
                doneToday: streak.lastCompletedOn === todayIso(),
              })}
            />
          </section>
          <ProfileAvatar user={user} onUpdated={onUpdated} />
          <form className="auth-name-form" onSubmit={(event) => void handleSave(event)}>
            <label htmlFor="profile-display-name">Display name</label>
            <input
              id="profile-display-name"
              type="text"
              maxLength={40}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Your name"
            />
            <button type="submit" className="button primary" disabled={saving || !draft.trim()}>
              {saving ? "Saving…" : "Save"}
            </button>
            {error && (
              <p className="feedback wrong" role="alert">
                {error}
              </p>
            )}
          </form>
          <label className="daily-mail-opt">
            <input
              type="checkbox"
              checked={dailyMail}
              disabled={!dailyMailReady || dailyMailSaving}
              onChange={(event) => void handleDailyMail(event.target.checked)}
            />
            <span>
              <span className="daily-mail-opt-title">Email me today’s three</span>
              <span className="muted">One email each morning. Tap a card to play that question, then the next, then wrap.</span>
            </span>
          </label>
          {dailyMailError ? (
            <p className="feedback wrong" role="alert">
              {dailyMailError}
            </p>
          ) : null}
          <LineNotesStatus />
          <button type="button" className="button ghost profile-logout" onClick={onLogout}>
            Log out
          </button>
        </>
      )}

      {tab === "history" && (
        <>
          {loading ? (
            <p className="muted">Loading matches…</p>
          ) : runs.length === 0 ? (
            <p className="empty">No games recorded yet. Finish a run to see it here.</p>
          ) : (
            <ul className="title-list">
              {runs.map((run) => (
                <li key={run.id}>
                  <HistoryMatchRow run={run} entries={entries} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {tab === "stats" && (
        <>
          {loading ? (
            <p className="muted">Loading stats…</p>
          ) : (
            <>
              <dl className="score-grid">
                <div>
                  <dt>Games played</dt>
                  <dd>{stats.gamesPlayed}</dd>
                </div>
                <div>
                  <dt>Lines guessed</dt>
                  <dd>{stats.linesGuessed}</dd>
                </div>
                <div>
                  <dt>Titles touched</dt>
                  <dd>{stats.titlesTouched}</dd>
                </div>
              </dl>
              {stats.mostPlayed.length > 0 && (
                <div className="library-group">
                  <h3 className="library-group-heading">Most played</h3>
                  <ul className="title-list">
                    {stats.mostPlayed.map((row) => (
                      <li key={row.label}>
                        <div className="title-card">
                          <span className="title-card-name">{row.label}</span>
                          <span className="title-card-meta">
                            {row.playCount} game{row.playCount === 1 ? "" : "s"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </>
      )}
      {tab === "friends" && <FriendsPanel user={user} />}
      {(tab === "chats" || tab === "inbox") && (
        <ChatsList onOpenDm={onOpenDm} onOpenGroup={onOpenGroup} />
      )}
      {tab === "parallels" && (
        <>
          <p className="muted">
            Quote-parallel packs you saved from Curate (3–500 lines). Open a pack to play it or propose
            catalog connections.
          </p>
          {packsLoading ? (
            <p className="muted">Loading packs…</p>
          ) : packs.length === 0 ? (
            <p className="empty">No parallel packs yet. Select lines in Curate → Save as parallel pack.</p>
          ) : (
            <ul className="title-list">
              {packs.map((pack) => {
                const entry = entries.find((e) => e.id === pack.titleId);
                return (
                  <li key={pack.id}>
                    <button
                      type="button"
                      className="title-card"
                      onClick={() => onOpenParallel(pack.id)}
                    >
                      <span className="title-card-name">{pack.name}</span>
                      <span className="title-card-meta">
                        {entry?.title ?? pack.titleId} · {pack.lineIndices.length} lines
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
