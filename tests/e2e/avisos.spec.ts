import { expect, test, type Page } from "@playwright/test";
import { accesibilidad, correoNuevo, crearEmpresa, registrar, vigilarConsola } from "./ayuda";

const flotante = (page: Page) => page.locator(".notificacion");
const cargador = (page: Page) => page.locator(".velo:visible");
const foto = (page: Page, n: string) => (process.env.FOTOS ? page.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : undefined);

test("avisos flotantes abajo a la derecha y cargador con el logo", async ({ page }) => {
  test.setTimeout(90_000); // espera a que los avisos se vayan solos
  const errores = vigilarConsola(page);
  await registrar(page, correoNuevo("avisos"));
  await crearEmpresa(page, "Avisos de prueba");

  // Sale bien y lleva a otra página: el aviso sobrevive al cambio.
  await page.goto("/dashboard/clientes/nuevo");
  await page.getByLabel(/^Nombre/).first().fill("Cliente de avisos");
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await page.waitForURL(/clientes\/[0-9a-f-]{36}/);
  await expect(flotante(page)).toHaveText("Cliente guardado.");
  const caja = (await flotante(page).boundingBox())!, v = page.viewportSize()!;
  expect(v.width - caja.x - caja.width).toBeLessThan(40);
  expect(v.height - caja.y - caja.height).toBeLessThan(40);
  await page.waitForTimeout(400);
  await foto(page, "aviso-ok");
  expect(await accesibilidad(page)).toEqual([]);
  // Se va solo.
  await expect(flotante(page)).toHaveCount(0, { timeout: 9_000 });

  // Un error se ve en el aviso y queda además en el formulario; el siguiente intento lo retira.
  await page.goto("/dashboard/ventas/nueva");
  const vender = page.getByRole("button", { name: /^Registrar venta/ });
  await vender.click();
  await expect(flotante(page)).toHaveAttribute("role", "alert");
  await expect(page.locator("form").getByRole("alert").first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(400);
  await foto(page, "aviso-error-cel");
  // En el celular no tapa el botón de cobrar.
  const a = (await flotante(page).boundingBox())!, b = (await vender.boundingBox())!;
  expect(a.y + a.height).toBeLessThanOrEqual(b.y);
  await page.getByRole("button", { name: "Cerrar aviso" }).click();
  await expect(flotante(page)).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 720 });

  // Con la red lenta aparece el logo, y se va al llegar la página.
  await page.goto("/dashboard/ventas");
  await expect(cargador(page)).toHaveCount(0);
  await page.route(/\/dashboard\/ventas\/reportes/, async (r) => { await new Promise((ok) => setTimeout(ok, 1_500)); await r.continue(); });
  await page.getByRole("link", { name: "Reportes" }).first().click();
  await expect(cargador(page).first()).toContainText("Cargando…");
  await foto(page, "cargador-pc");
  // Cubre el contenido y deja libre el menú.
  expect((await cargador(page).first().boundingBox())!.x).toBe(240);
  await expect(page).toHaveURL(/reportes/);
  await expect(cargador(page)).toHaveCount(0);

  // El botón muestra el logo mientras guarda.
  await page.goto("/dashboard/caja");
  await page.route("**/dashboard/caja", async (r) => { if (r.request().method() === "POST") await new Promise((ok) => setTimeout(ok, 1_200)); await r.continue(); });
  await page.getByLabel(/efectivo|hay en la caja|empiezas/i).first().fill("50");
  await page.getByRole("button", { name: "Abrir caja" }).click();
  await expect(page.locator("button:disabled .cargador-mini")).toBeVisible();
  await foto(page, "boton-cargando");
  await expect(flotante(page)).toHaveText("Caja abierta.");
  expect(errores).toEqual([]);
});
