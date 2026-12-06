import { describe, expect, it } from "vitest";
import { homeTilePayload, signedOutTile } from "../src/lib/shell/homeTile";

describe("homeTilePayload", () => {
  it("clears the tile when nobody is signed in", () => {
    expect(
      homeTilePayload({
        loggedIn: false,
        localDev: false,
        token: "secret",
        apiBase: "https://api.example",
        streak: 4,
        lastCompletedOn: "2026-12-05",
        line: "Hello",
        showTitle: "A movie",
      }),
    ).toEqual(signedOutTile());
  });

  it("keeps the streak and line for a signed-in player", () => {
    expect(
      homeTilePayload({
        loggedIn: true,
        localDev: false,
        token: "secret",
        apiBase: " https://api.example ",
        streak: 4,
        lastCompletedOn: "2026-12-05",
        line: "Hello",
        showTitle: "A movie",
      }),
    ).toEqual({
      signedIn: true,
      streak: 4,
      lastCompletedOn: "2026-12-05",
      line: "Hello",
      showTitle: "A movie",
      apiBase: "https://api.example",
      token: "secret",
    });
  });

  it("does not send the local-dev token to the tile", () => {
    const tile = homeTilePayload({
      loggedIn: true,
      localDev: true,
      token: "local-dev",
      apiBase: null,
      streak: 1,
      lastCompletedOn: null,
      line: "Hello",
      showTitle: "A movie",
    });
    expect(tile.signedIn).toBe(true);
    expect(tile.token).toBe("");
    expect(tile.apiBase).toBe("");
  });
});
