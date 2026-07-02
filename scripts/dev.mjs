// لانچرِ سرورِ توسعه با حافظهٔ بیشتر برای ورکرهای Turbopack.
// چرا: در dev، رندرِ routeها در child processهای jest-worker انجام می‌شود؛ پس از کلی
// hot-reload این ورکرها به سقفِ حافظهٔ پیش‌فرضِ Node می‌خورند و با خطای
// «Jest worker encountered ... child process exceptions, exceeding retry limit» کرش می‌کنند.
// با ست‌کردنِ NODE_OPTIONS (که توسطِ child processها ارث برده می‌شود) سقفِ حافظه بالا می‌رود.
import { spawn } from "node:child_process";

const env = { ...process.env };
const extra = "--max-old-space-size=4096";
env.NODE_OPTIONS = env.NODE_OPTIONS && !env.NODE_OPTIONS.includes("max-old-space-size")
  ? `${env.NODE_OPTIONS} ${extra}`
  : env.NODE_OPTIONS || extra;

const args = ["dev", ...process.argv.slice(2)];
const child = spawn("next", args, { stdio: "inherit", shell: true, env });
child.on("exit", (code) => process.exit(code ?? 0));
