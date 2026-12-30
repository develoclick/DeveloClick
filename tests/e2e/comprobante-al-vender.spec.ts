import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { URL_PROVEEDORES } from "../emulador/entorno.mts";
import { accesibilidad, correoNuevo, crearEmpresa, importar, registrar, sql } from "./ayuda";

const h1 = (p: Page) => p.getByRole("heading", { level: 1 });
const boton = (p: Page) => p.getByRole("button", { name: /^Registrar venta/ });
const elegir = (p: Page, t: string) => p.locator("label").filter({ hasText: new RegExp(`^${t}$`) }).click();

async function empezar(page: Page, cantidad = "1") {
  await page.goto("/dashboard/ventas/nueva");
  await expect(async () => {
    await page.getByLabel("Agregar de tu inventario").fill("");
    await page.getByLabel("Agregar de tu inventario").fill("Martillo");
    await page.getByRole("button", { name: /Martillo/ }).click({ timeout: 2000 });
  }).toPass();
  await page.getByLabel("Cantidad de la línea 1").fill(cantidad);
}

test("elegir boleta o factura al vender", async ({ page }, info) => {
  test.setTimeout(150_000);
  const correo = correoNuevo("elige"), cuenta = randomUUID();
  const modo = (m: string) => fetch(`${URL_PROVEEDORES}/_modo/${cuenta}/${m}`);
  const emitidos = async () => (await (await fetch(`${URL_PROVEEDORES}/_documentos/${cuenta}`)).json()) as Record<string, unknown>[];
  await registrar(page, correo);
  await crearEmpresa(page, "Empresa que elige");
  const [{ org_id: org }] = await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correo]);
  const ventas = async () => (await sql<{ n: number }>("select count(*)::int n from public.sales where org_id = $1", [org]))[0].n;
  await importar(page, [["Martillo 16 oz", "HER-1", "Herramientas", "unidad", "18.50", "29.90", 90, 6]]);

  // Sin Nubefact se anota el número hecho en otro sistema, al vender o después.
  await empezar(page);
  await expect(page.getByLabel("Boleta", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Conectar Nubefact" })).toHaveAttribute("href", "/dashboard/ventas/facturacion");
  await page.getByLabel(/^Número de boleta o factura/).fill(" EB01-15 ");
  expect(await accesibilidad(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("externo-nueva.png"), fullPage: true });
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000001");
  await expect(page.getByText("EB01-15", { exact: true })).toBeVisible();
  await expect(page.getByText(/no se guardó el número/)).toHaveCount(0);
  await page.getByText("Corregir el número").click();
  await page.getByLabel(/^Número de boleta o factura/).fill("EB01-16");
  await page.getByRole("button", { name: "Guardar número" }).click();
  await expect(page.getByText("EB01-16", { exact: true })).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("externo-venta.png"), fullPage: true });
  await page.goto("/dashboard/ventas?q=eb01-16");
  await expect(page.getByRole("link", { name: "V-000001" })).toBeVisible();
  await empezar(page);
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000002");
  await expect(page.getByRole("link", { name: "Conectar Nubefact" })).toBeVisible();
  const sinNumero = page.url().split("?")[0];

  await page.goto("/dashboard/ventas/facturacion");
  await page.getByLabel("RUTA").fill(`${URL_PROVEEDORES}/api/v1/${cuenta}`);
  await page.getByLabel("TOKEN").fill("token-de-prueba");
  for (const [c, v] of [["Facturas", "F001"], ["Boletas", "B001"], ["Notas de crédito de facturas", "FC01"], ["Notas de crédito de boletas", "BC01"]]) await page.getByLabel(`${c}: serie`, { exact: true }).fill(v);
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(page.getByText("Configuración guardada.").first()).toBeVisible();

  // Con un número anotado no se emite otro; sin él, la venta anterior ya se puede emitir.
  await page.goto("/dashboard/ventas?q=eb01-16");
  await page.getByRole("link", { name: "V-000001" }).click();
  await expect(h1(page)).toHaveText("V-000001");
  await expect(page.getByText("EB01-16", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Boleta", exact: true })).toHaveCount(0);
  await page.goto(sinNumero);
  await expect(page.getByRole("button", { name: "Boleta", exact: true })).toBeVisible();

  // Por defecto no emite nada.
  await empezar(page);
  await expect(page.getByLabel("Sin comprobante", { exact: true })).toBeChecked();
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000003");
  expect(await emitidos()).toEqual([]);

  // Boleta en un solo paso, con el vuelto a la vista.
  await empezar(page, "3");
  await elegir(page, "Boleta");
  await page.getByLabel("Con cuánto paga").fill("100");
  await expect(boton(page)).toHaveText(/emitir boleta de S\/\s?89\.70/);
  expect(await accesibilidad(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("elegir.png"), fullPage: true });
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000004");
  await expect(page.getByText(/Boleta B001-1 aceptada por SUNAT\. Es de prueba/)).toBeVisible();
  await expect(page.getByText(/Entrega de vuelto S\/\s?10\.30/)).toBeVisible();
  expect(await emitidos()).toMatchObject([{ tipo_de_comprobante: 2, numero: 1, total: "89.70" }]);
  expect(await accesibilidad(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("emitida.png"), fullPage: true });

  // Factura sin los datos que exige SUNAT: no registra la venta ni gasta un número.
  await empezar(page);
  await elegir(page, "Factura");
  await boton(page).click();
  await expect(page.getByText(/necesita un cliente con RUC válido/).first()).toBeVisible();
  await page.getByRole("button", { name: "Cliente nuevo" }).click();
  await page.getByLabel("Nombre o razón social").fill("Constructora Peña");
  await page.getByLabel(/^RUC/).fill("20600695771");
  await boton(page).click();
  await expect(page.getByText(/necesita la dirección del cliente/).first()).toBeVisible();
  expect(await ventas()).toBe(4);
  await page.getByLabel(/^Dirección/).fill("Av. Uno 123");
  await boton(page).click();
  await expect(page.getByText(/Factura F001-1 aceptada por SUNAT/)).toBeVisible();
  expect((await emitidos()).at(-1)).toMatchObject({ tipo_de_comprobante: 1, numero: 1, cliente_numero_de_documento: "20600695771" });

  // Nubefact no responde: la venta vale, se avisa y el reintento no duplica.
  await modo("caido");
  await empezar(page);
  await elegir(page, "Boleta");
  await boton(page).click();
  await expect(page.getByText("La venta quedó registrada, pero la boleta está sin confirmar.")).toBeVisible();
  await modo("normal");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByText(/Boleta B001-2 aceptada por SUNAT/)).toBeVisible();
  expect(await emitidos()).toHaveLength(3);

  // Se pierde la respuesta después de emitir: volver a pulsar no emite otra.
  await empezar(page);
  await elegir(page, "Boleta");
  await page.route("**/dashboard/ventas/nueva", async (r) => { if (r.request().method() !== "POST") return r.fallback(); await r.fetch(); await r.abort(); });
  await boton(page).click();
  await expect(page.getByText("No hubo respuesta del servidor.")).toBeVisible();
  await page.unroute("**/dashboard/ventas/nueva");
  await page.reload();
  await expect(page.getByLabel("Boleta", { exact: true })).toBeChecked();
  await boton(page).click();
  await expect(page.getByText(/Ya había llegado en el intento anterior/)).toBeVisible();
  await expect(page.getByText(/Boleta B001-3 aceptada por SUNAT/)).toBeVisible();
  expect(await emitidos()).toHaveLength(4);
  expect(await ventas()).toBe(7);

  // En dólares no se ofrece, y en el celular nada se sale de la pantalla.
  await page.setViewportSize({ width: 360, height: 740 });
  await empezar(page);
  await elegir(page, "Factura");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath("celular.png"), fullPage: true });
  await page.getByText("Moneda, impuesto y nota").click();
  await page.getByLabel("Moneda", { exact: true }).selectOption("USD");
  await expect(page.getByText(/se emiten solo en soles/)).toBeVisible();
  await expect(boton(page)).not.toHaveText(/emitir/);
});
