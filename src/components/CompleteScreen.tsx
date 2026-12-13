import { useEffect, useState } from "react";
import type { Title } from "../types/content";
import { questionTotal, type GameRun } from "../lib/game/session";
import { fetchSharedRuns, type SharedRun } from "../lib/auth/api";
import { rateRun, shareCompletedRun, type Thumb } from "../lib/runs/api";
import { DailyMailPrompt } from "./DailyMailPrompt";
import { FavoriteQuote } from "./FavoriteQuote";
import { Icon } from "./Icon";

type Props = {
  title: Title;
  run: GameRun;
  shareId?: string | null;
  shareOwnerName?: string | null;
  persistedRunId?: string | null;
  onPlayAgain: () => void;
  onBack: () => void;
  /** After playing the rest of a star streak, offer a bigger round. */
  showKeepGoing?: boolean;
  onPlayThree?: () => void;
  onPlayMini?: () => void;
};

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

export function CompleteScreen({
  title,
  run,
  shareId,
  shareOwnerName,
  persistedRunId,
  onPlayAgain,
  onBack,
  showKeepGoing = false,
  onPlayThree,
  onPlayMini,
}: Props) {
  const totalQuestions = questionTotal(run, title);
  const finished = run.endReason !== "miss";
  const sessionLabel =
    shareId != null
      ? "Shared mini-game complete"
      : run.length === "mini"
        ? "Mini-game complete"
        : "Game complete";

  const [leaderboard, setLeaderboard] = useState<SharedRun[]>([]);
  const [thumb, setThumb] = useState<Thumb | null>(null);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [createdShareId, setCreatedShareId] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const favoriteLines =
    run.length === "mini" && run.endReason === "finished" ? (run.questionQueue ?? []) : [];
  const effectiveShareId = createdShareId ?? shareId ?? null;
  const canShareMini =
    run.length === "mini" &&
    Boolean(effectiveShareId || (persistedRunId && run.questionQueue?.length));

  useEffect(() => {
    if (!effectiveShareId) return;
    let cancelled = false;
    void fetchSharedRuns(effectiveShareId).then((runs) => {
      if (!cancelled) setLeaderboard(runs);
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveShareId]);

  async function handleThumb(next: Thumb) {
    if (!persistedRunId || ratingBusy) return;
    setRatingBusy(true);
    const ok = await rateRun(persistedRunId, next);
    setRatingBusy(false);
    if (ok) setThumb(next);
  }

  async function handleShare() {
    setShareBusy(true);
    setShareNote(null);

    if (effectiveShareId) {
      const url = playShareUrl(effectiveShareId);
      const copied = await copyShareUrl(url);
      setShareNote(copied ? "Link copied to clipboard." : url);
      setShareBusy(false);
      return;
    }

    if (!persistedRunId) {
      setShareNote("This game was not saved, so it cannot be shared yet.");
      setShareBusy(false);
      return;
    }

    const result = await shareCompletedRun(persistedRunId);
    if ("error" in result) {
      setShareNote(result.error);
      setShareBusy(false);
      return;
    }

    setCreatedShareId(result.shareId);
    const copied = await copyShareUrl(result.url);
    setShareNote(copied ? "Link copied to clipboard." : result.url);
    setShareBusy(false);
  }

  return (
    <section className="panel complete-panel">
      <DailyMailPrompt />
      <button type="button" className="button ghost back-link has-icon" onClick={onBack}>
        <Icon name="back" />
        Return to library
      </button>

      <h2>{finished ? sessionLabel : "Run over"}</h2>
      <p className="episode-label">{title.title}</p>
      {shareOwnerName && (
        <p className="muted">You played {shareOwnerName}&apos;s starred lines.</p>
      )}

      {!finished && (
        <p className="feedback wrong run-over-note">One miss ends the run in {run.mode} mode.</p>
      )}

      <dl className="score-grid">
        <div>
          <dt>Lines guessed</dt>
          <dd>
            {run.correctCount} / {totalQuestions}
          </dd>
        </div>
        <div>
          <dt>Wrong attempts</dt>
          <dd>{run.wrongCount}</dd>
        </div>
        <div>
          <dt>Skips</dt>
          <dd>{run.skipCount}</dd>
        </div>
      </dl>

      {favoriteLines.length > 0 ? (
        <FavoriteQuote title={title} lineIndices={favoriteLines} />
      ) : null}

      {persistedRunId && (
        <>
          <p className="muted">How was this game?</p>
          <div className="row">
            <button
              type="button"
              className={thumb === "up" ? "button primary thumb-up" : "button ghost thumb-up"}
              disabled={ratingBusy}
              aria-pressed={thumb === "up"}
              onClick={() => void handleThumb("up")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"
                />
              </svg>
              Thumbs up
            </button>
            <button
              type="button"
              className={thumb === "down" ? "button primary" : "button ghost"}
              disabled={ratingBusy}
              aria-pressed={thumb === "down"}
              onClick={() => void handleThumb("down")}
            >
              Thumbs down
            </button>
          </div>
        </>
      )}

      {effectiveShareId && leaderboard.length > 0 && (
        <div className="share-leaderboard">
          <h3>Scores on this share</h3>
          <ol className="share-leaderboard-list">
            {leaderboard.map((entry) => (
              <li key={`${entry.playerUserId}-${entry.completedAt}`}>
                <span className="share-leaderboard-name">{entry.displayName}</span>
                <span className="muted">
                  {entry.correctCount} correct · {entry.wrongCount} wrong · {entry.skipCount} skip
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="row complete-actions">
        <button type="button" className="button primary" onClick={onPlayAgain}>
          Play again
        </button>
        <button type="button" className="button ghost" onClick={onBack}>
          Return to library
        </button>
      </div>

      {canShareMini && (
        <>
          <button
            type="button"
            className="button ghost curate-link has-icon"
            disabled={shareBusy}
            onClick={() => void handleShare()}
          >
            <Icon name="share" />
            {shareBusy
              ? effectiveShareId
                ? "Copying link…"
                : "Creating link…"
              : "Share this mini-game with a friend"}
          </button>
          {shareNote && (
            <p className="share-message" role="status">
              {shareNote}
            </p>
          )}
        </>
      )}
      {showKeepGoing && onPlayThree && onPlayMini ? (
        <div className="row complete-actions">
          <button type="button" className="button primary" onClick={onPlayThree}>
            Play 3
          </button>
          <button type="button" className="button ghost" onClick={onPlayMini}>
            Mini-game
          </button>
        </div>
      ) : null}
    </section>
  );
}
