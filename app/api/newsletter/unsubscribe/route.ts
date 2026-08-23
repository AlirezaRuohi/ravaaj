import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { newsletterUnsubscribeTokenMatches } from "@/lib/communications/newsletter";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char] ?? char);
}

async function validRequest(id: string, token: string) {
  const row = await prisma.newsletterSubscriber.findUnique({ where: { id } });
  const valid = Boolean(row && token && newsletterUnsubscribeTokenMatches(id, token, row.unsubscribeTokenHash ?? undefined));
  return { row, valid };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const { row, valid } = await validRequest(id, token);
  if (!row || !valid) {
    return NextResponse.redirect(`${siteUrl}/?newsletter=invalid`);
  }
  return new Response(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>لغو عضویت خبرنامه رواج</title><style>.back-row{display:flex;justify-content:flex-start;direction:rtl}.back-nav{display:inline-flex;align-items:center;justify-content:flex-start;gap:8px;direction:rtl;margin-top:16px;min-height:42px;padding:8px 14px;border-radius:9999px;background:transparent;color:#64748b;text-decoration:none;font-size:13px;font-weight:800;outline:none;transition:background-color .16s ease,color .16s ease}.back-nav:hover{background:#f1f5f9;color:#475569}.back-nav:focus-visible{outline:3px solid rgba(124,58,237,.24);outline-offset:3px}</style></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf9ff;font-family:Tahoma,Arial,sans-serif;color:#172033"><main style="width:min(420px,calc(100% - 32px));box-sizing:border-box;background:white;border:1px solid #ede9fe;border-radius:24px;padding:28px;text-align:center;box-shadow:0 20px 60px rgba(109,40,217,.12)"><h1 style="font-size:22px;margin:0">لغو عضویت خبرنامه</h1><p style="font-size:14px;line-height:2;color:#64748b">برای توقف دریافت ایمیل‌های خبرنامه رواج، دکمه زیر را بزن.</p><form method="post"><input type="hidden" name="id" value="${escapeHtml(id)}"><input type="hidden" name="token" value="${escapeHtml(token)}"><button type="submit" style="border:0;border-radius:14px;background:#6d28d9;color:white;padding:12px 22px;font-weight:700;cursor:pointer">تأیید لغو عضویت</button></form><div class="back-row"><a class="back-nav" href="${siteUrl}"><span aria-hidden="true">&#8594;</span> بازگشت به رواج</a></div></main></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const id = String(form.get("id") ?? "");
  const token = String(form.get("token") ?? "");
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const { row, valid } = await validRequest(id, token);
  if (!row || !valid) return NextResponse.redirect(`${siteUrl}/?newsletter=invalid`, 303);
  await prisma.newsletterSubscriber.update({
    where: { id: row.id },
    data: { status: "unsubscribed", unsubscribedAt: new Date() },
  });
  return NextResponse.redirect(`${siteUrl}/?newsletter=unsubscribed`, 303);
}
