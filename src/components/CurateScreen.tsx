import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CatalogEntry } from "../types/content";
import { getTitle } from "../lib/content/browser";
import { fetchMyPendingEdits } from "../lib/content/lineEditsApi";
import { LineSuggest } from "./LineSuggest";
import { getLine } from "../lib/content/lines";
import { leadInForPrompt } from "../lib/game/promptContext";
import { curateLineMatchesQuery } from "../lib/ui/curateFilter";
import { getValidPromptIndices, streakForSend } from "../lib/game/miniGame";
import { getQuotesForTitle, hydrateQuotesForTitle, toggleQuote } from "../lib/quotes/sync";
import {
  getStarsForTitle,
  hydrateStarsForTitle,
  toggleLove,
  toggleStar,
} from "../lib/stars/sync";
import { MAX_LOVED_PER_TITLE } from "../lib/stars/store";
import { isLoggedIn } from "../lib/auth/session";
import { createParallelPack } from "../lib/parallels/api";
import {
  curateActionLine,
  curateHotkeyAction,
  isCurateNoteField,
  isTypingTarget,
  stepCurateLine,
} from "../lib/ui/curateHotkeys";
import {
  followScrollTop,
  offsetsForSizes,
  revealBelowScrollTop,
  VIRTUAL_LIST_GAP,
  visibleWindow,
} from "../lib/ui/virtualWindow";
import { fetchAvatarObjectUrl, isAuthApiEnabled } from "../lib/auth/api";
import { getStoredUser, isLocalDevSession } from "../lib/auth/session";
import { sceneLinesFor } from "../lib/content/stillsLines";
import {
  lineAtMovieMs,
  linesNearClock,
  movieMsAtPhrase,
  movieMsSinceLock,
  type TimedLine,
} from "../lib/watch/followClock";
import { getLineNotesForTitle, saveLineNote, type StoredLineNote } from "../lib/watch/lineNotes";
import { closeNoteDraft, openNoteDraft, type NoteLink } from "../lib/watch/noteLinks";
import { NoteLinkTextarea, NoteText } from "./NoteLinks";
import { syncLineNotes, useLineNoteGeneration, useLineNoteSync } from "../lib/watch/lineNotesSync";
import { createHeardLog } from "../lib/watch/heardLog";
import { capturePcAudio, pcAudioQuietHint, pcAudioSupported, type PcAudio } from "../lib/watch/pcAudio";
import { inferSyncSource, saveSyncSource } from "../lib/watch/syncSource";
import {
  openSpeechListener,
  speechRecognitionSupported,
  type SpeechListener,
  type SpeechSource,
} from "../lib/watch/speechListener";
import { matchHeardWindow, matchSpokenLine, type SpokenLine } from "../lib/watch/spokenMatch";
import { LineSendControl } from "./LineSendControl";
import { PosterArt } from "./PosterArt";

const PACK_MIN = 3;
/** Room for a full scene (e.g. Wolf lunch), not just a short beat. */
const PACK_MAX = 500;
const ROW_ESTIMATE = 92;
const ROW_ESTIMATE_WITH_PREV = 148;
const ROW_ESTIMATE_WITH_STILL = 176;
const ROW_OVERSCAN = 10;
const FOLLOW_TICK_MS = 250;
const QUIET_HINT_MS = 5000;
/** How often the words already heard are matched again. */
const REVIEW_EVERY_MS = 5_000;
const REVIEW_WINDOW_START_MS = 5_000;
const REVIEW_WINDOW_STEP_MS = 5_000;
const REVIEW_WINDOW_MAX_MS = 30_000;
/** Once the clock is running, re-sync from the words just heard, not a long stretch. */
const TRACK_REVIEW_START_MS = 8_000;
const TRACK_REVIEW_MAX_MS = 16_000;
/** A final that covers this much speech is a stretch, not one cue. */
const LONG_PHRASE_MS = 4_000;
const QUIET_HINT =
  "Still quiet. Chrome’s microphone for this site is the lock icon in the address bar. This page can’t choose it. If this tab is inside the editor, open it in Chrome.";

type SyncPhase =
  | { kind: "idle" }
  | { kind: "listening" }
  | { kind: "tracking"; startMs: number; heardAt: number; lineIndex: number }
  | { kind: "held" };

type Props = {
  entry: CatalogEntry;
  onBack: () => void;
  onOpenParallel: (packId: string) => void;
  /** Scroll / highlight this line when opening from global search. */
  focusLineIndex?: number | null;
  /** A link in the note on `fromLineIndex` was pressed. */
  onOpenNoteLink: (link: NoteLink, fromLineIndex: number) => void;
};

