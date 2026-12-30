# Roadmap

Working plan. How we got here: [SHIPPED.md](SHIPPED.md). Library growth: [CONTENT.md](CONTENT.md). Rights: [COPYRIGHT.md](COPYRIGHT.md). How to run the app: [README.md](../README.md).

App work does **not** wait on new titles. One idea lives here once; do not copy it back into the README.

## Now

Nothing in progress. **Keep it going** shipped in November: [SHIPPED.md](SHIPPED.md#star-streaks-in-mini-games).

## Next

[↑ Map](#map)

1. **Liked titles on the daily.** A played title (or show, via a played episode) counts as liked. Daily mail starred cards prefer the player’s stars on those titles, then crowd stars on the same titles. Line of the day stays global. Play 3 stays a random draw, so it keeps offering titles outside that set.

## Directions

A direction is somewhere the app is heading. A feature can ship alone, but a direction gets better with each piece added. **A nested feature builds on the one above it.** The details stay where they were: a numbered section, [Later](#later), or [Open spikes](#open-spikes). *New* means the idea is written down here first.

Work one direction at a time, from the top of its tree down.

### Map

The big features in each direction. A box builds on the one to its left. Green ✓ is built, yellow ➜ is next or proposed next, and grey is later. Press a box to open its section, and **↑ Map** in a section to come back. The full trees are below.

**Annotate the line** is also kept in [roadmap.map.json](roadmap.map.json), which Internalize opens as a board with each feature tied to its passages here. When a feature is added or its status changes, change it there too.

```mermaid
flowchart LR
  T(["Textline Nextline"]):::dir
  T --> A["Annotate the line<br/>social Genius"]:::dir
  A --> A1["✓ Star, love, quote a line"]:::done
  A1 --> A2["✓ Line notes and links"]:::done
  A2 --> A3["➜ Shared notes"]:::next
  A3 --> A4["Line page, votes, replies"]:::later
  A2 --> A5["Parallel from a note"]:::later
  A2 --> A6["Movie notes"]:::later
  A --> A7["✓ Parallels"]:::done
  A7 --> A8["Richer parallels"]:::later
  A --> A9["✓ Line corrections"]:::done
  T --> D["Daily habit"]:::dir
  D --> D1["✓ Today’s three quotes"]:::done
  D1 --> D2["✓ Daily email"]:::done
  D2 --> D3["➜ Liked titles on the daily"]:::next
  D1 --> D4["✓ Day streak and Cue"]:::done
  D4 --> D5["✓ Android tile, reminders"]:::done
  D5 --> D6["iOS tile, reminders"]:::later
  T --> W["Watch together"]:::dir
  W --> W1["✓ Star lines while watching"]:::done
  W1 --> W2["✓ Sync: mic or PC sound"]:::done
  W1 --> W3["Notes from the room"]:::later
  W3 --> W4["Who said it"]:::later
  T --> P["Play together"]:::dir
  P --> P1["✓ Friends and Chats"]:::done
  P1 --> P2["✓ Send a line or streak"]:::done
  P2 --> P3["Quote challenges"]:::later
  P1 --> P4["Leaderboards"]:::later
  P --> P5["✓ Shared mini-games"]:::done
  P5 --> P6["Rooms, 2–4 players"]:::later
  P5 --> P7["Saved packs"]:::later

  click A href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#annotate-the-line"
  click A1 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#annotate-the-line"
  click A2 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#211-line-notes"
  click A3 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#215-shared-notes"
  click A4 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#annotate-the-line"
  click A5 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#annotate-the-line"
  click A6 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#annotate-the-line"
  click A7 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#annotate-the-line"
  click A8 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#annotate-the-line"
  click A9 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#213-line-corrections"
  click D href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#daily-habit"
  click D1 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#daily-habit"
  click D2 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#daily-habit"
  click D3 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#next"
  click D4 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#214-streak-presence"
  click D5 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#212-home-widget"
  click D6 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#212-home-widget"
  click W href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#watch-together"
  click W1 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#210-watch"
  click W2 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#210-watch"
  click W3 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#watch-together"
  click W4 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#watch-together"
  click P href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#play-together"
  click P1 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#play-together"
  click P2 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#play-together"
  click P3 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#play-together"
  click P4 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#play-together"
  click P5 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#play-together"
  click P6 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#rooms-phase-2"
  click P7 href "https://github.com/CLocs/textline-nextline/blob/main/docs/ROADMAP.md#curated--saved-mini-game-packs"

  classDef dir fill:#1F4E8C,stroke:#1F4E8C,color:#FFFFFF
  classDef done fill:#CDEFD6,stroke:#2E8B57,color:#12351F
  classDef next fill:#FFE08A,stroke:#B8860B,color:#3D2E00
  classDef later fill:#ECEFF3,stroke:#8A94A3,color:#2B323C,stroke-dasharray:4 3
```

### Annotate the line

[↑ Map](#map)

A social Genius for movies and shows. Open a line and see what your friends said about it, what it reminded them of, and which other movie it points to.

Parallels are fun, but hard to find on demand. A note catches one when it occurs to you: “this is the same beat as…”, with a link to the other line. The good ones become parallels.

- **Star, love, and quote a line** (shipped)
  - **[Line notes](#211-line-notes)**, saved to the account, seen only by the author (shipped)
    - **Links in a note** to a title or a line (shipped)
      - **Linked from.** A title or a line lists the notes that point to it (later, after 2.15)
      - **Parallel from a note.** Turn a note that links two lines into a parallel (*new*)
    - **[Shared notes](#215-shared-notes).** Friends read them (**first slice**)
      - **Line page.** One line with its friends’ notes, links, and parallels together (*new*)
      - **Votes and replies.** The best note on a line rises (*new*)
        - **Curator incentives** (later)
    - **Movie notes.** One short note on a whole title (idea)
  - **Top movies** (idea)
- **Parallels Light**: packs, connections, upvotes (shipped)
  - **Parallels Medium**: situation blurb, links both ways, Home rail (later)
- **[Line corrections](#213-line-corrections)** (shipped)

**Rights.** Commentary on a short quote is a better position than a quiz over a full transcript, but it does not clear the transcripts underneath. Genius pays publishers for its lyrics. So notes stay among friends, and a page strangers can read waits on the [gate](#rights).

### Daily habit

[↑ Map](#map)

A reason to come back each day, and a streak worth protecting.

- **Today’s three quotes** (shipped)
  - **Daily email** (shipped)
    - **Liked titles on the daily** ([next](#next))
  - **Day streak**, with Cue on the Home card (shipped)
    - **[Android tile](#212-home-widget)** (built)
      - **iOS tile** (planned, [IOS-WIDGET.md](IOS-WIDGET.md))
    - **[Evening reminders](#214-streak-presence)** on Android (built)
      - **iOS reminders** (later)
  - **Daily challenge.** The same start line for everyone (later)

### Watch together

[↑ Map](#map)

Keep the list on the picture, and keep what the room said. It feeds **Annotate the line**: a watch is where many notes come from. Plan: [W2G.md](W2G.md).

- **Star lines while watching** (shipped)
  - **[Sync](#210-watch)**, from the mic or from this PC’s sound for headphones and Plex (shipped)
    - **Sync mic note.** Keep what was said on the line it locked (later)
  - **HeyPocket notes** from a recording of the room (later)
    - **Speakers.** Label who said it (later)
      - **Link a speaker to a friend** (later)

### Play together

[↑ Map](#map)

Guess lines with friends, live or in turns.

- **Friends, groups, and Chats** (shipped)
  - **Send a line or a streak** (shipped)
    - **Keep it going** (shipped)
    - **Attempt chat** and **quote replies** (later)
    - **Quote challenges** (later)
  - **Friends of friends** (later)
  - **Leaderboards** (later)
- **Shared mini-games** (shipped)
  - **Curate mini-game builder** (later)
    - **[Saved packs](#curated--saved-mini-game-packs)** (open)
  - **Cross-title mini-games** from a chat (later)
  - **[Rooms](#rooms-phase-2)** for 2–4 players (open)
    - **Popular-line room** (later)

**Outside the directions.** Catalog growth, stills, rights, and security support all four. Steam, premium GIFs, songs, and YouTube titles are separate bets, and stay parked.

## Status

| Item | Status |
|------|--------|
| 0 – 1.8 Foundation, MVP, stars, Curate, library browse | Shipped |
| 2a Auth + share mini-game, Google Sign-In | Shipped |
| 2.5 Runs, profile, Home rails, thumbs, exact mini replay | Shipped (weighted popular later) |
| 2.6 Starred stills, R2, Catalog ops, protect curated stars | Shipped (every-cue / video later) |
| 2.7 Loved, star streaks, friends, inbox, groups, friend faces, Chats | Shipped |
| 2.8 Teach, MCQ similarity, parallels Light, image export, daily email, Play now | Shipped |
| 2.9 Standalone quotes, global search, play UX, PWA-lite, title requests | Shipped |
| 2.10 w2g Watch | Shipped |
| 2.11 w2g Line notes | Shipped (HeyPocket, speakers, and the Sync mic note later) |
| Send streaks from Curate | Shipped |
| **2.12 Home widget** | Android tile in the shell: streak, Done today or Not yet, and the day’s line. Not checked on a phone. No store listing |
| **2.13 Line corrections** | Shipped. Signed-in suggestions, owner accept or revoke, overlay on the imported file. [LINE-EDITS.md](LINE-EDITS.md) |
| **2.14 Streak presence** | Home shows a half-width streak widget, centered on the record card. Android schedules 10:00 PM and 11:30 PM local reminders when today is open, and cancels them when the three quotes are finished. Cue is the character. Not checked on a phone. [STREAK.md](STREAK.md) |
| **2.15 Shared notes** | Proposed. Friends read each other’s line notes. [2.15](#215-shared-notes) |
| Keep it going | Shipped |
| C3 hygiene | Shipped. Display titles lost `.en`; ids stayed. `year` / `tmdbId` copy from the export |
| Security L1 | Shipped. Bearer on runs, shares, and me. Magic-link cap counts used links. Claim cannot take an account's stars |
| **Rights — one site, no shrink** | **Now.** No ads, no launch campaign. PD pilot on the live catalog. Split only before ads or a campaign. [Rights](#rights) |
| Rooms, popular-line room, Steam, YouTube titles, GIF billing | Open / later |
| C0 – C1.5 Letterboxd queue, batch convert, `.sub` | Shipped — [CONTENT.md](CONTENT.md) |
| C2 SRT acquisition | Inbox drop works; OpenSubtitles optional |
| C3 Import hygiene | Shipped — [CONTENT.md](CONTENT.md) |
| C4 Ongoing Letterboxd delta | Whenever you re-export |

Pilot: only `dascolin@gmail.com` and nalongi can star or love lines. Everyone else can still play.

## Rights

One public site. Analysis and the longer options: [COPYRIGHT.md](COPYRIGHT.md).

**Chosen.** Leave `textlinenextline.com` up. Do not take the current catalog down, and do not stand up a friends-only copy beside it. Product work on this site continues.

**Hold.** No ads, subscriptions, affiliates, or sponsorships. No paid promotion, podcast reads, launch posts, or public quote cards aimed at the modern titles. Sharing the existing link with people you know can continue.

**Next.** A public-domain pilot on this same catalog: a written file rule, five to ten archive titles, tagged so a later split is possible, then play them. Optional, and not a launch: one license letter to an independent rightsholder, with no live URL and no existing corpus attached.

**Gate, later.** Ads or a public campaign wait until the public build is cleared titles only, or a written license covers every title on it. A second site, or cutting modern titles from the build, is that gate. It is not the next step.

Steam, premium GIFs, and automatic SRT/video fill already stop on this same rights question. They stay parked.

## 2.10 Watch

[↑ Map](#map)

**w2g** highlight and sync. Plan: [W2G.md](W2G.md). Procedure: [watch-highlight](../.cursor/skills/watch-highlight/SKILL.md).

**Shipped.** One title’s Readwise highlights into `stars-seed.json`, then a dry-run `content:stars-push`. Command: `content:vault-title`. Do not re-import the SRT after stars exist.

**Shipped.** Sync, in Curate. Tap Sync, the first heard line starts the clock, and a finished line hands off to the next cue. Every few seconds the words just heard are matched again, behind the clock and ahead of it, so a drift gets pulled back. Stop holds the list. Tap Sync again after a pause, a seek, or a bad lock.

**In Curate.** **Jump to line** clears a filter and shows that cue. **Start here** starts the clock on that cue, then advances on the transcript while the mic keeps listening. [W2G.md](W2G.md).

## 2.11 Line notes

[↑ Map](#map)

The note half of **w2g**. Same plan: [W2G.md](W2G.md). Procedure: [line-notes](../.cursor/skills/line-notes/SKILL.md).

**Shipped.** A typed note on a starred or quoted line, shown in Curate, saved to the account (D1 `line_notes`). `[[` links a title and `((` links a line. HeyPocket, the Sync mic, and speakers follow, one at a time.

## 2.12 Home widget

[↑ Map](#map)

A home-screen tile that keeps the daily streak going, in the Duolingo style. Plan: [WIDGET.md](WIDGET.md).

**Already usable.** [PWA-lite](SHIPPED.md#mobile-home-screen-pwa-lite-before-native-apps) pins an icon and opens without browser chrome. The daily streak is on Home, Profile, and friend faces, and the site already has the day’s line. Add to Home Screen cannot draw a tile. The site only feeds the data.

**First slice.** In the repo: an Android tile inside the Capacitor shell. Signed in, it shows the streak, Done today or Not yet, and the day’s line. The shell loads the live site. Opening Home writes the tile, and finishing today’s three quotes writes it again. Not checked on a phone. iOS is that same tile as a WidgetKit extension beside the web view, in an App Store build. Not this slice: push, offline cache, a Play listing, or replacing the PWA as the way to open the app. The 10:00 PM and 11:30 PM reminders are local notifications in [2.14](#214-streak-presence), not this tile. Details: [WIDGET.md](WIDGET.md).

**Spikes.** Who gets the shell, in [WIDGET.md](WIDGET.md#distribution). iOS. Whether “till next time” becomes a countdown. The signed-out tile, done / not yet, and a missed API call are decided for this shell: Sign in, Done today or Not yet, and the last good tile.

## 2.13 Line corrections

[↑ Map](#map)

A signed-in player can suggest a new wording for one cue. You accept it, and you can take it back. The imported transcript stays the file. Plan: [LINE-EDITS.md](LINE-EDITS.md).

**Already usable.** Curate and Play show the cue. Catalog (`#/ops`) is already owner-only. Stars, stills, and shares stay on `titleId` + `lineIndex`.

**Shipped.** Suggest the full line from Curate or Play. Five open suggestions per person. Accept, deny, or revoke in Catalog. One live wording per cue. The accepted text is drawn on top of the file for Play, Curate, search, the daily, and shares. A re-import keeps the patch when the cue still matches, marks it absorbed when the file already says the new words, and detaches it when the cue is gone. The backup is `content/line-edits.json`.

**Spikes.** Another approver. Votes on a suggestion. Splits, inserts, and deletes. Retiming. Auto-fixes from Wikiquote.

## 2.14 Streak presence

[↑ Map](#map)

The daily streak is the largest thing on Home, and the phone nags before midnight if today is still open. Plan: [STREAK.md](STREAK.md).

**Already usable.** Home shows the streak as one mark in the record banner, beside days finished and the other counts. It reads “N-day streak” and adds “done today” after the three quotes. The day is the phone’s calendar day and ends at local midnight. The Android shell schedules two local reminders when today is still open, and cancels them when the three quotes are finished. A browser tab cannot be counted on at 10 PM. Server push stays on [2.12](#212-home-widget).

**Shipped.** A streak widget, half the width of the Home record card and centered at the top. The day count is the large type. Cue sits with it: happy once today is done, worried and then urgent when the day is late and today is still open. The other marks stay underneath, smaller.

**Then.** In the repo, not checked on a phone: two local reminders from the Android shell, only when today is not done: 10:00 PM (“2 hours left”) and 11:30 PM (“30 minutes left”). Both are cancelled once the three quotes are finished. They use the phone’s clock. iOS is those same two times, later.

**Spikes.** A happy glance on a finished day with no notification. Whether the installed site may ask too, or only the shell. A third reminder.

## 2.15 Shared notes

[↑ Map](#map)

The first slice of [Annotate the line](#annotate-the-line). *(Proposed, not started.)*

**Already usable.** Line notes save to the account, and `[[` and `((` link them to titles and lines. Only the author sees them. Friends, groups, and blocking already exist.

**First slice.** Share a note with friends. In Curate, a line shows your note, then your friends’ notes with their faces. Notes already written stay private until you share them. Unfriend or block hides them again.

**Then.** A title or a line lists the notes that link to it.

**Spikes.** Whether a new note starts private or shared. All friends, or one group. Whether a note hides until you have played that line, because it can give away the next one. The line page, and turning a linked note into a parallel.

## Later

Parked. Steer as we go. Full phase writeups stay in [SHIPPED.md](SHIPPED.md).

**Textline mark.** The star named a private highlight. It does not say what a textline is. Replace the icon and the word with a mark that reads as the line moving on: an arrow (`→`) or a dash (`—`). Curate, counts, streaks, and every “star” in the copy follow that mark. The stored row can stay until a rename is worth a migration.

**Popular-line room** *(name open).* Turn-based room for 2–4, same board as a full-transcript room, walking the title’s crowd-popular starred lines (all or most) in transcript order. Longer than a 10-pack, shorter than every cue. Name is unset.

**Friends of friends.** Tap a Home friend face to open that friend’s friends (display name, same day-streak badge), then **Request**. One hop. No search-by-name, no user directory, no emails. Block still hides that person.

**Attempt chat.** Person icons in a Chats thread for who got a 1-line share first / second / third try. Not rooms. Belongs next to that share.

**Chats → quote replies.** Short text **under** a quote card, scoped to that `share_id`. Same DM/group thread. Not Discord-style channels.

**Chats → cross-title mini-games.** Multi-select message cards in a thread → frozen share spanning `{ titleId, lineIndex }[]`. Cap like mini (e.g. 10). Queue format today is per-title.

**Quote challenges (Concept 2).** Share a single line + guess link without a full room. Directed one-question send already exists; this is the broader async challenge.

**Difficulty modes.** Medium / Hard free text (exact or fuzzy). Fun / MCQ is the live mode.

**Leaderboards.** Per title, global, friends — builds on the Phase 2.5 run log. Public ladders are not v1 of reputation.

**Curate mini-game builder.** Filter the title’s starred pool (starred-by **union**, including crowd) and sort (most starred / most played / chrono forward·reverse) before locking a queue. Named playlists are a different product from stars and from history Share; use frozen run-replays in the wild first. See [Open spikes](#open-spikes).

**Scene visuals leftovers.** Starred stills, posters, R2, and mini-game still→poster shipped in 2.6. Cover stills on library/Home cards (lowest line index in `content/stills-coverage.json` `covers`). Still parked: git-lfs / checking JPEGs into the repo; shipping video; random poster rotation; player wrong-still / request-still reports. **Every-cue extract** once a title is **synced** or thumbs-up approved: dialogue stills for every playable line, skipping SDH/junk/lyrics. Movies first; TV when an episode is synced. CLI: `npm run content:stills:overnight` (synced titles only) or `npm run content:stills -- --title TITLE_ID --playable`. Skill: [stills-extract](../.cursor/skills/stills-extract/SKILL.md). Stills from your own files; don’t scrape streaming services. Loved-frame cover preference stays later.

**Line / still feedback.** Wrong-still and request-still flags stay parked: `(title_id, line_index, kind, user_id)` in a Catalog queue, signed-in only, no live still change, no remint of `line.index`. A wording correction is [2.13](#213-line-corrections). Not player JPEG uploads or auto-reextract.

**Split multi-sentence lines.** Curate-time overlay (`parentIndex` + `part`) so one cue can be two playable beats without reminting star indices. Import-time auto-split only for titles with no stars. Players can request a split via line feedback.

**Weighted popular (2.5 leftover).** Do not change `/api/stars/popular` until enough thumbs exist. Then a small title-level nudge: `popular_score ≈ star_count × (1 + ε × title_sentiment)`, `ε ≈ 0.1`, clamp ~0.9–1.1. Thumbs never dominate a 3-star vs 1-star gap.

**Curator incentives.** Track how many stars a person lays down, then weight by co-stars and/or thumbs on games that used those lines. Do not pay out on raw star count (easy to farm).

**Public boards.** Home and Profile → Account show your streak, days finished, mini-As (a mini with 9 or 10 correct), minis played, perfect weight, and DMs. Friends under the Home banner show the same marks on one row. A public list stays off.

**Quote parallels Medium.** Situation blurb + moderated URL; bidirectional links; up/down votes; Home Parallels rail; short pack chat; diff view of a rewrite. Light packs already shipped.

**Standalone quote ties.** Send a quote in Chats with nothing to guess; quote shelf on the profile; quote marks seeding parallel packs; Quotes filter in global search; cover stills preferring a quote-marked frame. Quote mark on Curate/Play + daily/Home card already shipped.

**Shared notes and mentions.** [2.15](#215-shared-notes).

**Movie notes.** *(Idea, Dec 2026. Open: is this scope creep?)* One short note per person per title, a small take on a movie review, using the same `[[` and `((` links. Those links are how you get from a movie or quote you like to another one. Saves to the account the way line notes do. Leaning no, not decided: star ratings, because Letterboxd already does them and “star” means a quiz line here; and a review feed, because it pulls the app away from the next line.

**Top movies.** *(Idea, Dec 2026.)* See the movies a person likes most, worked out from what they already do: starred and loved lines, quotes, notes, mini-games played, and thumbs. No rating to fill in. Shares its signals with **Liked titles on the daily** in [Next](#next), but ranks titles for one person. It does not change crowd line order; that is **Weighted popular**. Open: how much each signal counts, and who can see the list.

Leaning order, not decided: movie notes, then top movies.

**Watch-list connections.** Player-facing Letterboxd (and maybe Trakt) → “you might like” + requests. Owner ZIP ingest already exists. Light title search/request shipped first.

**Integrations.** Letterboxd (no public API we will call), Flickchart via official export if they offer one, Netflix/Amazon watch-history **spike** (API or official export only — expected no). No scraping. Trakt maybe for TV after Letterboxd/Flickchart.

**Quotes from anywhere.** Paste an IG/YT/other link, infer or type **one** line into a personal library. Licensing, ToS, and “is this even our transcript?” are the gates.

**Songs.** Parse lyrics as a transcript; infer timestamps or keep extra lead-in. New catalog kind, not Movies \| TV.

**More sources.** Official scripts, fan transcripts — with licensing notes — beyond SRT.

**Daily challenge.** Same title + start line for everyone. Not the same as the daily quote email.

**Premium GIFs from selected lines.** Paid tier renders a capped (~6s) loop over selected cues from the local remux. Own bucket beside `/stills`. First feature that needs billing. GIF vs silent MP4/WebM is open. Rights is the Steam question again.

**Home widget.** [2.12](#212-home-widget).

**SRT and video automation.** Filling a [title request](SHIPPED.md#title-requests-light) automatically. Manual drop + paced OpenSubtitles already exist ([C2](CONTENT.md#c2--subtitle-acquisition-hybrid)). Daily cap, match quality, and copyright sit between requested and playable. Video has no licensed equivalent of the owner’s local file. Rights, source, rate limit, and file match all have to be true at once.

**Obsidian → TL (remaining).** Weighted seed of `stars-seed.json` into D1 / Curate; login + group popularity. Vault scrape + fuzzy match already shipped. Watch highlighting is [2.10](#210-watch).

**Perfect mini confetti.** Short burst on the complete screen when a mini-game finishes all-correct.

**Logo artwork.** Coolors palette1 → palette2 (plum/mint/lime) already on the content branch; logo later.

**Visual palette leftovers / loved cover stills.** Library cover stills preferring a loved frame.

## Open spikes

Questions, not fake phases.

### Rooms (Phase 2)

[↑ Map](#map)

2–4 players take turns guessing the next line in the same transcript run. Prefer logged-in players (display name from account).

- **Room / session** — host creates a game (title, 2–4 players); join link or short code.
- **Turn rotation** — one player on the clock. Fun: same player tries again. Medium: that player is eliminated. Hard: the room ends.
- **Shared state** — same current line, whose turn, identical MCQ options. Real-time sync (WebSocket or similar).
- **End game** — Fun: standings by correct/incorrect. Medium: last standing. Hard: team score = lines before the miss.

**Open:** reconnect via Phase 2a session token? Popular-line room name, and whether the queue is every crowd-popular line or a long cap.

Does **not** block other app work.

### Security ladder

Users care; a single “do security” project will bog us down. Auth today is magic link + Google → D1 sessions; stars/runs/shares are account-scoped.

| Level | What | When |
|-------|------|------|
| **L0 — Hygiene** | Secrets in Wrangler/CI; CORS; OAuth origins | ✅ Sep 2026 — [SHIPPED.md](SHIPPED.md#l0-hygiene-checklist-pass-sep-2026) |
| **L1 — Auth & session** | TTL / logout; Bearer on runs, shares, and me; Google JWT; magic-link cap; claim cannot take an account's stars | ✅ |
| **L2 — Abuse & data bounds** | Soft rate limits; never return other users’ emails; D1 migration checklist | When share links go beyond a small circle |
| **L3 — Dependencies** | `npm audit`; pin `jose` / wrangler; Dependabot or periodic bump | Cheap; parallel with L1 |
| **L4 — Cursor Security Review** | Agent on auth/API PR diffs | Habit on sensitive PRs |
| **L5 — External audit** | Pen-test / bounty | Only if PII at scale, commercial, or enterprise demand |

Sequence: L0 → L1 → L3 (parallel) → L4 as habit → L2 when sharing grows → **skip L5** until we outgrow friends-and-family.

**Out of scope until needed:** SOC2, CSP perfectionism, WAF, app-layer D1 encryption, storing passwords (we don’t).

**Open:** public “how we handle accounts” note?; share meta display name vs owner email.

### Curated / saved mini-game packs

[↑ Map](#map)

Named playlists of quotes (pick 10, save, replay, share) ≠ stars ≠ frozen run-replays. History Share is the cheap prototype. Use that before building an editor.

Open: title-scoped vs mixed-title; curated sequence vs shuffle-on-play; edit after someone has played; how this relates to stars / thumbs / crowd popular; pick from transcript vs “save this run”; “most played” per-line vs title-level.

### YouTube videos as titles

Paste a URL → timed transcript → same `Title` + `Line` loop (stars, packs, Chats). Scene frames later (no local file). Not downloading full video into the app. Gates: YouTube ToS / caption licensing, auto-caption quality, dedupe, personal vs shared catalog.

### Online quotes (Wikiquote)

Allowlist: **Wikiquote** (MediaWiki API) yes; IMDb Quotes no (no API, terms); quote farms no. One-film trial and `content:wikiquote` shipped — [SHIPPED.md](SHIPPED.md#spike-online-quotes-eg-imdb-research). Remaining: more titles, Curate review of quote-mark misses, then protect.

### Steam

Paid listing after the web app. Two gates before any store work:

- **Copyright.** Personal curated library today; selling changes that. Open: what the build ships (lines, stills, or video); license vs client that does not bundle transcripts; Steam third-party IP review. This note is not a rights plan.
- **$5.** Comparison point, not a price. Rooms, popular-line room, and a requestable catalog are still parked — more should land before a $5 listing is a fair offer.

Not this yet: Steamworks, a Windows build, or moving off the web app.

### Netflix / Amazon watch history

Time-box whether a signed-in player’s history can be read at all: public API, then official export, then stop. Scraping is out. Expected outcome is **no**.
