import type { PageTransitionType } from "@/lib/storage/designsRepo";

export interface VideoFrameSource {
  dataUrl: string;
  width: number;
  height: number;
  // Transition used to enter THIS frame from the previous one. Ignored for
  // the first frame, since there is nothing to transition from.
  transition: PageTransitionType;
}

interface RenderVideoOptions {
  frames: VideoFrameSource[];
  holdMs?: number;
  transitionMs?: number;
  fps?: number;
  onProgress?: (fraction: number) => void;
}

interface RenderVideoResult {
  blob: Blob;
  extension: "mp4" | "webm";
}

const DEFAULT_HOLD_MS = 1800;
const DEFAULT_TRANSITION_MS = 500;
const DEFAULT_FPS = 30;

function pickMimeType(): { mimeType: string; extension: "mp4" | "webm" } {
  const candidates: { mimeType: string; extension: "mp4" | "webm" }[] = [
    { mimeType: "video/mp4;codecs=avc1", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];
  for (const candidate of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { mimeType: "video/webm", extension: "webm" };
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load a page image for video export"));
    img.src = dataUrl;
  });
}

// Scales an image to fit within the output frame (letterboxed, centered)
// rather than assuming every page shares the first page's exact size.
function drawContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  offsetX = 0,
  offsetY = 0,
  alpha = 1
) {
  const scale = Math.min(canvasW / img.width, canvasH / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  const x = (canvasW - w) / 2 + offsetX;
  const y = (canvasH - h) / 2 + offsetY;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

function renderTransitionFrame(
  ctx: CanvasRenderingContext2D,
  from: HTMLImageElement,
  to: HTMLImageElement,
  transition: PageTransitionType,
  progress: number,
  w: number,
  h: number
) {
  switch (transition) {
    case "fade":
      drawContain(ctx, from, w, h);
      drawContain(ctx, to, w, h, 0, 0, progress);
      return;
    case "slide-left":
      drawContain(ctx, from, w, h, -progress * w, 0);
      drawContain(ctx, to, w, h, (1 - progress) * w, 0);
      return;
    case "slide-up":
      drawContain(ctx, from, w, h, 0, -progress * h);
      drawContain(ctx, to, w, h, 0, (1 - progress) * h);
      return;
    case "none":
    default:
      drawContain(ctx, progress < 1 ? from : to, w, h);
      return;
  }
}

export async function exportPagesAsVideo({
  frames,
  holdMs = DEFAULT_HOLD_MS,
  transitionMs = DEFAULT_TRANSITION_MS,
  fps = DEFAULT_FPS,
  onProgress,
}: RenderVideoOptions): Promise<RenderVideoResult> {
  if (frames.length === 0) throw new Error("No pages to export");
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Video recording isn't supported in this browser");
  }

  const outputWidth = frames[0].width;
  const outputHeight = frames[0].height;

  const images = await Promise.all(frames.map((f) => loadImage(f.dataUrl)));

  const canvas = document.createElement("canvas");
  canvas.width = outputWidth;
  canvas.height = outputHeight;
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("Could not get a 2D canvas context for video export");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  const drawBackground = () => {
    ctx.clearRect(0, 0, outputWidth, outputHeight);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outputWidth, outputHeight);
  };

  const { mimeType, extension } = pickMimeType();
  const stream = canvas.captureStream(fps);
  const recordedChunks: Blob[] = [];
  const recorder = new MediaRecorder(stream, { mimeType });
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) recordedChunks.push(e.data);
  };

  const totalDurationMs = images.length * holdMs + Math.max(0, images.length - 1) * transitionMs;

  const recordingDone = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(recordedChunks, { type: mimeType }));
  });

  recorder.start();

  // Driven by setInterval rather than requestAnimationFrame: rAF is
  // throttled to near-zero (sometimes fully paused) in a backgrounded or
  // hidden tab, which would stall an export indefinitely if the user
  // switches away while it runs. setInterval is only clamped to about once
  // per second in that scenario, so the recording keeps making forward
  // progress either way - just choppier if backgrounded.
  await new Promise<void>((resolve) => {
    const startTime = performance.now();

    function frame() {
      const now = performance.now();
      const rawElapsed = now - startTime;
      const elapsed = Math.min(rawElapsed, totalDurationMs);
      onProgress?.(totalDurationMs === 0 ? 1 : Math.min(1, rawElapsed / totalDurationMs));

      let t = elapsed;
      let drew = false;
      for (let i = 0; i < images.length; i++) {
        if (t <= holdMs) {
          drawBackground();
          drawContain(ctx, images[i], outputWidth, outputHeight);
          drew = true;
          break;
        }
        t -= holdMs;

        if (i === images.length - 1) break;

        if (t <= transitionMs) {
          const progress = transitionMs === 0 ? 1 : t / transitionMs;
          drawBackground();
          renderTransitionFrame(ctx, images[i], images[i + 1], frames[i + 1].transition, progress, outputWidth, outputHeight);
          drew = true;
          break;
        }
        t -= transitionMs;
      }

      if (!drew) {
        drawBackground();
        drawContain(ctx, images[images.length - 1], outputWidth, outputHeight);
      }

      if (rawElapsed >= totalDurationMs) {
        clearInterval(intervalId);
        resolve();
      }
    }

    const intervalId = setInterval(frame, 1000 / fps);
    frame();
  });

  recorder.stop();
  const blob = await recordingDone;
  return { blob, extension };
}
