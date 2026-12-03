import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root=process.cwd();
const read=(filename)=>fs.readFileSync(path.join(root,filename),"utf8");
const json=(filename)=>JSON.parse(read(filename));
const page=read("app/api-reference/user/route.ts");
const login=read("app/api-reference/user/login/route.ts");
const logout=read("app/api-reference/user/logout/route.ts");
const specRoute=read("app/api-reference/user/openapi.json/route.ts");
const access=read("lib/swagger/access.ts");
const proxy=read("proxy.ts");
const client=read("public/api-reference/swagger-ui.js");
const fragments=[
"lib/swagger/openapi.json",
"lib/swagger/catalog/panel-1.json",
"lib/swagger/catalog/panel-2.json",
"lib/swagger/catalog/panel-3.json",
"lib/swagger/catalog/panel-4.json",
"lib/swagger/catalog/panel-5.json",
"lib/swagger/catalog/panel-6.json",
"lib/swagger/catalog/auth.json",
"lib/swagger/catalog/related.json",
].map(json);
const paths=Object.assign({},...fragments.map(f=>f.paths));
const verbs=["get","post","patch","put","delete"];

function listRoutes(dirname){
  const result=[];
  for(const d of fs.readdirSync(dirname,{withFileTypes:true})){
    const full=path.join(dirname,d.name);
    if(d.isDirectory())result.push(...listRoutes(full));
    else if(d.name==="route.ts")result.push(full);
  }
  return result;
}

