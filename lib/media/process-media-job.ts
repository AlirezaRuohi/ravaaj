import crypto from "crypto";
import { createReadStream, createWriteStream } from "fs";
import { mkdtemp, rm, stat } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { spawn } from "child_process";
import { del, get } from "@vercel/blob";
import type { MediaProcessingJob } from "@prisma/client";
import {
  saveProcessedMediaPath,
  type ProcessedMediaPath,
} from "@/lib/admin/media-management";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import {
  deleteSupabaseStorageObject,
  getSupabaseStorageObject,
  mediaStorageProvider,
} from "@/lib/media/supabase-storage";
import {
  completeMediaProcessingJob,
} from "@/lib/media/processing-queue";
import {
  completeUploadSession,
  getUploadSession,
  rejectUploadSession,
} from "@/lib/media/upload-session";

const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_EDGE = 2_560;
const MAX_VIDEO_SECONDS = 120;
const MAX_VIDEO_WIDTH = 3_840;
const MAX_VIDEO_HEIGHT = 2_160;
const MAX_VIDEO_FPS = 60;

export class MediaJobError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly sessionHandled = false,
  ) {
    super(message);
    this.name = "MediaJobError";
  }
}

function boundedEnv(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.floor(value)))
    : fallback;
}

async function runCommand(command: string, args: string[]) {
  const timeoutMs =
    boundedEnv("MEDIA_PROCESSING_TIMEOUT_SECONDS", 300, 30, 600) * 1000;
  return new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(command, args, {
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      reject(new MediaJobError(`${path.basename(command)} timeout`, true));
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
      clearTimeout(timer);
      reject(
        new MediaJobError(
          error instanceof Error ? error.message : String(error),
          true,
        ),
      );
    });
    child.once("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new MediaJobError(stderr.trim() || `${command}:${code}`, false));
    });
  });
}

async function sha256(filePath: string) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}

function declaredImageFormat(mimeType: string) {
  if (mimeType === "image/jpeg") return "jpeg";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "";
}

