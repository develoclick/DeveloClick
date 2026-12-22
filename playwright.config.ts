import { defineConfig, devices } from "@playwright/test";
import { URL_EMULADOR, URL_WEB } from "./tests/emulador/entorno.mts";

/** Usa el Chrome instalado: no descarga navegadores. Requiere `npm run test:e2e`, que compila antes. */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "*.spec.ts",
  timeout: 40_000,
  workers: 4,
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: URL_WEB, channel: "chrome", locale: "es-PE", timezoneId: "America/Lima", trace: "retain-on-failure" },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "movil", testMatch: "sitio.spec.ts", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: [
    { command: "node tests/emulador/servidor.mts", url: URL_EMULADOR, reuseExistingServer: true },
    { command: "node tests/emulador/web.mts start", url: URL_WEB, reuseExistingServer: true, timeout: 60_000 },
  ],
});