test("Swagger UI stays behind strong, signed and time-limited credentials",()=>{
  assert.match(access,/password\.length < 24 \|\| sessionSecret\.length < 32/);
  assert.match(access,/createHmac\("sha256"/);
  assert.match(access,/timingSafeEqual/);
  assert.match(page,/if \(!config\) return new NextResponse\(null, \{ status: 404/);
  assert.match(specRoute,/if \(!config\) return new NextResponse\(null, \{ status: 404/);
  assert.match(specRoute,/validSwaggerSession/);
  assert.match(specRoute,/status: 401/);
  assert.match(login,/isSameOriginMutation\(request\)/);
  assert.match(login,/consumeRateLimit/);
  assert.match(login,/sameSite: "strict"/);
  assert.match(login,/httpOnly: true/);
  assert.match(logout,/maxAge: 0/);
  assert.doesNotMatch(page,/RAWAG_SWAGGER_PASSWORD/);
});

test("Swagger uses the unthemed upstream UI and a browser-native login form",()=>{
  assert.match(page,/https:\/\/cdn\.jsdelivr\.net\/npm\/swagger-ui-dist@5\.33\.3\/swagger-ui\.css/);
  assert.match(page,/https:\/\/cdn\.jsdelivr\.net\/npm\/swagger-ui-dist@5\.33\.3\/swagger-ui-bundle\.js/);
  assert.match(page,/id="swagger-ui"/);
  assert.match(page,/form method="POST" action="\/api-reference\/user\/login"/);
  assert.match(page,/name="username" type="text"/);
  assert.match(page,/name="password" type="password"/);
  assert.match(page,/form action="\/api-reference\/user\/logout" method="POST"/);
  assert.doesNotMatch(page,/\/swagger\/theme\.css|\/swagger\/login\.js|class="login-|class="docs-|id="catalogView"|id="classicView"/);
  assert.match(client,/window\.SwaggerUIBundle/);
  assert.match(client,/url: specUrl/);
  assert.match(client,/supportedSubmitMethods: \[\]/);
  assert.match(client,/withCredentials: true/);
  assert.doesNotMatch(client,/renderNav|renderOperation|viewCatalog|viewClassic/);
  assert.match(proxy,/swagger \? " https:\/\/cdn\.jsdelivr\.net"/);
  assert.match(proxy,/pathname\.startsWith\("\/api-reference\/"\)/);
  assert.match(proxy,/"\/api-reference\/:path\*"/);
  assert.match(access,/noindex, nofollow/);
});

test("Every existing /api/me route and its exported HTTP verbs are documented",()=>{
  const routeFiles=listRoutes(path.join(root,"app/api/me"));
  assert.equal(routeFiles.length,65);
  for(const file of routeFiles){
    const endpoint="/"+path.relative(path.join(root,"app"),path.dirname(file)).replaceAll(path.sep,"/").replace(/\[([^\]]+)\]/g,"{$1}");
    const handlers=[...new Set([...read(path.relative(root,file)).matchAll(/export (?:async )?function (GET|POST|PATCH|PUT|DELETE)\b|export const (GET|POST|PATCH|PUT|DELETE)\b/g)].map(m=>(m[1]||m[2]).toLowerCase()))];
    assert.ok(paths[endpoint],endpoint+" is missing");
    assert.ok(handlers.length>0,endpoint+" has no analyzed exports");
    for(const method of handlers)assert.ok(paths[endpoint][method],endpoint+" "+method+" is missing");
  }
});

test("Every documented path resolves to a source handler and each operation provides OpenAPI metadata",()=>{
  for(const [endpoint,handlers]of Object.entries(paths)){
    const route=path.join(root,"app",endpoint.replace(/\{([^}]+)\}/g,"[$1]"),"route.ts");
    assert.ok(fs.existsSync(route),endpoint+" does not resolve to a source handler");
    for(const [method,operation]of Object.entries(handlers)){
      assert.ok(verbs.includes(method),endpoint+" "+method);
      assert.ok(operation.summary,endpoint+" summary missing");
      assert.ok(operation.responses,endpoint+" responses missing");
      if(endpoint.startsWith("/api/me/"))assert.deepEqual(operation.security,[{rawagSession:[]}],endpoint);
    }
  }
});

test("Admin reference requires an actual authorized admin session",()=>{
  const adminPage=read("app/api-reference/admin/route.ts");
  const adminSpecRoute=read("app/api-reference/admin/openapi.json/route.ts");
  assert.match(adminPage,/getAdminSession/);
  assert.match(adminPage,/hasPermission\(session, "audit.view"\)/);
  assert.match(adminPage,/status: 401/);
  assert.match(adminPage,/status: 403/);
  assert.match(adminSpecRoute,/getAdminSession/);
  assert.match(adminSpecRoute,/hasPermission\(session, "audit.view"\)/);
  assert.match(adminSpecRoute,/status: 401/);
  assert.match(adminSpecRoute,/status: 403/);
  assert.match(adminPage,/id="swagger-ui"/);
  assert.doesNotMatch(adminPage,/RAWAG_SWAGGER_PASSWORD/);
});

test("All real admin handlers are present in the admin reference with the correct methods",()=>{
  const files=listRoutes(path.join(root,"app/api/admin"));
  const parts=["admin-1","admin-2","admin-3","admin-4","admin-5","admin-6","admin-generic"];
  const docs=Object.assign({},...parts.map(x=>json("lib/swagger/catalog/"+x+".json").paths));
  const generic=json("lib/swagger/catalog/admin-generic.json").paths;
  assert.ok(generic["/api/admin/{slug}"]?.get);
  assert.ok(generic["/api/admin/{slug}/{id}"]?.patch);
  assert.ok(files.length>=39);
  for(const file of files){
    if(file.includes("[[...route]]"))continue;
    const endpoint="/"+path.relative(path.join(root,"app"),path.dirname(file)).replaceAll(path.sep,"/").replace(/\[([^\]]+)\]/g,"{$1}");
    const handlers=[...new Set([...read(path.relative(root,file)).matchAll(/export (?:async )?function (GET|POST|PATCH|PUT|DELETE)\b|export const (GET|POST|PATCH|PUT|DELETE)\b/g)].map(x=>(x[1]||x[2]).toLowerCase()))];
    assert.ok(docs[endpoint],endpoint+" missing");
    for(const method of handlers){
      assert.ok(docs[endpoint][method],endpoint+" "+method+" missing");
      assert.deepEqual(docs[endpoint][method].security,[{rawagAdminSession:[]}]);
    }
  }
});

test("Legacy Swagger paths are not routed and docs remain read-only",()=>{
  assert.equal(fs.existsSync(path.join(root,"app/swagger/route.ts")),false);
  assert.equal(fs.existsSync(path.join(root,"app/swagger/openapi.json/route.ts")),false);
  const user=read("app/api-reference/user/route.ts");
  const js=read("public/api-reference/swagger-ui.js");
  assert.match(user,/\/api-reference\/user\/openapi\.json/);
  assert.match(js,/supportedSubmitMethods: \[\]/);
  assert.match(js,/getAttribute\("data-spec-url"\)/);
  assert.match(user,/SWAGGER_COOKIE/);
});
