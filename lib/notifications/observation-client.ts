"use client";

export function recordNotificationActionClick(notificationId: string) {
  // Do not intercept navigation, including new-tab clicks. No URL or message
  // content is recorded; the authenticated endpoint checks the stored target.
  void fetch("/api/me/notifications", {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "action-clicked", notificationId }),
  }).catch(() => {});
}
