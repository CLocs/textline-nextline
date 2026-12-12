import { useState } from "react";
import { getLine } from "../lib/content/lines";
import { getSourceTitle } from "../lib/content/browser";
import { suggestLineEdit } from "../lib/content/lineEditsApi";
import { suggestionError } from "../lib/content/lineEditMatch";
import { isLoggedIn, getStoredUser } from "../lib/auth/session";
import { isOwnerEmail } from "../lib/content/owner";

type Props = {
  titleId: string;
  lineIndex: number;
  startMs: number;
  shownText: string;
  pending?: boolean;
  onSubmitted?: () => void;
};

export function LineSuggest({ titleId, lineIndex, startMs, shownText, pending = false, onSubmitted }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(shownText);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const source = getSourceTitle(titleId);
  const original = source ? getLine(source, lineIndex)?.text ?? shownText : shownText;
  const owner = isOwnerEmail(getStoredUser()?.email);

  if (!isLoggedIn()) return null;

  function openForm() {
    setDraft(shownText);
    setMessage(null);
    setOpen(true);
  }

  async function submit() {
    const problem = suggestionError(original, draft);
    if (problem) {
      setMessage(problem);
      return;
    }
    setBusy(true);
    const result = await suggestLineEdit({
      titleId,
      lineIndex,
      startMs,
      originalText: original,
      suggestedText: draft,
      publish: owner,
    });
    setBusy(false);
    if ("error" in result) {
      setMessage(result.error);
      return;
    }
    setOpen(false);
    setMessage(result.status === "approved" ? "Published." : "Waiting for a yes.");
    onSubmitted?.();
  }

  return (
    <div className="line-suggest">
      {open ? (
        <form
          className="line-suggest-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label>
            <span className="muted">{owner ? "Publish this wording" : "Suggest the line you heard"}</span>
            <textarea
              value={draft}
              rows={3}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <div className="line-suggest-actions">
            <button type="submit" className="button" disabled={busy}>
              {busy ? "Saving…" : owner ? "Publish" : "Suggest"}
            </button>
            <button type="button" className="button ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          {message ? <p className="muted line-suggest-note">{message}</p> : null}
        </form>
      ) : (
        <button type="button" className="button ghost line-suggest-open" onClick={openForm}>
          {pending ? "Fix pending" : "Suggest a fix"}
        </button>
      )}
      {!open && message ? <p className="muted line-suggest-note">{message}</p> : null}
    </div>
  );
}
