import { spawn } from "child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import {
  mediaUploadPolicyError,
  policyForMime,
  type SecureMediaKind,
  VIDEO_UPLOAD_MAX_BYTES,
  videoProcessingEnabled,
} from "@/lib/media/upload-policy";

const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_EDGE = 2_560;
const MAX_VIDEO_DURATION_SECONDS = 120;
const MAX_VIDEO_WIDTH = 3_840;
const MAX_VIDEO_HEIGHT = 2_160;
const MAX_VIDEO_FPS = 60;
const PROCESS_TIMEOUT_MS = 4 * 60 * 1_000;

export type PreparedMediaUpload = {
  file: File;
  buffer: Buffer;
  kind: SecureMediaKind;
  sourceOriginalName: string;
  sourceMimeType: string;
  sourceSize: number;
  scanStatus: "decoded_reencoded_sharp" | "ffprobe_validated_ffmpeg_transcoded";
  metadata: Record<string, string | number | null>;
};

export type PrepareMediaResult =
  | { ok: true; data: PreparedMediaUpload }
  | { ok: false; status: number; error: string };

type CommandResult = {
  stdout: string;
  stderr: string;
};

function safeBaseName(name: string) {
  const base = path.basename(name || "upload").replace(/[^a-zA-Z0-9._-]+/g, "-");
  return (base.replace(/\.[^.]+$/, "") || "upload").slice(0, 80);
}

function fileFromBuffer(buffer: Buffer, name: string, type: string) {
  const copy = Uint8Array.from(buffer);
  return new File([copy], name, { type, lastModified: Date.now() });
}

async function runCommand(
  command: string,
  args: string[],
  timeoutMs = PROCESS_TIMEOUT_MS,
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let settled = false;

    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      reject(new Error(`${path.basename(command)} بیش از حد مجاز زمان برد.`));
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < 1_000_000) stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 1_000_000) stderr += chunk.toString("utf8");
    });
    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(error);
    });
    child.once("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr.trim() || `${path.basename(command)} با کد ${code} متوقف شد.`));
    });
  });
}

function declaredFormatForMime(mime: string) {
  if (mime === "image/jpeg") return "jpeg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "";
}

async function prepareImage(file: File, buffer: Buffer): Promise<PrepareMediaResult> {
  try {
    const sharp = (await import("sharp")).default;
    const decoder = sharp(buffer, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
      animated: true,
      sequentialRead: true,
    });
    const metadata = await decoder.metadata();
    const declaredFormat = declaredFormatForMime(file.type);
    if (!metadata.format || metadata.format !== declaredFormat) {
      return {
        ok: false,
        status: 400,
        error: "فرمت واقعی تصویر با Content-Type اعلام‌شده سازگار نیست.",
      };
    }
    if ((metadata.pages ?? 1) !== 1) {
      return {
        ok: false,
        status: 400,
        error: "تصویر متحرک یا چندصفحه‌ای مجاز نیست؛ MP4 یا WebM بفرست.",
      };
    }
    if (!metadata.width || !metadata.height) {
      return { ok: false, status: 400, error: "ابعاد تصویر قابل تشخیص نیست." };
    }
    if (metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
      return { ok: false, status: 400, error: "تعداد پیکسل‌های تصویر بیش از حد مجاز است." };
    }

    const { data, info } = await sharp(buffer, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
      animated: false,
      sequentialRead: true,
    })
      .rotate()
      .resize({
        width: MAX_IMAGE_EDGE,
        height: MAX_IMAGE_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82, effort: 5, smartSubsample: true })
      .toBuffer({ resolveWithObject: true });

    // Decode the generated output once more. A successful first metadata read is
    // not enough; only the regenerated image is allowed to reach permanent storage.
    const verified = await sharp(data, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
      animated: false,
    }).metadata();
    if (verified.format !== "webp" || !verified.width || !verified.height) {
      throw new Error("خروجی بازتولیدشده تصویر معتبر نیست.");
    }

    const outputName = `${safeBaseName(file.name)}.webp`;
    return {
      ok: true,
      data: {
        file: fileFromBuffer(data, outputName, "image/webp"),
        buffer: data,
        kind: "image",
        sourceOriginalName: file.name || "upload",
        sourceMimeType: file.type,
        sourceSize: file.size,
        scanStatus: "decoded_reencoded_sharp",
        metadata: {
          width: info.width,
          height: info.height,
          format: "webp",
          sourceWidth: metadata.width,
          sourceHeight: metadata.height,
        },
      },
    };
  } catch (error) {
    console.warn(
      "Media image decode/re-encode rejected:",
      error instanceof Error ? error.message : error,
    );
    return {
      ok: false,
      status: 400,
      error: "تصویر قابل Decode و بازتولید امن نیست و ذخیره نشد.",
    };
  }
}

