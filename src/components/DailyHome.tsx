import { useEffect, useMemo, useState } from "react";
import type { CatalogEntry } from "../types/content";
import { getTitle } from "../lib/content/browser";
import { getLine } from "../lib/content/lines";
import { DAILY_SIZE, lineKey, todayIso, type DailyLine } from "../lib/game/dailyPick";
import { loadTodaysCards, loadTodaysQuote } from "../lib/game/dailyLoad";
import { loadStreak, readLocalStreak } from "../lib/game/dailyClient";
import { liveStreak } from "../lib/game/dailyStreak";
import { cueMood } from "../lib/game/cueMood";
import { readDailyAnswered } from "../lib/game/dailyAnswered";
import { Cue } from "./Cue";
import { DailyDots } from "./DailyDots";
import { homeTilePayload, pushHomeTile } from "../lib/shell/homeTile";
import { getSessionToken, isLocalDevSession, isLoggedIn } from "../lib/auth/session";
import { framedMovies, framedTitleIds, rotatePlayedMovie, sampleFramedMovies } from "../lib/game/playNow";
import { coverStillLineIndex } from "../lib/content/stillsCover";
import { fetchFriends, type FriendListItem } from "../lib/friends/api";
import { friendsToShow } from "../lib/friends/faces";
import { fetchPlayCounts, type PlayCounts } from "../lib/stats/counts";
import { StatusMarks } from "./StatusMarks";
import { FriendFaces } from "./FriendFaces";
import { PosterArt } from "./PosterArt";
import { QuoteImageExportModal } from "./QuoteImageExportModal";
import { VisitQuote } from "./VisitQuote";

type Props = {
  entries: CatalogEntry[];
  onPlay: (startIndex: number) => void;
  onPlayInstant: () => void;
  onPlayMovie: (entry: CatalogEntry) => void;
  onAnswerQuote: (line: DailyLine) => void;
  onAllFriends: () => void;
};

let shownMovies: CatalogEntry[] | null = null;
let playedMovieId: string | null = null;

function moviesForVisit(movies: CatalogEntry[]): CatalogEntry[] {
  if (shownMovies && playedMovieId) {
    const next = rotatePlayedMovie(movies, shownMovies, playedMovieId);
    playedMovieId = null;
    if (next.length > 0 && next.every((shown) => movies.some((movie) => movie.id === shown.id))) {
      shownMovies = next;
      return shownMovies;
    }
  }
  if (
    shownMovies &&
    shownMovies.length > 0 &&
    shownMovies.every((shown) => movies.some((movie) => movie.id === shown.id))
  ) {
    return shownMovies;
  }
  shownMovies = sampleFramedMovies(movies, [], 2);
  return shownMovies;
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        d="M20 12a8 8 0 1 1-2.3-5.7"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M20 4v5h-5"
      />
    </svg>
  );
}

function StandaloneQuote({ line, onExport }: { line: DailyLine; onExport: () => void }) {
  const title = getTitle(line.titleId);
  const prompt = title ? getLine(title, line.lineIndex) : undefined;
  return (
    <div className="daily-quote-row">
      <div className="title-card daily-card daily-standalone">
        <PosterArt
          titleId={line.titleId}
          title={title?.title ?? "A quote"}
          lineIndex={line.lineIndex}
          fallback="hide"
          className="title-card-still"
        />
        <span className="title-card-copy">
          <span className="daily-today-label">A quote</span>
          <span className="title-card-name">
            {prompt ? snippet(prompt.text) : "A quote"}
          </span>
          <span className="muted">{title?.title ?? ""}</span>
          <button type="button" className="button ghost daily-quote-export" onClick={onExport}>
            Export image
          </button>
        </span>
      </div>
    </div>
  );
}

function snippet(text: string): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  return trimmed.length > 90 ? `${trimmed.slice(0, 87)}…` : trimmed;
}

