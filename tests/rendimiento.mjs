/** Medición de laboratorio: móvil, CPU x4 y 1.6 Mbps / 150 ms. Mediana de 3.
 *  Uso: node tests/rendimiento.mjs https://sitio/ [más URL]. INP real exige usuarios (Speed Insights). */
import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome" });
const mediana = (l) => l.sort((x, y) => x - y)[l.length >> 1];
for (const url of process.argv.slice(2)) {
  const r = [];
  for (let i = 0; i < 3; i++) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await c.newPage(), s = await c.newCDPSession(p);
    await s.send("Network.enable");
    await s.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
    await s.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const tipo = new Map(), peso = {};
    s.on("Network.responseReceived", (e) => tipo.set(e.requestId, e.type));
    s.on("Network.loadingFinished", (e) => { const t = tipo.get(e.requestId) ?? "Other"; peso[t] = (peso[t] ?? 0) + e.encodedDataLength; });
    await p.addInitScript(() => {
      window.__m = { lcp: 0, cls: 0, tbt: 0 };
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__m.lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__m.cls += e.value; })).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__m.tbt += Math.max(0, e.duration - 50)))).observe({ type: "longtask", buffered: true });
    });
    await p.goto(url, { waitUntil: "networkidle", timeout: 40000 });
    const m = await p.evaluate(() => ({ ...window.__m, ttfb: performance.getEntriesByType("navigation")[0].responseStart }));
    r.push({ ...m, js: peso.Script ?? 0, img: peso.Image ?? 0, total: Object.values(peso).reduce((a, x) => a + x, 0) });
    await c.close();
  }
  console.log(url, Object.fromEntries(Object.keys(r[0]).map((k) => [k, k === "cls" ? +mediana(r.map((x) => x[k])).toFixed(3) : Math.round(mediana(r.map((x) => x[k])))])));
}
await b.close();
