import { useEffect, useMemo, useRef, useState } from "react";
import { getTitle } from "../lib/content/browser";
import { getLine } from "../lib/content/lines";
import { isLocalDevSession, isLoggedIn, getSessionToken } from "../lib/auth/session";
import { homeTilePayload, pushHomeTile } from "../lib/shell/homeTile";
import { buildMcq, type McqQuestion } from "../lib/game/mcq";
import { lineKey, rotateCards, type DailyLine } from "../lib/game/dailyPick";
import { markDailyAnswered } from "../lib/game/dailyAnswered";
import { loadInstantCards, loadTodaysCards } from "../lib/game/dailyLoad";
import { completeDaily } from "../lib/game/dailyClient";
import { liveStreak } from "../lib/game/dailyStreak";
import { getValidPromptIndices } from "../lib/game/miniGame";
import { connectorsForQueue, type SlotOutcome } from "../lib/game/progressMap";
import { PlayProgressMap } from "./PlayProgressMap";
import { PosterArt } from "./PosterArt";
import { LineSendControl } from "./LineSendControl";
import { DailyMailPrompt } from "./DailyMailPrompt";
import { ChoiceBubble, Icon, choiceState } from "./Icon";

const CHOICE_LABELS = ["A", "B", "C", "D"];
const CORRECT_HOLD_MS = 2000;
const MISS_HOLD_MS = 1400;

function dailyConnectors(cards: DailyLine[]): boolean[] {
  return cards.slice(0, -1).map((card, i) => {
    const next = cards[i + 1]!;
    if (card.titleId !== next.titleId) return false;
    const loaded = getTitle(card.titleId);
    if (!loaded) return false;
    return connectorsForQueue(
      [card.lineIndex, next.lineIndex],
      getValidPromptIndices(loaded),
    )[0] === true;
  });
}

type Props = {
  startIndex: number;
  onQuit: () => void;
  /** Instant three does not touch the daily streak. */
  kind?: "daily" | "instant";
};

