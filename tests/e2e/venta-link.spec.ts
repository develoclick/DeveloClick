import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { URL_PROVEEDORES } from "../emulador/entorno.mts";
import { accesibilidad, clienteNuevo, correoNuevo, crearEmpresa, importar, ipNueva, registrar, sql, vigilarConsola } from "./ayuda";

const FOTOS = process.env.FOTOS;
const foto = async (p: Page, n: string) => { if (FOTOS) await p.screenshot({ path: `${FOTOS}/${n}.png`, fullPage: true }); };
const h1 = (p: Page) => p.getByRole("heading", { level: 1 });
const boton = (p: Page) => p.getByRole("button", { name: /^Registrar venta/ });
const elegir = (p: Page, t: string) => p.locator("label").filter({ hasText: new RegExp(`^${t}$`) }).click();
const sinDesborde = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function empezar(page: Page, cantidad = "2") {
  await page.goto("/dashboard/ventas/nueva");
  await expect(async () => {
    await page.getByLabel("Agregar de tu inventario").fill("");
    await page.getByLabel("Agregar de tu inventario").fill("Martillo");
    await page.getByRole("button", { name: /Martillo/ }).click({ timeout: 2000 });
  }).toPass();
  await page.getByLabel("Cantidad de la línea 1").fill(cantidad);
}
async function avisar(p: Page, operacion: string) {
  await p.getByLabel("Número de operación").fill(operacion);
  await p.getByLabel("Tu nombre").fill("Cliente de Prueba");
  await p.getByRole("button", { name: "Ya pagué, avisar" }).click();
  await expect(p.getByText("Aviso enviado")).toBeVisible();
}

