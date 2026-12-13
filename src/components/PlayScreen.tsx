import { useEffect, useMemo, useRef, useState } from "react";
import type { Title } from "../types/content";
import { gameModeLabel } from "../types/game";
import type { McqQuestion } from "../lib/game/mcq";
import { getValidPromptIndices, sequenceLabel } from "../lib/game/miniGame";
import { connectorsForQueue, type SlotOutcome } from "../lib/game/progressMap";
import {
  canGoBack,
  currentSlotIndex,
  isForgivingMcq,
  questionTotal,
  type GameRun,
} from "../lib/game/session";
import { PlayProgressMap } from "./PlayProgressMap";
import { isQuoted, toggleQuote } from "../lib/quotes/sync";
import { isLoved, isStarred, toggleLove, toggleStar } from "../lib/stars/sync";
import { HistorySidebar } from "./HistorySidebar";
import { PosterArt } from "./PosterArt";
import { LineSendControl } from "./LineSendControl";
import { LineSuggest } from "./LineSuggest";
import { getLine } from "../lib/content/lines";
import { fetchMyPendingEdits } from "../lib/content/lineEditsApi";
import { ChoiceBubble, Icon, choiceState } from "./Icon";

/** Hold the illuminated correct choice before advancing (Fun skip + any correct). */
export const CORRECT_HOLD_MS = 2000;
const WRONG_HOLD_MS = 1400;
const SHARE_TIP_KEY = "textline-nextline-share-tip-seen";
const CHOICE_LABELS = ["A", "B", "C", "D", "E", "F"] as const;

/** Later: cycle Nice / Wow / N streak. */
function correctPopLabel(): string {
  return "Correct";
}

function formatScoreCredit(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, "");
}

type Props = {
  title: Title;
  run: GameRun;
  question: McqQuestion;
  feedback: "correct" | "wrong" | "skipped" | null;
  skipReveal: string | null;
  progress: string;
  /** True when this run came from a shared `#/play/{shareId}` link. */
  isSharedPlay?: boolean;
  onChoose: (lineIndex: number) => void;
  onSkip: () => void;
  onGoBack: () => void;
  onQuit: () => void;
  onFeedbackDone: () => void;
};

