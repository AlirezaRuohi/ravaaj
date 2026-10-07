import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read=(relative)=>readFileSync(new URL(relative,import.meta.url),"utf8");

const template=read("../communications/email-template.ts");
const auth=read("../auth/delivery.ts");
const alerts=read("../communications/email.ts");
const invite=read("../communications/referral-invite.ts");
const newsletter=read("../communications/newsletter.ts");
const newsletterDelivery=read("../data/newsletter-delivery.ts");

test("all Rawag HTML email families use the shared centered shell",()=>{
  assert.match(template,/rawag-shell/);
  assert.match(template,/rawag-card/);
  assert.match(template,/rawag-content/);
  assert.match(template,/align="center"/);
  assert.match(template,/text-align:center/);
  assert.doesNotMatch(template,/text-align:right/);

  for(const source of [auth,alerts,invite,newsletter,newsletterDelivery]){
    assert.match(source,/renderRawagEmail/);
  }
});

test("OTP email is structured for mail-client one-time-code recognition",()=>{
  assert.match(auth,/کد ورود رواج: \$\{input\.code\}/);
  assert.match(auth,/کد تأیید ایمیل رواج: \$\{input\.code\}/);
  assert.match(auth,/کد بازیابی رمز حساب رواج: \$\{input\.code\}/);
  assert.match(auth,/کد بازیابی رمز مدیریت رواج: \$\{input\.code\}/);
  assert.match(auth,/code: \{[\s\S]*value: input\.code/);
  assert.match(template,/dir="ltr"/);
  assert.match(template,/font-variant-numeric:tabular-nums/);
  assert.doesNotMatch(template,/onclick=/i);
  assert.doesNotMatch(template,/navigator\.clipboard/i);
});

test("legacy corner-aligned HTML email fragments are removed from customer email senders",()=>{
  for(const source of [auth,alerts,invite,newsletter,newsletterDelivery]){
    assert.doesNotMatch(source,/text-align:right/);
    assert.doesNotMatch(source,/<html lang="fa" dir="rtl"><body/);
  }
});