function frameRate(value: unknown) {
  if (typeof value !== "string" || !value.includes("/")) return 0;
  const [a, b] = value.split("/").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= 0) return 0;
  return a / b;
}

async function probeVideo(filePath: string) {
  const ffprobe = process.env.FFPROBE_PATH?.trim() || "ffprobe";
  const result = await runCommand(ffprobe, [
    "-v",
    "error",
    "-show_entries",
    "format=duration,format_name:stream=index,codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate,duration",
    "-of",
    "json",
    filePath,
  ]);
  return JSON.parse(result.stdout) as {
    format?: { duration?: string; format_name?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      avg_frame_rate?: string;
      r_frame_rate?: string;
      duration?: string;
    }>;
  };
}

async function validateVideoProbe(probe: Awaited<ReturnType<typeof probeVideo>>) {
  const streams = Array.isArray(probe.streams) ? probe.streams : [];
  const videoStreams = streams.filter((stream) => stream.codec_type === "video");
  const audioStreams = streams.filter((stream) => stream.codec_type === "audio");
  const unsupportedStreams = streams.filter(
    (stream) => stream.codec_type !== "video" && stream.codec_type !== "audio",
  );
  if (videoStreams.length !== 1 || audioStreams.length > 1 || unsupportedStreams.length) {
    throw new Error("ساختار Streamهای ویدیو مجاز نیست.");
  }

  const video = videoStreams[0];
  const allowedVideoCodecs = new Set(["h264", "vp8", "vp9", "av1"]);
  const allowedAudioCodecs = new Set(["aac", "opus", "vorbis", "mp3"]);
  if (!video?.codec_name || !allowedVideoCodecs.has(video.codec_name)) {
    throw new Error("Codec ویدیو مجاز نیست.");
  }
  if (
    audioStreams[0]?.codec_name &&
    !allowedAudioCodecs.has(audioStreams[0].codec_name)
  ) {
    throw new Error("Codec صوتی مجاز نیست.");
  }

  const duration = Number(probe.format?.duration || video.duration || 0);
  const width = Number(video.width || 0);
  const height = Number(video.height || 0);
  const fps = Math.max(
    frameRate(video.avg_frame_rate),
    frameRate(video.r_frame_rate),
  );
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_VIDEO_DURATION_SECONDS) {
    throw new Error(`مدت ویدیو باید حداکثر ${MAX_VIDEO_DURATION_SECONDS} ثانیه باشد.`);
  }
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    width > MAX_VIDEO_WIDTH ||
    height > MAX_VIDEO_HEIGHT
  ) {
    throw new Error("رزولوشن ویدیو خارج از محدوده مجاز است.");
  }
  if (!Number.isFinite(fps) || fps <= 0 || fps > MAX_VIDEO_FPS) {
    throw new Error("نرخ فریم ویدیو خارج از محدوده مجاز است.");
  }
  return {
    duration,
    width,
    height,
    fps: Math.round(fps * 100) / 100,
    sourceVideoCodec: video.codec_name,
    sourceAudioCodec: audioStreams[0]?.codec_name ?? null,
  };
}

