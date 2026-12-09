# Line corrections

A player can suggest a better wording for one cue. You publish it, and you can take it back. The transcript file stays what import wrote.

Roadmap: [2.13](ROADMAP.md#213-line-corrections).

## What a suggestion is

The whole line, as spoken. Same cue, same time. The Friday case is this: the subtitle used a word the room did not say, and the correction is that word.

Not in this slice: splitting a line, inserting a cue, deleting a cue, or moving `startMs`. Those would move stars and stills. They stay parked.

## Who

Any signed-in player can suggest. Five open suggestions at a time. An empty line, an unchanged line, and a line that runs away from the cue (twice the original length, and never past 500 characters) are refused.

Accept, deny, and revoke are `dascolin@gmail.com` only, the same gate as Catalog. `local@dev` can open Catalog in Vite and cannot publish on the live API. nalongi can star and can suggest. They cannot accept.

A suggestion stays private to its author and to you until you accept it. Accept draws that wording on Play, Curate, search, the daily, and shares. Revoke puts the file text back. One live wording per cue: a newer accept replaces the older one.

You can publish your own correction from the same form. It does not wait as a suggestion.

## Where it lives

`content/titles/*.json` is the import. Do not write a correction into that file. The next import would erase it.

D1 table `line_edits` holds every decision: title, line index as a hint, `startMs`, the file text, the suggested text, the author, and a status (`pending`, `approved`, `denied`, `revoked`, `absorbed`, `detached`).

`content/line-edits.json` is the backup of those rows, in the same spirit as `stars-seed.json`. The site loads it so a correction still shows if the API is down. A successful fetch of approved rows replaces that backup in the browser, so a revoke shows up without a Pages rebuild.

## After a re-import

`npm run import` rebuilds the title and remints `line.index`. Stars stay on the old index. The check does not rewrite the title file. For each approved row on a title you just imported:

1. Same index, and the file text is still the original: keep applying.
2. Same `startMs`, and the file text is still the original: the index moved. Reattach the hint and keep applying. The star is still on the old index, so the report says so.
3. The file text is already the approved wording: `absorbed`. Stop overlaying.
4. Otherwise `detached`. Stop overlaying. The cue on screen is the new file. The row waits in Catalog to attach again or to drop.

```bash
npm run content:line-edits
npm run content:line-edits -- --write
npm run content:line-edits -- --write --remote
```

The first command prints the report. `--write` updates `content/line-edits.json`. `--remote` writes those status changes to D1. Import prints the report for the titles it just wrote and does not change the backup or D1.

Apply the table once on the API database:

```bash
npm run db:migrate:line-edits:local --prefix api
npm run db:migrate:line-edits:remote --prefix api
```
