/**
 * The sound this PC is playing, taken through Chrome's screen share. It works on headphones,
 * and on a player outside the browser. The picture comes with the share and is never read.
 */
export type PcAudio = {
  /** What to recognize. */
  track: MediaStreamTrack;
  /** What Chrome shared. It ends when they stop sharing, and `track` does not. */
  shared: MediaStreamTrack;
  /** True once any sound has come through. Null when the level cannot be read. */
  heardSound: () => boolean | null;
  close: () => void;
};

export type PcAudioResult = { ok: true; audio: PcAudio } | { ok: false; message: string };

/** The first Chrome that recognizes speech from a track. An older one ignores the track and opens the mic. */
const FIRST_CHROME = 135;
/** Byte samples rest at 128. Anything past this distance is sound, not rounding. */
const SOUND_FLOOR = 2;
const LEVEL_EVERY_MS = 200;
const SPEECH_RATE = 16_000;

export function pcAudioBrowser(userAgent: string): boolean {
  // Edge accepts a track, but others report its captions come back nearly empty.
  if (/Android|Mobile|Edg\//i.test(userAgent)) return false;
  const version = /\bChrom(?:e|ium)\/(\d+)/.exec(userAgent)?.[1];
  return version !== undefined && Number(version) >= FIRST_CHROME;
}

export function pcAudioSupported(): boolean {
  if (typeof navigator === "undefined") return false;
  return pcAudioBrowser(navigator.userAgent) && Boolean(navigator.mediaDevices?.getDisplayMedia);
}

export function pcAudioFailure(name: string): string {
  if (name === "NotAllowedError") return "Nothing was shared, so there is no sound to follow.";
  return "Chrome couldn’t share this PC’s sound. Try again, and pick Entire screen.";
}

export const PC_AUDIO_MISSING =
  "That share came without sound. Try again, pick Entire screen, and turn on the system audio switch.";

export function pcAudioQuietHint(heardSound: boolean | null): string {
  if (heardSound === false) {
    return "No sound is coming from this PC yet. Check that the movie is playing on the output Windows has as its default.";
  }
  return "No words yet. It catches on at the next clear line.";
}

type SpeechFeed = { track: MediaStreamTrack; heardSound: () => boolean | null; close: () => void };

/**
 * Chrome sends mic speech to its service as 16 kHz mono, but passes a shared track on at its
 * own rate, 48 kHz. This gives the service the format it gets from the mic.
 */
async function speechFeed(shared: MediaStreamTrack): Promise<SpeechFeed> {
  const context = new AudioContext({ sampleRate: SPEECH_RATE });
  const analyser = context.createAnalyser();
  const output = new MediaStreamAudioDestinationNode(context, {
    channelCount: 1,
    channelCountMode: "explicit",
  });
  context.createMediaStreamSource(new MediaStream([shared])).connect(analyser).connect(output);
  await context.resume();
  const samples = new Uint8Array(analyser.fftSize);
  let heard = false;
  const timer = window.setInterval(() => {
    analyser.getByteTimeDomainData(samples);
    if (!samples.some((sample) => Math.abs(sample - 128) > SOUND_FLOOR)) return;
    heard = true;
    window.clearInterval(timer);
  }, LEVEL_EVERY_MS);
  return {
    track: output.stream.getAudioTracks()[0]!,
    heardSound: () => (heard ? true : context.state === "running" ? false : null),
    close: () => {
      window.clearInterval(timer);
      void context.close();
    },
  };
}

/** Opens Chrome's share picker. Must be called straight from a click. */
export async function capturePcAudio(): Promise<PcAudioResult> {
  // systemAudio and windowAudio are Chrome's, and not in the DOM types.
  const options = {
    video: { displaySurface: "monitor", frameRate: 1 },
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      suppressLocalAudioPlayback: false,
    },
    systemAudio: "include",
    windowAudio: "system",
  } as DisplayMediaStreamOptions;

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia(options);
  } catch (err) {
    return { ok: false, message: pcAudioFailure(err instanceof DOMException ? err.name : "") };
  }
  const stopStream = () => {
    for (const item of stream.getTracks()) item.stop();
  };
  const shared = stream.getAudioTracks()[0];
  if (!shared) {
    stopStream();
    return { ok: false, message: PC_AUDIO_MISSING };
  }
  let feed: SpeechFeed;
  try {
    feed = await speechFeed(shared);
  } catch {
    stopStream();
    return { ok: false, message: pcAudioFailure("") };
  }
  return {
    ok: true,
    audio: {
      track: feed.track,
      shared,
      heardSound: feed.heardSound,
      close: () => {
        feed.close();
        stopStream();
      },
    },
  };
}
