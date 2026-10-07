type RawagEmailAction = {
  href: string;
  label: string;
};

type RawagEmailCode = {
  value: string;
  label?: string;
  validFor?: string;
  note?: string;
};

export type RawagEmailTemplateInput = {
  title: string;
  eyebrow?: string;
  description?: string;
  contentHtml?: string;
  action?: RawagEmailAction;
  footer?: string;
  preheader?: string;
  code?: RawagEmailCode;
};

export function escapeEmailHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function emailTextHtml(value: string) {
  return escapeEmailHtml(value).replaceAll("\n", "<br>");
}

function safeHref(value: string) {
  const trimmed = value.trim();
  if (/^https:\/\//i.test(trimmed)) return escapeEmailHtml(trimmed);
  return "https://rawag.ir";
}

export function renderRawagEmail(input: RawagEmailTemplateInput) {
  const safeTitle = escapeEmailHtml(input.title);
  const safeEyebrow = input.eyebrow ? escapeEmailHtml(input.eyebrow) : "";
  const safeDescription = input.description ? emailTextHtml(input.description) : "";
  const safeFooter = escapeEmailHtml(
    input.footer || "این پیام از طرف رواج ارسال شده است.",
  );
  const safePreheader = escapeEmailHtml(
    input.preheader || input.title,
  );
  const action = input.action
    ? { href: safeHref(input.action.href), label: escapeEmailHtml(input.action.label) }
    : null;
  const code = input.code
    ? {
        value: input.code.value.replace(/\D/g, "").slice(0, 12),
        label: escapeEmailHtml(input.code.label || "کد یک‌بارمصرف"),
        validFor: input.code.validFor ? escapeEmailHtml(input.code.validFor) : "",
        note: input.code.note ? escapeEmailHtml(input.code.note) : "",
      }
    : null;

  return `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${safeTitle}</title>
    <style>
      body, table, td, a, p, h1, h2, span {
        font-family: Tahoma, "Segoe UI", Arial, sans-serif !important;
      }
      @media only screen and (max-width: 600px) {
        .rawag-shell { padding: 16px 8px !important; }
        .rawag-card { border-radius: 18px !important; }
        .rawag-content { padding: 26px 18px 24px !important; }
        .rawag-title { font-size: 23px !important; }
        .rawag-code { font-size: 34px !important; letter-spacing: 7px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#f5f3f8;color:#18151f;direction:rtl;-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">${safePreheader}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin:0;background:#f5f3f8;">
      <tr>
        <td class="rawag-shell" align="center" style="padding:28px 12px;text-align:center;">
          <table class="rawag-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" align="center" style="width:100%;max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e1ed;border-radius:22px;overflow:hidden;box-shadow:0 14px 38px rgba(72,48,96,0.08);">
            <tr>
              <td style="height:4px;background:#6d28d9;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td class="rawag-content" align="center" style="padding:30px 28px 26px;text-align:center;">
                <a href="https://rawag.ir" style="display:inline-block;text-decoration:none;color:#6d28d9;font-size:24px;line-height:1.4;font-weight:900;letter-spacing:-0.3px;">رواج</a>
                <span style="display:block;margin-top:2px;color:#9a92a1;font-size:11px;line-height:1.8;">rawag.ir</span>
                ${safeEyebrow ? `<p style="margin:24px 0 0;color:#6d28d9;font-size:12px;line-height:1.9;font-weight:800;text-align:center;">${safeEyebrow}</p>` : ""}
                <h1 class="rawag-title" style="margin:8px 0 0;color:#18151f;font-size:26px;line-height:1.65;font-weight:900;letter-spacing:-0.4px;text-align:center;">${safeTitle}</h1>
                ${safeDescription ? `<p style="margin:10px auto 0;max-width:470px;color:#6f6876;font-size:14px;line-height:2;font-weight:400;text-align:center;">${safeDescription}</p>` : ""}
                ${code ? `
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;">
                  <tr>
                    <td align="center" style="padding:18px 14px;border:1px solid #ded4ed;border-radius:16px;background:#faf8fd;text-align:center;">
                      <span style="display:block;color:#8d8495;font-size:11px;line-height:1.8;font-weight:700;text-align:center;">${code.label}</span>
                      <span class="rawag-code" dir="ltr" style="display:inline-block;margin-top:6px;color:#5f22cc;font-family:Arial,Tahoma,sans-serif !important;font-size:38px;line-height:1.2;font-weight:900;letter-spacing:9px;padding-left:9px;font-variant-numeric:tabular-nums;text-align:center;">${code.value}</span>
                      ${code.validFor ? `<span style="display:block;margin-top:8px;color:#6f6876;font-size:12px;line-height:1.8;text-align:center;">اعتبار کد: <strong style="color:#2b2530;font-weight:900;">${code.validFor}</strong></span>` : ""}
                    </td>
                  </tr>
                </table>
                ${code.note ? `<p style="margin:12px auto 0;max-width:460px;color:#8b8391;font-size:12px;line-height:1.9;text-align:center;">${code.note}</p>` : ""}` : ""}
                ${input.contentHtml ? `<div style="margin:20px auto 0;max-width:470px;color:#625b69;font-size:14px;line-height:2;text-align:center;">${input.contentHtml}</div>` : ""}
                ${action ? `
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:24px auto 0;">
                  <tr>
                    <td align="center" bgcolor="#6d28d9" style="border-radius:12px;">
                      <a href="${action.href}" style="display:inline-block;padding:12px 20px;color:#ffffff;text-decoration:none;font-size:13px;line-height:1.5;font-weight:900;text-align:center;">${action.label}</a>
                    </td>
                  </tr>
                </table>` : ""}
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;border-top:1px solid #eee9f2;">
                  <tr>
                    <td align="center" style="padding-top:17px;color:#98909f;font-size:11px;line-height:1.9;text-align:center;">${safeFooter}</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
