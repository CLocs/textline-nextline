import { getTitle } from "../content/browser.js";
import { getLine } from "../content/lines.js";
import { getNextPlayableLine, isPlayableLine } from "../content/playable.js";
import { hasSceneFrame } from "../content/stillsLines.js";
import { fetchPopularQuotesGlobal } from "../quotes/api.js";
import { hydrateAllQuotes, listQuotes } from "../quotes/sync.js";
import { getStoredUser, isLocalDevSession, isLoggedIn } from "../auth/session.js";
import { fetchAllMyStars, fetchLovedStarsGlobal, fetchPopularStarsGlobal } from "../stars/api.js";
import { listStars } from "../stars/store.js";
import {
  dailyCardsOn,
  lineKey,
  pickInstantCards,
  pickVisitQuote,
  standaloneQuoteOn,
  todayIso,
  type DailyLine,
} from "./dailyPick.js";

function canPrompt(titleId: string, lineIndex: number): boolean {
  const title = getTitle(titleId);
  if (!title) return false;
  const prompt = getLine(title, lineIndex);
  if (!prompt || !isPlayableLine(prompt)) return false;
  return getNextPlayableLine(title, lineIndex) != null;
}

function framed(line: DailyLine): boolean {
  return hasSceneFrame(line.titleId, line.lineIndex) && canPrompt(line.titleId, line.lineIndex);
}

/** `complete` is false when part of the pool could not be read from the server. */
type Pool = { lines: DailyLine[]; complete: boolean };

/** Crowd loved + popular lines. The line of the day is chosen from here. */
async function loadGlobalPool(): Promise<Pool> {
  const popular = await fetchPopularStarsGlobal(400);
  const loved = await fetchLovedStarsGlobal(200);
  const map = new Map<string, DailyLine>();

  if (popular) {
    for (const row of popular) {
      map.set(lineKey(row), {
        titleId: row.titleId,
        lineIndex: row.lineIndex,
        count: row.count,
        loved: false,
      });
    }
  }
  if (loved) {
    for (const row of loved) {
      const key = lineKey(row);
      const existing = map.get(key);
      if (existing) existing.loved = true;
      else {
        map.set(key, {
          titleId: row.titleId,
          lineIndex: row.lineIndex,
          count: 1,
          loved: true,
        });
      }
    }
  }

  if (!popular && !loved) {
    for (const star of listStars()) {
      map.set(lineKey(star), {
        titleId: star.titleId,
        lineIndex: star.lineIndex,
        count: 1,
        loved: star.loved,
      });
    }
  }

  return { lines: [...map.values()].filter(framed), complete: popular !== null && loved !== null };
}

/**
 * This player's stars. The two starred cards use these before the global pool.
 * They come from the account, so every device and the daily mail see the same lines.
 * This browser's own copy only knows the titles opened here.
 */
async function loadPersonalPool(): Promise<Pool> {
  const signedIn = isLoggedIn() && !isLocalDevSession();
  const account = signedIn ? await fetchAllMyStars() : null;
  const lines = (account ?? listStars())
    .map((star) => ({
      titleId: star.titleId,
      lineIndex: star.lineIndex,
      count: 1,
      loved: star.loved,
    }))
    .filter(framed);
  return { lines, complete: !signedIn || account !== null };
}

const TODAY_KEY = "textline-nextline-daily-cards";

function todaysOwner(): string {
  return getStoredUser()?.id ?? "guest";
}

function readTodaysCards(date: string): DailyLine[] | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const saved = JSON.parse(localStorage.getItem(TODAY_KEY) ?? "null") as {
      date?: string;
      owner?: string;
      cards?: DailyLine[];
    } | null;
    if (saved?.date !== date || saved.owner !== todaysOwner()) return null;
    if (!Array.isArray(saved.cards) || saved.cards.length === 0) return null;
    return saved.cards.every(framed) ? saved.cards : null;
  } catch {
    return null;
  }
}

function saveTodaysCards(date: string, cards: DailyLine[]): void {
  if (typeof localStorage === "undefined" || cards.length === 0) return;
  try {
    localStorage.setItem(TODAY_KEY, JSON.stringify({ date, owner: todaysOwner(), cards }));
  } catch {
    // Without a saved copy, a line loved today can change today's three.
  }
}

/** Today's three stay put once drawn. A line starred or loved today counts from tomorrow. */
export async function loadTodaysCards(now = new Date()): Promise<DailyLine[]> {
  const date = todayIso(now);
  const saved = readTodaysCards(date);
  if (saved) return saved;
  const [global, personal] = await Promise.all([loadGlobalPool(), loadPersonalPool()]);
  const cards = dailyCardsOn(date, global.lines, personal.lines);
  if (global.complete && personal.complete) saveTodaysCards(date, cards);
  return cards;
}

/** Three quotes that are not today's daily. Personal framed stars fill first. */
export async function loadInstantCards(now = new Date()): Promise<DailyLine[]> {
  const [global, personal, daily] = await Promise.all([
    loadGlobalPool(),
    loadPersonalPool(),
    loadTodaysCards(now),
  ]);
  return pickInstantCards(personal.lines, global.lines, new Set(daily.map(lineKey)));
}

/** The quote waiting on Home. Personal framed stars, then the shared framed pool. */
export async function loadVisitLine(): Promise<DailyLine | null> {
  const [global, personal] = await Promise.all([loadGlobalPool(), loadPersonalPool()]);
  return pickVisitQuote(personal.lines, global.lines);
}

function framedQuote(line: DailyLine): boolean {
  if (!hasSceneFrame(line.titleId, line.lineIndex)) return false;
  const title = getTitle(line.titleId);
  const text = title ? getLine(title, line.lineIndex)?.text.trim() : "";
  return Boolean(text);
}

/** Today's no-guess quote. Personal marks first, then the most-marked crowd quotes. */
export async function loadTodaysQuote(now = new Date()): Promise<DailyLine | null> {
  await hydrateAllQuotes();
  const personal = listQuotes()
    .map((quote) => ({
      titleId: quote.titleId,
      lineIndex: quote.lineIndex,
      count: 1,
      loved: false,
    }))
    .filter(framedQuote);
  const popular = await fetchPopularQuotesGlobal(400);
  const global = (popular ?? [])
    .map((quote) => ({
      titleId: quote.titleId,
      lineIndex: quote.lineIndex,
      count: quote.count,
      loved: false,
    }))
    .filter(framedQuote);
  return standaloneQuoteOn(todayIso(now), global, personal);
}
