import { describe, expect, it } from "vitest";
import { inboxHotkeyAction } from "../src/lib/ui/inboxHotkeys.js";

describe("inboxHotkeyAction", () => {
  it("maps rescan, import, and open pull request", () => {
    expect(inboxHotkeyAction({ key: "r" })).toBe("rescan");
    expect(inboxHotkeyAction({ key: "I" })).toBe("import");
    expect(inboxHotkeyAction({ key: "o" })).toBe("pr");
  });

  it("stays quiet in a text field and on modified or repeated keys", () => {
    expect(inboxHotkeyAction({ key: "r", typing: true })).toBeNull();
    expect(inboxHotkeyAction({ key: "i", metaKey: true })).toBeNull();
    expect(inboxHotkeyAction({ key: "o", repeat: true })).toBeNull();
  });
});