async function prepareVideo(file: File, buffer: Buffer): Promise<PrepareMediaResult> {
  if (!videoProcessingEnabled()) {
    return {
      ok: false,
      status: 503,
      error: "پردازش امن ویدیو روی سرور فعال نیست.",
    };
  }

  const dir = await mkdtemp(path.join(tmpdir(), "rawag-media-"));
  const inputPath = path.join(dir, `source${path.extname(file.name) || ".bin"}`);
  const outputPath = path.join(dir, "sanitized.mp4");
  try {
    await writeFile(inputPath, buffer, { flag: "wx" });
    const sourceProbe = await probeVideo(inputPath);
    const sourceMetadata = await validateVideoProbe(sourceProbe);
    const ffmpeg = process.env.FFMPEG_PATH?.trim() || "ffmpeg";
    await runCommand(ffmpeg, [
      "-nostdin",
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-i",
      inputPath,
      "-map",
      "0:v:0",
      "-map",
      "0:a:0?",
      "-t",
      String(MAX_VIDEO_DURATION_SECONDS),
      "-vf",
      "scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "24",
      "-pix_fmt",
      "yuv420p",
      "-maxrate",
      "4M",
      "-bufsize",
      "8M",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-ac",
      "2",
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      "-sn",
      "-dn",
      "-movflags",
      "+faststart",
      outputPath,
    ]);

    const outputStat = await stat(outputPath);
    if (outputStat.size <= 0 || outputStat.size > VIDEO_UPLOAD_MAX_BYTES) {
      throw new Error("حجم خروجی پردازش‌شده ویدیو مجاز نیست.");
    }
    const outputProbe = await probeVideo(outputPath);
    const outputMetadata = await validateVideoProbe(outputProbe);
    if (outputMetadata.sourceVideoCodec !== "h264") {
      throw new Error("خروجی ویدیو با Codec مورد انتظار تولید نشد.");
    }
    const output = await readFile(outputPath);
    return {
      ok: true,
      data: {
        file: fileFromBuffer(
          output,
          `${safeBaseName(file.name)}.mp4`,
          "video/mp4",
        ),
        buffer: output,
        kind: "video",
        sourceOriginalName: file.name || "upload",
        sourceMimeType: file.type,
        sourceSize: file.size,
        scanStatus: "ffprobe_validated_ffmpeg_transcoded",
        metadata: {
          durationSeconds: outputMetadata.duration,
          width: outputMetadata.width,
          height: outputMetadata.height,
          fps: outputMetadata.fps,
          format: "mp4",
          videoCodec: "h264",
          audioCodec: outputMetadata.sourceAudioCodec,
          sourceWidth: sourceMetadata.width,
          sourceHeight: sourceMetadata.height,
          sourceVideoCodec: sourceMetadata.sourceVideoCodec,
          sourceAudioCodec: sourceMetadata.sourceAudioCodec,
        },
      },
    };
  } catch (error) {
    console.warn(
      "Media video validation/transcode rejected:",
      error instanceof Error ? error.message : error,
    );
    const message = error instanceof Error ? error.message : "پردازش ویدیو ناموفق بود.";
    const unavailable = /ENOENT|not found|spawn/i.test(message);
    return {
      ok: false,
      status: unavailable ? 503 : 400,
      error: unavailable
        ? "FFprobe/FFmpeg روی محیط اجرا در دسترس نیست؛ ویدیو از قرنطینه خارج نشد."
        : `ویدیو سالم یا مطابق سیاست پردازش نیست: ${message}`,
    };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function prepareMediaUpload(
  file: File,
  options: { production?: boolean } = {},
): Promise<PrepareMediaResult> {
  const policyError = mediaUploadPolicyError({
    mimeType: file.type,
    bytes: file.size,
    production: options.production ?? process.env.NODE_ENV === "production",
  });
  if (policyError) return { ok: false, status: 400, error: policyError };

  const policy = policyForMime(file.type);
  if (!policy) return { ok: false, status: 400, error: "فرمت فایل مجاز نیست." };

  let buffer: Buffer;
  try {
    buffer = Buffer.from(await file.arrayBuffer());
  } catch {
    return { ok: false, status: 400, error: "خواندن فایل ناموفق بود." };
  }
  if (buffer.length !== file.size || buffer.length <= 0) {
    return { ok: false, status: 400, error: "اندازه واقعی فایل با مقدار اعلام‌شده سازگار نیست." };
  }

  return policy.kind === "image"
    ? prepareImage(file, buffer)
    : prepareVideo(file, buffer);
}
