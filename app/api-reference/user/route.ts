import { NextRequest, NextResponse } from "next/server";
import { SWAGGER_COOKIE, swaggerConfig, swaggerSecurityHeaders, validSwaggerSession } from "@/lib/swagger/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const LOGIN_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Swagger UI - Sign in</title>
</head>
<body>
<h1>Swagger UI</h1>
<p>Sign in to view the API documentation.</p>
{{ERROR}}
<form method="POST" action="/api-reference/user/login" autocomplete="on">
<p><label for="username">Username</label> <input id="username" name="username" type="text" autocomplete="username" maxlength="64" spellcheck="false" required></p>
<p><label for="password">Password</label> <input id="password" name="password" type="password" autocomplete="current-password" maxlength="256" required></p>
<p><button type="submit">Sign in</button></p>
</form>
</body>
</html>`;

const DOCS_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Swagger UI - Rawag API</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.33.3/swagger-ui.css">
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.33.3/swagger-ui-bundle.js" defer></script>
<script src="/api-reference/swagger-ui.js" defer></script>
</head>
<body>
<form action="/api-reference/user/logout" method="POST"><button type="submit">Sign out</button></form>
<div id="swagger-ui" data-spec-url="/api-reference/user/openapi.json"></div>
</body>
</html>`;

function loginPage(error: boolean) {
  return LOGIN_HTML.replace("{{ERROR}}", error ? "<p role=\"alert\">Invalid username or password.</p>" : "");
}

export async function GET(request: NextRequest) {
  const config = swaggerConfig();
  if (!config) return new NextResponse(null, { status: 404, headers: swaggerSecurityHeaders() });
  const authorized = validSwaggerSession(request.cookies.get(SWAGGER_COOKIE)?.value, config);
  return new NextResponse(authorized ? DOCS_HTML : loginPage(request.nextUrl.searchParams.get("error") === "1"), {
    status: 200,
    headers: swaggerSecurityHeaders({ "Content-Type": "text/html; charset=utf-8" }),
  });
}
