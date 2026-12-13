export type InboxHotkeyAction = "rescan" | "import" | "pr";

export type InboxKeyState = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  typing?: boolean;
};

/** r rescans, i imports, o opens the pull request. Text fields and modified keys pass through. */
export function inboxHotkeyAction(state: InboxKeyState): InboxHotkeyAction | null {
  if (state.typing || state.repeat) return null;
  if (state.ctrlKey || state.metaKey || state.altKey) return null;
  switch (state.key) {
    case "r":
    case "R":
      return "rescan";
    case "i":
    case "I":
      return "import";
    case "o":
    case "O":
      return "pr";
    default:
      return null;
  }
}