export function CurateScreen({ entry, onBack, onOpenParallel, onOpenNoteLink, focusLineIndex }: Props) {
  const title = getTitle(entry.id);
  const [pendingFixes, setPendingFixes] = useState<Set<number>>(() => new Set());
  useEffect(() => {
    let cancelled = false;
    void fetchMyPendingEdits(entry.id).then((rows) => {
      if (!cancelled) setPendingFixes(new Set(rows.map((row) => row.lineIndex)));
    });
    return () => {
      cancelled = true;
    };
  }, [entry.id]);
  const [starredCount, setStarredCount] = useState(() => getStarsForTitle(entry.id).length);
  const [starredOnly, setStarredOnly] = useState(false);
  const [showPreviousLines, setShowPreviousLines] = useState(true);
  const showPreviousLinesRef = useRef(true);
  const linesBeforeSyncRef = useRef<boolean | null>(null);
  showPreviousLinesRef.current = showPreviousLines;
  const [showStills, setShowStills] = useState(false);
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [packName, setPackName] = useState("");
  const [packBusy, setPackBusy] = useState(false);
  const [packMsg, setPackMsg] = useState<string | null>(null);
  const [highlightLine, setHighlightLine] = useState<number | null>(
    typeof focusLineIndex === "number" ? focusLineIndex : null,
  );
  /** Anchor for Shift+click range select (line index). */
  const packSelectAnchorRef = useRef<number | null>(null);
  /** Skip the change event that can follow a Shift+click we already handled. */
  const skipPackChangeRef = useRef(false);
  const didFocusRef = useRef(false);
  const [syncPhase, setSyncPhase] = useState<SyncPhase>({ kind: "idle" });
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncHint, setSyncHint] = useState<string | null>(null);
  const [heardPreview, setHeardPreview] = useState("");
  /** Line the list should keep on screen while Sync is showing or following it. */
  const [pinnedLine, setPinnedLine] = useState<number | null>(null);
  /** Row the keyboard has stepped to. Unset while following, so keys act on the Sync line. */
  const [browseLine, setBrowseLine] = useState<number | null>(null);
  /** One open note. The row that owns the textarea. */
  const [editingLine, setEditingLine] = useState<number | null>(null);
  const notePerson = useSessionFace();
  const noteSync = useLineNoteSync();
  const noteGeneration = useLineNoteGeneration();
  const listenRef = useRef<SpeechListener | null>(null);
  const [syncSource, setSyncSource] = useState<SpeechSource>("mic");
  const pcAudioRef = useRef<PcAudio | null>(null);
  /** Counts share requests, so a picker answered after they moved on is dropped. */
  const pcRequestRef = useRef(0);
  /** The source question is open. `problem` says why the PC did not work, if it was tried. */
  const [askSource, setAskSource] = useState<{ problem: string | null } | null>(null);
  /** The hint on screen is a speech error. */
  const speechNoticeRef = useRef(false);
  const hintTimerRef = useRef(0);
  const heardPreviewRef = useRef("");
  const lastFinalRef = useRef("");
  const heardLogRef = useRef(createHeardLog());
  const reviewTimerRef = useRef(0);
  const reviewWindowRef = useRef(REVIEW_WINDOW_START_MS);
  const reviewHeardRef = useRef<() => void>(() => {});
  const syncPhaseRef = useRef<SyncPhase>({ kind: "idle" });
  const spokenLinesRef = useRef<Array<SpokenLine & TimedLine>>([]);
  const skipSpokenRef = useRef<{ heard: string; lineIndex: number } | null>(null);
  /** They scrolled the list. Sync keeps selecting, and does not move the list until Current line. */
  const followHoldRef = useRef(false);
  /** One-shot scroll after Jump to line clears the filter. */
  const jumpLineRef = useRef<number | null>(null);
  const [followPaused, setFollowPaused] = useState(false);
  const ignoreScrollUntilRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      await hydrateStarsForTitle(entry.id);
      await hydrateQuotesForTitle(entry.id);
      if (!cancelled) setStarredCount(getStarsForTitle(entry.id).length);
    }

    void load();
    void syncLineNotes();
    return () => {
      cancelled = true;
    };
  }, [entry.id]);

  useEffect(() => {
    setSelected([]);
    setPackName("");
    setPackMsg(null);
    packSelectAnchorRef.current = null;
    setSyncPhase({ kind: "idle" });
    if (linesBeforeSyncRef.current !== null) {
      setShowPreviousLines(linesBeforeSyncRef.current);
      linesBeforeSyncRef.current = null;
    }
    setSyncMessage(null);
    setSyncHint(null);
    setHeardPreview("");
    heardPreviewRef.current = "";
    window.clearTimeout(hintTimerRef.current);
    window.clearTimeout(reviewTimerRef.current);
    heardLogRef.current.clear();
    followHoldRef.current = false;
    setFollowPaused(false);
    setPinnedLine(null);
    setBrowseLine(null);
    setEditingLine(null);
    skipSpokenRef.current = null;
    setAskSource(null);
    closeAudio();
  }, [entry.id]);

  useEffect(() => {
    return () => {
      window.clearTimeout(hintTimerRef.current);
      window.clearTimeout(reviewTimerRef.current);
      closeAudio();
    };
  }, []);

  const promptIndices = useMemo(
    () => (title ? getValidPromptIndices(title) : []),
    [title],
  );
  const promptSet = useMemo(() => new Set(promptIndices), [promptIndices]);
  const spokenLines = useMemo(() => {
    if (!title) return [];
    const rows: Array<SpokenLine & TimedLine> = [];
    for (const line of title.lines) {
      if (promptSet.has(line.index) && line.text) {
        rows.push({ index: line.index, text: line.text, startMs: line.startMs });
      }
    }
    return rows;
  }, [title, promptSet]);
  const followLines = useMemo(() => {
    if (!title) return [];
    const rows: TimedLine[] = [];
    for (const line of title.lines) {
      if (promptSet.has(line.index)) rows.push({ index: line.index, startMs: line.startMs });
    }
    return rows;
  }, [title, promptSet]);
  spokenLinesRef.current = spokenLines;
  syncPhaseRef.current = syncPhase;
  const sceneFrames = useMemo(() => new Set(sceneLinesFor(entry.id)), [entry.id]);

  // One localStorage read per revision — not per row (thousands of quiz lines).
  const starSets = useMemo(() => {
    const stars = getStarsForTitle(entry.id);
    const starred = new Set<number>();
    const loved = new Set<number>();
    for (const star of stars) {
      starred.add(star.lineIndex);
      if (star.loved) loved.add(star.lineIndex);
    }
    return { starred, loved };
  }, [entry.id, revision]);

  const quotedLines = useMemo(() => {
    const quoted = new Set<number>();
    const wikiquote = new Set<number>();
    for (const quote of getQuotesForTitle(entry.id)) {
      quoted.add(quote.lineIndex);
      if (quote.origin === "wikiquote") wikiquote.add(quote.lineIndex);
    }
    return { quoted, wikiquote };
  }, [entry.id, revision]);

  const notesByLine = useMemo(() => {
    const notes = new Map<number, StoredLineNote>();
    for (const note of getLineNotesForTitle(entry.id)) notes.set(note.lineIndex, note);
    return notes;
  }, [entry.id, noteGeneration]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const listRef = useRef<HTMLDivElement>(null);
  const sizeMapRef = useRef(new Map<number, number>());
  const prevOffsetsRef = useRef<number[] | null>(null);
  const syncing = syncPhase.kind !== "idle";
  const canHearPc = pcAudioSupported() && speechRecognitionSupported();
  const layoutKey = `${entry.id}:${showPreviousLines ? 1 : 0}:${showStills ? 1 : 0}:${query.trim() ? 1 : 0}`;
  const layoutKeyRef = useRef(layoutKey);
  if (layoutKeyRef.current !== layoutKey) {
    layoutKeyRef.current = layoutKey;
    sizeMapRef.current.clear();
  }
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(640);
  const [sizeRev, setSizeRev] = useState(0);

  const filteredIndices = useMemo(() => {
    if (!title) return [];

    return promptIndices.filter((lineIndex) => {
      if (starredOnly && !starSets.starred.has(lineIndex)) return false;
      const line = getLine(title, lineIndex);
      return curateLineMatchesQuery(line?.text ?? "", query);
    });
  }, [title, promptIndices, starredOnly, query, starSets]);

  const handleRowHeight = useCallback((lineIndex: number, height: number) => {
    if (sizeMapRef.current.get(lineIndex) === height) return;
    sizeMapRef.current.set(lineIndex, height);
    // Set state from the row itself. A parent layout effect runs too early to see this write,
    // which left every short line sitting in the tall estimated slot.
    setSizeRev((value) => value + 1);
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = () => setViewportHeight(el.clientHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [filteredIndices.length]);

  const offsets = useMemo(() => {
    const base = showPreviousLines ? ROW_ESTIMATE_WITH_PREV : ROW_ESTIMATE;
    const stillExtra = ROW_ESTIMATE_WITH_STILL - ROW_ESTIMATE;
    const sizes = filteredIndices.map((lineIndex) => {
      const measured = sizeMapRef.current.get(lineIndex);
      if (measured != null) return measured;
      return showStills && sceneFrames.has(lineIndex) ? base + stillExtra : base;
    });
    return offsetsForSizes(sizes, VIRTUAL_LIST_GAP);
  }, [filteredIndices, showPreviousLines, showStills, sceneFrames, sizeRev]);

  const totalSize = offsets[filteredIndices.length] ?? 0;
  const listSnapshotRef = useRef({ indices: filteredIndices, offsets });
  listSnapshotRef.current = { indices: filteredIndices, offsets };

  useEffect(() => {
    const el = listRef.current;
    const jump = jumpLineRef.current;
    if (jump !== null && el) {
      const { indices, offsets: offs } = listSnapshotRef.current;
      const pos = indices.indexOf(jump);
      if (pos >= 0) {
        const top = offs[pos] ?? 0;
        const nextTop = offs[pos + 1] ?? top;
        const lineHeight = Math.max(0, nextTop - top - VIRTUAL_LIST_GAP);
        const next = Math.max(0, top - Math.max(0, (el.clientHeight - lineHeight) / 2));
        ignoreScrollUntilRef.current = performance.now() + 300;
        el.scrollTop = next;
        setScrollTop(next);
        jumpLineRef.current = null;
        return;
      }
    }
    // A Sync pin owns the scroll. Clearing the filter to reveal that line must not jump to the top.
    if (pinnedLineRef.current !== null) return;
    // Keep scroll position free for focusLineIndex jump from global search.
    if (typeof focusLineIndex === "number" && !didFocusRef.current) return;
    if (el) el.scrollTop = 0;
    setScrollTop(0);
  }, [query, starredOnly, entry.id, focusLineIndex]);

  // Measured rows above the viewport shrink the list. Keep the same line on screen.
  useLayoutEffect(() => {
    const el = listRef.current;
    const prev = prevOffsetsRef.current;
    prevOffsetsRef.current = offsets;
    if (!el || !prev || prev.length !== offsets.length) return;
    const current = el.scrollTop;
    if (current <= 0) return;
    let anchor = 0;
    for (let i = 0; i < prev.length - 1; i++) {
      if ((prev[i + 1] ?? 0) > current) {
        anchor = i;
        break;
      }
    }
    const delta = (offsets[anchor] ?? 0) - (prev[anchor] ?? 0);
    if (delta === 0) return;
    const next = Math.max(0, current + delta);
    if (next === current) return;
    ignoreScrollUntilRef.current = performance.now() + 300;
    el.scrollTop = next;
    setScrollTop(next);
  }, [offsets]);

  const windowRange = visibleWindow(offsets, scrollTop, viewportHeight, ROW_OVERSCAN);
  const visibleIndices = filteredIndices.slice(windowRange.start, windowRange.end);

  useEffect(() => {
    didFocusRef.current = false;
    setHighlightLine(typeof focusLineIndex === "number" ? focusLineIndex : null);
  }, [entry.id, focusLineIndex]);

  useLayoutEffect(() => {
    if (didFocusRef.current) return;
    if (typeof focusLineIndex !== "number") return;
    const pos = filteredIndices.indexOf(focusLineIndex);
    if (pos < 0) return;
    const top = offsets[pos] ?? 0;
    const el = listRef.current;
    if (el) el.scrollTop = top;
    setScrollTop(top);
    didFocusRef.current = true;
  }, [focusLineIndex, filteredIndices, offsets]);

  const pinLine = useCallback((lineIndex: number) => {
    setHighlightLine((current) => (current === lineIndex ? current : lineIndex));
    setPinnedLine((current) => (current === lineIndex ? current : lineIndex));
  }, []);

  const scrollToCurrentLine = useCallback(() => {
    followHoldRef.current = false;
    setFollowPaused(false);
    setBrowseLine(null);
  }, []);

  useLayoutEffect(() => {
    if (pinnedLine === null || followHoldRef.current) return;
    const pos = filteredIndices.indexOf(pinnedLine);
    // A filter can hide the live line. Leave the query alone so typing still sticks.
    if (pos < 0) return;
    const el = listRef.current;
    if (!el) return;
    const top = offsets[pos] ?? 0;
    const nextTop = offsets[pos + 1] ?? top;
    const lineHeight = Math.max(0, nextTop - top - VIRTUAL_LIST_GAP);
    const next = followScrollTop(top, lineHeight, el.clientHeight, el.scrollHeight);
    if (Math.abs(el.scrollTop - next) <= 1) return;
    ignoreScrollUntilRef.current = performance.now() + 300;
    el.scrollTop = next;
    setScrollTop(next);
  }, [pinnedLine, filteredIndices, offsets, followPaused]);

  useEffect(() => {
    if (syncPhase.kind !== "tracking") return;
    const tick = () => {
      const movieMs = movieMsSinceLock(syncPhase.startMs, syncPhase.heardAt, Date.now());
      const next = lineAtMovieMs(followLines, movieMs);
      if (next === null) return;
      pinLine(next);
    };
    tick();
    const id = window.setInterval(tick, FOLLOW_TICK_MS);
    return () => window.clearInterval(id);
  }, [syncPhase, followLines, pinLine]);

  function closeAudio() {
    pcRequestRef.current += 1;
    listenRef.current?.close();
    listenRef.current = null;
    pcAudioRef.current?.close();
    pcAudioRef.current = null;
  }

  function stopListening() {
    window.clearTimeout(hintTimerRef.current);
    window.clearTimeout(reviewTimerRef.current);
    closeAudio();
  }

  function scheduleQuietHint() {
    hintTimerRef.current = window.setTimeout(() => {
      if (heardPreviewRef.current) return;
      const pc = pcAudioRef.current;
      // A speech error says more than the quiet hint, so it stays up.
      if (!speechNoticeRef.current) setSyncHint(pc ? pcAudioQuietHint(pc.heardSound()) : QUIET_HINT);
      // The PC hint changes once the movie starts playing.
      if (pc) scheduleQuietHint();
    }, QUIET_HINT_MS);
  }

  function scheduleReview() {
    window.clearTimeout(reviewTimerRef.current);
    reviewTimerRef.current = window.setTimeout(() => {
      reviewHeardRef.current();
    }, REVIEW_EVERY_MS);
  }

  function nextCueStart(afterIndex: number, afterMs: number): number | null {
    for (const row of spokenLinesRef.current) {
      if (row.startMs < afterMs || row.index === afterIndex) continue;
      return row.startMs;
    }
    return null;
  }

  function lockHeardLine(lineIndex: number, heardAt: number, phraseComplete: boolean) {
    const line = title ? getLine(title, lineIndex) : undefined;
    if (!line) return;
    const movieAt = movieMsAtPhrase(line, nextCueStart(lineIndex, line.endMs), phraseComplete);
    const phase = syncPhaseRef.current;
    if (phase.kind === "tracking" && phase.lineIndex === lineIndex) {
      const running = movieMsSinceLock(phase.startMs, phase.heardAt, heardAt);
      // The same line dated from its first word would pull a finished cue backward.
      if (movieAt < running - 500) {
        reviewWindowRef.current = TRACK_REVIEW_START_MS;
        scheduleReview();
        return;
      }
    }
    skipSpokenRef.current = null;
    const next = {
      kind: "tracking" as const,
      startMs: movieAt,
      heardAt,
      lineIndex,
    };
    syncPhaseRef.current = next;
    setSyncPhase(next);
    const shown = lineAtMovieMs(followLines, movieAt) ?? lineIndex;
    pinLine(shown);
    reviewWindowRef.current = TRACK_REVIEW_START_MS;
    scheduleReview();
  }

  function spokenPool() {
    const phase = syncPhaseRef.current;
    if (phase.kind !== "tracking") return spokenLinesRef.current;
    return linesNearClock(
      spokenLinesRef.current,
      movieMsSinceLock(phase.startMs, phase.heardAt, Date.now()),
    );
  }

  function skipFor(text: string): number | undefined {
    const skip = skipSpokenRef.current;
    if (!skip) return undefined;
    if (text === skip.heard || (skip.heard && text.includes(skip.heard))) return skip.lineIndex;
    return undefined;
  }

  reviewHeardRef.current = () => {
    const phase = syncPhaseRef.current;
    if (phase.kind !== "listening" && phase.kind !== "tracking") return;
    const tracking = phase.kind === "tracking";
    const cap = tracking ? TRACK_REVIEW_MAX_MS : REVIEW_WINDOW_MAX_MS;
    const tokens = heardLogRef.current.tokensSince(Date.now() - Math.min(reviewWindowRef.current, cap));
    const joined = tokens.map((token) => token.token).join(" ");
    const match = matchHeardWindow(tokens, spokenPool(), skipFor(joined));
    if (!match) {
      reviewWindowRef.current = Math.min(cap, reviewWindowRef.current + REVIEW_WINDOW_STEP_MS);
      scheduleReview();
      return;
    }
    lockHeardLine(match.lineIndex, match.heardAt, false);
  };

  /** Listens to the PC while its sound is shared, and to the mic otherwise. */
  function openListener() {
    if (listenRef.current) return;
    if (!speechRecognitionSupported()) {
      setSyncMessage("This browser has no speech recognition. Open this page in Chrome.");
      return;
    }
    const track = pcAudioRef.current?.track;
    speechNoticeRef.current = false;
    setSyncSource(track ? "pc" : "mic");
    listenRef.current = openSpeechListener({
      track,
      endsWith: pcAudioRef.current?.shared,
      onPhrase: (phrase, isFinal) => {
        speechNoticeRef.current = false;
        heardPreviewRef.current = phrase;
        setHeardPreview(phrase);
        if (phrase) setSyncHint(null);
        const at = Date.now();
        if (!isFinal) {
          heardLogRef.current.interim(phrase, at);
          return;
        }
        if (phrase === lastFinalRef.current) return;
        lastFinalRef.current = phrase;
        const span = heardLogRef.current.final(phrase, at);
        if (span && span.endedAt - span.startedAt >= LONG_PHRASE_MS) {
          reviewHeardRef.current();
          return;
        }
        const match = matchSpokenLine(phrase, spokenPool(), skipFor(phrase));
        if (!match) return;
        lockHeardLine(match.lineIndex, at, true);
      },
      onNotice: (message) => {
        speechNoticeRef.current = true;
        setSyncHint(message);
      },
      onError: (message) => {
        stopListening();
        setSyncHint(null);
        restorePreviousLines();
        setSyncPhase({ kind: "idle" });
        syncPhaseRef.current = { kind: "idle" };
        setSyncMessage(message);
      },
    });
  }

  function defaultPreviousLinesOff() {
    if (syncPhaseRef.current.kind !== "idle" || linesBeforeSyncRef.current !== null) return;
    linesBeforeSyncRef.current = showPreviousLinesRef.current;
    setShowPreviousLines(false);
  }

  function restorePreviousLines() {
    if (linesBeforeSyncRef.current === null) return;
    setShowPreviousLines(linesBeforeSyncRef.current);
    linesBeforeSyncRef.current = null;
  }

  /** Asks Chrome for the PC's sound and follows it. Returns why not, or null. */
  async function listenToPc(): Promise<string | null> {
    pcRequestRef.current += 1;
    const request = pcRequestRef.current;
    setSyncMessage(null);
    const result = await capturePcAudio();
    if (request !== pcRequestRef.current) {
      if (result.ok) result.audio.close();
      return null;
    }
    if (!result.ok) return result.message;
    saveSyncSource("pc");
    listenTo(result.audio);
    return null;
  }

  /** Starts from the PC's sound, or from the mic when there is none to pass. */
  function listenTo(pcAudio: PcAudio | null) {
    if (syncPhaseRef.current.kind === "tracking") swapSource(pcAudio);
    else beginListening(pcAudio);
  }

  /** Changes the source while the clock keeps running, so they stay on their line. */
  function swapSource(pcAudio: PcAudio | null) {
    stopListening();
    pcAudioRef.current = pcAudio;
    setSyncHint(null);
    setSyncMessage(null);
    setHeardPreview("");
    heardPreviewRef.current = "";
    lastFinalRef.current = "";
    heardLogRef.current.clear();
    reviewWindowRef.current = TRACK_REVIEW_START_MS;
    if (pcAudio) scheduleQuietHint();
    scheduleReview();
    openListener();
  }

  async function chooseSource(source: SpeechSource) {
    setAskSource(null);
    if (source === "pc") {
      setSyncMessage(await listenToPc());
      return;
    }
    saveSyncSource("mic");
    listenTo(null);
  }

  /** Sync, from one button: the source it can work out, and a question when it cannot. */
  async function startSync() {
    if (!canHearPc) {
      beginListening();
      return;
    }
    pcRequestRef.current += 1;
    const request = pcRequestRef.current;
    const source = await inferSyncSource();
    if (request !== pcRequestRef.current) return;
    if (source === "mic") {
      beginListening();
      return;
    }
    const problem = source === "pc" ? await listenToPc() : null;
    if (source === null || problem) setAskSource({ problem });
  }

  /** Start here already has its line, so an unanswered source falls to the mic and never asks. */
  async function listenAfterStartHere() {
    if (listenRef.current) return;
    pcRequestRef.current += 1;
    const request = pcRequestRef.current;
    const source = canHearPc ? await inferSyncSource() : "mic";
    if (request !== pcRequestRef.current) return;
    if (source !== "pc") {
      openListener();
      return;
    }
    const problem = await listenToPc();
    if (!problem) return;
    openListener();
    setSyncMessage(problem);
  }

  function beginListening(pcAudio: PcAudio | null = null) {
    stopListening();
    pcAudioRef.current = pcAudio;
    setQuery("");
    setStarredOnly(false);
    setSyncMessage(null);
    setSyncHint(null);
    setHeardPreview("");
    heardPreviewRef.current = "";
    lastFinalRef.current = "";
    heardLogRef.current.clear();
    reviewWindowRef.current = REVIEW_WINDOW_START_MS;
    followHoldRef.current = false;
    setFollowPaused(false);
    setPinnedLine(null);
    if (!speechRecognitionSupported()) {
      setSyncPhase({ kind: "idle" });
      syncPhaseRef.current = { kind: "idle" };
      setSyncMessage("This browser has no speech recognition. Open this page in Chrome.");
      return;
    }
    defaultPreviousLinesOff();
    const listening = { kind: "listening" as const };
    syncPhaseRef.current = listening;
    setSyncPhase(listening);
    scheduleQuietHint();
    scheduleReview();
    openListener();
  }

  function jumpToLine(lineIndex: number) {
    jumpLineRef.current = lineIndex;
    setHighlightLine(lineIndex);
    setBrowseLine(null);
    setQuery("");
    setStarredOnly(false);
    if (syncPhaseRef.current.kind === "tracking" || syncPhaseRef.current.kind === "held") {
      holdFollow();
    }
  }

  function startHere(lineIndex: number) {
    const line = title ? getLine(title, lineIndex) : undefined;
    if (!line) return;
    defaultPreviousLinesOff();
    window.clearTimeout(hintTimerRef.current);
    setSyncHint(null);
    setSyncMessage(null);
    skipSpokenRef.current = null;
    const next = {
      kind: "tracking" as const,
      startMs: line.startMs,
      heardAt: Date.now(),
      lineIndex,
    };
    syncPhaseRef.current = next;
    setSyncPhase(next);
    pinLine(lineIndex);
    followHoldRef.current = false;
    setFollowPaused(false);
    setBrowseLine(null);
    reviewWindowRef.current = TRACK_REVIEW_START_MS;
    setQuery("");
    setStarredOnly(false);
    void listenAfterStartHere();
    scheduleReview();
  }

  function rejectLock() {
    const phase = syncPhaseRef.current;
    if (phase.kind !== "tracking") return;
    skipSpokenRef.current = { heard: heardPreviewRef.current, lineIndex: phase.lineIndex };
    const listening = { kind: "listening" as const };
    syncPhaseRef.current = listening;
    setSyncPhase(listening);
    setPinnedLine(null);
  }

  async function handleToggle(lineIndex: number, text: string) {
    await toggleStar(entry.id, lineIndex, text);
    setStarredCount(getStarsForTitle(entry.id).length);
    setRevision((value) => value + 1);
  }

  async function handleQuote(lineIndex: number) {
    await toggleQuote(entry.id, lineIndex);
    setRevision((value) => value + 1);
  }

  async function handleLove(lineIndex: number) {
    const result = await toggleLove(entry.id, lineIndex);
    if (result === null) {
      setPackMsg("Star a line before loving it.");
      return;
    }
    const lovedCount = getStarsForTitle(entry.id).filter((s) => s.loved).length;
    if (!result && lovedCount >= MAX_LOVED_PER_TITLE) {
      setPackMsg(`Love at most ${MAX_LOVED_PER_TITLE} lines per title.`);
    }
    setRevision((value) => value + 1);
  }

  function handlePackSelect(lineIndex: number, shiftKey: boolean) {
    setPackMsg(null);

    if (shiftKey && packSelectAnchorRef.current != null) {
      const from = filteredIndices.indexOf(packSelectAnchorRef.current);
      const to = filteredIndices.indexOf(lineIndex);
      if (from !== -1 && to !== -1) {
        const lo = Math.min(from, to);
        const hi = Math.max(from, to);
        const range = filteredIndices.slice(lo, hi + 1);
        if (range.length > PACK_MAX) {
          setPackMsg(`Pick at most ${PACK_MAX} lines for a pack.`);
        }
        // Anchor → click selects the contiguous range (capped), like a file list.
        setSelected(range.slice(0, PACK_MAX));
        return;
      }
    }

    packSelectAnchorRef.current = lineIndex;
    setSelected((prev) => {
      if (prev.includes(lineIndex)) return prev.filter((i) => i !== lineIndex);
      if (prev.length >= PACK_MAX) {
        setPackMsg(`Pick at most ${PACK_MAX} lines for a pack.`);
        return prev;
      }
      return [...prev, lineIndex].sort((a, b) => a - b);
    });
  }

  async function handleSavePack() {
    if (!isLoggedIn()) {
      setPackMsg("Sign in to save a parallel pack.");
      return;
    }
    if (selected.length < PACK_MIN || selected.length > PACK_MAX) {
      setPackMsg(`Select ${PACK_MIN}–${PACK_MAX} lines.`);
      return;
    }
    const name = packName.trim() || `${entry.title} beat`;
    setPackBusy(true);
    setPackMsg(null);
    const result = await createParallelPack({
      titleId: entry.id,
      lineIndices: selected,
      name,
    });
    setPackBusy(false);
    if ("error" in result) {
      setPackMsg(result.error);
      return;
    }
    setSelected([]);
    setPackName("");
    packSelectAnchorRef.current = null;
    setPackMsg(`Saved “${result.pack.name}”. Opening pack…`);
    onOpenParallel(result.pack.id);
  }

  function holdFollow() {
    const phase = syncPhaseRef.current.kind;
    if (phase !== "tracking" && phase !== "held") return;
    followHoldRef.current = true;
    setFollowPaused(true);
  }

  function revealFilteredPos(pos: number) {
    const el = listRef.current;
    if (!el || pos < 0) return;
    const top = offsets[pos] ?? 0;
    const nextTop = offsets[pos + 1] ?? top;
    const lineHeight = Math.max(0, nextTop - top - VIRTUAL_LIST_GAP);
    const viewTop = el.scrollTop;
    const viewBottom = viewTop + el.clientHeight;
    const lineBottom = top + lineHeight;
    if (top >= viewTop - 1 && lineBottom <= viewBottom + 1) return;
    const next =
      lineBottom > viewBottom ? revealBelowScrollTop(top, lineHeight, el.clientHeight) : Math.max(0, top);
    ignoreScrollUntilRef.current = performance.now() + 300;
    el.scrollTop = next;
    setScrollTop(next);
  }

  function closeNote(lineIndex: number) {
    setEditingLine((current) => (current === lineIndex ? null : current));
    listRef.current?.focus({ preventScroll: true });
  }

  const editingLineRef = useRef(editingLine);
  editingLineRef.current = editingLine;
  const pinnedLineRef = useRef(pinnedLine);
  pinnedLineRef.current = pinnedLine;
  const onHotkeyRef = useRef<(event: KeyboardEvent) => void>(() => {});
  onHotkeyRef.current = (event: KeyboardEvent) => {
    // The source question is over the list, so list keys wait. Enter and Tab stay with its buttons.
    if (askSource) {
      if (event.key === "Escape") setAskSource(null);
      return;
    }
    const noteFocused = isCurateNoteField(event.target);
    const action = curateHotkeyAction({
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      altKey: event.altKey,
      repeat: event.repeat,
      typing: isTypingTarget(event.target),
      noteFocused,
      noteOpen: editingLineRef.current !== null,
      dialogOpen: document.querySelector("[role='dialog']") != null,
      sendMenuOpen: document.querySelector(".curate-send-menu") != null,
    });
    if (!action || action === "save-note") return;
    if (action === "cancel-note") {
      if (noteFocused) return;
      event.preventDefault();
      event.stopPropagation();
      setEditingLine(null);
      listRef.current?.focus({ preventScroll: true });
      return;
    }
    if (action === "current-line") {
      const phase = syncPhaseRef.current.kind;
      if (phase !== "tracking" && phase !== "held") return;
      if (pinnedLineRef.current === null) return;
      event.preventDefault();
      event.stopPropagation();
      scrollToCurrentLine();
      listRef.current?.focus({ preventScroll: true });
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (action === "down" || action === "up") {
      const next = stepCurateLine(filteredIndices, browseLine, pinnedLine, action === "down" ? 1 : -1);
      if (next === null) return;
      holdFollow();
      setBrowseLine(next);
      revealFilteredPos(filteredIndices.indexOf(next));
      return;
    }

    const lineIndex = curateActionLine(filteredIndices, browseLine, pinnedLine);
    if (lineIndex === null || !title) return;
    if (action === "star") {
      const line = getLine(title, lineIndex);
      if (!line) return;
      void handleToggle(lineIndex, line.text);
      return;
    }
    if (action === "quote") {
      void handleQuote(lineIndex);
      return;
    }
    holdFollow();
    revealFilteredPos(filteredIndices.indexOf(lineIndex));
    setEditingLine(lineIndex);
  };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      onHotkeyRef.current(event);
    }
    // Capture runs before the quote-image dialog's Escape handler removes the dialog.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  if (!title) {
    return (
      <section className="panel curate-panel">
        <p className="empty">Episode not found.</p>
        <button type="button" className="button ghost" onClick={onBack}>
          ← Back
        </button>
      </section>
    );
  }

  const canSavePack = selected.length >= PACK_MIN && selected.length <= PACK_MAX;

  return (
    <section className="panel curate-panel">
      <button type="button" className="button ghost back-link" onClick={onBack}>
        ← Setup
      </button>

      <div className="curate-header">
        <h2>Curate stars</h2>
        <p className="muted curate-meta">
          {entry.title} · {starredCount} starred
          {quotedLines.wikiquote.size > 0 ? ` · ${quotedLines.wikiquote.size} from Wikiquote` : ""} ·{" "}
          {promptIndices.length} quiz lines
        </p>
        <p className="curate-hint">
          Star lines for mini-games without playing through. Syncs to the cloud when the API is
          enabled. ♥ Love up to {MAX_LOVED_PER_TITLE} golden lines so they usually land in mini-games.
          Check {PACK_MIN}–{PACK_MAX} lines to save a quote-parallel pack (Shift+click to select a
          range).
        </p>
        <p className="curate-keys">
          <kbd>j</kbd> <kbd>k</kbd> move <kbd>s</kbd> star <kbd>q</kbd> quote <kbd>n</kbd> note{" "}
          <kbd>Ctrl+Enter</kbd> save <kbd>Esc</kbd> current line
        </p>
      </div>

      <div className="curate-toolbar">
        <label className="curate-search">
          <span className="sr-only">Filter lines</span>
          <input
            type="search"
            placeholder="Filter transcript…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="curate-filter">
          <input
            type="checkbox"
            checked={starredOnly}
            onChange={(event) => setStarredOnly(event.target.checked)}
          />
          Starred only
        </label>
        <label className="curate-filter">
          <input
            type="checkbox"
            checked={showPreviousLines}
            onChange={(event) => setShowPreviousLines(event.target.checked)}
          />
          Previous lines
        </label>
        <label className="curate-filter">
          <input
            type="checkbox"
            checked={showStills}
            onChange={(event) => setShowStills(event.target.checked)}
          />
          Scene stills
        </label>
      </div>

      <div className="curate-sync">
        <button
          type="button"
          className={`button${syncPhase.kind === "listening" || syncPhase.kind === "tracking" ? " is-listening" : " primary"}`}
          aria-pressed={syncPhase.kind === "listening" || syncPhase.kind === "tracking"}
          onClick={() => {
            if (syncPhase.kind === "listening" || syncPhase.kind === "tracking") {
              stopListening();
              const next = syncPhase.kind === "tracking" ? { kind: "held" as const } : { kind: "idle" as const };
              if (next.kind === "idle") restorePreviousLines();
              syncPhaseRef.current = next;
              setSyncPhase(next);
              setSyncHint(null);
              setHeardPreview("");
              heardPreviewRef.current = "";
              if (next.kind === "idle") setPinnedLine(null);
              return;
            }
            void startSync();
          }}
        >
          {syncPhase.kind === "listening" || syncPhase.kind === "tracking" ? "Stop" : "Sync"}
        </button>
        {canHearPc && (syncPhase.kind === "listening" || syncPhase.kind === "tracking") ? (
          <button
            type="button"
            className="button ghost"
            onClick={() => void chooseSource(syncSource === "pc" ? "mic" : "pc")}
          >
            {syncSource === "pc" ? "Use the mic" : "Use this PC’s sound"}
          </button>
        ) : null}
        {syncPhase.kind === "listening" ? (
          <p className="muted curate-sync-status" role="status">
            {heardPreview ? `Hearing “${heardPreview}”` : syncSource === "pc" ? "Listening to this PC…" : "Listening through the mic…"}
          </p>
        ) : null}
        {(syncPhase.kind === "listening" || (syncPhase.kind === "tracking" && syncSource === "pc")) && syncHint ? (
          <p className="muted curate-sync-hint" role="status">
            {syncHint}
          </p>
        ) : null}
        {syncPhase.kind === "tracking" && highlightLine !== null ? (
          <p className="muted curate-sync-status" role="status">
            Following line {highlightLine + 1}.
            {syncSource === "pc"
              ? heardPreview
                ? ` Hearing this PC: “${heardPreview}”`
                : " Listening to this PC."
              : " Listening through the mic."}
            {followPaused ? " The list stays where you scrolled." : ""}
          </p>
        ) : null}
        {syncPhase.kind === "tracking" ? (
          <button
            type="button"
            className="button ghost"
            title="Search the whole movie again. Use it for a wrong line, or after a pause or a seek."
            onClick={rejectLock}
          >
            Not this
          </button>
        ) : null}
        {syncPhase.kind === "held" && highlightLine !== null ? (
          <p className="muted curate-sync-status" role="status">
            Held on line {highlightLine + 1}. Tap Sync after a pause or a seek.
          </p>
        ) : null}
        {syncMessage ? (
          <p className="share-message" role="status">
            {syncMessage}
          </p>
        ) : null}
      </div>

      {askSource ? (
        <div className="teach-dialog-backdrop" role="presentation" onClick={() => setAskSource(null)}>
          <div
            className="teach-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sync-source-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="sync-source-title">Where is the movie playing?</h3>
            {askSource.problem ? (
              <p className="feedback wrong" role="alert">
                {askSource.problem}
              </p>
            ) : null}
            <p className="muted">
              For this PC, Chrome asks what to share. Pick Entire screen with system audio. It works on headphones.
            </p>
            <div className="row">
              <button type="button" className="button primary" autoFocus onClick={() => void chooseSource("pc")}>
                On this PC
              </button>
              <button type="button" className="button ghost" onClick={() => void chooseSource("mic")}>
                In the room, use the mic
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {selected.length > 0 && (
        <div className="curate-pack-bar">
          <span className="muted">
            {selected.length}/{PACK_MAX} selected
            {selected.length < PACK_MIN ? ` (need ${PACK_MIN})` : ""}
          </span>
          <label className="curate-pack-name">
            <span className="sr-only">Pack name</span>
            <input
              type="text"
              maxLength={80}
              value={packName}
              onChange={(event) => setPackName(event.target.value)}
              placeholder="Pack name (e.g. Not fucking real)"
            />
          </label>
          <button
            type="button"
            className="button primary"
            disabled={!canSavePack || packBusy}
            onClick={() => void handleSavePack()}
          >
            {packBusy ? "Saving…" : "Save as parallel pack"}
          </button>
          <button
            type="button"
            className="button ghost"
            disabled={packBusy}
            onClick={() => {
              setSelected([]);
              setPackMsg(null);
              packSelectAnchorRef.current = null;
            }}
          >
            Clear
          </button>
        </div>
      )}

      {packMsg && (
        <p className="share-message" role="status">
          {packMsg}
        </p>
      )}

      {filteredIndices.length === 0 ? (
        <p className="muted curate-empty">
          {starredOnly || query ? "No lines match your filters." : "No quiz lines in this episode."}
        </p>
      ) : (
        <div className="curate-list-frame">
        {followPaused && pinnedLine !== null && (syncPhase.kind === "tracking" || syncPhase.kind === "held") ? (
          <button type="button" className="curate-current-line is-top" onClick={scrollToCurrentLine}>
            Current line
          </button>
        ) : null}
        <div
          className="curate-list"
          role="list"
          tabIndex={-1}
          ref={listRef}
          onScroll={(event) => {
            const top = event.currentTarget.scrollTop;
            setScrollTop(top);
            if (performance.now() < ignoreScrollUntilRef.current) return;
            const phase = syncPhaseRef.current.kind;
            if (phase !== "tracking" && phase !== "held") return;
            if (pinnedLine === null || followHoldRef.current) return;
            const pos = filteredIndices.indexOf(pinnedLine);
            if (pos < 0) return;
            const lineTop = offsets[pos] ?? 0;
            const nextTop = offsets[pos + 1] ?? lineTop;
            const lineHeight = Math.max(0, nextTop - lineTop - VIRTUAL_LIST_GAP);
            const target = followScrollTop(
              lineTop,
              lineHeight,
              event.currentTarget.clientHeight,
              event.currentTarget.scrollHeight,
            );
            if (Math.abs(top - target) <= 2) return;
            followHoldRef.current = true;
            setFollowPaused(true);
          }}
        >
          <div className="curate-list-canvas" style={{ height: totalSize }}>
            {visibleIndices.map((lineIndex, visibleOffset) => {
              const line = getLine(title, lineIndex);
              if (!line) return null;

              const starred = starSets.starred.has(lineIndex);
              const loved = starSets.loved.has(lineIndex);
              const quoted = quotedLines.quoted.has(lineIndex);
              const fromWikiquote = quotedLines.wikiquote.has(lineIndex);
              const isSelected = selectedSet.has(lineIndex);
              const isFocused = highlightLine === lineIndex;
              const isKbd = browseLine === lineIndex && lineIndex !== highlightLine;
              const rowIndex = windowRange.start + visibleOffset;

              return (
                <CurateLineItem
                  key={lineIndex}
                  lineIndex={lineIndex}
                  rowIndex={rowIndex}
                  setSize={filteredIndices.length}
                  offset={offsets[rowIndex] ?? 0}
                  layoutKey={layoutKey}
                  className={`curate-item${starred ? " starred" : ""}${loved ? " loved" : ""}${quoted ? " quoted" : ""}${isSelected ? " selected" : ""}${isFocused ? " focused" : ""}${isKbd ? " kbd" : ""}`}
                  onHeight={handleRowHeight}
                >
                  <LineNoteField
                    text={notesByLine.get(lineIndex)?.text ?? ""}
                    person={notePerson}
                    editing={editingLine === lineIndex}
                    onEdit={() => {
                      holdFollow();
                      setEditingLine(lineIndex);
                    }}
                    onClose={() => closeNote(lineIndex)}
                    unsaved={
                      noteSync.phase !== "syncing" && Boolean(notesByLine.get(lineIndex)?.dirty)
                    }
                    onSave={(words, seenText) => {
                      saveLineNote(entry.id, lineIndex, words, seenText);
                      void syncLineNotes();
                    }}
                    onOpenLink={(link) => onOpenNoteLink(link, lineIndex)}
                    suggest={
                      <LineSuggest
                        titleId={entry.id}
                        lineIndex={lineIndex}
                        startMs={line.startMs}
                        shownText={line.text}
                        pending={pendingFixes.has(lineIndex)}
                        onSubmitted={() => {
                          void fetchMyPendingEdits(entry.id).then((rows) => {
                            setPendingFixes(new Set(rows.map((row) => row.lineIndex)));
                          });
                        }}
                      />
                    }
                    marks={
                      <label className="curate-select">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(event) => {
                            if (!event.shiftKey) return;
                            // Shift+click: take over so the browser doesn't only toggle this box.
                            event.preventDefault();
                            skipPackChangeRef.current = true;
                            handlePackSelect(lineIndex, true);
                          }}
                          onChange={() => {
                            if (skipPackChangeRef.current) {
                              skipPackChangeRef.current = false;
                              return;
                            }
                            handlePackSelect(lineIndex, false);
                          }}
                          aria-label={`Select line ${lineIndex + 1} for parallel pack`}
                        />
                      </label>
                    }
                    icons={
                      <>
                        <button
                          type="button"
                          className={`curate-star${starred ? " starred" : ""}`}
                          aria-pressed={starred}
                          aria-label={starred ? "Unstar line" : "Star line"}
                          onClick={() => void handleToggle(lineIndex, line.text)}
                        >
                          {starred ? "★" : "☆"}
                        </button>
                        <button
                          type="button"
                          className={`curate-love${loved ? " loved" : ""}${starred ? "" : " is-placeholder"}`}
                          aria-pressed={loved}
                          aria-label={
                            starred
                              ? loved
                                ? "Unlove line"
                                : "Love line for mini-games"
                              : "Star a line before loving it"
                          }
                          disabled={!starred}
                          onClick={() => void handleLove(lineIndex)}
                        >
                          {loved ? "♥" : "♡"}
                        </button>
                        <button
                          type="button"
                          className={`curate-quote${quoted ? " quoted" : ""}`}
                          aria-pressed={quoted}
                          aria-label={quoted ? "Remove quote mark" : "Mark line as a quote"}
                          onClick={() => void handleQuote(lineIndex)}
                        >
                          “
                        </button>
                      </>
                    }
                  >
                    {showStills && sceneFrames.has(lineIndex) ? (
                      <PosterArt
                        titleId={entry.id}
                        title={entry.title}
                        lineIndex={lineIndex}
                        fallback="hide"
                        lazy
                        className="curate-still"
                      />
                    ) : null}
                    <span className="curate-line-index">Line {lineIndex + 1}</span>
                    {showPreviousLines &&
                      leadInForPrompt(title, lineIndex).map((lead) => (
                        <p key={lead.lineIndex} className="curate-lead-in">
                          {lead.text}
                        </p>
                      ))}
                    <p className="curate-text">{line.text}</p>
                    <div className="curate-line-actions">
                      {query.trim() ? (
                        <button
                          type="button"
                          className="button ghost"
                          onClick={() => jumpToLine(lineIndex)}
                        >
                          Jump to line
                        </button>
                      ) : null}
                      <button type="button" className="button ghost" onClick={() => startHere(lineIndex)}>
                        Start here
                      </button>
                    </div>
                    {fromWikiquote ? <span className="curate-origin">Wikiquote</span> : null}
                  </LineNoteField>
                  <LazyLineSendControl
                    titleId={entry.id}
                    lineIndex={lineIndex}
                    streakIndices={streakForSend(promptIndices, [...starSets.starred], lineIndex)}
                  />
                </CurateLineItem>
              );
            })}
          </div>
        </div>
        {followPaused && pinnedLine !== null && (syncPhase.kind === "tracking" || syncPhase.kind === "held") ? (
          <button type="button" className="curate-current-line is-bottom" onClick={scrollToCurrentLine}>
            Current line
          </button>
        ) : null}
        </div>
      )}
    </section>
  );
}

type CurateLineItemProps = {
  lineIndex: number;
  rowIndex: number;
  setSize: number;
  offset: number;
  layoutKey: string;
  className: string;
  onHeight: (lineIndex: number, height: number) => void;
  children: ReactNode;
};

function CurateLineItem({
  lineIndex,
  rowIndex,
  setSize,
  offset,
  layoutKey,
  className,
  onHeight,
  children,
}: CurateLineItemProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;

    const report = () => onHeight(lineIndex, node.offsetHeight);
    report();
    const observer = new ResizeObserver(report);
    observer.observe(node);
    return () => observer.disconnect();
  }, [lineIndex, onHeight, layoutKey]);

  return (
    <div
      ref={ref}
      role="listitem"
      className={className}
      style={{ top: offset }}
      aria-setsize={setSize}
      aria-posinset={rowIndex + 1}
    >
      {children}
    </div>
  );
}