export function PlayScreen({
  title,
  run,
  question,
  feedback,
  skipReveal,
  progress,
  isSharedPlay = false,
  onChoose,
  onSkip,
  onGoBack,
  onQuit,
  onFeedbackDone,
}: Props) {
  const [starred, setStarred] = useState(() =>
    isStarred(title.id, question.promptLineIndex),
  );
  const [loved, setLoved] = useState(() => isLoved(title.id, question.promptLineIndex));
  const [quoted, setQuoted] = useState(() => isQuoted(title.id, question.promptLineIndex));
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [scorePulse, setScorePulse] = useState<"up" | "down" | null>(null);
  const [showShareTip, setShowShareTip] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [fixPending, setFixPending] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const onFeedbackDoneRef = useRef(onFeedbackDone);
  onFeedbackDoneRef.current = onFeedbackDone;
  const validPrompts = useMemo(() => getValidPromptIndices(title), [title]);
  const sequenceText = useMemo(() => {
    if (!run.questionQueue) return null;
    return sequenceLabel(run.questionQueue, question.promptLineIndex, validPrompts);
  }, [run.questionQueue, question.promptLineIndex, validPrompts]);
  const progressQueue = run.questionQueue ?? validPrompts;
  const progressConnected = useMemo(
    () => connectorsForQueue(progressQueue, validPrompts),
    [progressQueue, validPrompts],
  );
  const holdOutcome: SlotOutcome | null =
    feedback === "correct" ? "correct" : feedback === "skipped" ? "skip" : null;
  const progressLabelText = sequenceText ? `${progress} · ${sequenceText}` : progress;

  useEffect(() => {
    setStarred(isStarred(title.id, question.promptLineIndex));
    setLoved(isLoved(title.id, question.promptLineIndex));
    setQuoted(isQuoted(title.id, question.promptLineIndex));
    setPickedIndex(null);
    if (window.matchMedia("(max-width: 860px)").matches) {
      panelRef.current?.scrollIntoView({ block: "start" });
    }
  }, [title.id, question.promptLineIndex]);

  useEffect(() => {
    let cancelled = false;
    void fetchMyPendingEdits(title.id).then((rows) => {
      if (!cancelled) setFixPending(rows.some((row) => row.lineIndex === question.promptLineIndex));
    });
    return () => {
      cancelled = true;
    };
  }, [title.id, question.promptLineIndex]);

  useEffect(() => {
    if (!isSharedPlay) return;
    if (typeof localStorage === "undefined") return;
    if (localStorage.getItem(SHARE_TIP_KEY)) return;
    setShowShareTip(true);
  }, [isSharedPlay]);

  useEffect(() => {
    if (!feedback) {
      setPickedIndex(null);
      return;
    }
    if (feedback === "skipped" && run.mode === "teach") return;
    const delay = feedback === "wrong" ? WRONG_HOLD_MS : CORRECT_HOLD_MS;
    const timer = window.setTimeout(() => onFeedbackDoneRef.current(), delay);
    return () => window.clearTimeout(timer);
  }, [feedback, run.mode]);

  useEffect(() => {
    if (feedback === "correct") setScorePulse("up");
    else if (feedback === "wrong") setScorePulse("down");
    else return;
    const timer = window.setTimeout(() => setScorePulse(null), 700);
    return () => window.clearTimeout(timer);
  }, [feedback, run.correctCount, run.wrongCount]);

  const modeLabel = gameModeLabel(run.mode);
  const lengthLabel = run.length === "mini" ? "Mini" : "Full";
  const teachSkipOpen = run.mode === "teach" && feedback === "skipped" && Boolean(skipReveal);

  function dismissShareTip() {
    setShowShareTip(false);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(SHARE_TIP_KEY, "1");
    }
  }

  function handleToggleStar() {
    void toggleStar(title.id, question.promptLineIndex, question.promptText).then((now) => {
      setStarred(now);
      if (!now) setLoved(false);
    });
  }

  function handleToggleLove() {
    void toggleLove(title.id, question.promptLineIndex).then((now) => {
      if (now === null) return;
      setLoved(now);
    });
  }

  function handleToggleQuote() {
    void toggleQuote(title.id, question.promptLineIndex).then(setQuoted);
  }

  function handleChoose(lineIndex: number) {
    setPickedIndex(lineIndex);
    onChoose(lineIndex);
  }

  return (
    <>
    <div className={`play-layout${historyOpen ? " history-open" : ""}`}>
      {historyOpen && (
        <button
          type="button"
          className="history-backdrop"
          aria-label="Close transcript"
          onClick={() => setHistoryOpen(false)}
        />
      )}
      <section className="panel play-panel" ref={panelRef}>
        <div className="play-toolbar">
          <div className="play-toolbar-actions">
            <button type="button" className="button ghost has-icon" onClick={onQuit}>
              <Icon name="back" />
              Library
            </button>
            <button
              type="button"
              className="button ghost history-toggle has-icon"
              aria-expanded={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
            >
              <Icon name="transcript" />
              {historyOpen ? "Close transcript" : "Transcript"}
            </button>
          </div>
          <div className="play-stats">
            <span className="mode-badge">{modeLabel}</span>
            <span className="mode-badge length-badge">{lengthLabel}</span>
            <span
              className={`play-score${scorePulse ? ` pulse-${scorePulse}` : ""}`}
            >
              <Icon name="right" className="play-score-icon is-right" />
              <span className="sr-only">right</span> {run.correctCount}{" "}
              <Icon name="wrong" className="play-score-icon is-wrong" />
              <span className="sr-only">wrong</span> {run.wrongCount}
              {run.skipCount > 0 ? ` · skip ${run.skipCount}` : ""}
              {" · "}
              {formatScoreCredit(run.scoreCredit)} pts
            </span>
          </div>
        </div>
        <PlayProgressMap
          total={questionTotal(run, title)}
          currentIndex={currentSlotIndex(run, title)}
          outcomes={run.slotOutcomes}
          connected={progressConnected}
          label={progressLabelText}
          holdOutcome={holdOutcome}
        />

        {showShareTip && (
          <div className="play-coach" role="status">
            <p>
              <strong>How to play:</strong> Read the current line, then tap the choice that comes
              next (A–D). Wrong guesses let you try again. Skip reveals the answer.
            </p>
            <button type="button" className="button ghost" onClick={dismissShareTip}>
              Got it
            </button>
          </div>
        )}

        <p className="episode-label">{title.title}</p>

        <div className={run.length === "mini" ? "play-prompt-row" : undefined}>
          {run.length === "mini" && (
            <PosterArt
              titleId={title.id}
              title={title.title}
              lineIndex={question.promptLineIndex}
              className="play-poster"
            />
          )}
          <div className="prompt-block">
          <div className="prompt-header">
            <p className="prompt-label">
              Current line
              {question.leadIn.length > 0 ? (
                <span className="prompt-lead-in-flag">
                  {" "}
                  · with previous {question.leadIn.length === 1 ? "line" : "lines"}
                </span>
              ) : null}
            </p>
            <div className="prompt-header-actions">
              <button
                type="button"
                className={`star-button has-icon${starred ? " starred" : ""}`}
                aria-pressed={starred}
                aria-label={starred ? "Unstar this line" : "Star this line for mini-games"}
                onClick={handleToggleStar}
              >
                <Icon name="star" filled={starred} />
                {starred ? "Starred" : "Star"}
              </button>
              {starred && (
                <button
                  type="button"
                  className={`love-button has-icon${loved ? " loved" : ""}`}
                  aria-pressed={loved}
                  aria-label={loved ? "Unlove this line" : "Love this line for mini-games"}
                  onClick={handleToggleLove}
                >
                  <Icon name="love" filled={loved} />
                  {loved ? "Loved" : "Love"}
                </button>
              )}
              <button
                type="button"
                className={`quote-button has-icon${quoted ? " quoted" : ""}`}
                aria-pressed={quoted}
                aria-label={quoted ? "Remove quote mark" : "Mark this line as a quote"}
                onClick={handleToggleQuote}
              >
                <Icon name="quote" />
                {quoted ? "Quoted" : "Quote"}
              </button>
              <LineSendControl titleId={title.id} lineIndex={question.promptLineIndex} />
              <LineSuggest
                titleId={title.id}
                lineIndex={question.promptLineIndex}
                startMs={getLine(title, question.promptLineIndex)?.startMs ?? 0}
                shownText={question.promptText}
                pending={fixPending}
                onSubmitted={() => {
                  void fetchMyPendingEdits(title.id).then((rows) => {
                    setFixPending(rows.some((row) => row.lineIndex === question.promptLineIndex));
                  });
                }}
              />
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
              const label = CHOICE_LABELS[index] ?? String(index + 1);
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
                        letter={label}
                        state={choiceState({
                          picked: isPicked,
                          correct: showCorrect,
                          missed: isPicked && feedback === "wrong",
                        })}
                      />
                    </span>
                    <span className="choice-text">{choice.text}</span>
                    {feedback === "correct" && showCorrect && (
                      <span className="choice-hit-tag">{correctPopLabel()}</span>
                    )}
                    {feedback === "wrong" && isPicked && (
                      <span className="choice-miss-tag">Missed</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {isForgivingMcq(run.mode) && (
          <div className="skip-row">
            {canGoBack(run) && (
              <button
                type="button"
                className="button ghost has-icon"
                disabled={feedback !== null}
                onClick={onGoBack}
              >
                <Icon name="previous" />
                Previous question
              </button>
            )}
            <button
              type="button"
              className="skip-button has-icon"
              disabled={feedback === "correct" || feedback === "skipped"}
              onClick={onSkip}
            >
              <Icon name="skip" />
              Skip — show answer
            </button>
          </div>
        )}

        {feedback === "wrong" && (
          <p className="feedback missed" role="status">
            Missed — try again.
          </p>
        )}
        {feedback === "correct" && (
          <p className="feedback correct" role="status">
            Correct!
          </p>
        )}
        {feedback === "skipped" && skipReveal && run.mode !== "teach" && (
          <p className="feedback skipped" role="status">
            Skipped — it was: “{skipReveal}”
          </p>
        )}
      </section>

      <HistorySidebar
        title={title}
        history={run.history}
        currentLineIndex={run.promptLineIndex}
      />
    </div>

      {teachSkipOpen && (
        <div className="teach-dialog-backdrop">
          <div
            className="teach-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="teach-dialog-title"
          >
            <h3 id="teach-dialog-title">The next line</h3>
            <p className="prompt-label">This line</p>
            <blockquote className="teach-dialog-line">{question.promptText}</blockquote>
            <p className="prompt-label">Next line</p>
            <blockquote className="teach-dialog-line teach-dialog-answer">{skipReveal}</blockquote>
            <button type="button" className="button primary" onClick={onFeedbackDone}>
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
