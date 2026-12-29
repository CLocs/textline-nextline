import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CatalogEntry, Title } from "../types/content";
import type { GameSetup } from "../components/SetupScreen";
import { getTitle, listCatalogEntries } from "../lib/content/browser";
import { catalogLabel } from "../lib/content/libraryGroups";
import { loadApprovedLineEdits } from "../lib/content/lineEditsApi";
import { lineEditGeneration, subscribeLineEdits } from "../lib/content/lineEditStore";
import { getFirstPlayableLine } from "../lib/content/playable";
import { buildMcq } from "../lib/game/mcq";
import { buildMiniGameQueue, chronologicalPromptQueue } from "../lib/game/miniGame";
import { questionTotal, startRun, submitAnswer, skipQuestion, goBackQuestion, progressLabel, isForgivingMcq, type GameRun } from "../lib/game/session";
import { hydrateQuotesForTitle } from "../lib/quotes/sync";
import { getLovedLineIndices, getMineLineIndices, hydrateStarsForTitle, loadPopularStars } from "../lib/stars/sync";
import {
  createMiniShare,
  checkSession,
  fetchShareMeta,
  fetchShareQueue,
  logout,
  submitSharedRun,
  type ShareMeta,
} from "../lib/auth/api";
import { submitRun } from "../lib/runs/api";
import { uploadOldStars } from "../lib/stars/oldStars";
import { flushOutbox, watchOutbox } from "../lib/sync/outbox";
import { syncLineNotes, watchLineNoteSync } from "../lib/watch/lineNotesSync";
import type { NoteLink } from "../lib/watch/noteLinks";
import { clearSession, getStoredUser, isLocalDevSession, type AuthUser } from "../lib/auth/session";
import { pushHomeTile, signedOutTile } from "../lib/shell/homeTile";
import {
  clearHash,
  consumeLoginReturn,
  curateHash,
  isSafeLoginReturn,
  loginReturnFromRoute,
  parseHash,
  peekLoginReturn,
  profileHash,
  pushHash,
  rememberLoginReturn,
  replaceHash,
  setHash,
  titleHash,
  type ProfileTab,
} from "../lib/routing/hash";
import { LibraryScreen, type LibraryNavRequest, type LibrarySection } from "../components/LibraryScreen";
import { FriendsBoard } from "../components/FriendsBoard";
import { DailyPlayScreen } from "../components/DailyPlayScreen";
import { SetupScreen } from "../components/SetupScreen";
import { PlayScreen } from "../components/PlayScreen";
import { CompleteScreen } from "../components/CompleteScreen";
import { CurateScreen } from "../components/CurateScreen";
import { ParallelPackScreen } from "../components/ParallelPackScreen";
import { LoginScreen } from "../components/LoginScreen";
import { AuthBar, type HeaderNav } from "../components/AuthBar";
import { ProfileScreen } from "../components/ProfileScreen";
import { CatalogOpsScreen } from "../components/CatalogOpsScreen";
import { FriendAcceptScreen } from "../components/FriendAcceptScreen";
import { ChatsList } from "../components/ChatsList";
import { ChatThreadScreen } from "../components/ChatThreadScreen";
import { SearchScreen } from "../components/SearchScreen";
import { DailyMailUnsub } from "../components/DailyMailUnsub";
import { canViewCatalogOps } from "../lib/content/owner";
import { takeKeepGoing } from "../lib/inbox/keepGoing";
import bubblesLogo from "../assets/textline-nextline-logo-bubbles.png";
import { Cue } from "../components/Cue";
import { readLocalStreak } from "../lib/game/dailyClient";
import { todayIso } from "../lib/game/dailyPick";
import { dismissVisitQuote } from "../lib/game/visitQuote";
import type { DailyLine } from "../lib/game/dailyPick";
import { Icon } from "../components/Icon";

type Screen = "library" | "setup" | "curate" | "play" | "complete" | "login" | "profile" | "ops" | "friend" | "friendsBoard" | "parallel" | "chats" | "chat" | "search" | "daily" | "instant" | "unsub";

function initialScreen(): Screen {
  if (parseHash().kind === "unsub") return "unsub";
  return getStoredUser() ? "library" : "login";
}