function LineNoteField({
  text,
  person,
  editing,
  unsaved,
  onEdit,
  onClose,
  onSave,
  onOpenLink,
  marks,
  icons,
  suggest,
  children,
}: {
  text: string;
  person: SessionFace;
  editing: boolean;
  /** The account does not have this wording yet. */
  unsaved: boolean;
  onEdit: () => void;
  onClose: () => void;
  onSave: (words: string, seenText: string) => void;
  onOpenLink: (link: NoteLink) => void;
  marks: ReactNode;
  icons: ReactNode;
  suggest?: ReactNode;
  children: ReactNode;
}) {
  const [draft, setDraft] = useState(() => openNoteDraft(text));
  /** The note as it read when they opened it. */
  const seenTextRef = useRef(text);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) return;
    setDraft(openNoteDraft(text));
    seenTextRef.current = text;
  }, [editing, text]);

  useLayoutEffect(() => {
    if (!editing) return;
    areaRef.current?.focus({ preventScroll: true });
  }, [editing]);

  function commit() {
    onSave(closeNoteDraft(draft.draft, draft.links), seenTextRef.current);
    onClose();
  }

  function cancel() {
    setDraft(openNoteDraft(text));
    onClose();
  }

  return (
    <>
      <div className="curate-controls">
        {marks}
        <div className="curate-mark-stack">
          <div className="curate-marks">{icons}</div>
          <div className="curate-side-actions">
            <button
              type="button"
              className={`button ghost curate-note-open${text ? " has-note" : ""}`}
              aria-label={text ? "Edit note" : "Add a note"}
              onClick={onEdit}
            >
              Note
            </button>
            {suggest}
          </div>
        </div>
      </div>
      <div className="curate-copy">
        {children}
        {editing ? (
          <form
            className="curate-note"
            onSubmit={(event) => {
              event.preventDefault();
              commit();
            }}
          >
            <PersonMark label={person.label} src={person.src} />
            <div className="curate-note-body">
              <NoteLinkTextarea
                areaRef={areaRef}
                draft={draft.draft}
                links={draft.links}
                onChange={(words, links) => setDraft({ draft: words, links })}
                onKeyDown={(event) => {
                  const action = curateHotkeyAction({
                    key: event.key,
                    ctrlKey: event.ctrlKey,
                    metaKey: event.metaKey,
                    altKey: event.altKey,
                    repeat: event.repeat,
                    typing: true,
                    noteFocused: true,
                    noteOpen: true,
                  });
                  if (action === "save-note") {
                    event.preventDefault();
                    event.stopPropagation();
                    commit();
                  } else if (action === "cancel-note") {
                    event.preventDefault();
                    event.stopPropagation();
                    cancel();
                  }
                }}
              />
              <div className="curate-note-actions">
                <button type="submit" className="button primary">
                  Save note
                </button>
                <button type="button" className="button ghost" onClick={cancel}>
                  Cancel
                </button>
              </div>
            </div>
          </form>
        ) : text ? (
          <div className="curate-note">
            <PersonMark label={person.label} src={person.src} />
            <div className="curate-note-body">
              <NoteText text={text} onOpenLink={onOpenLink} />
              {unsaved ? (
                <p className="curate-note-unsaved">Only on this device so far</p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}

type SessionFace = { label: string; src: string | null };

function useSessionFace(): SessionFace {
  const user = getStoredUser();
  const label = user?.displayName?.trim() || "You";
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id || !user.avatarAt || !isAuthApiEnabled() || isLocalDevSession()) return;
    let url: string | null = null;
    let cancelled = false;
    void fetchAvatarObjectUrl(user.id).then((next) => {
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
  }, [user?.id, user?.avatarAt]);

  return { label, src };
}

function PersonMark({ label, src }: { label: string; src: string | null }) {
  return (
    <span className="curate-note-person" title={label}>
      {src ? (
        <img src={src} alt={label} />
      ) : (
        <svg viewBox="0 0 24 24" role="img" aria-label={label}>
          <circle cx="12" cy="12" r="12" />
          <circle className="is-face" cx="12" cy="9.2" r="3.1" />
          <path className="is-face" d="M5.8 18.6a6.4 6.4 0 0 1 12.4 0" />
        </svg>
      )}
    </span>
  );
}

/** Avoid mounting ~3k send menus; hydrate on hover/focus/click. */
function LazyLineSendControl({
  titleId,
  lineIndex,
  streakIndices,
}: {
  titleId: string;
  lineIndex: number;
  streakIndices: number[] | null;
}) {
  const [active, setActive] = useState(false);
  const [openOnMount, setOpenOnMount] = useState(false);

  if (active) {
    return (
      <LineSendControl
        titleId={titleId}
        lineIndex={lineIndex}
        streakIndices={streakIndices}
        autoOpen={openOnMount}
      />
    );
  }

  return (
    <button
      type="button"
      className="curate-send"
      aria-label="Send this line"
      title="Send or copy this line"
      onMouseEnter={() => setActive(true)}
      onFocus={() => setActive(true)}
      onClick={() => {
        setOpenOnMount(true);
        setActive(true);
      }}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path
          fill="currentColor"
          d="M2.4 7.6 13 2.5c.6-.3 1.2.3.9.9L8.8 13.8c-.3.6-1.2.5-1.4-.2L6.2 9.4 2.2 8.2c-.7-.2-.6-1.1.2-1.4Z"
        />
      </svg>
    </button>
  );
}
