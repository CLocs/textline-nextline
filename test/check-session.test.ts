import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkSession } from "../src/lib/auth/api.js";

const user = { id: "colin", email: "colin@example.com", displayName: null, createdAt: "2026-01-01" };
let reply: () => Promise<Response>;

beforeEach(() => {
  const storage = new Map([["textline-nextline-session", "token"]]);
  vi.stubEnv("VITE_API_URL", "http://api.test");
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  });
  vi.stubGlobal("fetch", () => reply());
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("checkSession", () => {
  it("returns the signed-in person", async () => {
    reply = async () => Response.json({ user });
    expect(await checkSession()).toEqual(user);
  });

  it("says signed out only when the server refuses the session", async () => {
    reply = async () => Response.json({ error: "Unauthorized" }, { status: 401 });
    expect(await checkSession()).toBe("signed-out");
  });

  it("does not guess when the connection or the server fails", async () => {
    reply = async () => Promise.reject(new TypeError("Failed to fetch"));
    expect(await checkSession()).toBe("unknown");
    reply = async () => new Response("oops", { status: 503 });
    expect(await checkSession()).toBe("unknown");
    // Plane wifi can answer with its own sign-in page.
    reply = async () => new Response("<html>Buy wifi</html>", { status: 200 });
    expect(await checkSession()).toBe("unknown");
  });
});