export function DailyPlayScreen({ startIndex, onQuit, kind = "daily" }: Props) {
  const [cards, setCards] = useState<DailyLine[] | null>(null);
  const [step, setStep] = useState(0);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | "skipped" | null>(null);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [clean, setClean] = useState(true);
  const [hits, setHits] = useState(0);
  const [finished, setFinished] = useState(false);
  const [streakLabel, setStreakLabel] = useState<string | null>(null);
  const [skipArmed, setSkipArmed] = useState(false);
  const [slotOutcomes, setSlotOutcomes] = useState<Array<SlotOutcome | null>>([]);
  const timer = useRef<number | null>(null);
  const scoreRef = useRef({ correctCount: 0, wrongCount: 0, skipCount: 0 });

  useEffect(() => {
    let cancelled = false;
    setStep(0);
    setFinished(false);
    setHits(0);
    scoreRef.current = { correctCount: 0, wrongCount: 0, skipCount: 0 };
    setFeedback(null);
    setPickedIndex(null);
    setClean(true);
    setSkipArmed(false);
    setStreakLabel(null);
    setSlotOutcomes([]);
    const load = kind === "instant" ? loadInstantCards() : loadTodaysCards();
    void load.then((next) => {
      if (cancelled) return;
      const rotated = rotateCards(next, startIndex);
      setCards(rotated);
      setSlotOutcomes(rotated.map(() => null));
    });
    return () => {
      cancelled = true;
    };
  }, [startIndex, kind]);

  useEffect(() => {
    return () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (!finished || kind !== "daily") return;
    let cancelled = false;
    const total = cards?.length ?? 0;
    const score =
      total > 0 ? { ...scoreRef.current, questionTotal: total } : undefined;
    void completeDaily(undefined, score).then((state) => {
      const global = cards?.find((card) => card.slot === "global");
      const show = global ? getTitle(global.titleId) : undefined;
      const prompt = show && global ? getLine(show, global.lineIndex) : undefined;
      void pushHomeTile(
        homeTilePayload({
          loggedIn: isLoggedIn(),
          localDev: isLocalDevSession(),
          token: getSessionToken(),
          apiBase: import.meta.env.VITE_API_URL ?? null,
          streak: liveStreak(state),
          lastCompletedOn: state.lastCompletedOn,
          line: prompt?.text ?? "",
          showTitle: show?.title ?? "",
        }),
      );
      if (!cancelled) {
        setStreakLabel(state.streak > 0 ? `${state.streak}-day streak` : null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [finished, kind, cards]);

  const card = cards?.[step] ?? null;
  const title = card ? getTitle(card.titleId) : null;
  const question = useMemo<McqQuestion | null>(() => {
    if (!title || !card) return null;
    return buildMcq(title, card.lineIndex);
  }, [title, card?.titleId, card?.lineIndex]);

  useEffect(() => {
    if (!cards || finished || question) return;
    setSlotOutcomes((current) => {
      if (current[step] != null) return current;
      const next = current.slice();
      while (next.length <= step) next.push(null);
      next[step] = "skip";
      return next;
    });
    if (step + 1 >= cards.length) setFinished(true);
    else setStep((current) => current + 1);
  }, [cards, finished, question, step]);

  function markSlot(outcome: SlotOutcome) {
    const played = cards?.[step];
    if (kind === "daily" && played) markDailyAnswered(lineKey(played));
    setSlotOutcomes((current) => {
      const next = current.slice();
      while (next.length <= step) next.push(null);
      next[step] = outcome;
      return next;
    });
  }

  function advance(firstTry: boolean) {
    if (firstTry) {
      scoreRef.current.correctCount += 1;
      setHits((count) => count + 1);
    }
    const nextStep = step + 1;
    timer.current = window.setTimeout(() => {
      if (!cards || nextStep >= cards.length) {
        setFinished(true);
        return;
      }
      setStep(nextStep);
      setFeedback(null);
      setPickedIndex(null);
      setClean(true);
    }, CORRECT_HOLD_MS);
  }

  function handleChoose(lineIndex: number) {
    if (!question || feedback === "correct" || feedback === "skipped") return;
    setSkipArmed(false);
    setPickedIndex(lineIndex);
    if (lineIndex === question.correctLineIndex) {
      const firstTry = clean;
      setFeedback("correct");
      markSlot("correct");
      advance(firstTry);
      return;
    }
    setClean(false);
    scoreRef.current.wrongCount += 1;
    setFeedback("wrong");
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setFeedback(null);
      setPickedIndex(null);
    }, MISS_HOLD_MS);
  }

  function handleSkip() {
    if (!question || feedback != null) return;
    setSkipArmed(false);
    setFeedback("skipped");
    markSlot("skip");
    scoreRef.current.skipCount += 1;
    setPickedIndex(question.correctLineIndex);
    advance(false);
  }

  if (cards === null) {
    return (
      <section className="panel">
        <p className="muted">{kind === "instant" ? "Loading three quotes…" : "Loading today’s three…"}</p>
      </section>
    );
  }

  if (finished || cards.length === 0) {
    const total = cards.length;
    return (
      <section className="panel daily-result">
        {total > 0 ? <DailyMailPrompt /> : null}
        <h2>{total === 0 ? "Nothing lined up" : kind === "instant" ? "Three quotes" : "Today’s three"}</h2>
        {total > 0 && (
          <p>
            You got {hits} of {total} on the first try.
          </p>
        )}
        {streakLabel && <p className="streak-badge">{streakLabel}</p>}
        <button type="button" className="button" onClick={onQuit}>
          Back home
        </button>
      </section>
    );
  }

  if (!title || !question || !card) {
    return (
      <section className="panel">
        <p className="muted">Loading the next question…</p>
      </section>
    );
  }

  return (
    <section className="panel play-panel">
      <div className="play-toolbar">
        <button type="button" className="button ghost back-link has-icon" onClick={onQuit}>
          <Icon name="back" />
          Home
        </button>
      </div>
      <h2 className="daily-play-title">{kind === "instant" ? "Play 3" : "Daily"}</h2>
      <PlayProgressMap
        total={cards.length}
        currentIndex={step}
        outcomes={slotOutcomes}
        connected={dailyConnectors(cards)}
        label={`Question ${step + 1} of ${cards.length}`}
        holdOutcome={
          feedback === "correct" ? "correct" : feedback === "skipped" ? "skip" : null
        }
      />
      {kind === "daily" && card.slot === "global" ? <p className="daily-today-label">Line of the day</p> : null}

      <p className="episode-label">{title.title}</p>
      <div className="play-prompt-row">
        <PosterArt
          titleId={title.id}
          title={title.title}
          lineIndex={question.promptLineIndex}
          className="play-poster"
        />
        <div className="prompt-block">
          <div className="prompt-header">
            <p className="prompt-label">Current line</p>
            <div className="prompt-header-actions">
              <LineSendControl titleId={title.id} lineIndex={question.promptLineIndex} />
            </div>
          </div>
          <blockquote className="prompt-text">
            {question.leadIn.map((line) => (
              <p key={line.lineIndex} className="prompt-lead-in">
                {line.text}
              </p>
            ))}
            <p className="prompt-current">{question.promptText}</p>
          </blockquote>
        </div>
      </div>

      <div className="question-block">
        <p className="prompt-label">What comes next? Pick one:</p>
        <ul className="choice-list" role="radiogroup" aria-label="Next line choices">
          {question.choices.map((choice, index) => {
            const isPicked = pickedIndex === choice.lineIndex;
            const showCorrect =
              (feedback === "correct" || feedback === "skipped") &&
              choice.lineIndex === question.correctLineIndex;
            const choiceClass = [
              "choice-button",
              showCorrect ? "is-correct" : "",
              isPicked && feedback === "wrong" ? "is-missed" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={choice.lineIndex}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isPicked}
                  className={choiceClass}
                  disabled={feedback === "correct" || feedback === "skipped"}
                  onClick={() => handleChoose(choice.lineIndex)}
                >
                  <span className="choice-letter" aria-hidden="true">
                    <ChoiceBubble
                      letter={CHOICE_LABELS[index] ?? String(index + 1)}
                      state={choiceState({
                        picked: isPicked,
                        correct: showCorrect,
                        missed: isPicked && feedback === "wrong",
                      })}
                    />
                  </span>
                  <span className="choice-text">{choice.text}</span>
                  {feedback === "correct" && showCorrect && (
                    <span className="choice-hit-tag">Correct</span>
                  )}
                  {feedback === "wrong" && isPicked && <span className="choice-miss-tag">Missed</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="daily-skip">
        {skipArmed ? (
          <>
            <button type="button" className="button ghost daily-skip-cancel" onClick={() => setSkipArmed(false)}>
              Cancel
            </button>
            <button type="button" className="skip-button has-icon" disabled={feedback != null} onClick={handleSkip}>
              <Icon name="reveal" />
              Reveal answer
            </button>
          </>
        ) : (
          <button type="button" className="skip-button has-icon" disabled={feedback != null} onClick={() => setSkipArmed(true)}>
            <Icon name="reveal" />
            Show answer
          </button>
        )}
      </div>
      {feedback === "wrong" && <p className="feedback missed">Missed — try again.</p>}
    </section>
  );
}
