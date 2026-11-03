import assert from "node:assert/strict";
import test from "node:test";
import { buildEmailOtpContent } from "@/lib/auth/delivery";
import { getRavaajSupportEmailAddress, normalizeRavaajEmailAddress, normalizeRavaajEmailSender, normalizeRavaajMailtoSubject } from "@/lib/communications/email-domain";

const loginCode = "012345";
const loginValidity = "۹۰ ثانیه";

test("login OTP keeps the branded Rawag template and is fully Persian", () => {
  const content = buildEmailOtpContent({
    code: loginCode,
    purpose: "login",
    validFor: loginValidity,
  });

  assert.equal(content.subject, "کد ورود شما به رواج: 012345");
  assert.ok(content.text.startsWith("کد ورود رواج: 012345\n"));
  assert.match(content.text, /این کد را در صفحه ورود رواج وارد کنید/);
  assert.match(content.text, /کد یک‌بارمصرف: 012345/);
  assert.match(content.text, /این کد تا ۹۰ ثانیه معتبر است/);
  assert.match(content.html, /<html lang="fa" dir="rtl">/);
  assert.match(content.html, /role="presentation"/);
  assert.match(content.html, /max-width:520px/);
  assert.match(content.html, /background:#f7f7f9/);
  assert.match(content.html, />کد ورود شما<\/h1>/);
  assert.ok(content.html.includes(">012345</td>"));
  assert.match(content.html, /letter-spacing:9px/);
  assert.match(content.html, /white-space:nowrap/);
  assert.doesNotMatch(content.subject, /Rawag|sign-in|code/i);
  assert.doesNotMatch(content.text, /Your|Enter this code|The code expires/i);
  assert.doesNotMatch(content.html, /Your sign-in code|Enter this code|The code expires/i);
});

test("admin MFA keeps the Persian Rawag brand template and admin-specific copy", () => {
  const content = buildEmailOtpContent({
    code: "854253",
    purpose: "admin",
    validFor: "۵ دقیقه",
  });

  assert.equal(content.subject, "کد ورود مدیریت رواج: 854253");
  assert.ok(content.text.startsWith("کد ورود مدیریت رواج: 854253\n"));
  assert.match(content.text, /ادامه ورود دومرحله‌ای پنل مدیریت/);
  assert.match(content.html, /ورود امن مدیریت/);
  assert.match(content.html, /کد ورود دومرحله‌ای/);
  assert.ok(content.html.includes(">854253</td>"));
  assert.match(content.html, /این کد تا <strong[^>]*>۵ دقیقه<\/strong> معتبر است/);
});

test("all OTP purposes retain their purpose-specific Persian copy", () => {
  const cases = [
    {
      purpose: "account-email" as const,
      subject: "کد تأیید ایمیل شما در رواج",
      title: "کد تأیید ایمیل",
    },
    {
      purpose: "account-merge" as const,
      subject: "کد تأیید ادغام حساب‌ها در رواج",
      title: "تأیید مالکیت پیش از ادغام",
    },
    {
      purpose: "admin-password-reset" as const,
      subject: "کد بازیابی رمز مدیریت رواج",
      title: "کد بازیابی رمز مدیریت",
    },
    {
      purpose: "user-password-reset" as const,
      subject: "کد بازیابی رمز حساب رواج",
      title: "کد بازیابی رمز عبور",
    },
  ];

  for (const item of cases) {
    const content = buildEmailOtpContent({
      code: "012345",
      purpose: item.purpose,
      validFor: "۵ دقیقه",
    });
    assert.equal(content.subject, item.subject);
    assert.doesNotMatch(content.subject, /012345/);
    assert.ok(content.html.includes(item.title));
    assert.ok(content.html.includes(">012345</td>"));
    assert.match(content.html, /<html lang="fa" dir="rtl">/);
  }
});

test("the OTP remains one contiguous Latin-digit token for client-side OTP detection", () => {
  const content = buildEmailOtpContent({
    code: loginCode,
    purpose: "login",
    validFor: loginValidity,
  });

  assert.match(content.subject, /012345/);
  assert.match(content.text, /012345/);
  assert.ok(content.html.includes(">012345</td>"));
  assert.doesNotMatch(content.html, /0\s+1\s+2\s+3\s+4\s+5/);
  assert.doesNotMatch(content.html, /<script|onclick=|navigator\.clipboard|clipboard\.writeText/i);
});

test("dynamic values are escaped before interpolation into OTP HTML", () => {
  const content = buildEmailOtpContent({
    code: '12<&"',
    purpose: "login",
    validFor: '۹۰ <ثانیه> & "کمتر"',
  });

  assert.ok(content.html.includes("12&lt;&amp;&quot;"));
  assert.ok(content.html.includes("۹۰ &lt;ثانیه&gt; &amp; &quot;کمتر&quot;"));
  assert.doesNotMatch(content.html, /12<&"/);
  assert.doesNotMatch(content.html, /<ثانیه>/);
});


test("legacy Rawag email addresses are normalized to the canonical Ravaaj domain", () => {
  assert.equal(normalizeRavaajEmailAddress("login@rawag.ir"), "login@ravaaj.ir");
  assert.equal(normalizeRavaajEmailAddress("team@www.rawag.ir"), "team@ravaaj.ir");
  assert.equal(normalizeRavaajEmailAddress("person@example.com"), "person@example.com");
  assert.equal(normalizeRavaajEmailSender("رواج <login@rawag.ir>"), "رواج <login@ravaaj.ir>");
  assert.equal(normalizeRavaajMailtoSubject("mailto:security@rawag.ir"), "mailto:security@ravaaj.ir");
});

test("support replies use the canonical Ravaaj address", () => {
  const previous = process.env.SUPPORT_EMAIL_ADDRESS;
  process.env.SUPPORT_EMAIL_ADDRESS = "help@rawag.ir";
  try {
    assert.equal(getRavaajSupportEmailAddress(), "help@ravaaj.ir");
  } finally {
    if (previous === undefined) delete process.env.SUPPORT_EMAIL_ADDRESS;
    else process.env.SUPPORT_EMAIL_ADDRESS = previous;
  }
});
