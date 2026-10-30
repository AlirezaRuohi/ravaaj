import { NextResponse } from "next/server";
import { Prisma, PublicProfileVisibility } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { ensurePersonalWorkspaceForUser } from "@/lib/workspaces/service";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { isPublicProfileUsernameReady } from "@/lib/auth/username-policy";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { publicCreatorProfileIssues, isPublicCreatorProfileReadable, isPublicCreatorProfileComplete } from "@/lib/public-profiles/publication-policy";
import {
  PUBLIC_PROFILE_LIMITS,
  PUBLIC_SOCIAL_LINK_KINDS,
  cleanPublicMultilineText,
  cleanPublicText,
  normalizePublicAvatarRef,
  normalizePublicHttpUrl,
  normalizePublicSocialLinks,
  normalizePublicPortfolioLinks,
  normalizePublicSocialUrl,
  parseStrictPublicPortfolioLinks,
  type PublicSocialLink,
} from "@/lib/public-profiles/validation";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;
const VISIBILITIES = new Set<string>(Object.values(PublicProfileVisibility));
const SOCIAL_KINDS = new Set<string>(PUBLIC_SOCIAL_LINK_KINDS);

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(data, { ...init, headers });
}

function emptyProfile() {
  return {
    displayName: "",
    avatarRef: null as string | null,
    headline: "",
    bio: "",
    publicCity: "",
    websiteUrl: "",
    portfolioUrl: "",
    portfolioLinks: [] as ReturnType<typeof normalizePublicPortfolioLinks>,
    socialLinks: [] as PublicSocialLink[],
    followAccountIdentity: false,
    visibility: PublicProfileVisibility.private,
  };
}

function publicProfilePayload(profile: {
  displayName: string | null;
  avatarRef: string | null;
  headline: string | null;
  bio: string | null;
  publicCity: string | null;
  websiteUrl: string | null;
  portfolioUrl: string | null;
  portfolioLinks: Prisma.JsonValue | null;
  socialLinks: Prisma.JsonValue | null;
  followAccountIdentity: boolean;
  visibility: PublicProfileVisibility;
} | null) {
  if (!profile) return emptyProfile();
  return {
    displayName: profile.displayName ?? "",
    avatarRef: normalizePublicAvatarRef(profile.avatarRef),
    headline: profile.headline ?? "",
    bio: profile.bio ?? "",
    publicCity: profile.publicCity ?? "",
    websiteUrl: normalizePublicHttpUrl(profile.websiteUrl) ?? "",
    portfolioUrl: normalizePublicHttpUrl(profile.portfolioUrl) ?? "",
    portfolioLinks: normalizePublicPortfolioLinks(profile.portfolioLinks, profile.portfolioUrl),
    socialLinks: normalizePublicSocialLinks(profile.socialLinks),
    followAccountIdentity: profile.followAccountIdentity,
    visibility: profile.visibility,
  };
}

async function ownerSnapshot(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      name: true,
      avatar: true,
      bio: true,
      city: true,
      publicProfile: {
        select: {
          displayName: true,
          avatarRef: true,
          headline: true,
          bio: true,
          publicCity: true,
          websiteUrl: true,
          portfolioUrl: true,
          portfolioLinks: true,
          socialLinks: true,
          followAccountIdentity: true,
          visibility: true,
        },
      },
    },
  });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, loggedIn: false }, { status: 401 });

  const user = await ownerSnapshot(userId);
  if (!user) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });

  const profile = publicProfilePayload(user.publicProfile);
  const personalWorkspace = await ensurePersonalWorkspaceForUser(userId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: personalWorkspace.id },
    select: { websiteUrl: true, publicProfile: { select: { socialLinks: true } } },
  });
  if (!profile.websiteUrl) profile.websiteUrl = normalizePublicHttpUrl(workspace?.websiteUrl) ?? "";
  const workspaceLinkedin = normalizePublicSocialLinks(workspace?.publicProfile?.socialLinks).find((item) => item.kind === "linkedin");
  if (workspaceLinkedin && !profile.socialLinks.some((item) => item.kind === "linkedin") && profile.socialLinks.length < PUBLIC_PROFILE_LIMITS.socialLinks) {
    profile.socialLinks = [...profile.socialLinks, workspaceLinkedin];
  }
  return privateJson({
    ok: true,
    loggedIn: true,
    userId: user.id,
    username: user.username,
    publicUrl: user.username && isPublicCreatorProfileReadable({ ...profile, accountName: user.name }) ? `/people/${encodeURIComponent(user.username)}` : null,
    profile,
    // These are owner-only suggestions. They never become public unless the
    // user explicitly copies them into the form and saves the public profile,
    // or explicitly enables followAccountIdentity for account name/avatar.
    accountSuggestions: {
      displayName: cleanPublicText(user.name, PUBLIC_PROFILE_LIMITS.displayName) ?? "",
      avatarRef: normalizePublicAvatarRef(user.avatar),
      bio: cleanPublicMultilineText(user.bio, PUBLIC_PROFILE_LIMITS.bio) ?? "",
      publicCity: cleanPublicText(user.city, PUBLIC_PROFILE_LIMITS.location) ?? "",
    },
  });
}

