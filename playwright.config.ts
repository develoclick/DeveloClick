import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { URL_EMULADOR, URL_PROVEEDORES, URL_WEB } from "./tests/emulador/entorno.mts";

/** Usa el Chrome instalado: no descarga navegadores. Requiere `npm run test:e2e`, que compila antes. */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "*.spec.ts",
  // Fuera del proyecto: si está en OneDrive, las descargas de las pruebas se quedan colgadas.
  outputDir: join(tmpdir(), "develoclick-pruebas"),
  timeout: 40_000,
  // El equipo puede estar ocupado sincronizando; un bloqueo real falla igual.
  expect: { timeout: 15_000 },
  workers: 4,
  fullyParallel: true,
  reporter: "list",
  // Sin aviso de cookies ni Google Analytics, salvo en su propia prueba.
  use: { storageState: { cookies: [], origins: [{ origin: URL_WEB, localStorage: [{ name: "dc_analitica", value: "no" }] }] }, baseURL: URL_WEB, channel: "chrome", locale: "es-PE", timezoneId: "America/Lima", trace: "retain-on-failure" },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "movil", testMatch: "sitio.spec.ts", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: [
    { command: "node tests/emulador/proveedores.mts", url: URL_PROVEEDORES, reuseExistingServer: true },
    { command: "node tests/emulador/servidor.mts", url: URL_EMULADOR, reuseExistingServer: true },
    // Nunca se reutiliza: en ese puerto puede estar `dev:supabase`, conectado a la base real.
    { command: "node tests/emulador/web.mts start", url: URL_WEB, reuseExistingServer: false, timeout: 60_000 },
  ],
});
