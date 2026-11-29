import type { SecureUploadSession } from "@/lib/media/upload-session";

export type UploadBlobDescriptor = {
  pathname: string;
  url: string;
  contentType: string;
  size: number;
};

export async function authorizeUploadToken<TToken>(input: {
  createSession: () => Promise<
    | { ok: true; session: SecureUploadSession; reused: boolean }
    | { ok: false; status: number; message: string; code?: string }
  >;
  issueToken: (session: SecureUploadSession) => Promise<TToken>;
  markUploading?: (id: string) => Promise<unknown>;
}) {
  // This ordering is a security invariant: quota/session persistence succeeds
  // before any credential capable of writing to Blob is issued.
  const created = await input.createSession();
  if (!created.ok) return created;
  const token = await input.issueToken(created.session);
  await input.markUploading?.(created.session.id);
  return {
    ok: true as const,
    session: created.session,
    reused: created.reused,
    token,
  };
}

export async function handleVerifiedUploadCallback(input: {
  sessionId: string;
  blob: Omit<UploadBlobDescriptor, "size"> & { size?: number };
  markUploaded: (args: {
    id: string;
    pathname: string;
    url: string;
    contentType: string;
  }) => Promise<boolean>;
  deleteIncoming: (pathname: string) => Promise<unknown>;
}) {
  const marked = await input.markUploaded({
    id: input.sessionId,
    pathname: input.blob.pathname,
    url: input.blob.url,
    contentType: input.blob.contentType,
  });
  if (!marked) await input.deleteIncoming(input.blob.pathname);
  return marked;
}

export async function queueVerifiedUpload<TJob>(input: {
  session: SecureUploadSession;
  inspectIncoming: (pathname: string) => Promise<UploadBlobDescriptor | null>;
  enqueue: (session: SecureUploadSession) => Promise<TJob | null>;
  deleteIncoming: (pathname: string) => Promise<unknown>;
  reject: (message: string) => Promise<unknown>;
}) {
  if (input.session.status === "completed") {
    return {
      ok: true as const,
      completed: true as const,
      result: input.session.result,
    };
  }
  if (["queued", "processing"].includes(input.session.status)) {
    return { ok: true as const, completed: false as const, queued: true as const };
  }
  const blob = await input.inspectIncoming(input.session.pathname);
  if (!blob) {
    return {
      ok: false as const,
      status: 409,
      message: "فایل هنوز در فضای قرنطینه قابل مشاهده نیست.",
    };
  }
  const actualType = blob?.contentType.split(";", 1)[0]?.trim().toLowerCase();
  if (
    blob.pathname !== input.session.pathname ||
    blob.size !== input.session.expectedBytes ||
    actualType !== input.session.mimeType
  ) {
    await input.deleteIncoming(input.session.pathname);
    await input.reject("اندازه، مسیر یا نوع واقعی فایل با رزرو اولیه سازگار نیست.");
    return {
      ok: false as const,
      status: 400,
      message: "فایل قرنطینه با رزرو اولیه سازگار نیست و حذف شد.",
    };
  }
  const job = await input.enqueue(input.session);
  if (!job) {
    return {
      ok: false as const,
      status: 409,
      message: "ثبت Job پردازش کامل نشد؛ دوباره تلاش کن.",
    };
  }
  return {
    ok: true as const,
    completed: false as const,
    queued: true as const,
    job,
  };
}

export async function processQueuedUpload<TProcessed, TSaved>(input: {
  session: SecureUploadSession;
  readAndProcess: (session: SecureUploadSession) => Promise<TProcessed>;
  saveFinalMedia: (
    processed: TProcessed,
    session: SecureUploadSession,
  ) => Promise<TSaved>;
  complete: (saved: TSaved, session: SecureUploadSession) => Promise<boolean>;
  deleteIncoming: (pathname: string) => Promise<unknown>;
}) {
  const processed = await input.readAndProcess(input.session);
  const saved = await input.saveFinalMedia(processed, input.session);
  const completed = await input.complete(saved, input.session);
  if (!completed) throw new Error("upload_session_completion_failed");
  // Incoming is deleted only after the final asset and quota commit are durable.
  await input.deleteIncoming(input.session.pathname);
  return saved;
}