test("vender con link: el cliente ve su compra, paga, y al confirmar sale la boleta", async ({ page, browser }) => {
  test.setTimeout(170_000);
  const errores = vigilarConsola(page), correo = correoNuevo("ventalink"), nubefact = randomUUID();
  const emitidos = async () => (await (await fetch(`${URL_PROVEEDORES}/_documentos/${nubefact}`)).json()) as Record<string, unknown>[];
  await registrar(page, correo);
  await crearEmpresa(page, "Negocio Venta Link");
  await importar(page, [["Martillo 16 oz", "HER-1", "Herramientas", "unidad", "18.50", "29.90", 90, 6]]);
  const [{ org_id: org }] = await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correo]);
  await page.goto("/dashboard/ventas/facturacion");
  await page.getByLabel("RUTA").fill(`${URL_PROVEEDORES}/api/v1/${nubefact}`);
  await page.getByLabel("TOKEN").fill("token-de-prueba");
  await page.getByLabel("Esta cuenta de Nubefact es").selectOption("real");
  for (const [c, v] of [["Facturas", "F001"], ["Boletas", "B001"], ["Notas de crédito de facturas", "FC01"], ["Notas de crédito de boletas", "BC01"]]) await page.getByLabel(`${c}: serie`, { exact: true }).fill(v);
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(page.getByText("Configuración guardada.").first()).toBeVisible();

  // Sin una cuenta donde recibir lo dice, y no registra nada.
  await empezar(page);
  await elegir(page, "Cobrar con link");
  await expect(page.getByText(/Falta una cuenta donde recibir PEN/)).toBeVisible();
  await boton(page).click();
  await expect(page.getByText(/Falta una cuenta que reciba esa moneda/).first()).toBeVisible();
  await page.goto("/dashboard/links/cuentas");
  await page.getByLabel("Cómo se llama").fill("Yape");
  await page.getByLabel("A nombre de").fill("Negocio de Prueba");
  await page.getByLabel("Número de celular o de cuenta").fill("900 000 001");
  await page.getByRole("button", { name: "Agregar cuenta" }).click();
  await expect(page.getByText("Cuenta agregada.").first()).toBeVisible();

  // Vuelve y la venta sigue ahí. Falta el cliente.
  await page.goto("/dashboard/ventas/nueva");
  await expect(page.getByText("Recuperamos la venta que no terminaste.")).toBeVisible();
  await expect(page.getByLabel("Cobrar con link", { exact: true })).toBeChecked();
  await elegir(page, "Boleta");
  await expect(page.getByText("Se emite sola cuando confirmes el pago.")).toBeVisible();
  await boton(page).click();
  await expect(page.getByText("Elige a quién le mandas el link").first()).toBeVisible();
  await clienteNuevo(page, "Clienta Reservada");
  await expect(boton(page)).toHaveText(/^Registrar venta y crear link de S\/\s?59\.80/);
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "vl-nueva");
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000001");
  const venta = page.url().split("?")[0];
  await expect(page.getByText("Esperando pago", { exact: true })).toBeVisible();
  await expect(page.getByText("Al confirmar el pago se emite la boleta.")).toBeVisible();
  // Espera un pago: no es un crédito que se le dio al cliente.
  await expect(page.getByText("Por cobrar con link", { exact: true })).toBeVisible();
  await expect(page.getByText("Al crédito", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Registrar abono" })).toHaveCount(0);
  // Emitir antes del pago pide un paso más.
  await expect(page.getByRole("button", { name: "Boleta", exact: true })).toBeHidden();
  expect(await emitidos()).toEqual([]);
  expect((await sql<{ s: number }>("select stock::float s from public.products where org_id = $1", [org]))[0].s).toBe(88);
  const url = (await page.getByRole("link", { name: "Ver lo que ve tu cliente" }).getAttribute("href"))!;
  expect(decodeURIComponent((await page.getByRole("link", { name: "Enviar link por WhatsApp" }).getAttribute("href"))!)).toContain(url);
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "vl-venta");

  // El cliente, en su celular y sin cuenta.
  const p = await (await browser.newContext({ viewport: { width: 360, height: 740 }, extraHTTPHeaders: ipNueva() })).newPage(), fallos = vigilarConsola(p);
  await p.goto(url);
  await expect(p.getByText("Martillo 16 oz")).toBeVisible();
  await expect(p.getByLabel("Totales")).toContainText("59.80");
  expect(await p.content()).not.toContain("Clienta Reservada");
  await sinDesborde(p);
  expect(await accesibilidad(p)).toEqual([]);
  await foto(p, "vl-cliente");
  await avisar(p, "555001");
  expect(await emitidos()).toEqual([]); // avisar no emite nada

  await page.goto("/dashboard/ventas?ver=por-confirmar");
  await expect(page.getByText("Pago por confirmar", { exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Sin comprobante Boleta al confirmar el pago" })).toBeVisible();
  await page.getByRole("link", { name: "V-000001" }).click();
  await page.getByRole("link", { name: "Revisar y confirmar" }).click();
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(page.getByText("Pago confirmado y comprobante emitido.").first()).toBeVisible();
  // Pagada de una vez: al contado, sin cuotas.
  expect(await emitidos()).toMatchObject([{ tipo_de_comprobante: 2, total: "59.80", medio_de_pago: "" }]);
  await page.getByRole("link", { name: "Venta", exact: true }).click();
  await expect(page.getByText("Pagada", { exact: true })).toBeVisible();
  await expect(page.getByText("Pagado después", { exact: true })).toBeVisible();
  await expect(page.getByText("Aceptado por SUNAT")).toBeVisible();
  await foto(page, "vl-pagada");
  await p.reload();
  await expect(p.getByText("Pago confirmado").first()).toBeVisible();
  await expect(p.getByRole("link", { name: /Ver tu boleta B001-1/ })).toHaveAttribute("href", /^http/);
  await foto(p, "vl-cliente-pagado");

  // Si Nubefact no responde al confirmar, el pago vale y el comprobante se reintenta.
  await empezar(page, "1");
  await elegir(page, "Cobrar con link");
  await elegir(page, "Boleta");
  await clienteNuevo(page, "Cliente Dos");
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000002");
  const segunda = page.url().split("?")[0];
  await page.getByRole("link", { name: "Ya me pagó, confirmar" }).click();
  await fetch(`${URL_PROVEEDORES}/_modo/${nubefact}/caido`);
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(page.getByText(/El pago quedó confirmado, pero falta el comprobante\. Quedó sin confirmar/).first()).toBeVisible();
  await fetch(`${URL_PROVEEDORES}/_modo/${nubefact}/normal`);
  await page.goto(segunda);
  await expect(page.getByText("Pagada", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByText("Aceptado por SUNAT")).toBeVisible();
  expect(await emitidos()).toHaveLength(2);

  // Entrega antes de cobrar: el dueño la emite y no se repite al confirmar.
  await empezar(page, "1");
  await elegir(page, "Cobrar con link");
  await elegir(page, "Boleta");
  await expect(page.getByText("Se emite sola cuando confirmes el pago.")).toBeVisible();
  await expect(page.getByText("Cuándo se emite")).toHaveCount(0);
  await clienteNuevo(page, "Cliente Tres");
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000003");
  const tercera = page.url().split("?")[0], corta = await (await browser.newContext({ extraHTTPHeaders: ipNueva() })).newPage(), deEmpleado = correoNuevo("empleado");
  // Un empleado no puede: ni ve la opción.
  await registrar(corta, deEmpleado);
  await expect(corta).toHaveURL(/\/empezar/);
  await sql("insert into public.memberships (org_id, user_id, role, email) select $1, id, 'employee', email from auth.users where email = $2", [org, deEmpleado]);
  await corta.goto(tercera);
  await expect(corta.getByText(/pide al dueño o a un administrador que lo emita/)).toBeVisible();
  await expect(corta.getByText("Ya entregué: emitir antes del pago")).toHaveCount(0);
  await expect(corta.getByRole("button", { name: "Boleta", exact: true })).toHaveCount(0);
  await foto(corta, "vl-empleado");
  // El dueño sí, pero tiene que marcar la entrega.
  await page.getByText("Ya entregué: emitir antes del pago").click();
  await page.getByRole("button", { name: "Boleta", exact: true }).click();
  await expect(page.getByText(/marca que ya entregaste el producto/).first()).toBeVisible();
  expect(await emitidos()).toHaveLength(2);
  await page.getByLabel("Confirmo que ya entregué el producto").check();
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "vl-entregado");
  await page.getByRole("button", { name: "Boleta", exact: true }).click();
  await expect(page.getByText(/Emitido antes del pago por .*: confirmó la entrega/)).toBeVisible();
  await expect(page.getByText("Aceptado por SUNAT")).toBeVisible();
  await page.getByRole("link", { name: "Ya me pagó, confirmar" }).click();
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(page.getByText("Pago confirmado.").first()).toBeVisible();
  expect(await emitidos()).toHaveLength(3);

  // La lista dice qué comprobante tiene cada venta, y la descarga también.
  await empezar(page, "1");
  await clienteNuevo(page, "Cliente Cuatro");
  await elegir(page, "Sin comprobante");
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000004");
  await page.goto("/dashboard/ventas");
  for (const [v, c] of [["V-000001", "Boleta B001-1"], ["V-000003", "Boleta B001-3"], ["V-000004", "Sin comprobante"]]) await expect(page.getByRole("row").filter({ hasText: v }).getByRole("cell", { name: c, exact: true })).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "vl-lista");
  expect(await (await page.request.get("/dashboard/ventas/exportar?formato=csv")).text()).toMatch(/V-000001.*Boleta B001-1/);

  await page.getByRole("link", { name: "Sin comprobante", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "V-000004" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "V-000001" })).toHaveCount(0);
  await foto(page, "vl-sin-comprobante");
  const soloFaltan = await (await page.request.get("/dashboard/ventas/exportar?ver=sin-comprobante&formato=csv")).text();
  expect(soloFaltan).toContain("V-000004");
  expect(soloFaltan).not.toContain("V-000001");

  // En el celular nada se sale.
  await page.setViewportSize({ width: 360, height: 740 });
  for (const r of [venta, "/dashboard/ventas"]) { await page.goto(r); await sinDesborde(page); }
  await expect(page.getByText("Boleta B001-1").filter({ visible: true })).toBeVisible();
  await foto(page, "vl-lista-celular");
  await empezar(page, "1");
  await elegir(page, "Cobrar con link");
  await elegir(page, "Boleta");
  await sinDesborde(page);
  await foto(page, "vl-nueva-celular");
  expect(errores).toEqual([]);
  expect(fallos).toEqual([]);
});

