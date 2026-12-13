---
name: inbox-rescan
description: >-
  Rescans inbox/srt, imports only new movie subtitles onto a branch from
  main, and drafts a one-line commit plus a PR title and description. Use
  when the user says "rescan", "rescan the SRT inbox", "new movies in
  inbox", "start highlighting new movies", "go all the way", or asks to
  take that ingest to prod. Opens the PR only when they say go all the way
  or prod. Deploys Pages only when they ask to deploy or ship. A live watch
  of one film is watch-highlight. Stills, Wikiquote, and stars-push are
  content-ingest. A TV season is add-show.
---

# Rescan inbox

**Button.** Catalog (`#/ops`) → **Inbox**. Owner only, and only while `npm run dev` is running. **Rescan inbox** lists new subtitles. **Import new** writes them into this checkout. **Open pull request** is go all the way. The live site has no inbox.

Fast path so a new movie can be highlighted, then shipped without mixing it into whatever else is open. Import the new subtitle, commit it on a branch from `main`, and hand back PR copy. Do not run stills, Wikiquote, Readwise, or `content:stars-push`. Do not write D1.

**Stop at the PR copy** unless they say **go all the way** or **prod**. Then push and open the PR. **Deploy Pages** only when they say deploy, ship, or prod. Content-only: `npm run deploy` from the clean worktree ([deploy](../deploy/SKILL.md)). Do not deploy the API.

One film they are watching now is [watch-highlight](../watch-highlight/SKILL.md). Full ingest is [content-ingest](../content-ingest/SKILL.md). A season folder is [add-show](../add-show/SKILL.md).

## Procedure

1. **Fetch and list.** `git fetch origin main`. List `inbox/srt/` with the shell (the folder is gitignored). Not recursive. A named season folder is add-show; stop.

2. **What is new.** A file is new when its title is missing from `origin/main`'s `content/catalog.json`. Skip ids in `content/stars-protected.json`. Skip a track under 500 cues or whose first cue starts around 20 minutes in, and say so. Nothing new: say that. No commit and no PR copy.

3. **Convert and import.** `batch:export` is not in this machine's transcript_maker. From the repo root, outside the sandbox if `tsx` hits `EPERM` on its pipe:

   ```bash
   npx tsx .cursor/skills/watch-highlight/scripts/export-srt.ts \
     --srt "inbox/srt/FILE.srt" \
     --out imports/Name-Year.json \
     --title "Name (Year)" \
     --year YEAR \
     --source "Name.Year.eng.srt"
   npm run import -- imports/Name-Year.json
   ```

   Clean `--source` so a release-group name does not become the catalog title. Import each new json only. Never `import:all`.

4. **Branch from `origin/main`.** Do not commit on the checkout they have open when it has other edits. Those edits stay put. Use a worktree when this checkout is dirty or is not `main`:

   ```bash
   git worktree add -b ingest/<slug> <dir> origin/main
   ```

   `<slug>` is the title id, or `inbox-<YYYYMMDD>` for several films. Symlink `node_modules` into the worktree when it has no install. The new branch must not track `origin/main`. Unset that upstream before any push.

   Commit only `content/titles/<id>.json`, `content/catalog.json`, `content/queue.json`, `content/queue.md`, and `imports/<Name-Year>.json`. One line:

   ```
   Import Sicario (2015) from the English subtitle.
   ```

   Several films: name each title and year in that one line. Run `git show --stat`. Any other path means stop; do not push. Do not reuse this message on a different diff. Keep the worktree until the push, and until Pages deploy when they asked for prod. Then remove it. Do not delete their inbox SRT.

5. **Clear the open checkout.** After that commit exists, this checkout must not keep the same import uncommitted. Restore `content/catalog.json`, `content/queue.json`, and `content/queue.md` when their uncommitted diff is only this film. Remove the untracked `content/titles/<id>.json` and `imports/<Name-Year>.json` when the branch blob matches aside from `importedAt`. Other dirty paths stay. Do not commit the film onto the branch they had open.

6. **PR copy.** Follow [pr-info](../pr-info/SKILL.md) for `origin/main...HEAD` of this branch. Reply with the one-line commit, then **Title**, then **Description**. No extra essay.

7. **Go all the way.** Only when they say that, or prod: `git push -u origin HEAD:ingest/<slug>` using that explicit ref, then `gh pr create` with the title and body. If `gh` is not logged in, leave the branch pushed and give the compare URL with the title and body filled in. Do not search the machine for tokens.

8. **Prod.** When they say deploy, ship, or prod, run `npm run deploy` in the worktree before removing it. If wrangler has no `CLOUDFLARE_API_TOKEN`, say so and stop. Do not search the machine for a token. Merging the PR to `main` is what GitHub Actions deploys.

## Where they highlight

The title is on `ingest/<slug>`. This checkout does not list it. The live library lists it under **Browse full library** only after the PR merges and Pages deploys. Home shows titles that already have plays.
