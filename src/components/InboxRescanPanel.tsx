import { useEffect, useRef, useState } from "react";
import {
  fetchInboxScan,
  importInboxFiles,
  inboxRescanHealth,
  openInboxPr,
} from "../lib/content/inboxRescanApi";
import type { InboxPrCopy } from "../lib/content/inboxRescan";
import type { InboxPlan } from "../lib/content/inboxRescan";
import type { OpenPrResult } from "../lib/content/inboxRescanActions";
import { inboxHotkeyAction } from "../lib/ui/inboxHotkeys";
import { isTypingTarget } from "../lib/ui/curateHotkeys";

const SKIP: Record<string, string> = {
  short: "too short",
  late: "starts late",
  episode: "episode — use add show",
  protected: "curated stars, left alone",
  unnamed: "no title on the filename",
};

export function InboxRescanPanel() {
  const [local, setLocal] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<"scan" | "import" | "pr" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<InboxPlan[] | null>(null);
  const [skipped, setSkipped] = useState<InboxPlan[]>([]);
  const [already, setAlready] = useState(0);
  const [pr, setPr] = useState<InboxPrCopy | null>(null);
  const [titleIds, setTitleIds] = useState<string[]>([]);
  const [opened, setOpened] = useState<OpenPrResult | null>(null);
  const [copied, setCopied] = useState<"commit" | "title" | "body" | null>(null);

  useEffect(() => {
    let cancelled = false;
    void inboxRescanHealth().then((ok) => {
      if (!cancelled) setLocal(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function rescan() {
    setBusy("scan");
    setError(null);
    setOpened(null);
    try {
      const scan = await fetchInboxScan();
      setFresh(scan.plans.filter((plan) => plan.status === "new"));
      setSkipped(scan.skipped);
      setAlready(scan.already);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  async function importNew() {
    if (!fresh?.length) return;
    setBusy("import");
    setError(null);
    setOpened(null);
    try {
      const result = await importInboxFiles(fresh.map((plan) => plan.file));
      setPr(result.pr);
      setTitleIds(result.imported.map((row) => row.titleId));
      setFresh([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  async function openPr() {
    if (!pr || titleIds.length === 0) return;
    setBusy("pr");
    setError(null);
    try {
      setOpened(await openInboxPr(titleIds, pr));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  const busyRef = useRef(busy);
  busyRef.current = busy;
  const freshRef = useRef(fresh);
  freshRef.current = fresh;
  const prRef = useRef(pr);
  prRef.current = pr;
  const titleIdsRef = useRef(titleIds);
  titleIdsRef.current = titleIds;
  const localRef = useRef(local);
  localRef.current = local;
  const actionsRef = useRef({ rescan, importNew, openPr });
  actionsRef.current = { rescan, importNew, openPr };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (localRef.current !== true || busyRef.current) return;
      const action = inboxHotkeyAction({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        repeat: event.repeat,
        typing: isTypingTarget(event.target),
      });
      if (!action) return;
      if (action === "rescan") {
        event.preventDefault();
        void actionsRef.current.rescan();
        return;
      }
      if (action === "import" && (freshRef.current?.length ?? 0) > 0) {
        event.preventDefault();
        void actionsRef.current.importNew();
        return;
      }
      if (action === "pr" && prRef.current && titleIdsRef.current.length > 0) {
        event.preventDefault();
        void actionsRef.current.openPr();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function copy(which: "commit" | "title" | "body", text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(which);
  }

  if (local === null) return <p className="muted">Checking this machine…</p>;
  if (!local) {
    return (
      <p className="muted">
        Rescan runs from <code>npm run dev</code>. The live site has no subtitle inbox.
      </p>
    );
  }

  return (
    <div className="inbox-rescan">
      <div className="inbox-rescan-actions">
        <button type="button" className="button primary" disabled={busy !== null} onClick={() => void rescan()}>
          {busy === "scan" ? "Rescanning…" : "Rescan inbox"}
        </button>
        <button
          type="button"
          className="button"
          disabled={busy !== null || !fresh?.length}
          onClick={() => void importNew()}
        >
          {busy === "import" ? "Importing…" : "Import new"}
        </button>
        <button
          type="button"
          className="button"
          disabled={busy !== null || !pr || titleIds.length === 0}
          onClick={() => void openPr()}
        >
          {busy === "pr" ? "Opening…" : "Open pull request"}
        </button>
      </div>
      <p className="curate-keys">
        <kbd>r</kbd> rescan <kbd>i</kbd> import <kbd>o</kbd> open pull request
      </p>
      <p className="muted">
        Import writes the title into this checkout. Reload to highlight it. Open pull request puts only
        those titles on a branch from main. Home still lists played movies. Browse full library shows a
        new one after the pull request merges and Pages deploys.
      </p>
      {error ? <p className="inbox-rescan-error">{error}</p> : null}
      {fresh ? (
        fresh.length === 0 ? (
          <p className="muted">Nothing new in inbox/srt. {already} already in the catalog.</p>
        ) : (
          <ul className="inbox-rescan-list">
            {fresh.map((plan) => (
              <li key={plan.file}>
                <strong>{plan.display}</strong>
                <span className="muted">
                  {" "}
                  · {plan.cues} cues · {plan.file}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : (
        <p className="muted">Rescan inbox/srt for subtitles that are not in the catalog yet.</p>
      )}
      {skipped.length > 0 ? (
        <ul className="inbox-rescan-list">
          {skipped.map((plan) => (
            <li key={plan.file}>
              <span className="muted">
                {plan.file} — {SKIP[plan.status] ?? plan.status}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {pr ? (
        <div className="inbox-rescan-copy">
          <label>
            Commit
            <span className="inbox-rescan-line">
              <input readOnly value={pr.commit} />
              <button type="button" className="button ghost" onClick={() => void copy("commit", pr.commit)}>
                {copied === "commit" ? "Copied" : "Copy"}
              </button>
            </span>
          </label>
          <label>
            Title
            <span className="inbox-rescan-line">
              <input readOnly value={pr.title} />
              <button type="button" className="button ghost" onClick={() => void copy("title", pr.title)}>
                {copied === "title" ? "Copied" : "Copy"}
              </button>
            </span>
          </label>
          <label>
            Description
            <textarea readOnly rows={14} value={pr.body} />
            <button type="button" className="button ghost" onClick={() => void copy("body", pr.body)}>
              {copied === "body" ? "Copied" : "Copy description"}
            </button>
          </label>
        </div>
      ) : null}
      {opened ? (
        <p>
          {opened.opened ? "Pull request opened." : "Branch pushed. GitHub CLI is not logged in, so open it from this link."}{" "}
          <a href={opened.url} target="_blank" rel="noreferrer">
            {opened.opened ? opened.url : `Open ${opened.branch}`}
          </a>
        </p>
      ) : null}
    </div>
  );
}
