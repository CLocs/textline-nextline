import type { SpeechSource } from "./speechListener";

const STORAGE_KEY = "textline-nextline-sync-source";
const HEADPHONES = /head(?:phone|set)|ear(?:phone|bud|pod)|airpods|\bbuds\b/i;

/** Windows names the output in use, such as "Default - Headphones (WH-1000XM4)". */
export function onHeadphones(devices: Array<Pick<MediaDeviceInfo, "kind" | "deviceId" | "label">>): boolean {
  const output = devices.find((device) => device.kind === "audiooutput" && device.deviceId === "default");
  return output !== undefined && HEADPHONES.test(output.label);
}

/** Headphones keep the movie from the mic, so they settle it. Otherwise the last choice. Null means ask. */
export function pickSyncSource(headphones: boolean, last: SpeechSource | null): SpeechSource | null {
  return headphones ? "pc" : last;
}

export function lastSyncSource(): SpeechSource | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "pc" || saved === "mic" ? saved : null;
  } catch {
    return null;
  }
}

export function saveSyncSource(source: SpeechSource): void {
  try {
    localStorage.setItem(STORAGE_KEY, source);
  } catch {
    /* Sync asks again next time. */
  }
}

/** Device names are blank until this site has been allowed the mic. Then the last choice decides. */
export async function inferSyncSource(): Promise<SpeechSource | null> {
  let headphones = false;
  try {
    headphones = onHeadphones(await navigator.mediaDevices.enumerateDevices());
  } catch {
    /* No device list. */
  }
  return pickSyncSource(headphones, lastSyncSource());
}