test("una venta al crédito genera su link después; anularla lo cierra, salvo con un aviso sin revisar", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await registrar(page, correoNuevo("creditolink"));
  await crearEmpresa(page, "Negocio Crédito Link");
  await importar(page, [["Martillo 16 oz", "HER-1", "Herramientas", "unidad", "18.50", "29.90", 90, 6]]);
  await page.goto("/dashboard/links/cuentas");
  await page.getByLabel("Cómo se llama").fill("Plin");
  await page.getByLabel("A nombre de").fill("Negocio de Prueba");
  await page.getByLabel("Número de celular o de cuenta").fill("900 000 002");
  await page.getByRole("button", { name: "Agregar cuenta" }).click();
  await expect(page.getByText("Cuenta agregada.").first()).toBeVisible();
  await empezar(page, "10");
  await page.getByText("Varios métodos o al crédito").click();
  await page.getByRole("button", { name: "Agregar pago" }).click();
  await page.getByLabel("Importe del pago 1").fill("99");
  await clienteNuevo(page, "Bodega Uno");
  await boton(page).click();
  await expect(h1(page)).toHaveText("V-000001");
  await expect(page.getByText("Pagada en parte", { exact: true })).toBeVisible();
  await page.getByText("Generar link de pago").click();
  await page.getByRole("button", { name: "Crear link" }).click();
  await expect(page.getByText("Link de pago listo")).toBeVisible();
  const url = (await page.getByRole("link", { name: "Ver lo que ve tu cliente" }).getAttribute("href"))!;
  const p = await (await browser.newContext({ extraHTTPHeaders: ipNueva() })).newPage();
  await p.goto(url);
  await expect(p.getByLabel("Totales")).toContainText("299.00");
  await expect(p.getByLabel("Totales")).toContainText("200.00");
  await avisar(p, "777001");
  await page.reload();
  await page.getByText("Anular la venta").click();
  await page.getByLabel("Motivo").fill("Se arrepintió");
  await page.getByRole("button", { name: "Anular venta" }).click();
  await expect(page.getByText(/avisó que pagó\. Confirma o rechaza/).first()).toBeVisible();
  await page.getByRole("link", { name: "Revisar y confirmar" }).click();
  await page.getByText("El dinero no llegó").click();
  await page.getByLabel("Qué pasó").fill("No figura");
  await page.getByRole("button", { name: "Rechazar aviso" }).click();
  await expect(page.getByText("No confirmado: No figura")).toBeVisible();
  await page.getByRole("link", { name: "Venta", exact: true }).click();
  await page.getByText("Anular la venta").click();
  await page.getByLabel("Motivo").fill("Se arrepintió");
  await page.getByRole("button", { name: "Anular venta" }).click();
  await expect(page.getByText(/^Anulada el/)).toBeVisible();
  await p.reload();
  await expect(p.getByText("Este link ya no está vigente")).toBeVisible();
  await expect(p.getByText("900 000 002")).toHaveCount(0);
});
