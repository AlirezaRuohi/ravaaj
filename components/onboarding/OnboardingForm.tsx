"use client";

import Image from "next/image";

import { useEffect, useRef } from "react";
import { onboardingOptionLabel, type OnboardingState } from "@/lib/onboarding/answers";
import { mountOnboarding } from "./form-controller";

export function OnboardingForm({ initial, destination, onComplete, onCancelEdit }: {
  initial: OnboardingState;
  destination: string | null;
  onComplete?: (state: OnboardingState) => void;
  onCancelEdit?: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const form = formRef.current;
    if (form) return mountOnboarding(form, initial, destination, { onComplete, onCancelEdit });
  }, [initial, destination, onComplete, onCancelEdit]);

  return (
    <form id="onboarding" className="form-card" noValidate ref={formRef}>
      <nav aria-label="مراحل فرم" className="stepper">
        <button type="button" className="step-link" data-step="0" aria-current="step"><span className="step-number" aria-hidden="true">۱</span><span>هدف شما</span></button>
        <button type="button" className="step-link" data-step="1"><span className="step-number" aria-hidden="true">۲</span><span>دربارهٔ شما</span></button>
        <button type="button" className="step-link" data-step="2"><span className="step-number" aria-hidden="true">۳</span><span>آشنایی با رواج</span></button>
      </nav>

      <div className="step-content" data-view="0">
        <h1 tabIndex={-1} data-heading>چه چیزی شما را به رواج آورد؟</h1>
        <p className="lead">هر موردی که به کارتان می‌آید انتخاب کنید.</p>

        <fieldset className="goals">
          <legend className="visually-hidden">هدف شما از عضویت در رواج</legend>
          <label className="goal">
            <input type="checkbox" name="goal" value="discover" />
            <span className="goal-icon"><Image unoptimized src="/onboarding/goal-discover.svg" alt="" width="24" height="24" /></span>
            <span className="goal-title">{onboardingOptionLabel("goal", "discover")}</span>
            <span className="goal-description">ابزارها و محصولات دیجیتال ایرانی را پیدا کنم.</span>
            <span className="choice-mark" aria-hidden="true"></span>
          </label>
          <label className="goal">
            <input type="checkbox" name="goal" value="share" />
            <span className="goal-icon"><Image unoptimized src="/onboarding/goal-share.svg" alt="" width="24" height="24" /></span>
            <span className="goal-title">{onboardingOptionLabel("goal", "share")}</span>
            <span className="goal-description">محصولم را معرفی کنم و از کاربران بازخورد بگیرم.</span>
            <span className="choice-mark" aria-hidden="true"></span>
          </label>
          <label className="goal">
            <input type="checkbox" name="goal" value="needs" />
            <span className="goal-icon"><Image unoptimized src="/onboarding/goal-needs.svg" alt="" width="24" height="24" /></span>
            <span className="goal-title">{onboardingOptionLabel("goal", "needs")}</span>
            <span className="goal-description">نیازی را مطرح کنم یا ببینم دیگران دنبال چه راه‌حلی‌اند.</span>
            <span className="choice-mark" aria-hidden="true"></span>
          </label>
          <label className="goal">
            <input type="checkbox" name="goal" value="support" />
            <span className="goal-icon"><Image unoptimized src="/onboarding/goal-support.svg" alt="" width="24" height="24" /></span>
            <span className="goal-title">{onboardingOptionLabel("goal", "support")}</span>
            <span className="goal-description">در ساخت یا رشد محصولی که به آن علاقه دارم، کمک کنم.</span>
            <span className="choice-mark" aria-hidden="true"></span>
          </label>
        </fieldset>
      </div>

      <div className="step-content" data-view="1" hidden>
        <h1 tabIndex={-1} data-heading>کمی از خودتان بگویید</h1>
        <p className="lead">نقش‌ها و حوزه‌هایی را انتخاب کنید که به فعالیت‌تان نزدیک‌اند.</p>

        <div className="field age">
          <span><span id="age-label">در کدام بازهٔ سنی هستید؟</span> <small id="age-optional">اختیاری</small></span>
          <div className="dropdown" id="age-dropdown" data-dropdown>
            <input type="hidden" name="age" defaultValue="" />
            <button type="button" className="dropdown-trigger" aria-haspopup="listbox" aria-controls="age-options" aria-expanded="false" aria-labelledby="age-label age-value" aria-describedby="age-optional">
              <span id="age-value" className="dropdown-value">انتخاب بازهٔ سنی</span><span className="chevron" aria-hidden="true"></span>
            </button>
            <ul className="dropdown-options" id="age-options" role="listbox" tabIndex={-1} aria-labelledby="age-label" hidden>
              <li id="age-u18" role="option" data-value="u18" aria-selected="false">{onboardingOptionLabel("age", "u18")}</li>
              <li id="age-18-24" role="option" data-value="18-24" aria-selected="false">{onboardingOptionLabel("age", "18-24")}</li>
              <li id="age-25-34" role="option" data-value="25-34" aria-selected="false">{onboardingOptionLabel("age", "25-34")}</li>
              <li id="age-35-44" role="option" data-value="35-44" aria-selected="false">{onboardingOptionLabel("age", "35-44")}</li>
              <li id="age-45-54" role="option" data-value="45-54" aria-selected="false">{onboardingOptionLabel("age", "45-54")}</li>
              <li id="age-55plus" role="option" data-value="55plus" aria-selected="false">{onboardingOptionLabel("age", "55plus")}</li>
              <li id="age-skip" role="option" data-value="skip" aria-selected="false">{onboardingOptionLabel("age", "skip")}</li>
            </ul>
          </div>
        </div>

        <div className="activity-grid">
          <fieldset className="group">
            <legend>نقش شما</legend>
            <div className="role-tools">
              <p className="help" id="roles-hint" aria-live="polite">تا دو نقش انتخاب کنید.</p>
              <button type="button" className="role-toggle" id="role-toggle" aria-controls="roles" aria-expanded="false" hidden>همهٔ نقش‌ها</button>
            </div>
            <div id="roles" className="chips" aria-describedby="roles-hint">
              <label className="chip"><input type="checkbox" name="role" value="builder" /><span>{onboardingOptionLabel("role", "builder")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="specialist" /><span>{onboardingOptionLabel("role", "specialist")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="freelance" /><span>{onboardingOptionLabel("role", "freelance")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="student" /><span>{onboardingOptionLabel("role", "student")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="professor" /><span>{onboardingOptionLabel("role", "professor")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="researcher" /><span>{onboardingOptionLabel("role", "researcher")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="mentor" /><span>{onboardingOptionLabel("role", "mentor")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="investor" /><span>{onboardingOptionLabel("role", "investor")}</span></label>
              <label className="chip"><input type="checkbox" name="role" value="other" /><span>{onboardingOptionLabel("role", "other")}</span></label>
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>حوزهٔ فعالیت</legend>
            <label className="filter">
              <i className="symbol search" aria-hidden="true"></i>
              <span className="visually-hidden">جست‌وجو یا افزودن حوزهٔ فعالیت</span>
              <input id="field-filter" type="search" placeholder="جست‌وجو یا افزودن، مثلاً فین‌تک" maxLength={60} autoComplete="off" />
            </label>
            <button type="button" id="add-field" className="add-field" hidden>
              <span className="add-symbol" aria-hidden="true">+</span><span id="add-field-label"></span>
            </button>
            <span id="field-status" className="visually-hidden" role="status"></span>
            <div id="fields" className="chips">
              <label className="chip"><input type="checkbox" name="field" value="design" /><span>{onboardingOptionLabel("field", "design")}</span></label>
              <label className="chip"><input type="checkbox" name="field" value="software" /><span>{onboardingOptionLabel("field", "software")}</span></label>
              <label className="chip"><input type="checkbox" name="field" value="product" /><span>{onboardingOptionLabel("field", "product")}</span></label>
              <label className="chip"><input type="checkbox" name="field" value="marketing" /><span>{onboardingOptionLabel("field", "marketing")}</span></label>
              <label className="chip"><input type="checkbox" name="field" value="education" /><span>{onboardingOptionLabel("field", "education")}</span></label>
              <label className="chip"><input type="checkbox" name="field" value="research" /><span>{onboardingOptionLabel("field", "research")}</span></label>
              <label className="chip"><input type="checkbox" name="field" value="data" /><span>{onboardingOptionLabel("field", "data")}</span></label>
              <label className="chip"><input type="checkbox" name="field" value="business" /><span>{onboardingOptionLabel("field", "business")}</span></label>
            </div>
          </fieldset>
        </div>

        <button type="button" className="role-extra" id="role-extra" aria-haspopup="dialog" aria-controls="role-dialog" hidden>
          <span className="role-extra-icon" aria-hidden="true"><Image unoptimized src="/onboarding/role-plus.svg" alt="" width="14" height="14" /></span>
          <span id="role-extra-label">لطفاً اطلاعات نقش خود را تکمیل کنید</span>
          <small>اختیاری</small>
        </button>
        <dialog className="role-dialog" id="role-dialog" aria-labelledby="role-dialog-label">
          <h2 id="role-dialog-label">جزئیات نقش‌های شما</h2>
          <div className="role-details">
            <fieldset className="details" data-roles="professor researcher" data-topic="تدریس و پژوهش" hidden>
              <legend>تدریس و پژوهش <small>اختیاری</small></legend>
              <label className="field"><span>حوزهٔ تدریس یا پژوهش</span><input type="text" name="research-area" maxLength={100} /></label>
              <label className="field"><span>نام دانشگاه یا مرکز پژوهشی</span><input type="text" name="academic-institution" maxLength={100} /></label>
            </fieldset>
            <fieldset className="details" data-roles="student" data-topic="تحصیل" hidden>
              <legend>تحصیل <small>اختیاری</small></legend>
              <label className="field"><span>رشته و مقطع تحصیلی</span><input type="text" name="study-area" maxLength={100} /></label>
              <label className="field"><span>نام دانشگاه</span><input type="text" name="study-institution" maxLength={100} /></label>
            </fieldset>
            <fieldset className="details" data-roles="builder" data-topic="محصول" hidden>
              <legend>محصول شما <small>اختیاری</small></legend>
              <label className="field"><span>نام یا لینک محصول</span><input type="text" name="product-name" maxLength={150} /></label>
              <div className="field">
                <span id="product-stage-label">محصول در چه مرحله‌ای است؟</span>
                <div className="dropdown" data-dropdown>
                  <input type="hidden" name="product-stage" defaultValue="" />
                  <button type="button" className="dropdown-trigger" aria-haspopup="listbox" aria-controls="product-stage-options" aria-expanded="false" aria-labelledby="product-stage-label product-stage-value">
                    <span id="product-stage-value" className="dropdown-value">انتخاب مرحلهٔ محصول</span><span className="chevron" aria-hidden="true"></span>
                  </button>
                  <ul className="dropdown-options" id="product-stage-options" role="listbox" tabIndex={-1} aria-labelledby="product-stage-label" hidden>
                    <li id="product-stage-empty" role="option" data-value="" aria-selected="true">بدون انتخاب</li>
                    <li id="product-stage-idea" role="option" data-value="ایده" aria-selected="false">ایده</li>
                    <li id="product-stage-building" role="option" data-value="در حال ساخت" aria-selected="false">در حال ساخت</li>
                    <li id="product-stage-ready" role="option" data-value="آمادهٔ معرفی" aria-selected="false">آمادهٔ معرفی</li>
                    <li id="product-stage-published" role="option" data-value="منتشر شده" aria-selected="false">منتشر شده</li>
                  </ul>
                </div>
              </div>
            </fieldset>
            <fieldset className="details" data-roles="specialist freelance" data-topic="کار و تخصص" hidden>
              <legend>فعالیت حرفه‌ای <small>اختیاری</small></legend>
              <label className="field"><span>عنوان شغلی یا تخصص</span><input type="text" name="job-title" maxLength={100} /></label>
              <label className="field"><span>لینک نمونه‌کار</span><input type="url" name="portfolio" maxLength={180} dir="ltr" /></label>
            </fieldset>
          </div>
          <div className="dialog-actions"><button type="button" className="button primary" id="close-role-details">انجام شد</button></div>
        </dialog>
      </div>

      <div className="step-content" data-view="2" hidden>
        <h1 tabIndex={-1} data-heading>اولین بار چطور با رواج آشنا شدید؟</h1>
        <p className="lead">اگر اسم رواج را چند جا دیده‌اید، همان بار اول را در نظر بگیرید.</p>
        <fieldset className="source-options">
          <legend className="visually-hidden">مسیر آشنایی با رواج</legend>
          <label className="source"><input type="radio" name="source" value="search" /><span>{onboardingOptionLabel("source", "search")}</span></label>
          <label className="source"><input type="radio" name="source" value="friend" /><span>{onboardingOptionLabel("source", "friend")}</span></label>
          <label className="source"><input type="radio" name="source" value="instagram" /><span>{onboardingOptionLabel("source", "instagram")}</span></label>
          <label className="source"><input type="radio" name="source" value="telegram" /><span>{onboardingOptionLabel("source", "telegram")}</span></label>
          <label className="source"><input type="radio" name="source" value="linkedin" /><span>{onboardingOptionLabel("source", "linkedin")}</span></label>
          <label className="source"><input type="radio" name="source" value="event" /><span>{onboardingOptionLabel("source", "event")}</span></label>
          <label className="source"><input type="radio" name="source" value="media" /><span>{onboardingOptionLabel("source", "media")}</span></label>
          <label className="source"><input type="radio" name="source" value="ai" /><span>{onboardingOptionLabel("source", "ai")}</span></label>
          <label className="source"><input type="radio" name="source" value="other" /><span>{onboardingOptionLabel("source", "other")}</span></label>
          <label className="source"><input type="radio" name="source" value="unknown" /><span>{onboardingOptionLabel("source", "unknown")}</span></label>
        </fieldset>

        <div className="referral-details">
          <label className="field" id="source-extra" hidden>
            <span><span id="source-extra-label"></span> <small>اختیاری</small></span>
            <input type="text" name="source-details" maxLength={120} autoComplete="off" />
          </label>
        </div>
      </div>

      {destination && (
        <div className="step-content result" data-view="done" hidden>
          <Image unoptimized className="result-art" src="/onboarding/welcome-door.webp" alt="" width="360" height="240" />
          <h1 tabIndex={-1} data-heading>به رواج خوش آمدید</h1>
          <p className="lead">از آشنایی با شما خوشحالیم. اینجا می‌توانید محصولات تازه را کشف کنید، نیازهایتان را مطرح کنید یا در رشد یک محصول همراه شوید.</p>
          <div className="result-actions">
            <a href={destination} className="button primary">ادامه به رواج</a>
          </div>
        </div>
      )}

      <p className="form-feedback" id="onboarding-feedback" role="alert" hidden></p>
      <div className="form-actions" id="form-actions">
        <div className="advance">
          <button className="button primary" id="next" type="submit">ادامه</button>
          <button className="button back" id="previous" type="button" hidden>مرحلهٔ قبل</button>
        </div>
        <button className="button quiet" id="skip" type="button">بعداً تکمیل می‌کنم</button>
        {destination ? <a className="button quiet" id="onboarding-exit" href={destination} hidden>ادامه بدون ذخیره</a> : null}
      </div>
    </form>
  );
}
