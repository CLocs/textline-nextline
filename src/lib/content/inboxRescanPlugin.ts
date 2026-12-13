import type { IncomingMessage, ServerResponse } from "node:http";
import type { ViteDevServer } from "vite";
import { importInboxPlans, openInboxPullRequest, scanInbox } from "./inboxRescanActions.js";
import type { InboxPrCopy } from "./inboxRescan.js";

const PREFIX = "/api/inbox-rescan";

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function inboxRescanPlugin() {
  const root = process.cwd();

  async function handle(req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> {
    const url = new URL(req.url ?? "", "http://inbox.local");
    if (!url.pathname.startsWith(PREFIX)) {
      next();
      return;
    }
    const path = url.pathname.slice(PREFIX.length) || "/";
    try {
      if (req.method === "GET" && path === "/health") {
        sendJson(res, 200, { ok: true });
        return;
      }
      if (req.method === "GET" && path === "/scan") {
        sendJson(res, 200, scanInbox(root));
        return;
      }
      if (req.method === "POST" && path === "/import") {
        const body = JSON.parse(await readBody(req)) as { files?: string[] };
        const files = Array.isArray(body.files) ? body.files.filter((file) => typeof file === "string") : [];
        sendJson(res, 200, importInboxPlans(root, files));
        return;
      }
      if (req.method === "POST" && path === "/pr") {
        const body = JSON.parse(await readBody(req)) as {
          titleIds?: string[];
          pr?: InboxPrCopy;
        };
        const titleIds = Array.isArray(body.titleIds)
          ? body.titleIds.filter((id) => typeof id === "string")
          : [];
        if (!body.pr?.commit || !body.pr.title || !body.pr.body) {
          throw new Error("Missing the pull request copy.");
        }
        sendJson(res, 200, openInboxPullRequest(root, titleIds, body.pr));
        return;
      }
      sendJson(res, 404, { error: "Unknown inbox route." });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
    }
  }

  return {
    name: "inbox-rescan",
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        void handle(req, res, next);
      });
    },
  };
}
