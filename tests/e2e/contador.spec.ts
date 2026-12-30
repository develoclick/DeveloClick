import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ENTORNO, URL_PROVEEDORES, URL_WEB } from "../emulador/entorno.mts";
import { accesibilidad, correoNuevo, crearEmpresa, importar, registrar, sql } from "./ayuda";

const foto = async (p: Page, n: string) => { if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${n}.png`, fullPage: true }); };

test("SUNAT se consulta sola y el mes sale en un Excel para el contador", async ({ page, request }) => {
  test.setTimeout(200_000);
  const correo = correoNuevo("contador"), cuenta = randomUUID();
  const modo = (m: string) => fetch(`${URL_PROVEEDORES}/_modo/${cuenta}/${m}`);
  const tarea = (clave: string) => request.get(`${URL_WEB}/api/tareas/comprobantes`, { headers: { authorization: `Bearer ${clave}` } });
  await registrar(page, correo);
  await crearEmpresa(page, "Empresa con contador");
  const org = (await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correo]))[0].org_id;
  await importar(page, [["Martillo 16 oz", "HER-1", "Herramientas", "unidad", "18.50", "29.90", 24, 6]]);
  await page.goto("/dashboard/ventas/facturacion");
  await page.getByLabel("RUTA").fill(`${URL_PROVEEDORES}/api/v1/${cuenta}`);
  await page.getByLabel("TOKEN").fill("token-de-prueba");
  await page.getByLabel("Esta cuenta de Nubefact es").selectOption("real");
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(page.getByText("Configuración guardada.").first()).toBeVisible();

  const vender = async (comprobante?: "Boleta") => {
    await page.goto("/dashboard/ventas/nueva");
    await expect(async () => {
      await page.getByLabel("Agregar de tu inventario").fill("");
      await page.getByLabel("Agregar de tu inventario").fill("Martillo");
      await page.getByRole("button", { name: /Martillo/ }).click({ timeout: 2000 });
    }).toPass();
    if (comprobante) await page.locator("label").filter({ hasText: new RegExp(`^${comprobante}$`) }).click();
    await page.getByRole("button", { name: /^Registrar venta/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^V-/);
  };
  await modo("sunat");
  await vender("Boleta");
  await expect(page.getByText("Enviado, falta SUNAT").first()).toBeVisible();
  await expect(page.getByText(/Lo consultamos solos cada mañana/)).toBeVisible();
  const ficha = page.url().split("?")[0];
  await vender();

  // Sin la clave, la tarea no corre.
  expect((await request.get(`${URL_WEB}/api/tareas/comprobantes`)).status()).toBe(401);
  expect((await tarea("otra")).status()).toBe(401);
  // Lleva cuatro días sin respuesta: el inicio avisa.
  await sql("update public.electronic_documents set created_at = now() - interval '4 days' where org_id = $1", [org]);
  await page.goto("/dashboard");
  await expect(page.getByText("Un comprobante lleva más de 3 días sin respuesta")).toBeVisible();
  await modo("normal");
  const r = await (await tarea(ENTORNO.CRON_SECRET)).json();
  expect(r.activo).toBe(true);
  expect(r.resueltos).toBeGreaterThanOrEqual(1);
  await page.goto(ficha);
  await expect(page.getByText("Aceptado por SUNAT").first()).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText(/sin respuesta$/)).toHaveCount(0);

  // El reporte abre en el último mes terminado; aquí las ventas son de este.
  await page.goto("/dashboard/ventas/reportes");
  await page.getByRole("link", { name: "Para el contador" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reporte para el contador");
  await expect(page.getByText(/^Sin movimientos en/)).toBeVisible();
  await page.getByLabel("Mes").selectOption({ index: 0 });
  await page.getByRole("button", { name: "Ver", exact: true }).click();
  await expect(page.getByText("Venta sin comprobante")).toBeVisible();
  await expect(page.getByRole("row", { name: /Boletas/ })).toContainText("29.90");
  await expect(page.getByText("El mes todavía no termina", { exact: false })).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "contador");
  const [archivo] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Descargar Excel" }).click()]);
  expect(archivo.suggestedFilename()).toMatch(/^contador-\d{4}-\d\d\.xlsx$/);
  const ruta = await archivo.path();
  expect(readFileSync(ruta).subarray(0, 2).toString()).toBe("PK");
  if (process.env.FOTOS) await archivo.saveAs(`${process.env.FOTOS}/contador.xlsx`);
  // La descarga no deja la señal de carga encima.
  await page.waitForTimeout(500);
  await expect(page.locator(".velo")).toBeHidden();
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await foto(page, "contador-celular");
});