export function App() {
  const entries = useMemo(() => listCatalogEntries(), []);
  const editGen = useSyncExternalStore(subscribeLineEdits, lineEditGeneration, lineEditGeneration);
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [unsubToken, setUnsubToken] = useState(() => {
    const route = parseHash();
    return route.kind === "unsub" ? route.token : "";
  });
  const [pendingEntry, setPendingEntry] = useState<CatalogEntry | null>(null);
  const [activeEntry, setActiveEntry] = useState<CatalogEntry | null>(null);
  const [lastSetup, setLastSetup] = useState<GameSetup | null>(null);
  const [title, setTitle] = useState<Title | null>(null);
  const [run, setRun] = useState<GameRun | null>(null);
  const [afterStreak, setAfterStreak] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | "skipped" | null>(null);
  const [skipReveal, setSkipReveal] = useState<string | null>(null);
  const [pendingRun, setPendingRun] = useState<GameRun | null>(null);
  const [authToken, setAuthToken] = useState<string | undefined>();
  const [loginMessage, setLoginMessage] = useState<string | undefined>(() =>
    getStoredUser() ? undefined : "Sign in to browse episodes and play.",
  );
  const [loginReturn, setLoginReturn] = useState<string | undefined>(() => {
    const fromHash = loginReturnFromRoute(parseHash());
    if (fromHash) {
      rememberLoginReturn(fromHash);
      return fromHash;
    }
    const route = parseHash();
    if (route.kind === "auth" || route.kind === "login") return peekLoginReturn();
    return undefined;
  });
  const [activeShareId, setActiveShareId] = useState<string | null>(null);
  const [shareMeta, setShareMeta] = useState<ShareMeta | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [persistedRunId, setPersistedRunId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab>("account");
  const [friendToken, setFriendToken] = useState<string | null>(null);
  const [parallelPackId, setParallelPackId] = useState<string | null>(null);
  const [chatPeerId, setChatPeerId] = useState<string | null>(null);
  const [chatPeerName, setChatPeerName] = useState<string | undefined>();
  const [chatGroupId, setChatGroupId] = useState<string | null>(null);
  const [chatGroupName, setChatGroupName] = useState<string | undefined>();
  const [chatMode, setChatMode] = useState<"dm" | "group">("dm");
  const [curateFocusLineIndex, setCurateFocusLineIndex] = useState<number | null>(null);
  /** Lines whose note links were followed to get here, newest last. */
  const [noteTrail, setNoteTrail] = useState<Array<{ entry: CatalogEntry; lineIndex: number }>>([]);
  /** Remounts Curate per jump, so its filters never hide the line and a repeat jump still moves. */
  const [curateVisit, setCurateVisit] = useState(0);
  const [libraryNav, setLibraryNav] = useState<LibraryNavRequest | undefined>(undefined);
  const [librarySection, setLibrarySection] = useState<LibrarySection>("home");
  const [dailyStart, setDailyStart] = useState(0);

  const loginReturnRef = useRef(loginReturn);
  loginReturnRef.current = loginReturn;
  const beginSharedPlayRef = useRef<(shareId: string) => Promise<void>>(async () => {});
  const pendingRunRef = useRef(pendingRun);
  pendingRunRef.current = pendingRun;
  const visitAnswerRef = useRef(false);

  // Rebuild MCQ only when the prompt changes so a miss does not reshuffle choices.
  const question = useMemo(() => {
    if (!title || !run || run.phase !== "playing") return null;
    const live = getTitle(title.id) ?? title;
    return buildMcq(live, run.promptLineIndex);
  }, [title, run?.phase, run?.promptLineIndex, editGen]);

  function captureLoginReturn(path: string | undefined) {
    if (!isSafeLoginReturn(path)) return;
    setLoginReturn(path);
    rememberLoginReturn(path);
  }

  const handleAuthenticated = useCallback((nextUser: AuthUser) => {
    const route = parseHash();
    const returnTo =
      (isSafeLoginReturn(loginReturnRef.current) ? loginReturnRef.current : undefined) ??
      loginReturnFromRoute(route) ??
      (route.kind === "auth" || route.kind === "login" ? consumeLoginReturn() : undefined);

    setUser(nextUser);
    setLoginReturn(undefined);
    setAuthToken(undefined);
    setLoginMessage(undefined);
    rememberLoginReturn(undefined);

    if (returnTo?.startsWith("play/")) {
      const shareId = returnTo.slice("play/".length);
      clearHash();
      void beginSharedPlayRef.current(shareId);
      return;
    }
    if (returnTo?.startsWith("title/") || returnTo?.startsWith("curate/")) {
      setHash(returnTo);
      return;
    }
    if (returnTo?.startsWith("parallel/")) {
      setHash(returnTo);
      return;
    }
    if (returnTo?.startsWith("friend/")) {
      setHash(returnTo);
      return;
    }
    if (returnTo?.startsWith("profile")) {
      setHash(returnTo);
      return;
    }
    if (returnTo === "ops") {
      setHash("ops");
      return;
    }
    if (returnTo === "chats" || returnTo === "search" || returnTo === "friends") {
      setHash(returnTo);
      return;
    }
    if (returnTo?.startsWith("chat/")) {
      setHash(returnTo);
      return;
    }
    if (returnTo?.startsWith("daily/")) {
      setHash(returnTo);
      return;
    }
    clearHash();
    setScreen("library");
  }, []);

  async function beginSharedPlay(shareId: string) {
    visitAnswerRef.current = false;
    setRouteError(null);
    const metaResult = await fetchShareMeta(shareId);
    if ("error" in metaResult) {
      if (metaResult.status === 401) {
        setLoginMessage("Sign in to play this shared mini-game.");
        captureLoginReturn(`play/${shareId}`);
        setScreen("login");
        setHash(`login?return=${encodeURIComponent(`play/${shareId}`)}`);
        return;
      }
      setRouteError(metaResult.error);
      setScreen("library");
      clearHash();
      return;
    }

    const queueResult = await fetchShareQueue(shareId);
    if ("error" in queueResult) {
      if (queueResult.status === 401) {
        setLoginMessage("Sign in to play this shared mini-game.");
        captureLoginReturn(`play/${shareId}`);
        setScreen("login");
        setHash(`login?return=${encodeURIComponent(`play/${shareId}`)}`);
        return;
      }
      setRouteError(queueResult.error);
      setScreen("library");
      clearHash();
      return;
    }

    const loaded = getTitle(queueResult.titleId);
    const entry = entries.find((item) => item.id === queueResult.titleId) ?? null;
    if (!loaded || !entry) {
      setRouteError("Episode for this share is not in the library.");
      setScreen("library");
      clearHash();
      return;
    }

    const questionQueue = chronologicalPromptQueue(
      queueResult.frozen
        ? queueResult.lineIndices
        : buildMiniGameQueue(loaded, {
            personalStarred: queueResult.lineIndices,
            crowdPopular: [],
          }),
    );    const firstPromptLineIndex = questionQueue[0];
    if (firstPromptLineIndex === undefined) {
      setRouteError("This share has no playable starred lines yet.");
      setScreen("library");
      clearHash();
      return;
    }

    setActiveShareId(shareId);
    setShareMeta(metaResult);
    setAfterStreak(takeKeepGoing(queueResult.titleId));
    setPendingEntry(entry);
    setActiveEntry(entry);
    setLastSetup({ mode: "fun", length: "mini", crowdPopular: [] });
    setTitle(loaded);
    setPersistedRunId(null);
    setRun(
      startRun(entry.id, {
        mode: "fun",
        length: "mini",
        firstPromptLineIndex,
        questionQueue,
      }),
    );
    setFeedback(null);
    setSkipReveal(null);
    setPendingRun(null);
    setScreen("play");
    // Keep the link in the address bar, so a refresh reopens this game.
    pushHash(`play/${shareId}`);
  }

  beginSharedPlayRef.current = beginSharedPlay;

  useEffect(() => {
    if (!user) return;
    void loadApprovedLineEdits();
  }, [user]);

  // Notes typed before cloud saving go up here, the first time this browser opens signed in.
  useEffect(() => {
    if (!user?.id) return;
    void syncLineNotes();
    void flushOutbox();
    void uploadOldStars();
  }, [user?.id]);

  useEffect(() => watchLineNoteSync(), []);
  useEffect(() => watchOutbox(), []);

  useEffect(() => {
    let cancelled = false;

    async function syncUser() {
      if (!getStoredUser()) return;
      if (isLocalDevSession()) return;
      const me = await checkSession();
      if (cancelled || me === "unknown") return;
      if (me !== "signed-out") setUser(me);
      else {
        clearSession();
        void pushHomeTile(signedOutTile());
        setUser(null);
        setScreen("login");
        setLoginMessage("Sign in to browse episodes and play.");
      }
    }

    void syncUser();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function applyRoute(event?: HashChangeEvent) {
      const route = parseHash();
      if (route.kind === "home") {
        // Only a browser Back or Forward gets here. In-app ways Home clear the hash silently.
        if (event) handleBackToLibrary();
        return;
      }
      if (route.kind === "title" || route.kind === "curate") {
        const path = loginReturnFromRoute(route)!;
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to open this title.");
          captureLoginReturn(path);
          setScreen("login");
          setHash(`login?return=${encodeURIComponent(path)}`);
          return;
        }
        const entry = listCatalogEntries(true).find((item) => item.id === route.titleId);
        if (!entry) {
          handleBackToLibrary();
          setRouteError("That title is not in the library.");
          return;
        }
        setRouteError(null);
        setShareMessage(null);
        setPendingEntry(entry);
        if (route.kind === "title") {
          setCurateFocusLineIndex(null);
          setScreen("setup");
          return;
        }
        // The browser's Back can return to the noted line too, which ends that step of the trail.
        setNoteTrail((trail) => {
          const from = trail.at(-1);
          return from?.entry.id === entry.id && from.lineIndex === route.lineIndex ? trail.slice(0, -1) : trail;
        });
        setCurateFocusLineIndex(route.lineIndex ?? null);
        setCurateVisit((visit) => visit + 1);
        setScreen("curate");
        return;
      }
      if (route.kind === "unsub") {
        setUnsubToken(route.token);
        setScreen("unsub");
        return;
      }
      if (route.kind === "auth") {
        if (user || getStoredUser()) return;
        if (route.returnTo) captureLoginReturn(route.returnTo);
        setAuthToken(route.token);
        setScreen("login");
        return;
      }
      if (route.kind === "login") {
        if (route.returnTo) captureLoginReturn(route.returnTo);
        setScreen("login");
        return;
      }
      if (route.kind === "play") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to play this shared mini-game.");
          captureLoginReturn(`play/${route.shareId}`);
          setScreen("login");
          setHash(`login?return=${encodeURIComponent(`play/${route.shareId}`)}`);
          return;
        }
        void beginSharedPlay(route.shareId);
        return;
      }
      if (route.kind === "parallel") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to view this parallel pack.");
          captureLoginReturn(`parallel/${route.packId}`);
          setScreen("login");
          setHash(`login?return=${encodeURIComponent(`parallel/${route.packId}`)}`);
          return;
        }
        setParallelPackId(route.packId);
        setScreen("parallel");
        return;
      }
      if (route.kind === "instant") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to play three quotes.");
          captureLoginReturn("instant");
          setScreen("login");
          setHash(`login?return=${encodeURIComponent("instant")}`);
          return;
        }
        setScreen("instant");
        return;
      }
      if (route.kind === "daily") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to play today’s three.");
          captureLoginReturn(`daily/${route.start}`);
          setScreen("login");
          setHash(`login?return=${encodeURIComponent(`daily/${route.start}`)}`);
          return;
        }
        setDailyStart(route.start);
        setScreen("daily");
        return;
      }
      if (route.kind === "friend") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to accept this friend invite.");
          captureLoginReturn(`friend/${route.token}`);
          setScreen("login");
          setHash(`login?return=${encodeURIComponent(`friend/${route.token}`)}`);
          return;
        }
        setFriendToken(route.token);
        setScreen("friend");
        return;
      }
      if (route.kind === "profile") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to view your profile.");
          captureLoginReturn(profileHash(route.tab === "inbox" ? "chats" : route.tab));
          setScreen("login");
          return;
        }
        const tab = route.tab === "inbox" ? "chats" : route.tab;
        setProfileTab(tab);
        setScreen("profile");
        return;
      }
      if (route.kind === "chats") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to view chats.");
          captureLoginReturn("chats");
          setScreen("login");
          return;
        }
        setScreen("chats");
        return;
      }
      if (route.kind === "search") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to search.");
          captureLoginReturn("search");
          setScreen("login");
          return;
        }
        setScreen("search");
        return;
      }
      if (route.kind === "friends") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to view friends.");
          captureLoginReturn("friends");
          setScreen("login");
          setHash(`login?return=${encodeURIComponent("friends")}`);
          return;
        }
        setScreen("friendsBoard");
        return;
      }
      if (route.kind === "chat") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to view this chat.");
          captureLoginReturn(`chat/${route.peerUserId}`);
          setScreen("login");
          return;
        }
        setChatMode("dm");
        setChatPeerId(route.peerUserId);
        setChatPeerName(undefined);
        setChatGroupId(null);
        setScreen("chat");
        return;
      }
      if (route.kind === "chatGroup") {
        if (!user && !getStoredUser()) {
          setLoginMessage("Sign in to view this group chat.");
          captureLoginReturn(`chat/group/${route.groupId}`);
          setScreen("login");
          return;
        }
        setChatMode("group");
        setChatGroupId(route.groupId);
        setChatGroupName(undefined);
        setChatPeerId(null);
        setScreen("chat");
        return;
      }
      if (route.kind === "ops") {
        const signedIn = user ?? getStoredUser();
        if (!signedIn) {
          setLoginMessage("Sign in to view the catalog.");
          captureLoginReturn("ops");
          setScreen("login");
          return;
        }
        if (!canViewCatalogOps(signedIn.email, import.meta.env.DEV)) {
          setScreen("library");
          clearHash();
          return;
        }
        setScreen("ops");
      }
    }

    applyRoute();
    window.addEventListener("hashchange", applyRoute);
    return () => window.removeEventListener("hashchange", applyRoute);
    // Depend on who is signed in, so links retry after login. A refreshed profile for the same
    // person must not reapply the link: it would restart a game or drop them back to its page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, entries]);

  function beginGame(entry: CatalogEntry, setup: GameSetup) {
    visitAnswerRef.current = false;
    const loaded = getTitle(entry.id);
    if (!loaded) return;

    let firstPromptLineIndex: number | undefined;
    let questionQueue: number[] | undefined;

    if (setup.length === "mini") {
      questionQueue = buildMiniGameQueue(loaded, {
        personalStarred: getMineLineIndices(entry.id),
        personalLoved: getLovedLineIndices(entry.id),
        crowdPopular: setup.crowdPopular ?? [],
      });
      firstPromptLineIndex = questionQueue[0];
    } else {
      firstPromptLineIndex = getFirstPlayableLine(loaded)?.index;
    }

    if (firstPromptLineIndex === undefined) return;

    setActiveShareId(null);
    setShareMeta(null);
    setActiveEntry(entry);
    setLastSetup(setup);
    setTitle(loaded);
    setPersistedRunId(null);
    setRun(
      startRun(entry.id, {
        mode: setup.mode,
        length: setup.length,
        firstPromptLineIndex,
        questionQueue,
      }),
    );
    setFeedback(null);
    setSkipReveal(null);
    setPendingRun(null);
    setScreen("play");
    // This game has no link of its own. A refresh lands on the title it came from.
    replaceHash(titleHash(entry.id));
  }

  function handleAnswerQuote(line: DailyLine) {
    const entry = entries.find((item) => item.id === line.titleId);
    const loaded = entry ? getTitle(entry.id) : undefined;
    if (!entry || !loaded) return;
    visitAnswerRef.current = true;
    setActiveShareId(null);
    setShareMeta(null);
    setPendingEntry(entry);
    setActiveEntry(entry);
    setLastSetup(null);
    setTitle(loaded);
    setPersistedRunId(null);
    setRun(
      startRun(entry.id, {
        mode: "fun",
        length: "mini",
        firstPromptLineIndex: line.lineIndex,
        questionQueue: [line.lineIndex],
      }),
    );
    setFeedback(null);
    setSkipReveal(null);
    setPendingRun(null);
    setScreen("play");
    clearHash();
  }

  async function handlePlayMovie(entry: CatalogEntry) {
    await hydrateStarsForTitle(entry.id);
    await hydrateQuotesForTitle(entry.id);
    const crowdPopular = await loadPopularStars(entry.id);
    beginGame(entry, { mode: "fun", length: "mini", crowdPopular });
  }

  function handlePickEpisode(entry: CatalogEntry) {
    setPendingEntry(entry);
    setCurateFocusLineIndex(null);
    setShareMessage(null);
    setRouteError(null);
    setScreen("setup");
    pushHash(titleHash(entry.id));
  }

  function handleOpenSearchLine(entry: CatalogEntry, lineIndex: number) {
    setPendingEntry(entry);
    setShareMessage(null);
    setRouteError(null);
    setCurateFocusLineIndex(lineIndex);
    setScreen("curate");
    pushHash(curateHash(entry.id, lineIndex));
  }

  function jumpToCurateLine(entry: CatalogEntry, lineIndex: number) {
    handleOpenSearchLine(entry, lineIndex);
    setCurateVisit((visit) => visit + 1);
    // The way back sits above the screen.
    window.scrollTo(0, 0);
  }

  function handleOpenNoteLink(link: NoteLink, fromLineIndex: number) {
    const target = listCatalogEntries(true).find((entry) => entry.id === link.titleId);
    if (!target || !pendingEntry) return;
    setNoteTrail((trail) => [...trail, { entry: pendingEntry, lineIndex: fromLineIndex }]);
    // So the browser's Back returns to this note, not to the top of the list.
    replaceHash(curateHash(pendingEntry.id, fromLineIndex));
    if (link.kind === "line") jumpToCurateLine(target, link.lineIndex);
    else {
      handlePickEpisode(target);
      window.scrollTo(0, 0);
    }
  }

  function handleBackToNote() {
    const from = noteTrail.at(-1);
    if (!from) return;
    setNoteTrail(noteTrail.slice(0, -1));
    jumpToCurateLine(from.entry, from.lineIndex);
  }

  // Leaving for any other screen ends the trail.
  useEffect(() => {
    if (screen !== "curate" && screen !== "setup") setNoteTrail([]);
  }, [screen]);

  function handleChoice(lineIndex: number) {
    if (!title || !run || run.phase !== "playing") return;

    const result = submitAnswer(run, title, lineIndex);

    if (result.correct) {
      setFeedback("correct");
      setPendingRun(result.run);
      return;
    }

    setRun(result.run);
    setFeedback("wrong");
  }

  function handleSkip() {
    if (!title || !run || !isForgivingMcq(run.mode)) return;

    const result = skipQuestion(run, title);
    if (!result) return;

    setSkipReveal(result.revealedText);
    setFeedback("skipped");
    setPendingRun(result.run);
  }

  function handleFeedbackDone() {
    const next = pendingRunRef.current;
    setFeedback(null);
    setSkipReveal(null);
    setPendingRun(null);
    if (!next) return;
    setRun(next);
    if (next.phase === "complete") {
      void finishRun(next);
    }
  }

  async function finishRun(completed: GameRun) {
    if (visitAnswerRef.current) {
      visitAnswerRef.current = false;
      dismissVisitQuote();
      handleBackToLibrary();
      return;
    }
    if (activeShareId) {
      await submitSharedRun(activeShareId, {
        correctCount: completed.correctCount,
        wrongCount: completed.wrongCount,
        skipCount: completed.skipCount,
      });
    }
    if (title && completed.endReason) {
      const ok = await submitRun({
        id: completed.id,
        titleId: completed.titleId,
        length: completed.length,
        mode: completed.mode,
        correctCount: completed.correctCount,
        wrongCount: completed.wrongCount,
        skipCount: completed.skipCount,
        questionTotal: questionTotal(completed, title),
        endReason: completed.endReason,
        shareId: activeShareId,
        questionQueue: completed.questionQueue ?? null,
      });
      setPersistedRunId(ok ? completed.id : null);
    } else {
      setPersistedRunId(null);
    }
    setScreen("complete");
  }

  function handleGoBack() {
    if (!run) return;
    const previous = goBackQuestion(run);
    if (!previous) return;
    setRun(previous);
    setFeedback(null);
    setSkipReveal(null);
    setPendingRun(null);
  }

  function handleRestart() {
    if (activeShareId) {
      void beginSharedPlay(activeShareId);
      return;
    }
    if (!activeEntry || !lastSetup) return;
    beginGame(activeEntry, lastSetup);
  }

  function handleBackToLibrary() {
    visitAnswerRef.current = false;
    if (!user) {
      setScreen("login");
      setLoginMessage("Sign in to browse episodes and play.");
      clearHash();
      return;
    }
    setLibraryNav((prev) => ({ level: "home", nonce: (prev?.nonce ?? 0) + 1 }));
    setScreen("library");
    setPendingEntry(null);
    setActiveEntry(null);
    setLastSetup(null);
    setTitle(null);
    setRun(null);
    setAfterStreak(false);
    setPersistedRunId(null);
    setFeedback(null);
    setSkipReveal(null);
    setPendingRun(null);
    setActiveShareId(null);
    setShareMeta(null);
    setShareMessage(null);
    setRouteError(null);
    setFriendToken(null);
    clearHash();
  }

  async function handleShareMiniGame() {
    if (!pendingEntry) return;
    if (!user) {
      setLoginMessage("Sign in to create a shareable mini-game link.");
      setLoginReturn(undefined);
      setScreen("login");
      setHash("login");
      return;
    }

    setShareBusy(true);
    setShareMessage(null);
    const result = await createMiniShare(pendingEntry.id);
    setShareBusy(false);
    if ("error" in result) {
      setShareMessage(result.error);
      return;
    }

    try {
      await navigator.clipboard.writeText(result.url);
      setShareMessage(`Link copied: ${result.url}`);
    } catch {
      setShareMessage(result.url);
    }
  }

  async function handleLogout() {
    await logout();
    setUser(null);
    setPendingEntry(null);
    setActiveEntry(null);
    setLastSetup(null);
    setTitle(null);
    setRun(null);
    setPersistedRunId(null);
    setFeedback(null);
    setSkipReveal(null);
    setPendingRun(null);
    setActiveShareId(null);
    setShareMeta(null);
    setShareMessage(null);
    setRouteError(null);
    setFriendToken(null);
    setAuthToken(undefined);
    setLoginReturn(undefined);
    setLoginMessage("Sign in to browse episodes and play.");
    setScreen("login");
    clearHash();
  }

  function handleOpenProfile() {
    setProfileTab("account");
    setScreen("profile");
    setHash(profileHash("account"));
  }

  function handleOpenChats() {
    setScreen("chats");
    setHash("chats");
  }

  function handleOpenDm(peerUserId: string, displayName: string) {
    setChatMode("dm");
    setChatPeerId(peerUserId);
    setChatPeerName(displayName);
    setChatGroupId(null);
    setScreen("chat");
    setHash(`chat/${peerUserId}`);
  }

  function handleOpenGroupChat(groupId: string, name: string) {
    setChatMode("group");
    setChatGroupId(groupId);
    setChatGroupName(name);
    setChatPeerId(null);
    setScreen("chat");
    setHash(`chat/group/${groupId}`);
  }

  function handleOpenCatalog() {
    setScreen("ops");
    setHash("ops");
  }

  function handleOpenSearch() {
    setScreen("search");
    setHash("search");
  }

  function handleBrowseLibrary() {
    setLibraryNav((prev) => ({ level: "browse", nonce: (prev?.nonce ?? 0) + 1 }));
    setScreen("library");
    clearHash();
  }

  /** Which header nav button names the page on screen, if any. */
  const activeNav: HeaderNav | undefined =
    screen === "library" ? librarySection : screen === "search" ? "search" : screen === "ops" ? "catalog" : undefined;

  const showCatalog = canViewCatalogOps(user?.email, import.meta.env.DEV);
  /** Read on each render: App re-renders on every screen change, so Cue cheers once the daily is done. */
  const headerCueMood = readLocalStreak().lastCompletedOn === todayIso() ? "done" : "waiting";

  // Signed-out users only see the sign-in gate (plus auth deep links).
  const showApp = Boolean(user);

  return (
    <div className={`app-shell${screen === "play" || screen === "curate" || screen === "daily" || screen === "instant" ? " play-active" : ""}${screen === "ops" ? " ops-active" : ""}`}>
      <header className="app-header">
        <div className="brand-lockup">
          <h1 className="brand-title">
            <button
              type="button"
              className="brand-mark"
              aria-label="Textline → Nextline"
              title="Home"
              onClick={handleBackToLibrary}
            >
              <img src={bubblesLogo} alt="" />
              <Cue mood={headerCueMood} size={40} className="brand-cue" />
            </button>
          </h1>
          <div className="brand-copy">
            <p className="lede">Here's a line — guess the next line.</p>
          </div>
        </div>
        {user && (
          <AuthBar
            user={user}
            onProfile={handleOpenProfile}
            onChats={handleOpenChats}
            onHome={handleBackToLibrary}
            onSearch={handleOpenSearch}
            onBrowseLibrary={handleBrowseLibrary}
            onCatalog={showCatalog ? handleOpenCatalog : undefined}
            active={activeNav}
          />
        )}
      </header>

      {routeError && (
        <p className="feedback wrong" role="alert">
          {routeError}
        </p>
      )}

      {screen === "unsub" && (
        <DailyMailUnsub
          token={unsubToken}
          onBack={() => {
            setScreen(user ? "library" : "login");
            clearHash();
          }}
        />
      )}

      {screen !== "unsub" && (!showApp || screen === "login") && (
        <LoginScreen
          initialToken={authToken}
          message={loginMessage}
          returnTo={loginReturn}
          required={!showApp}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {showApp && screen === "friendsBoard" && <FriendsBoard onBack={handleBackToLibrary} />}

      {showApp && screen === "library" && (
        <LibraryScreen
          entries={entries}
          navRequest={libraryNav}
          onSectionChange={setLibrarySection}
          onSelect={handlePickEpisode}
          onOpenDm={handleOpenDm}
          onOpenGroup={handleOpenGroupChat}
          onOpenChats={handleOpenChats}
          onPlayDaily={(startIndex) => {
            setDailyStart(startIndex);
            setScreen("daily");
            setHash(`daily/${startIndex}`);
          }}
          onPlayInstant={() => {
            setScreen("instant");
            setHash("instant");
          }}
          onPlayMovie={(entry) => {
            void handlePlayMovie(entry);
          }}
          onAnswerQuote={handleAnswerQuote}
          onAllFriends={() => setHash("friends")}
        />
      )}

      {showApp && screen === "daily" && (
        <DailyPlayScreen startIndex={dailyStart} onQuit={handleBackToLibrary} />
      )}

      {showApp && screen === "instant" && (
        <DailyPlayScreen kind="instant" startIndex={0} onQuit={handleBackToLibrary} />
      )}

      {showApp && screen === "chats" && (
        <section className="panel">
          <button type="button" className="button ghost back-link has-icon" onClick={handleBackToLibrary}>
            <Icon name="back" />
            Home
          </button>
          <div className="section-header">
            <h2>Chats</h2>
            <p className="muted">Direct messages and group chats — quote cards, not free text.</p>
          </div>
          <ChatsList onOpenDm={handleOpenDm} onOpenGroup={handleOpenGroupChat} />
        </section>
      )}

      {showApp && screen === "search" && (
        <SearchScreen
          entries={entries}
          onBack={handleBackToLibrary}
          onOpenTitle={handlePickEpisode}
          onOpenLine={handleOpenSearchLine}
        />
      )}

      {showApp && screen === "chat" && (chatPeerId || chatGroupId) && (
        <ChatThreadScreen
          mode={chatMode}
          peerUserId={chatPeerId ?? undefined}
          peerName={chatPeerName}
          groupId={chatGroupId ?? undefined}
          groupName={chatGroupName}
          entries={entries}
          onBack={handleOpenChats}
        />
      )}

      {showApp && screen === "profile" && user && (
        <ProfileScreen
          user={user}
          tab={profileTab}
          entries={entries}
          onTab={(tab) => {
            const next = tab === "inbox" ? "chats" : tab;
            setProfileTab(next);
            setHash(profileHash(next));
          }}
          onBack={handleBackToLibrary}
          onUpdated={setUser}
          onPlayShare={(shareId) => void beginSharedPlay(shareId)}
          onOpenParallel={(packId) => {
            setParallelPackId(packId);
            setScreen("parallel");
            setHash(`parallel/${packId}`);
          }}
          onOpenDm={handleOpenDm}
          onOpenGroup={handleOpenGroupChat}
          onLogout={() => void handleLogout()}
        />
      )}

      {showApp && screen === "parallel" && parallelPackId && (
        <ParallelPackScreen
          packId={parallelPackId}
          onPlay={(shareId) => void beginSharedPlay(shareId)}
          onBack={handleBackToLibrary}
        />
      )}

      {showApp && screen === "friend" && friendToken && user && (
        <FriendAcceptScreen
          token={friendToken}
          onDone={() => {
            setProfileTab("friends");
            setScreen("profile");
            setHash(profileHash("friends"));
          }}
          onBack={handleBackToLibrary}
        />
      )}

      {showApp && screen === "ops" && user && (
        <CatalogOpsScreen user={user} entries={entries} onBack={handleBackToLibrary} />
      )}

      {showApp && (screen === "setup" || screen === "curate") && noteTrail.length > 0 ? (
        <button type="button" className="button ghost note-trail-back" onClick={handleBackToNote}>
          ← Back to your note on {catalogLabel(noteTrail.at(-1)!.entry)}
        </button>
      ) : null}

      {showApp && screen === "setup" && pendingEntry && (
        <SetupScreen
          entry={pendingEntry}
          onStart={(setup) => beginGame(pendingEntry, setup)}
          onCurate={() => {
            setCurateFocusLineIndex(null);
            setScreen("curate");
            pushHash(curateHash(pendingEntry.id));
          }}
          onShareMiniGame={() => void handleShareMiniGame()}
          shareBusy={shareBusy}
          shareMessage={shareMessage}
          onBack={handleBackToLibrary}
        />
      )}

      {showApp && screen === "curate" && pendingEntry && (
        <CurateScreen
          key={curateVisit}
          entry={pendingEntry}
          focusLineIndex={curateFocusLineIndex}
          onBack={() => {
            setCurateFocusLineIndex(null);
            setScreen("setup");
            pushHash(titleHash(pendingEntry.id));
          }}
          onOpenParallel={(packId) => {
            setParallelPackId(packId);
            setScreen("parallel");
            setHash(`parallel/${packId}`);
          }}
          onOpenNoteLink={handleOpenNoteLink}
        />
      )}

      {showApp && screen === "play" && title && run && question && (
        <PlayScreen
          title={getTitle(title.id) ?? title}
          run={run}
          question={question}
          feedback={feedback}
          skipReveal={skipReveal}
          progress={progressLabel(run, title)}
          isSharedPlay={Boolean(activeShareId)}
          onChoose={handleChoice}
          onSkip={handleSkip}
          onGoBack={handleGoBack}
          onQuit={handleBackToLibrary}
          onFeedbackDone={handleFeedbackDone}
        />
      )}

      {showApp && screen === "complete" && title && run && (
        <CompleteScreen
          title={getTitle(title.id) ?? title}
          run={run}
          shareId={activeShareId}
          shareOwnerName={shareMeta?.ownerDisplayName}
          persistedRunId={persistedRunId}
          onPlayAgain={handleRestart}
          onBack={handleBackToLibrary}
          showKeepGoing={afterStreak}
          onPlayThree={() => {
            setAfterStreak(false);
            setScreen("instant");
            setHash("instant");
          }}
          onPlayMini={() => {
            setAfterStreak(false);
            if (activeEntry) beginGame(activeEntry, { mode: "fun", length: "mini", crowdPopular: [] });
          }}
        />
      )}
    </div>
  );
}
