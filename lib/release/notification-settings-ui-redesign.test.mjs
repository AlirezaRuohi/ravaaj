import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read=(relative)=>readFileSync(new URL(relative,import.meta.url),"utf8");
const settings=read("../../components/notifications/NotificationSettingsV2Panel.tsx");
const devices=read("../../components/notifications/PushDeviceManager.tsx");
const helper=read("../notifications/notification-settings-ui.ts");
const userRoute=read("../../app/api/me/notification-settings/route.ts");
const adminRoute=read("../../app/api/admin/notification-settings/route.ts");
const center=read("../../app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
const globals=read("../../app/globals.css");

test("notification settings redesign uses four real URL-addressable tabs",()=>{
  assert.match(helper,/channels" \| "devices" \| "topics" \| "privacy"/);
  for(const label of ["روش‌های دریافت","دستگاه‌ها","موضوع‌ها","زمان و حریم خصوصی"]){
    assert.match(helper,new RegExp(label));
  }
  assert.match(settings,/role="tablist"/);
  assert.match(settings,/role="tab"/);
  assert.match(settings,/role="tabpanel"/);
  assert.match(settings,/aria-selected=\{selected\}/);
  assert.match(settings,/tabIndex=\{selected \? 0 : -1\}/);
  assert.match(settings,/notificationTab/);
  assert.match(settings,/ArrowLeft/);
  assert.match(settings,/ArrowRight/);
  assert.match(settings,/activeTab === "channels"/);
  assert.match(settings,/activeTab === "devices"/);
  assert.match(settings,/activeTab === "topics"/);
  assert.match(settings,/activeTab === "privacy"/);
  assert.match(center,/انتخاب کن اعلان‌ها را کجا و چگونه دریافت کنی/);
});

test("channels are full-width rows and device management is a separate tab",()=>{
  assert.match(settings,/مدیریت دستگاه‌ها/);
  assert.match(settings,/پیامک فعلاً در دسترس نیست/);
  assert.match(settings,/break-all text-left/);
  assert.match(settings,/activePushDevices/);
  assert.match(settings,/activateTab\("devices"\)/);
  assert.match(settings,/divide-y divide-slate-100/);
  assert.doesNotMatch(settings,/xl:grid-cols-4/);
});

test("topics start collapsed and reveal compact event details only on demand",()=>{
  assert.match(settings,/useState<string \| null>\(null\)/);
  assert.match(settings,/expandedCategory/);
  assert.match(settings,/detailsCategory/);
  assert.match(settings,/تنظیم جزئیات رویدادها/);
  assert.match(settings,/function SettingSelect/);
  assert.match(settings,/<select/);
  assert.match(settings,/پیروی از موضوع/);
  assert.match(settings,/پیش‌فرض رواج/);
  assert.match(settings,/contentReviewGroup/);
  assert.match(settings,/جست‌وجوی رویداد/);
  assert.match(settings,/پاک‌کردن جست‌وجو و فیلتر/);
  assert.match(settings,/data-testid="notification-event-row"/);
  assert.match(settings,/effectiveNotificationSetting/);
});

test("privacy stays compact while quiet hours are off and uses supported push detail modes only",()=>{
  assert.match(settings,/quietDraft\.enabled \? \(/);
  assert.match(settings,/quietHoursSummary/);
  assert.match(settings,/type="time"/);
  assert.match(settings,/type="radio"/);
  assert.match(settings,/pushDetailMode/);
  assert.match(settings,/محتوای خصوصی/);
  assert.match(settings,/نمایش عنوانِ مجاز/);
  assert.match(settings,/نمونه نمایشی/);
  assert.doesNotMatch(settings,/روزهای جداگانه|توقف موقت|صفحه قفل فقط هنگام بازبودن/);
});

test("device manager preserves explicit permission request and scoped server revoke",()=>{
  assert.match(devices,/Notification\.requestPermission\(\)/);
  assert.match(devices,/onClick=\{\(\) => void activate\(\)\}/);
  assert.match(devices,/Do not call PushSubscription\.unsubscribe\(\) here/);
  assert.match(devices,/method: "DELETE"/);
  assert.match(devices,/maxDevices/);
  assert.match(devices,/هنوز دستگاه فعالی به این حساب وصل نیست/);
  assert.match(devices,/اجازه اعلان مسدود است/);
  assert.match(devices,/Add to Home Screen/);
});

test("catalog response exposes recipient defaults without changing persistence contracts",()=>{
  assert.match(userRoute,/defaultChannels: \{/);
  assert.match(userRoute,/definition\.defaultChannels\.USER/);
  assert.match(adminRoute,/def\.defaultChannels\.ADMIN/);
  assert.match(settings,/body: JSON\.stringify\(\{ etag: previous\.etag, patch \}\)/);
  assert.match(settings,/PREFERENCE_CONFLICT/);
  assert.match(settings,/applyAuthoritative\(previous\)/);
  assert.match(settings,/scope === "admin"/);
});

test("interaction styling keeps focus, pointer and reduced-motion contracts",()=>{
  assert.match(settings,/cursor-pointer/);
  assert.match(settings,/cursor-not-allowed/);
  assert.match(settings,/focus-visible:ring/);
  assert.match(settings,/motion-reduce:transition-none/);
  assert.match(globals,/@media \(prefers-reduced-motion: reduce\)/);
  assert.match(globals,/notification-settings-panel-in/);
  assert.match(globals,/notification-tabs-scrollbar/);
});
