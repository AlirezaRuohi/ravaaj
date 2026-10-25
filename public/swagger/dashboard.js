(function () {
  "use strict";

  const mount = document.getElementById("swagger-ui");
  if (!mount) return;
  if (typeof window.SwaggerUIBundle !== "function") {
    mount.textContent = "Swagger UI could not load. Check the connection to cdn.jsdelivr.net.";
    return;
  }

  window.SwaggerUIBundle({
    url: "/swagger/openapi.json",
    dom_id: "#swagger-ui",
    deepLinking: true,
    docExpansion: "none",
    filter: true,
    displayRequestDuration: true,
    supportedSubmitMethods: [],
    validatorUrl: null,
    withCredentials: true,
    persistAuthorization: false,
  });
})();
