import { syncEveningReminders } from "./eveningReminders.js";

export type HomeTile = {
  signedIn: boolean;
  streak: number;
  lastCompletedOn: string | null;
  line: string;
  showTitle: string;
  apiBase: string;
  token: string;
};

type NativeTile = {
  signedIn: boolean;
  streak: number;
  lastCompletedOn: string;
  line: string;
  showTitle: string;
  apiBase: string;
  token: string;
};

type WidgetBridgePlugin = {
  setTile(options: NativeTile): Promise<void>;
};

export function signedOutTile(): HomeTile {
  return {
    signedIn: false,
    streak: 0,
    lastCompletedOn: null,
    line: "",
    showTitle: "",
    apiBase: "",
    token: "",
  };
}

/** Facts the home-screen tile can show. A local-dev session is signed in, without an API token. */
export function homeTilePayload(input: {
  loggedIn: boolean;
  localDev: boolean;
  token: string | null;
  apiBase: string | null;
  streak: number;
  lastCompletedOn: string | null;
  line: string;
  showTitle: string;
}): HomeTile {
  if (!input.loggedIn) return signedOutTile();
  return {
    signedIn: true,
    streak: input.streak,
    lastCompletedOn: input.lastCompletedOn,
    line: input.line,
    showTitle: input.showTitle,
    apiBase: input.apiBase?.trim() ?? "",
    token: input.localDev ? "" : (input.token ?? ""),
  };
}

function nativeTile(tile: HomeTile): NativeTile {
  return {
    ...tile,
    lastCompletedOn: tile.lastCompletedOn ?? "",
  };
}

type NativeWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean };
};

/** No-op in the browser and the PWA. The Android shell writes the tile and reschedules the evening reminders. */
export async function pushHomeTile(tile: HomeTile): Promise<void> {
  if (typeof window === "undefined") return;
  const native = (window as NativeWindow).Capacitor;
  if (!native?.isNativePlatform?.()) return;
  try {
    const { registerPlugin } = await import("@capacitor/core");
    const bridge = registerPlugin<WidgetBridgePlugin>("WidgetBridge");
    await bridge.setTile(nativeTile(tile));
  } finally {
    await syncEveningReminders({
      signedIn: tile.signedIn,
      lastCompletedOn: tile.lastCompletedOn,
    });
  }
}
