import assert from "node:assert/strict";
import test from "node:test";
import { buildEmailOtpContent } from "@/lib/auth/delivery";

const loginCode = "012345";

test("sign-in OTP mirrors a simple Gmail-friendly semantic pattern", () => {
  const content = buildEmailOtpContent({
    code: loginCode,
    purpose: "login",
    validFor: "۹۰ ثانیه",
    validForEnglish: "90 seconds",
  });

  assert.equal(content.subject, "012345 is your Rawag sign-in code");
  assert.ok(content.text.startsWith("Your Rawag sign-in code: 012345\n"));
  assert.match(content.text, /Enter this code on the Rawag page you left open:/);
  assert.match(content.text, /\n012345\n/);
  assert.match(content.text, /The code expires in 90 seconds\./);
  assert.match(content.html, /<html lang="en" dir="ltr">/);
  assert.match(content.html, />Your sign-in code<\/h2>/);
  assert.match(content.html, />012345<\/p>/);
  assert.match(content.html, /letter-spacing:8px/);
  assert.match(content.html, /white-space:nowrap/);
  assert.doesNotMatch(content.html, /display:none|max-height:0|preheader|role="presentation"/);
  assert.doesNotMatch(content.html, /<script|<form|<button|clipboard|copy-code|<img/i);
  assert.doesNotMatch(content.html, /0\s+1\s+2\s+3\s+4\s+5/);
});

test("admin MFA uses the same generic sign-in subject pattern while keeping admin context in body", () => {
  const content = buildEmailOtpContent({
    code: "854253",
    purpose: "admin",
    validFor: "۵ دقیقه",
    validForEnglish: "5 minutes",
  });

  assert.equal(content.subject, "854253 is your Rawag sign-in code");
  assert.ok(content.text.startsWith("Your Rawag sign-in code: 854253\n"));
  assert.match(content.text, /Rawag admin page you left open/);
  assert.match(content.html, /Rawag admin page you left open/);
  assert.match(content.html, />854253<\/p>/);
  assert.match(content.html, /The code expires in 5 minutes\./);
});

test("non-sign-in OTP purposes keep their purpose-specific Persian copy", () => {
  const cases = [
    {
      purpose: "account-email" as const,
      subject: "کد تأیید ایمیل شما در رواج",
      title: "کد تأیید ایمیل",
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
      validForEnglish: "5 minutes",
    });
    assert.equal(content.subject, item.subject);
    assert.doesNotMatch(content.subject, /012345/);
    assert.ok(content.html.includes(item.title));
    assert.ok(content.html.includes(">012345</td>"));
    assert.match(content.html, /role="presentation"/);
  }
});

test("dynamic values are escaped before interpolation into sign-in HTML", () => {
  const content = buildEmailOtpContent({
    code: '12<&"',
    purpose: "login",
    validFor: "۹۰ ثانیه",
    validForEnglish: '90 <seconds> & "less"',
  });

  assert.ok(content.html.includes("12&lt;&amp;&quot;"));
  assert.ok(content.html.includes("90 &lt;seconds&gt; &amp; &quot;less&quot;"));
  assert.doesNotMatch(content.html, /12<&"/);
  assert.doesNotMatch(content.html, /<seconds>/);
});
