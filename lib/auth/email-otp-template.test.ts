import assert from "node:assert/strict";
import test from "node:test";
import { buildEmailOtpContent } from "@/lib/auth/delivery";

const loginCode = "01234";
const loginValidity = "۹۰ ثانیه";

test("login OTP keeps one contiguous Latin-digit code across subject, text and HTML", () => {
  const content = buildEmailOtpContent({
    code: loginCode,
    purpose: "login",
    validFor: loginValidity,
  });

  assert.equal(content.subject, `${loginCode} is your Rawag sign-in code`);
  assert.ok(content.text.startsWith(`Rawag sign-in code: ${loginCode}\n`));
  assert.match(content.text, /کد یک‌بارمصرف: 01234/);
  assert.match(content.text, /این کد تا ۹۰ ثانیه معتبر است/);
  assert.ok(content.html.includes(">01234</td>"));
  assert.match(content.html, /dir="ltr"/);
  assert.match(content.html, /unicode-bidi:isolate/);
  assert.match(content.html, /white-space:nowrap/);
  assert.match(content.html, /letter-spacing:9px/);
  assert.doesNotMatch(content.html, /0\s+1\s+2\s+3\s+4/);
});

test("OTP email is usable without Gmail smart cards or active email features", () => {
  const content = buildEmailOtpContent({
    code: loginCode,
    purpose: "login",
    validFor: loginValidity,
  });

  assert.match(content.html, /role="presentation"/);
  assert.match(content.html, /max-width:520px/);
  assert.match(content.html, /@media only screen and \(max-width: 560px\)/);
  assert.match(content.html, /font-family: Tahoma/);
  assert.match(content.html, /background:#f7f7f9/);
  assert.doesNotMatch(content.html, /<script|<form|<button|clipboard|copy-code|<img/i);
});

test("each OTP purpose keeps purpose-specific copy while sensitive subjects keep codes out", () => {
  const cases = [
    {
      purpose: "account-email" as const,
      subject: "کد تأیید ایمیل شما در رواج",
      preheader: "کد تأیید ایمیل رواج: 012345",
      title: "کد تأیید ایمیل",
      description: "این کد را برای تأیید ایمیل حساب رواج وارد کنید.",
    },
    {
      purpose: "admin" as const,
      subject: "012345 is your Rawag admin sign-in code",
      preheader: "Rawag admin sign-in code: 012345",
      title: "کد ورود دومرحله‌ای",
      description: "این کد را برای ادامه ورود دومرحله‌ای پنل مدیریت وارد کنید.",
    },
    {
      purpose: "admin-password-reset" as const,
      subject: "کد بازیابی رمز مدیریت رواج",
      preheader: "کد بازیابی رمز مدیریت رواج: 012345",
      title: "کد بازیابی رمز مدیریت",
      description: "این کد را برای بازیابی رمز پنل مدیریت رواج وارد کنید.",
    },
    {
      purpose: "user-password-reset" as const,
      subject: "کد بازیابی رمز حساب رواج",
      preheader: "کد بازیابی رمز حساب رواج: 012345",
      title: "کد بازیابی رمز عبور",
      description: "این کد را برای بازیابی رمز حساب رواج وارد کنید.",
    },
  ];

  for (const item of cases) {
    const content = buildEmailOtpContent({
      code: "012345",
      purpose: item.purpose,
      validFor: "۵ دقیقه",
    });
    assert.equal(content.subject, item.subject);
    if (item.purpose !== "admin") assert.doesNotMatch(content.subject, /012345/);
    assert.ok(content.text.startsWith(`${item.preheader}\n`));
    assert.ok(content.html.includes(item.title));
    assert.ok(content.html.includes(item.description));
    assert.ok(content.html.includes(">012345</td>"));
  }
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
