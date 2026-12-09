import { useEffect, useState } from "react";
import { isLocalDevSession } from "../lib/auth/session";
import type { CatalogEntry } from "../types/content";
import { wordDiff, type LineEditStatus } from "../lib/content/lineEditMatch";
import {
  decideLineEdit,
  fetchLineEditQueue,
  retargetLineEdit,
  type LineEditQueueItem,
} from "../lib/content/lineEditsApi";

type Props = {
  entries: CatalogEntry[];
};

const ORDER: LineEditStatus[] = ["pending", "detached", "approved", "absorbed", "revoked", "denied"];

function titleName(entries: CatalogEntry[], titleId: string): string {
  return entries.find((entry) => entry.id === titleId)?.title ?? titleId;
}

export function LineEditQueue({ entries }: Props) {
  const [rows, setRows] = useState<LineEditQueueItem[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function reload() {
    setRows(await fetchLineEditQueue());
  }

  useEffect(() => {
    let cancelled = false;
    void fetchLineEditQueue().then((next) => {
      if (!cancelled) setRows(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function act(id: string, action: "accept" | "deny" | "revoke") {
    setBusyId(id);
    const result = await decideLineEdit(id, action);
    setBusyId(null);
    if ("error" in result) {
      setMessage(result.error);
      return;
    }
    setMessage(null);
    await reload();
  }

  async function attach(id: string, form: FormData) {
    const lineIndex = Number(form.get("lineIndex"));
    const startMs = Number(form.get("startMs"));
    setBusyId(id);
    const result = await retargetLineEdit(id, lineIndex, startMs);
    setBusyId(null);
    if ("error" in result) {
      setMessage(result.error);
      return;
    }
    setMessage(null);
    await reload();
  }

  if (isLocalDevSession()) {
    return <p className="muted">Corrections need your owner session. Local cannot accept or publish.</p>;
  }
  if (rows === null) return <p className="muted">Loading corrections…</p>;
  if (rows.length === 0) return <p className="empty">No line corrections yet.</p>;

  const grouped = ORDER.map((status) => ({
    status,
    rows: rows.filter((row) => row.status === status),
  })).filter((group) => group.rows.length > 0);

  return (
    <div className="line-edit-queue">
      {message ? <p className="feedback wrong">{message}</p> : null}
      {grouped.map((group) => (
        <section key={group.status}>
          <h3>{group.status}</h3>
          <ul className="title-list">
            {group.rows.map((row) => (
              <li key={row.id}>
                <article className="line-edit-card">
                  <p className="muted">
                    {titleName(entries, row.titleId)} · line {row.lineIndex + 1} · {row.startMs}ms · {row.displayName}
                  </p>
                  <p className="line-edit-diff">
                    {wordDiff(row.originalText, row.suggestedText).map((piece, index) => (
                      <span key={index} className={`line-edit-${piece.kind}`}>
                        {piece.text}
                      </span>
                    ))}
                  </p>
                  <div className="line-suggest-actions">
                    {row.status === "pending" ? (
                      <>
                        <button type="button" className="button" disabled={busyId === row.id} onClick={() => void act(row.id, "accept")}>
                          Accept
                        </button>
                        <button type="button" className="button ghost" disabled={busyId === row.id} onClick={() => void act(row.id, "deny")}>
                          Deny
                        </button>
                      </>
                    ) : null}
                    {row.status === "approved" ? (
                      <button type="button" className="button ghost" disabled={busyId === row.id} onClick={() => void act(row.id, "revoke")}>
                        Revoke
                      </button>
                    ) : null}
                    {row.status === "detached" ? (
                      <form
                        className="line-edit-retarget"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void attach(row.id, new FormData(event.currentTarget));
                        }}
                      >
                        <label>
                          Index
                          <input name="lineIndex" type="number" min={0} defaultValue={row.lineIndex} required />
                        </label>
                        <label>
                          ms
                          <input name="startMs" type="number" min={0} defaultValue={row.startMs} required />
                        </label>
                        <button type="submit" className="button" disabled={busyId === row.id}>
                          Attach again
                        </button>
                      </form>
                    ) : null}
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
