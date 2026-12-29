export type Frame = {
  time: number;
  quality: number;
  signature: number[];
  selected: boolean;
  thumb: string;
  duplicate?: boolean;
};
export function features(rgba: Uint8ClampedArray) {
  // Compare normalized local edge density rather than overall paper brightness.
  const gray = new Float32Array(288 * 384);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (rgba[i * 4] + 2 * rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 4;
  const signature = Array(24 * 32).fill(0) as number[];
  let energy = 0;
  for (let y = 2; y < 382; y++)
    for (let x = 2; x < 286; x++) {
      const i = y * 288 + x;
      const edge = Math.abs(
        4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - 288] - gray[i + 288],
      );
      energy += Math.min(120, edge) ** 2;
      signature[Math.floor(y / 12) * 24 + Math.floor(x / 12)] += Math.min(
        100,
        edge,
      );
    }
  const length = Math.hypot(...signature) || 1;
  return {
    signature: signature.map((x) => x / length),
    quality: Math.sqrt(energy / gray.length),
  };
}
export function similarity(a: Frame, b: Frame) {
  const dot = a.signature.reduce((s, v, i) => s + v * b.signature[i], 0);
  if (dot > 0.87 || a.signature.length !== 768) return dot;
  // A camera flip can put the same invoice upside down.
  return Math.max(
    dot,
    a.signature.reduce((s, v, i) => s + v * b.signature[767 - i], 0),
  );
}
export function choose(frames: Frame[]) {
  const winners: Frame[] = [];
  for (const frame of frames) {
    frame.selected = false;
    frame.duplicate = false;
    if (frame.quality < 6) continue;
    const match = winners.findIndex((w) => similarity(w, frame) > 0.87);
    if (match < 0) winners.push(frame);
    else if (frame.quality > winners[match].quality) {
      winners[match].duplicate = true;
      winners[match] = frame;
    } else frame.duplicate = true;
  }
  winners
    .sort((a, b) => a.time - b.time)
    .slice(0, 6)
    .forEach((f) => (f.selected = true));
  return frames;
}
function event(v: HTMLVideoElement, key: string, trigger: () => void) {
  return new Promise<void>((ok, fail) => {
    const end = (err?: unknown) => {
      clearTimeout(timer);
      v.onerror = null;
      v.removeEventListener(key, done);
      err ? fail(err) : ok();
    };
    const done = () => end();
    const timer = setTimeout(() => end(Error("decode")), 10000);
    v.onerror = () => end(Error("video"));
    v.addEventListener(key, done);
    trigger();
  });
}
async function seek(v: HTMLVideoElement, t: number) {
  if (v.currentTime !== t || v.readyState < 2)
    await event(v, "seeked", () => (v.currentTime = t));
}
export async function sample(v: HTMLVideoElement, url: string) {
  await event(v, "loadedmetadata", () => {
    v.src = url;
    v.load();
  });
  if (!Number.isFinite(v.duration) || v.duration > 60 || !v.duration)
    throw Error("duration");
  const canvas = document.createElement("canvas");
  canvas.width = 288;
  canvas.height = 384;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const frames: Frame[] = [];
  const n = Math.ceil(v.duration * 2);
  for (let i = 0; i < n; i++) {
    const time = ((i + 0.5) * v.duration) / n;
    await seek(v, time);
    ctx.drawImage(v, 0, 0, 288, 384);
    frames.push({
      time,
      ...features(ctx.getImageData(0, 0, 288, 384).data),
      selected: false,
      thumb: canvas.toDataURL("image/jpeg", 0.72),
    });
  }
  return choose(frames);
}
export async function capture(v: HTMLVideoElement, time: number) {
  await seek(v, time);
  const c = document.createElement("canvas");
  const scale = Math.min(1, 2200 / Math.max(v.videoWidth, v.videoHeight));
  c.width = Math.round(v.videoWidth * scale);
  c.height = Math.round(v.videoHeight * scale);
  c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, fail) =>
    c.toBlob(
      (b) => (b && b.size <= 4194304 ? ok(b) : fail(Error("capture"))),
      "image/jpeg",
      0.94,
    ),
  );
}