function parseStrictSocialLinks(value: unknown): { ok: true; links: PublicSocialLink[] } | { ok: false; message: string; kind?: string } {
  if (value == null) return { ok: true, links: [] };
  if (!Array.isArray(value)) return { ok: false, message: "ساختار شبکه‌های اجتماعی معتبر نیست." };
  if (value.length > PUBLIC_PROFILE_LIMITS.socialLinks) return { ok: false, message: `حداکثر ${PUBLIC_PROFILE_LIMITS.socialLinks} لینک اجتماعی مجاز است.` };

  const usedKinds = new Set<string>();
  const links: PublicSocialLink[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, message: "یکی از لینک‌های اجتماعی معتبر نیست." };
    const item = raw as { kind?: unknown; url?: unknown };
    const kind = typeof item.kind === "string" ? item.kind.trim().toLowerCase() : "";
    if (!SOCIAL_KINDS.has(kind) || usedKinds.has(kind)) return { ok: false, message: "نوع شبکه اجتماعی نامعتبر یا تکراری است." };
    if (typeof item.url !== "string" || !item.url.trim()) return { ok: false, message: "آدرس شبکه اجتماعی را کامل وارد کن.", kind };
    if (item.url.trim().length > PUBLIC_PROFILE_LIMITS.externalUrl) return { ok: false, message: "یکی از آدرس‌های شبکه اجتماعی بیش از حد طولانی است.", kind };
    const url = normalizePublicSocialUrl(kind as PublicSocialLink["kind"], item.url);
    if (!url) return { ok: false, message: "آدرس شبکه اجتماعی باید به دامنه همان شبکه اشاره کند.", kind };
    usedKinds.add(kind);
    links.push({ kind: kind as PublicSocialLink["kind"], url });
  }
  return { ok: true, links };
}

