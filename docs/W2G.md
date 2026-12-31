# w2g

Watch together done right. Highlight a line in Textline, keep the list on the picture, and keep what the room said on that line.

2.10 (highlight and Sync) and 2.11 (a typed note in this browser) are shipped. So are links from a note to a title or line. HeyPocket, speakers, and the Sync mic note are still later. The roadmap indexes both. The steps an agent runs are [watch-highlight](../.cursor/skills/watch-highlight/SKILL.md) and [line-notes](../.cursor/skills/line-notes/SKILL.md).

Opened on a live watch of The Odyssey (1997).

## While watching

| Situation | What you do | Where it lands |
| --- | --- | --- |
| The film is already in TLNL | Open it and star lines in Curate | A star in production D1 when you are signed in on the live site |
| A new film | Drop the SRT, import, then Curate | The same star, on line numbers from that import. The live site shows the film after a Pages deploy |
| Highlighting outside the app | Highlight in Readwise. It syncs to Obsidian | `content:vault-title`, then a dry-run `content:stars-push` for that title. The note stays on the seed. It is not a D1 column |

Do the import once. Later stars use those line numbers.

```mermaid
flowchart TD
  watch[Start watching]
  known{Title is in TLNL}
  curate[Curate and star]
  ingest[Import the SRT then Curate]
  follow{Follow the picture}
  stars[Stars are the highlight]
  sync[Tap Sync]
  hear[Mic matches one line]
  head[List jumps and keeps listening]
  run[Clock runs, next line snaps it forward]
  again[Tap Sync again after a pause or seek]

  watch --> known
  known -->|yes| curate
  known -->|no| ingest
  curate --> follow
  ingest --> follow
  follow -->|highlight only| stars
  follow -->|sync and follow| sync
  sync --> hear --> head --> run
  run --> again --> hear
```

## Sync

A filter hit is only the lines whose own words match. Previous lines are never searched, even when they are shown. **Jump to line**, on that hit, clears the filter and leaves the full transcript on that cue, with the lines before and after it. It does not start the clock.

**Start here**, on a line, starts the clock when the mic cannot find the first line. Now is the start of that cue. The list moves forward on the transcript times, and the mic stays on. A later match near the clock can pull the highlight back. A filter that was on clears, so the next lines are the next cues.

In Curate. Tap Sync. The mic stays on. The first matching line is a rough start: the list jumps there and the clock runs from the moment that phrase was heard. The live line sits in the middle of the list, so the lines behind and ahead both show. Scrolling the list parks it there, and the highlight keeps moving. Current line, at the top and the bottom of the list, or Esc, jumps back and follows again. A clean line locks as soon as it is said, and the clock moves to the end of that cue so the next line is the one on screen. If the speech runs on before the first lock, every 5 seconds the words already heard are checked again, against lines long enough to be a place in the movie. That stretch starts at 5 seconds and grows until one of those lines is close. The clock starts from when those words were heard, so a late lock catches up. While Sync is still searching, the words it hears stay on screen. After a lock, that line hides. The mic keeps listening. Every 5 seconds the words just heard are matched again, against lines a little behind the clock and a little ahead of it, and a hit pulls the highlight back onto the picture. Not this drops the rough start and keeps listening. Stop holds the list. Tap Sync again after a pause, a seek, or a bad lock. The movie file is not required. The transcript timings are the clock.

### Which sound Sync hears

One **Sync** button, two sources: the sound this PC is playing, or the mic. The PC is for headphones and for players outside the browser such as Plex, and the mic stays off. Sync works out the source in this order:

1. Windows' default output is named as headphones: the PC. The mic could not hear the movie. Browsers hide device names until the site has been allowed the mic once.
2. The source used last time in this browser.
3. Otherwise it asks where the movie is playing, with this PC as the default. It also asks when the PC was tried and nothing usable was shared.

For the PC, Chrome opens its share picker every time: choose **Entire screen** with system audio. A pause or a seek is **Not this**, which searches the whole movie again without a second trip through the picker. Stop, or Chrome's own Stop sharing, ends the share.