export function DailyHome({ entries, onPlay, onPlayInstant, onPlayMovie, onAnswerQuote, onAllFriends }: Props) {
  const [streak, setStreak] = useState(readLocalStreak);
  const [counts, setCounts] = useState<PlayCounts | null>(null);
  const [cards, setCards] = useState<DailyLine[] | null>(null);
  const [standalone, setStandalone] = useState<DailyLine | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [faces, setFaces] = useState<FriendListItem[]>([]);
  const [quotesOpen, setQuotesOpen] = useState(
    () => readLocalStreak().lastCompletedOn !== todayIso(),
  );
  const movies = useMemo(() => framedMovies(entries, framedTitleIds()), [entries]);
  const [pair, setPair] = useState<CatalogEntry[]>(() => moviesForVisit(movies));
  const today = todayIso();
  const doneToday = streak.lastCompletedOn === today;
  /** The stored row keeps its count after a missed day; show what still stands today. */
  const streakCount = liveStreak(streak, today);
  const [now, setNow] = useState(() => new Date());
  const mood = cueMood({
    streak: streak.streak,
    lastCompletedOn: streak.lastCompletedOn,
    doneToday,
    now,
  });
  const showQuotes = !doneToday || quotesOpen;
  const [answered] = useState(() => readDailyAnswered());
  const answeredCount = doneToday
    ? DAILY_SIZE
    : Math.min(DAILY_SIZE, (cards ?? []).filter((card) => answered.has(lineKey(card))).length);

  useEffect(() => {
    let cancelled = false;
    void loadStreak().then((next) => {
      if (!cancelled) setStreak(next);
    });
    void loadTodaysCards().then((next) => {
      if (!cancelled) setCards(next);
    });
    void loadTodaysQuote().then((next) => {
      if (!cancelled) setStandalone(next);
    });
    void fetchFriends().then((list) => {
      if (cancelled) return;
      setFaces(friendsToShow(list, import.meta.env.DEV));
    });
    void fetchPlayCounts().then((next) => {
      if (!cancelled) setCounts(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    // Cue worries at 22:00 and panics at 23:30: keep the clock fresh while Home is open.
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const global = cards?.find((card) => card.slot === "global");
    const title = global ? getTitle(global.titleId) : undefined;
    const prompt = title && global ? getLine(title, global.lineIndex) : undefined;
    void pushHomeTile(
      homeTilePayload({
        loggedIn: isLoggedIn(),
        localDev: isLocalDevSession(),
        token: getSessionToken(),
        apiBase: import.meta.env.VITE_API_URL ?? null,
        streak: liveStreak(streak),
        lastCompletedOn: streak.lastCompletedOn,
        line: prompt?.text ?? "",
        showTitle: title?.title ?? "",
      }),
    );
  }, [cards, streak]);

  return (
    <>
      <div className="home-top">
        <div className="section-header">
          <h2>Home</h2>
        </div>
        <section className="status-banner" aria-label="Your record">
          <StatusMarks
            streak={streakCount}
            doneToday={doneToday}
            counts={counts}
            hero
            mood={mood}
            subline={`${answeredCount} of ${DAILY_SIZE} today`}
            onStartStreak={streakCount <= 0 ? () => onPlay(0) : undefined}
          />
        </section>
        <FriendFaces
          friends={faces}
          label="Friends"
          className="home-friend-faces"
          scroll
          note={faces.some((friend) => friend.userId.startsWith("sample-")) ? "Sample friends on this computer" : undefined}
          onAllFriends={onAllFriends}
        />
      </div>

      <section className="panel home-section home-daily">
        <div className="daily-fold-header">
          <h3 className="library-group-heading">Today&apos;s Daily Quotes</h3>
          <span className="daily-progress">
            <DailyDots done={answeredCount} />
            <span className="daily-progress-text" aria-hidden="true">
              {answeredCount} of {DAILY_SIZE}
            </span>
          </span>
          {doneToday ? (
            <button
              type="button"
              className="button ghost"
              aria-expanded={quotesOpen}
              onClick={() => setQuotesOpen((open) => !open)}
            >
              {quotesOpen ? "Hide" : "Show"}
            </button>
          ) : null}
        </div>
        {!showQuotes ? (
          <p className="muted daily-folded-note">Finished for today. Show the quotes to play one again.</p>
        ) : cards === null ? (
          <p className="muted">Loading today’s three…</p>
        ) : cards.length === 0 ? (
          <p className="muted">No framed quotes lined up for today.</p>
        ) : (
          <>
          <ul className="title-list">
            {cards.map((card, index) => {
              const title = getTitle(card.titleId);
              const prompt = title ? getLine(title, card.lineIndex) : undefined;
              const isLineOfDay = card.slot === "global";
              return (
                <li key={lineKey(card)} className="daily-quote-row">
                  <button
                    type="button"
                    className={`title-card daily-card${isLineOfDay ? " is-today" : ""}`}
                    onClick={() => onPlay(index)}
                  >
                    <PosterArt
                      titleId={card.titleId}
                      title={title?.title ?? "Today"}
                      lineIndex={card.lineIndex}
                      fallback="hide"
                      className="title-card-still"
                    />
                    <span className="title-card-copy">
                      {isLineOfDay ? (
                        <span className="daily-today-label daily-today-cue">
                          <Cue mood="waiting" size={20} headOnly />
                          Line of the day
                        </span>
                      ) : null}
                      <span className="title-card-name">
                        {prompt ? snippet(prompt.text) : `Question ${index + 1}`}
                      </span>
                      <span className="muted">{title?.title ?? `Question ${index + 1}`}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {standalone ? (
            <StandaloneQuote line={standalone} onExport={() => setExportOpen(true)} />
          ) : null}
          </>
        )}
      </section>
      {exportOpen && standalone ? (
        <QuoteImageExportModal
          titleId={standalone.titleId}
          lineIndex={standalone.lineIndex}
          focusThisLine
          onClose={() => setExportOpen(false)}
        />
      ) : null}

      <section className="panel home-section">
        <VisitQuote onAnswer={onAnswerQuote} />
        <div className="play-now">
          <h3 className="library-group-heading">Play now</h3>
          <div className="play-now-actions">
            <button type="button" className="button primary play-now-play" onClick={onPlayInstant}>
              Play 3
            </button>
            <p className="muted">Three quotes, right now. Not today’s daily.</p>
          </div>
          {pair.length > 0 ? (
            <>
              <div className="daily-fold-header play-now-movies-header">
                <h3 className="library-group-heading">Two movies</h3>
                <button
                  type="button"
                  className="button ghost play-now-refresh"
                  aria-label="Other movies"
                  title="Other movies"
                  disabled={movies.length <= 2}
                  onClick={() => {
                    shownMovies = sampleFramedMovies(movies, pair.map((entry) => entry.id), 2);
                    setPair(shownMovies);
                  }}
                >
                  <RefreshIcon />
                </button>
              </div>
              <ul className="play-now-movies">
                {pair.map((entry) => {
                  const lineIndex = coverStillLineIndex(entry.id);
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        className="title-card"
                        onClick={() => {
                          playedMovieId = entry.id;
                          onPlayMovie(entry);
                        }}
                      >
                        {lineIndex != null ? (
                          <PosterArt
                            titleId={entry.id}
                            title={entry.title}
                            lineIndex={lineIndex}
                            fallback="hide"
                            className="title-card-still"
                          />
                        ) : null}
                        <span className="title-card-copy">
                          <span className="title-card-name">{entry.title}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </div>
      </section>
    </>
  );
}
