import type { InboxPrCopy } from "./inboxRescan";
import type { InboxImportResult, InboxScan, OpenPrResult } from "./inboxRescanActions";

const PREFIX = "/api/inbox-rescan";

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || `Inbox rescan failed (${response.status})`);
  return body;
}

export async function inboxRescanHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${PREFIX}/health`);
    return response.ok;
  } catch {
    return false;
  }
}

export async function fetchInboxScan(): Promise<InboxScan> {
  return readJson(await fetch(`${PREFIX}/scan`));
}

export async function importInboxFiles(files: string[]): Promise<InboxImportResult> {
  return readJson(
    await fetch(`${PREFIX}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ files }),
    }),
  );
}

export async function openInboxPr(titleIds: string[], pr: InboxPrCopy): Promise<OpenPrResult> {
  return readJson(
    await fetch(`${PREFIX}/pr`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titleIds, pr }),
    }),
  );
}
