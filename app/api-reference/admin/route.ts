import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { swaggerSecurityHeaders } from "@/lib/swagger/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Swagger UI - Rawag Admin API</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.33.3/swagger-ui.css">
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.33.3/swagger-ui-bundle.js" defer></script>
<script src="/api-reference/swagger-ui.js" defer></script>
</head>
<body>
<div id="swagger-ui" data-spec-url="/api-reference/admin/openapi.json"></div>
</body>
</html>`;

export async function GET() {
  const session = await getAdminSession();
  if (!session) return new NextResponse("Sign in to the Rawag admin panel first.", {
    status: 401, headers: swaggerSecurityHeaders({ "Content-Type": "text/plain; charset=utf-8" }),
  });
  if (!hasPermission(session, "audit.view")) return new NextResponse("Admin API documentation requires audit.view permission.", {
    status: 403, headers: swaggerSecurityHeaders({ "Content-Type": "text/plain; charset=utf-8" }),
  });
  return new NextResponse(html, { headers: swaggerSecurityHeaders({ "Content-Type": "text/html; charset=utf-8" }) });
}