async function processImage(input: {
  sourcePath: string;
  outputPath: string;
  originalName: string;
  sourceMimeType: string;
  sourceSize: number;
}): Promise<ProcessedMediaPath> {
  try {
    const sharp = (await import("sharp")).default;
    const source = await sharp(input.sourcePath, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
      animated: true,
      sequentialRead: true,
    }).metadata();
    if (
      source.format !== declaredImageFormat(input.sourceMimeType) ||
      !source.width ||
      !source.height
    ) {
      throw new MediaJobError("فرمت واقعی تصویر با MIME اعلام‌شده یکسان نیست.", false);
    }
    if ((source.pages ?? 1) !== 1) {
      throw new MediaJobError("تصویر متحرک یا چندصفحه‌ای مجاز نیست.", false);
    }
    if (source.width * source.height > MAX_IMAGE_PIXELS) {
      throw new MediaJobError("تعداد پیکسل‌های تصویر بیش از حد مجاز است.", false);
    }
    const info = await sharp(input.sourcePath, {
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
      .toFile(input.outputPath);
    const verified = await sharp(input.outputPath, {
      failOn: "error",
      animated: false,
    }).metadata();
    if (verified.format !== "webp" || !verified.width || !verified.height) {
      throw new MediaJobError("خروجی بازتولیدشده تصویر معتبر نیست.", false);
    }
    return {
      filePath: input.outputPath,
      size: info.size,
      sha256: await sha256(input.outputPath),
      kind: "image",
      mimeType: "image/webp",
      outputName: `${path.basename(input.originalName, path.extname(input.originalName)) || "upload"}.webp`,
      sourceOriginalName: input.originalName,
      sourceMimeType: input.sourceMimeType,
      sourceSize: input.sourceSize,
      scanStatus: "decoded_reencoded_sharp_worker",
      metadata: {
        width: verified.width,
        height: verified.height,
        format: "webp",
        sourceWidth: source.width,
        sourceHeight: source.height,
      },
    };
  } catch (error) {
    if (error instanceof MediaJobError) throw error;
    throw new MediaJobError(
      error instanceof Error ? error.message : "decode_image_failed",
      false,
    );
  }
}

function frameRate(value: unknown) {
  if (typeof value !== "string" || !value.includes("/")) return 0;
  const [numerator, denominator] = value.split("/").map(Number);
  return Number.isFinite(numerator) &&
    Number.isFinite(denominator) &&
    denominator > 0
    ? numerator / denominator
    : 0;
}

async function probeVideo(filePath: string) {
  const command = process.env.FFPROBE_PATH?.trim() || "ffprobe";
  const result = await runCommand(command, [
    "-v",
    "error",
    "-show_entries",
    "format=duration,format_name:stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate,duration",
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

function validateProbe(probe: Awaited<ReturnType<typeof probeVideo>>) {
  const streams = probe.streams ?? [];
  const videos = streams.filter((stream) => stream.codec_type === "video");
  const audios = streams.filter((stream) => stream.codec_type === "audio");
  if (
    videos.length !== 1 ||
    audios.length > 1 ||
    streams.some(
      (stream) => !["video", "audio"].includes(stream.codec_type ?? ""),
    )
  ) {
    throw new MediaJobError("ساختار Streamهای ویدیو مجاز نیست.", false);
  }
  const video = videos[0];
  const duration = Number(probe.format?.duration || video?.duration || 0);
  const width = Number(video?.width || 0);
  const height = Number(video?.height || 0);
  const fps = Math.max(
    frameRate(video?.avg_frame_rate),
    frameRate(video?.r_frame_rate),
  );
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_VIDEO_SECONDS) {
    throw new MediaJobError(`مدت ویدیو باید حداکثر ${MAX_VIDEO_SECONDS} ثانیه باشد.`, false);
  }
  if (
    width <= 0 ||
    height <= 0 ||
    width > MAX_VIDEO_WIDTH ||
    height > MAX_VIDEO_HEIGHT
  ) {
    throw new MediaJobError("رزولوشن ویدیو خارج از محدوده مجاز است.", false);
  }
  if (!Number.isFinite(fps) || fps <= 0 || fps > MAX_VIDEO_FPS) {
    throw new MediaJobError("نرخ فریم ویدیو خارج از محدوده مجاز است.", false);
  }
  return {
    duration,
    width,
    height,
    fps: Math.round(fps * 100) / 100,
    videoCodec: video?.codec_name ?? "",
    audioCodec: audios[0]?.codec_name ?? null,
  };
}

async function processVideo(input: {
  sourcePath: string;
  outputPath: string;
  posterPath: string;
  thumbnailPath: string;
  originalName: string;
  sourceMimeType: string;
  sourceSize: number;
}): Promise<ProcessedMediaPath> {
  const source = validateProbe(await probeVideo(input.sourcePath));
  const ffmpeg = process.env.FFMPEG_PATH?.trim() || "ffmpeg";
  await runCommand(ffmpeg, [
    "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
    "-i", input.sourcePath,
    "-map", "0:v:0", "-map", "0:a:0?",
    "-t", String(MAX_VIDEO_SECONDS),
    "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2",
    "-c:v", "libx264", "-preset", "medium", "-crf", "24",
    "-pix_fmt", "yuv420p", "-maxrate", "4M", "-bufsize", "8M",
    "-c:a", "aac", "-b:a", "128k", "-ac", "2",
    "-map_metadata", "-1", "-map_chapters", "-1", "-sn", "-dn",
    "-movflags", "+faststart",
    input.outputPath,
  ]);
  const output = validateProbe(await probeVideo(input.outputPath));
  if (output.videoCodec !== "h264") {
    throw new MediaJobError("Codec خروجی Worker معتبر نیست.", false);
  }
  await runCommand(ffmpeg, [
    "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
    "-ss", String(Math.min(1, output.duration / 3)),
    "-i", input.outputPath,
    "-frames:v", "1", "-q:v", "3", "-map_metadata", "-1",
    input.posterPath,
  ]);
  const sharp = (await import("sharp")).default;
  await sharp(input.posterPath, { failOn: "error" })
    .resize({ width: 640, withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(input.thumbnailPath);
  const outputStat = await stat(input.outputPath);
  const [posterStat, thumbnailStat] = await Promise.all([
    stat(input.posterPath),
    stat(input.thumbnailPath),
  ]);
  if (outputStat.size <= 0 || outputStat.size > 80 * 1024 * 1024) {
    throw new MediaJobError("حجم خروجی ویدیو خارج از محدوده مجاز است.", false);
  }
  return {
    filePath: input.outputPath,
    size: outputStat.size,
    sha256: await sha256(input.outputPath),
    kind: "video",
    mimeType: "video/mp4",
    outputName: `${path.basename(input.originalName, path.extname(input.originalName)) || "upload"}.mp4`,
    sourceOriginalName: input.originalName,
    sourceMimeType: input.sourceMimeType,
    sourceSize: input.sourceSize,
    scanStatus: "ffprobe_validated_ffmpeg_transcoded_worker",
    metadata: {
      durationSeconds: output.duration,
      width: output.width,
      height: output.height,
      fps: output.fps,
      format: "mp4",
      videoCodec: output.videoCodec,
      audioCodec: output.audioCodec,
      sourceWidth: source.width,
      sourceHeight: source.height,
      sourceVideoCodec: source.videoCodec,
      sourceAudioCodec: source.audioCodec,
    },
    poster: {
      filePath: input.posterPath,
      mimeType: "image/jpeg",
      extension: "jpg",
      size: posterStat.size,
    },
    thumbnail: {
      filePath: input.thumbnailPath,
      mimeType: "image/webp",
      extension: "webp",
      size: thumbnailStat.size,
    },
  };
}

export async function runMediaProcessingJob(input: {
  job: MediaProcessingJob;
  workerId: string;
}) {
  const session = await getUploadSession(input.job.sessionId);
  if (!session || session.userId !== input.job.userId) {
    throw new MediaJobError("upload_session_not_found", false);
  }
  if (session.status === "completed" && session.result) {
    await completeMediaProcessingJob({
      job: input.job,
      workerId: input.workerId,
      result: session.result,
    });
    return session.result;
  }
  const storageProvider = mediaStorageProvider();
  const privateBlobOptions =
    storageProvider === "supabase-storage" ? null : requirePrivateBlobCommandOptions();
  const dir = await mkdtemp(path.join(tmpdir(), "rawag-media-worker-"));
  const sourcePath = path.join(dir, "incoming.bin");
  const outputPath = path.join(
    dir,
    session.metadata.kind === "video" ? "sanitized.mp4" : "sanitized.webp",
  );
  const posterPath = path.join(dir, "poster.jpg");
  const thumbnailPath = path.join(dir, "thumbnail.webp");
  try {
    const blob =
      storageProvider === "supabase-storage"
        ? await getSupabaseStorageObject("private", session.pathname)
        : await get(session.pathname, {
            access: "private",
            ...(privateBlobOptions ?? {}),
            useCache: false,
            abortSignal: AbortSignal.timeout(60_000),
          });
    const stream =
      storageProvider === "supabase-storage"
        ? (blob as Response | null)?.body
        : (blob as Awaited<ReturnType<typeof get>> | null)?.stream;
    const legacyStatus =
      storageProvider === "supabase-storage"
        ? 200
        : (blob as { statusCode?: number } | null)?.statusCode;
    if (!blob || !stream || legacyStatus !== 200) {
      throw new MediaJobError("incoming_storage_object_not_found", true);
    }
    await pipeline(
      Readable.fromWeb(stream as never),
      createWriteStream(sourcePath, { flags: "wx" }),
    );
    const sourceStat = await stat(sourcePath);
    if (sourceStat.size !== session.expectedBytes) {
      throw new MediaJobError("incoming_blob_size_mismatch", false);
    }
    const processed =
      session.metadata.kind === "video"
        ? await processVideo({
            sourcePath,
            outputPath,
            posterPath,
            thumbnailPath,
            originalName: session.originalName,
            sourceMimeType: session.mimeType,
            sourceSize: sourceStat.size,
          })
        : await processImage({
            sourcePath,
            outputPath,
            originalName: session.originalName,
            sourceMimeType: session.mimeType,
            sourceSize: sourceStat.size,
          });
    const saved = await saveProcessedMediaPath(processed, session.metadata, {
      userId: session.userId,
      uploadedByType: "user",
      uploadSessionId: session.id,
    });
    if (!saved.ok) {
      throw new MediaJobError(saved.error, saved.status >= 500);
    }
    const response = {
      ok: true,
      message: saved.message ?? "فایل پردازش و ذخیره شد.",
      url: saved.data.url,
      name: saved.data.originalName ?? saved.data.title,
      size: saved.data.size,
      kind: saved.data.assetType ?? saved.data.kind,
      media: saved.data,
    };
    const completed = await completeUploadSession({
      id: session.id,
      actualBytes: sourceStat.size,
      result: response,
    });
    if (!completed) throw new MediaJobError("quota_or_session_commit_failed", true);
    await (storageProvider === "supabase-storage"
      ? deleteSupabaseStorageObject("private", session.pathname)
      : privateBlobOptions
        ? del(session.pathname, { ...privateBlobOptions })
        : Promise.resolve(false)
    ).catch((error) => {
      console.warn("Incoming Storage deletion deferred to sweep", error);
    });
    const queueCompleted = await completeMediaProcessingJob({
      job: input.job,
      workerId: input.workerId,
      result: response,
    });
    if (!queueCompleted.count) {
      throw new MediaJobError("processing_job_lock_lost_after_completion", true);
    }
    return response;
  } catch (error) {
    const mediaError =
      error instanceof MediaJobError
        ? error
        : new MediaJobError(
            error instanceof Error ? error.message : String(error),
            true,
          );
    if (!mediaError.retryable) {
      let deleted = false;
      try {
        if (storageProvider === "supabase-storage") {
          await deleteSupabaseStorageObject("private", session.pathname);
        } else {
          if (!privateBlobOptions) throw new Error("Private Blob credentials are missing.");
          await del(session.pathname, { ...privateBlobOptions });
        }
        deleted = true;
      } catch (deleteError) {
        const message =
          deleteError instanceof Error ? deleteError.message : String(deleteError);
        deleted = /404|not found/i.test(message);
      }
      if (deleted) {
        await rejectUploadSession({
          id: session.id,
          code: "unsafe_or_unsupported_media",
          message: "فایل با سیاست پردازش امن سازگار نبود.",
        });
        throw new MediaJobError(mediaError.message, false, true);
      }
      throw new MediaJobError(
        `${mediaError.message}; incoming_delete_failed`,
        true,
      );
    }
    throw mediaError;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
