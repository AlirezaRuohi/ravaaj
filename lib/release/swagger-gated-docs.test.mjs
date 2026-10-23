import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const auth = read("lib/swagger/access.ts");
const page = read("app/swagger/route.ts");
const login = read("app/swagger/login/route.ts");
const logout = read("app/swagger/logout/route.ts");
const specRoute = read("app/swagger/openapi.json/route.ts");
const proxy = read("proxy.ts");
const spec = JSON.parse(read("lib/swagger/openapi.json"));

test("Swagger and OpenAPI JSON fail closed without environment credentials", () => {
  assert.match(auth, /password\.length < 24 \|\| sessionSecret\.length < 32/);
  assert.match(page, /if \(!config\) return new NextResponse\(null, \{ status: 404/);
  assert.match(specRoute, /if \(!config\) return new NextResponse\(null, \{ status: 404/);
  assert.match(specRoute, /validSwaggerSession/);
  assert.match(specRoute, /status: 401/);
});

test("Swagger login is same-origin, rate-limited, with an HttpOnly signed session", () => {
  assert.match(login, /isSameOriginMutation\(request\)/);
  assert.match(login, /consumeRateLimit/);
  assert.match(login, /httpOnly: true/);
  assert.match(login, /sameSite: "strict"/);
  assert.match(auth, /createHmac\("sha256"/);
  assert.match(auth, /timingSafeEqual/);
  assert.match(auth, /noindex, nofollow/);
  assert.match(logout, /maxAge: 0/);
  assert.doesNotMatch(page, /RAWAG_SWAGGER_PASSWORD/);
});

test("Swagger CDN CSP is scoped and Try it out is read-only", () => {
  assert.match(proxy, /pathname === "\/swagger"/);
  assert.match(proxy, /swagger \? " https:\/\/cdn\.jsdelivr\.net"/);
  assert.match(page, /supportedSubmitMethods:\['get'\]/);
  assert.match(page, /validatorUrl:null/);
});

test("OpenAPI covers existing GET routes without bypassing app authorizations", () => {
  assert.equal(spec.openapi, "3.0.3");
  for (const [endpoint, methods] of Object.entries(spec.paths)) {
    assert.ok(methods.get, endpoint);
    assert.deepEqual(Object.keys(methods), ["get"], endpoint);
    const relativeFile = endpoint.replace(/\{slug\}/g, "[slug]");
    assert.ok(fs.existsSync(path.join(root, "app", relativeFile, "route.ts")), endpoint);
  }
  assert.match(spec.info.description, /مجوزهای APIهای خصوصی/);
});
