// Sequential, bounded public-page benchmark. No credentials or user data.
import { performance } from "node:perf_hooks";
const base = new URL(process.argv[2] || "https://ravaaj.ir");
if (!["https:", "http:"].includes(base.protocol) || base.username || base.password) throw new Error("Invalid base URL");
const paths = ["/", "/products", "/needs", "/ranking", "/products/" + encodeURIComponent("زرین-چارت")];
const samples = 3;
const median = values => [...values].sort((a,b) => a-b)[Math.floor(values.length/2)];
for (const path of paths) {
  const runs = [];
  for (let i=0; i<samples; i++) {
    const start = performance.now();
    try {
      const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(20000), redirect: "follow", headers: { "Accept": "text/html" } });
      const headersMs = performance.now()-start;
      await response.arrayBuffer();
      runs.push({ status: response.status, headersMs: Math.round(headersMs), totalMs: Math.round(performance.now()-start) });
    } catch { runs.push({ error: "request failed or timed out" }); }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  const valid = runs.filter(r => r.status === 200);
  console.log(JSON.stringify({ path, capturedAt: new Date().toISOString(), runs, medianHeadersMs: valid.length ? median(valid.map(r=>r.headersMs)) : null, medianTotalMs: valid.length ? median(valid.map(r=>r.totalMs)) : null }));
}