function strictOptionalUrl(value: unknown, label: string) {
  if (value == null) return { ok: true as const, value: null as string | null };
  if (typeof value !== "string") return { ok: false as const, message: `${label} معتبر نیست.` };
  const raw = value.trim();
  if (!raw) return { ok: true as const, value: null as string | null };
  if (raw.length > PUBLIC_PROFILE_LIMITS.externalUrl) return { ok: false as const, message: `${label} بیش از حد طولانی است.` };
  const normalized = normalizePublicHttpUrl(raw);
  return normalized ? { ok: true as const, value: normalized } : { ok: false as const, message: `${label} باید یک آدرس عمومی معتبر با http یا https باشد.` };
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return privateJson({ ok: false, message: "درخواست نامعتبر است." }, { status: 403 });

  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "برای ویرایش پروفایل ابتدا وارد حساب شو." }, { status: 401 });

  const limited = await authenticatedWriteRateLimit("public-profile", userId, { limit: 20, windowSeconds: 10 * 60 });
  if (limited) return limited;

  const rawBody = await request.text().catch(() => "");
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return privateJson({ ok: false, message: "حجم اطلاعات پروفایل بیش از حد مجاز است." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch {
    return privateJson({ ok: false, message: "اطلاعات ارسالی معتبر نیست." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { username: true, name: true, publicProfile: { select: { visibility: true, portfolioLinks: true, portfolioUrl: true } } } });
  if (!user) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });

  const rawVisibility = typeof body.visibility === "string" ? body.visibility.trim() : "";
  if (!VISIBILITIES.has(rawVisibility)) return privateJson({ ok: false, message: "وضعیت انتشار پروفایل معتبر نیست." }, { status: 400 });
  const visibility = rawVisibility as PublicProfileVisibility;

  const publicTextRules: Array<[string, string, number, boolean?]> = [
    ["displayName", "نام نمایشی", PUBLIC_PROFILE_LIMITS.displayName],
    ["headline", "عنوان کوتاه", PUBLIC_PROFILE_LIMITS.headline],
    ["bio", "معرفی عمومی", PUBLIC_PROFILE_LIMITS.bio, true],
    ["publicCity", "شهر عمومی", PUBLIC_PROFILE_LIMITS.location],
  ];
  for (const [field, label, max, multiline] of publicTextRules) {
    const value = body[field];
    if (value === undefined || value === null || value === "") continue;
    if (!isValidTextInput(value, { max, multiline: multiline === true })) {
      return privateJson({
        ok: false,
        message: `${label} بیش از حد مجاز یا دارای نویسه نامعتبر است.`,
        fieldErrors: { [field]: `${label} را در محدوده مجاز وارد کن.` },
      }, { status: 400 });
    }
  }

  const displayName = cleanPublicText(body.displayName, PUBLIC_PROFILE_LIMITS.displayName);
  if (typeof body.followAccountIdentity !== "boolean") {
    return privateJson({ ok: false, message: "سیاست همگام‌سازی هویت عمومی معتبر نیست." }, { status: 400 });
  }
  const followAccountIdentity = body.followAccountIdentity;
  const headline = cleanPublicText(body.headline, PUBLIC_PROFILE_LIMITS.headline);
  const bio = cleanPublicMultilineText(body.bio, PUBLIC_PROFILE_LIMITS.bio);
  const publicCity = cleanPublicText(body.publicCity, PUBLIC_PROFILE_LIMITS.location);

  const website = strictOptionalUrl(body.websiteUrl, "وب‌سایت");
  if (!website.ok) return privateJson({ ok: false, message: website.message }, { status: 400 });
  const hasNewPortfolioContract = Object.prototype.hasOwnProperty.call(body, "portfolioLinks");
  const legacyPortfolio = strictOptionalUrl(body.portfolioUrl, "لینک نمونه‌کار");
  if (!legacyPortfolio.ok && !hasNewPortfolioContract) return privateJson({ ok: false, message: legacyPortfolio.message }, { status: 400 });
  let portfolioLinks = normalizePublicPortfolioLinks(user.publicProfile?.portfolioLinks, user.publicProfile?.portfolioUrl);
  if (hasNewPortfolioContract) {
    const parsed = parseStrictPublicPortfolioLinks(body.portfolioLinks);
    if (!parsed.ok) return privateJson({
      ok: false,
      code: "INVALID_PORTFOLIO",
      message: parsed.message,
      fieldErrors: parsed.index === undefined ? {} : { [`portfolioLinks.${parsed.index}.${parsed.field === "title" ? "title" : "url"}`]: parsed.message },
    }, { status: 400 });
    portfolioLinks = parsed.links;
  } else if (Object.prototype.hasOwnProperty.call(body, "portfolioUrl")) {
    if (legacyPortfolio.ok && legacyPortfolio.value) {
      portfolioLinks = portfolioLinks.length
        ? [{ ...portfolioLinks[0], url: legacyPortfolio.value }, ...portfolioLinks.slice(1)]
        : [{ id: "legacy", title: "", url: legacyPortfolio.value }];
    } else {
      portfolioLinks = portfolioLinks.slice(1);
    }
  }

  let avatarRef: string | null = null;
  if (body.avatarRef != null && body.avatarRef !== "") {
    avatarRef = normalizePublicAvatarRef(body.avatarRef);
    if (!avatarRef) return privateJson({ ok: false, message: "آواتار عمومی انتخاب‌شده معتبر نیست." }, { status: 400 });
  }

  const socials = parseStrictSocialLinks(body.socialLinks);
  if (!socials.ok) return privateJson({ ok: false, code: "INVALID_SOCIAL_URL", message: socials.message, fieldErrors: socials.kind ? { [`socialLinks.${socials.kind}`]: socials.message } : {} }, { status: 400 });

  if (visibility !== PublicProfileVisibility.private) {
    if (!isPublicProfileUsernameReady(user.username)) {
      return privateJson({ ok: false, code: "USERNAME_REQUIRED", message: "برای انتشار پروفایل عمومی ابتدا یک نام کاربری معتبر برای حسابت ثبت کن." }, { status: 409 });
    }
    const fieldErrors = publicCreatorProfileIssues({ visibility, followAccountIdentity, displayName, accountName: user.name, bio });
    if (Object.keys(fieldErrors).length) {
      return privateJson({ ok: false, code: "PUBLIC_PROFILE_INCOMPLETE", message: "برای انتشار، اطلاعات ضروری را تکمیل کن.", fieldErrors }, { status: 422 });
    }
  }

  const { saved, creatorSlug } = await prisma.$transaction(async (tx) => {
    const saved = await tx.userPublicProfile.upsert({
    where: { userId },
    create: {
      userId,
      displayName,
      avatarRef,
      headline,
      bio,
      publicCity,
      websiteUrl: website.value,
      portfolioUrl: portfolioLinks[0]?.url ?? null,
      portfolioLinks: portfolioLinks as unknown as Prisma.InputJsonValue,
      socialLinks: socials.links as unknown as Prisma.InputJsonValue,
      followAccountIdentity,
      visibility,
    },
    update: {
      displayName,
      avatarRef,
      headline,
      bio,
      publicCity,
      websiteUrl: website.value,
      portfolioUrl: portfolioLinks[0]?.url ?? null,
      portfolioLinks: portfolioLinks as unknown as Prisma.InputJsonValue,
      socialLinks: socials.links as unknown as Prisma.InputJsonValue,
      followAccountIdentity,
      visibility,
    },
    select: {
      displayName: true,
      avatarRef: true,
      headline: true,
      bio: true,
      publicCity: true,
      websiteUrl: true,
      portfolioUrl: true,
      portfolioLinks: true,
      socialLinks: true,
      followAccountIdentity: true,
      visibility: true,
    },
    });

    const workspace = await ensurePersonalWorkspaceForUser(userId, tx);
    const current = await tx.workspace.findUnique({
      where: { id: workspace.id },
      select: { publicProfile: { select: { socialLinks: true } } },
    });
    if (!current) throw new Error("Personal creator workspace not found");
    await tx.workspace.update({
      where: { id: workspace.id },
      data: { websiteUrl: website.value },
    });

    const otherSocialLinks = normalizePublicSocialLinks(current.publicProfile?.socialLinks).filter((item) => item.kind !== "linkedin");
    const linkedin = socials.links.find((item) => item.kind === "linkedin");
    const nextSocialLinks = linkedin ? [...otherSocialLinks, linkedin] : otherSocialLinks;
    if (current.publicProfile || nextSocialLinks.length > 0) {
      await tx.workspacePublicProfile.upsert({
        where: { workspaceId: workspace.id },
        create: {
          workspaceId: workspace.id,
          socialLinks: nextSocialLinks as Prisma.InputJsonValue,
          visibility: PublicProfileVisibility.unlisted,
        },
        update: { socialLinks: nextSocialLinks as Prisma.InputJsonValue },
      });
    }
    return { saved, creatorSlug: workspace.slug };
  });

  if (user.username) revalidatePath(`/people/${encodeURIComponent(user.username)}`);
  revalidatePath(`/creators/${encodeURIComponent(creatorSlug)}`);

  return privateJson({
    ok: true,
    profile: publicProfilePayload(saved),
    publicUrl: user.username && isPublicCreatorProfileComplete({ visibility, followAccountIdentity, displayName, accountName: user.name, bio }) ? `/people/${encodeURIComponent(user.username)}` : null,
    message: visibility === PublicProfileVisibility.private ? "پیش‌نویس خصوصی ذخیره شد." : visibility === PublicProfileVisibility.unlisted ? "پروفایل با لینک قابل مشاهده است و برای موتورهای جستجو منتشر نمی‌شود." : "پروفایل عمومی منتشر شد.",
  });
}