While it runs, the status names the source, and for the PC it shows the last words heard. The status is always two lines, so new text never moves the list. A speech service drop shows there only after three in a row. The button beside Stop changes the source and keeps your place. **Start here** picks a source the same way but never asks: when it cannot tell, it uses the mic.

The PC's sound is turned into 16 kHz mono first, the format Chrome sends from the mic. It needs desktop Chrome 135 or later, and Sync is mic only elsewhere. Every sound on the PC is heard, so another video or a call can confuse it. The picture that comes with the share is never read. The sound goes to the browser's speech service, as the mic does. Code: `src/lib/watch/pcAudio.ts` and `syncSource.ts`.

## Notes

A line note is the room on one quote: a joke, a life story, another movie. Quote parallels stay analogy packs, a curated tie between lines. Friends are a later link for a person. The words can be stored before anyone is linked.

Curate shows a typed note on any line and saves it to your account. Only you see it. The note shows the person in this watch. For now that is you. Adding other people to the session, once, comes later. A watch session file can still hold a note. The app does not read that file.

| Path | What you do | Now |
| --- | --- | --- |
| Type it | Write the note on the line | In Curate, saved to your account. Your icon sits beside it |
| Readwise | Highlight online. Vault-import after it reaches Obsidian | The star path works. The note stays on `stars-seed.json` |
| HeyPocket after the watch | Drop the transcript. Confirm the mapping | Procedure only. The Odyssey recording with Matty Ice waits on the transcript |
| The Sync mic | Keep the mic stretch as the note on the line it locked | Needs Sync. Still confirmed by you |

```mermaid
flowchart LR
  pocket[HeyPocket transcript]
  locks[Movie lines in the recording]
  chatter[Words between those lines]
  note[Note on a catalog line]
  speaker[Speaker label]
  friend[Friend link later]
  pocket --> locks --> chatter --> note
  chatter --> speaker --> friend
```

An utterance that matches a catalog line is a lock, not a note. The words between locks are the room, attached to the lock they follow. `movieMsAtStart` is the fallback when the movie is missing from the transcript. The raw utterance stays. A cleaned line waits until you accept it. The audio stays in HeyPocket.

Speaker labels start as `Speaker 1`. Rename in place. Link a label to a friend when you decide they are the same person.

### Where a typed note is saved

D1 `line_notes` holds one note per person per line, behind `GET /api/notes/mine`, and `PUT` and `DELETE` on `/api/notes`. Each browser also keeps a copy, so a note typed offline is not lost.

A browser syncs when the site opens signed in, when Curate opens, after each save, and when the connection returns. Notes from before cloud saving go up the same way, once per browser. `localhost`, `www`, and each phone or PC all count as separate browsers. A note nobody owns goes to the first account that signs in there.

A write names the version it started from. If another device changed the note since, nothing is overwritten: both wordings are kept, one under the other. A delete does not erase words written elsewhere since.

**Profile → Account** says how many notes are saved, or how many are still only on this device, with **Upload now**. The local-dev sign-in never uploads.

### Links in a note

While typing, `[[` searches titles and `((` searches lines, with the matching behind global search. Your starred lines come first, and `((` with nothing after it lists only those. Arrows and Enter pick, Escape closes the list. Pressing a link in a saved note opens that title, or Curate on that line, with a button back to the note.

A link is saved inside the note's text, so it syncs with the note and needs no column of its own:

```
[[Barbie (2023)|barbie-2023]]
((Hello, Barbie.|barbie-2023:12))
```

The number is the 0-based `lineIndex`. The words are a copy from when the link was made. If the title leaves the catalog, they stay as plain words. The editor hides the part after `|`; changing a link's words by hand turns it into plain words. Code: `src/lib/watch/noteLinks.ts`. A link is not an analogy pack.

## Still later

- Summarize a stretch of chatter into one note, after you accept the short line.
- Play the recording in the app.
