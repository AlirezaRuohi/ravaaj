import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read=(relative)=>readFileSync(new URL(relative,import.meta.url),"utf8");

const panel=read("../../components/notifications/NotificationSettingsV2Panel.tsx");
const devices=read("../../components/notifications/PushDeviceManager.tsx");
const helper=read("../notifications/settings-ui.ts");
const userRoute=read("../../app/api/me/notification-settings/route.ts");
const adminRoute=read("../../app/api/admin/notification-settings/route.ts");

test("notification settings are four real URL-addressable tabs with a calm default",()=>{
  for(const label of ["روش‌های دریافت","دستگاه‌ها","موضوع‌ها","زمان و حریم خصوصی"]) assert.match(panel,new RegExp(label));
  assert.match(panel,/role="tablist"/);
  assert.match(panel,/role="tabpanel"/);
  assert.match(panel,/notificationTab/);
  assert.match(helper,/normalizeNotificationSettingsTab/);
  assert.match(helper,/: "channels";/);
  assert.match(panel,/const \[expandedCategory, setExpandedCategory\] = useState<string \| null>\(null\)/);
  assert.doesNotMatch(panel,/useState<string \| null>\("content_review"\)/);
  assert.doesNotMatch(panel,/>۱</);
  assert.doesNotMatch(panel,/>۲</);
  assert.doesNotMatch(panel,/>۳</);
  assert.doesNotMatch(panel,/>۴</);
});

test("notification tabs and binary switches keep compact polished geometry",()=>{
  assert.match(panel,/inline-flex min-w-max items-center gap-1 rounded-2xl/);
  assert.match(panel,/bg-white text-violet-700 shadow-\[0_2px_8px/);
  assert.match(panel,/role="switch"/);
  assert.match(panel,/dir="ltr"/);
  assert.match(panel,/h-6 w-11 rounded-full border/);
  assert.match(panel,/top-1\/2 h-5 w-5 -translate-y-1\/2 rounded-full bg-white/);
  assert.match(panel,/checked \? "translate-x-5" : "translate-x-0"/);
  assert.doesNotMatch(panel,/h-11 w-\[58px\].*rounded-full/);
});

test("channel status pills follow the current dashboard visual language",()=>{
  assert.match(panel,/bg-emerald-50 text-emerald-700/);
  assert.match(panel,/bg-slate-100 text-slate-500/);
  assert.match(panel,/\? "فعال" : "غیرفعال"/);
  assert.doesNotMatch(panel,/h-1\.5 w-1\.5 rounded-full/);
});

test("channel rows, devices and compact status are action-oriented without protocol jargon",()=>{
  assert.match(panel,/مدیریت دستگاه‌ها/);
  assert.match(panel,/ارسال اعلان با پیامک فعلاً فعال نیست/);
  assert.match(panel,/در حال ذخیره…/);
  assert.doesNotMatch(panel,/min-h-\[52px\]/);
  assert.match(devices,/current-device-card/);
  assert.match(devices,/devices-empty-state/);
  assert.match(devices,/payload\.maxDevices/);
  assert.match(devices,/Notification\.requestPermission\(\)/);
  assert.match(devices,/Do not call PushSubscription\.unsubscribe\(\) here/);
  assert.doesNotMatch(devices,/endpoint و کلیدهای Push/);
  assert.doesNotMatch(panel,/پایین همین صفحه/);
});

test("topics stay summarized until explicit detail expansion and event overrides remain tri-state",()=>{
  assert.match(panel,/تنظیم کلی این موضوع/);
  assert.match(panel,/تنظیم جزئیات رویدادها/);
  assert.match(panel,/detailsCategory/);
  assert.match(panel,/eventSearch/);
  assert.match(panel,/contentEventGroup/);
  assert.match(panel,/محصول/);
  assert.match(panel,/نیاز/);
  assert.match(panel,/کمپین/);
  assert.match(panel,/<OverrideSelect/);
  assert.match(panel,/<option value="inherit">\{inheritLabel\}<\/option>/);
  assert.match(panel,/موثر:/);
  assert.match(panel,/effectiveNotificationSelection/);
  assert.match(helper,/channelEnabled/);
  assert.match(helper,/eventOverride/);
  assert.match(helper,/categoryOverride/);
  assert.match(helper,/defaultEnabled/);
});

test("quiet hours progressively disclose inputs and push privacy remains a two-choice server setting",()=>{
  assert.match(panel,/quietDraft\.enabled \? \(/);
  assert.match(panel,/quietHoursSummary/);
  assert.match(helper,/روز بعد/);
  assert.match(panel,/محتوای خصوصی/);
  assert.match(panel,/نمایش عنوانِ مجاز/);
  assert.match(panel,/pushDetailMode/);
  assert.match(panel,/پیش‌نمایش نمونه/);
  assert.match(panel,/role="radiogroup"/);
});

test("catalog response exposes scope-specific defaults without changing storage contract",()=>{
  assert.match(userRoute,/defaultChannels: \{/);
  assert.match(userRoute,/definition\.defaultChannels\.USER\.in_app/);
  assert.match(adminRoute,/def\.defaultChannels\.ADMIN\.in_app/);
  assert.match(userRoute,/return privateJson\(\{/);
  assert.match(panel,/body: JSON\.stringify\(\{ etag: previous\.etag, patch \}\)/);
  assert.match(panel,/scope === "admin" \? "\/api\/admin\/notification-settings" : "\/api\/me\/notification-settings"/);
});
