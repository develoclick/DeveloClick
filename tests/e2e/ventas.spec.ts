import { createHmac, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { ENTORNO, SECRETO_MP, URL_PROVEEDORES } from "../emulador/entorno.mts";
import { accesibilidad, clienteNuevo, correoNuevo, cotizar, crearEmpresa, importar, registrar, sql, vigilarConsola } from "./ayuda";

const FILAS = [["Martillo 16 oz", "HER-1", "Herramientas", "unidad", "18.50", "29.90", 24, 6], ["Cemento 42.5 kg", "CEM-1", "Obra", "bolsa", "27.00", "32.50", 10, 12]];
const h1 = (p: Page) => p.getByRole("heading", { level: 1 });
const dia = (d = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(Date.now() + d * 86_400_000);
const orgDe = async (correo: string) => (await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correo]))[0].org_id;
const stock = async (org: string, sku: string) => (await sql<{ s: number }>("select stock::float s from public.products where org_id = $1 and sku = $2", [org, sku]))[0].s;

async function agregar(page: Page, q: string, cantidad: string, linea = 1) {
  await expect(async () => {
    await page.getByLabel("Agregar de tu inventario").fill("");
    await page.getByLabel("Agregar de tu inventario").fill(q);
    await page.getByRole("button", { name: new RegExp(q) }).click({ timeout: 2000 });
  }).toPass();
  await page.getByLabel(`Cantidad de la línea ${linea}`).fill(cantidad);
}
async function vender(page: Page, q: string, cantidad: string) {
  await page.goto("/dashboard/ventas/nueva");
  await agregar(page, q, cantidad);
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(h1(page)).toHaveText(/^V-/);
}

test("de la cotización a la venta al crédito, y del crédito al último abono", async ({ page }) => {
  test.setTimeout(200_000);
  const errores = vigilarConsola(page), correo = correoNuevo("vende");
  await registrar(page, correo);
  await crearEmpresa(page, "Ferretería Ventas");
  const org = await orgDe(correo);
  await importar(page, FILAS);

  // Cotización aceptada → venta, con pago mixto y saldo al crédito.
  await cotizar(page, { cliente: "Constructora Peña", productos: [["Martillo", "10"]] });
  const cotizacion = page.url();
  await page.getByRole("button", { name: "Aceptó" }).click();
  await page.getByRole("link", { name: "Convertir en venta" }).click();
  await expect(h1(page)).toHaveText(/^Vender COT-/);
  await expect(page.getByLabel("Totales")).toContainText("299.00");
  await page.getByText("Varios métodos o al crédito").click();
  await page.getByRole("button", { name: "Agregar pago" }).click();
  await page.getByLabel("Importe del pago 1").fill("400");
  await expect(page.getByText(/Los pagos superan el total por/)).toBeVisible();
  await page.getByLabel("Importe del pago 1").fill("99");
  await page.getByLabel("Método del pago 1").selectOption("wallet");
  await expect(page.getByText(/Queda debiendo/)).toContainText("200.00");
  await page.getByLabel("Debe pagar hasta").fill("");
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(page.getByText("Elige cuándo debe pagar").first()).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await page.getByLabel("Debe pagar hasta").fill(dia(15));
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(h1(page)).toHaveText("V-000001");
  const venta = page.url().split("?")[0];
  const nota = await page.request.get(`${venta}/nota`);
  expect([nota.status(), nota.headers()["content-type"], (await nota.body()).subarray(0, 5).toString()]).toEqual([200, "application/pdf", "%PDF-"]);
  expect(nota.headers()["content-disposition"]).toContain("V-000001.pdf");
  await expect(page.getByRole("link", { name: "Nota de venta PDF" })).toHaveAttribute("href", `${new URL(venta).pathname}/nota`);
  expect(await stock(org, "HER-1")).toBe(14);
  await page.goto(cotizacion);
  await expect(page.getByRole("link", { name: "V-000001" })).toBeVisible();
  await page.goto(`/dashboard/ventas/nueva?cotizacion=${cotizacion.split("/").pop()}`);
  await expect(page).toHaveURL(venta); // no se vende dos veces

  // Más de lo que hay: no se registra y dice de qué producto.
  await page.goto("/dashboard/ventas/nueva");
  await agregar(page, "Cemento", "11");
  await expect(page.getByText("Solo hay 10 en stock")).toBeVisible();
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(page.getByText("No hay stock suficiente de «Cemento 42.5 kg»").first()).toBeVisible();
  await page.getByLabel("Cantidad de la línea 1").fill("2");
  await page.getByLabel(/^Con cuánto paga/).fill("100");
  await expect(page.getByText(/Vuelto: S\/\s?35\.00/)).toBeVisible();
  // Al elegir a quien ya debe, avisa.
  await page.getByLabel("Buscar cliente (opcional)").fill("Peña");
  await page.getByRole("button", { name: /Constructora Peña/ }).click();
  await expect(page.getByText(/Ya te debe/)).toContainText("200.00");
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(h1(page)).toHaveText("V-000002");
  const segunda = page.url().split("?")[0];
  expect(await stock(org, "CEM-1")).toBe(8);

  // Cobranza: abono excesivo, abono, gestión, abono final.
  await page.goto(venta);
  await page.getByRole("link", { name: "Registrar abono" }).click();
  await expect(h1(page)).toHaveText("Constructora Peña");
  const deuda = page.url();
  await page.getByLabel(/^Importe en/).fill("250");
  await page.getByRole("button", { name: "Registrar abono" }).click();
  await expect(page.getByText("El abono supera lo que falta pagar.").first()).toBeVisible();
  await page.getByLabel(/^Importe en/).fill("50");
  await page.getByRole("button", { name: "Registrar abono" }).click();
  await expect(page.getByText("Abono registrado.").first()).toBeVisible();
  await expect(page.getByText(/Falta S\/\s?150\.00/)).toBeVisible();
  await page.getByLabel("Qué te respondió").fill("Paga el resto mañana");
  await page.getByLabel(/^Volver a llamar/).fill(dia());
  await page.getByRole("button", { name: "Guardar gestión" }).click();
  await expect(page.getByText("Gestión anotada.").first()).toBeVisible();
  await page.goto("/dashboard/cobranzas?ver=llamar");
  await expect(page.getByRole("row", { name: /Constructora Peña/ })).toContainText("150.00");

  // Con abonos no se anula la venta; anulado el abono, sí, y el stock vuelve.
  await page.goto(venta);
  await page.getByText("Anular la venta", { exact: true }).click();
  await page.getByLabel("Motivo").fill("Se equivocó de producto");
  await page.getByRole("button", { name: "Anular venta" }).click();
  await expect(page.getByText(/El cliente ya abonó a esta venta/).first()).toBeVisible();
  await page.goto(deuda);
  await page.getByText("Anular abono", { exact: true }).click();
  await page.getByLabel("Motivo").fill("Depósito rechazado");
  await page.getByRole("button", { name: "Anular este abono" }).click();
  await expect(page.getByText("Anulado: Depósito rechazado")).toBeVisible();
  await page.getByLabel(/^Importe en/).fill("200");
  await page.getByRole("button", { name: "Registrar abono" }).click();
  await expect(page.getByText("Pagada", { exact: true })).toBeVisible();

  await page.goto(segunda);
  await page.getByText("Anular la venta", { exact: true }).click();
  await page.getByLabel("Motivo").fill("Devolvió todo");
  await page.getByRole("button", { name: "Anular venta" }).click();
  await expect(page.getByText(/Motivo: Devolvió todo/)).toBeVisible();
  expect(await stock(org, "CEM-1")).toBe(10);

  // Deuda del cuaderno, ya vencida.
  await page.goto("/dashboard/cobranzas/nueva");
  await clienteNuevo(page, "Bodega Rosa");
  await page.getByLabel("De qué es la deuda").fill("Saldo del cuaderno");
  await page.getByLabel("Falta pagar").fill("80.50");
  await page.getByLabel("Fecha de la deuda").fill(dia(-60));
  await page.getByLabel("Debe pagar hasta").fill(dia(-40));
  await page.getByRole("button", { name: "Guardar deuda" }).click();
  await expect(page.getByText("40 días de atraso")).toBeVisible();
  const vieja = page.url();

  // Reportes: solo cuenta la venta vigente. 299 / 1.18 = 253.39 − 185 de costo.
  await page.goto("/dashboard/ventas/reportes");
  await expect(page.getByText("Vendido", { exact: true }).locator("..")).toContainText("299.00");
  await expect(page.getByText("Ganancia bruta", { exact: true }).locator("..")).toContainText("68.39");
  expect(await (await page.request.get("/dashboard/ventas/exportar?formato=csv")).text()).toMatch(/V-000002.*Anulada/);
  expect(await (await page.request.get("/dashboard/cobranzas/exportar?formato=csv")).text()).toMatch(/Bodega Rosa.*Vencida.*40/);
  expect((await page.request.get("/dashboard/ventas/exportar?formato=xlsx")).status()).toBe(200);

  const cliente = await sql<{ id: string }>("select id from public.customers where org_id = $1 and name = 'Constructora Peña'", [org]);
  for (const r of ["", "/ventas", "/ventas/nueva", "/ventas/reportes", "/cobranzas", "/cobranzas/nueva", `/clientes/${cliente[0].id}`, ...[venta, segunda, deuda, vieja].map((x) => x.split("/dashboard")[1])]) {
    expect((await page.goto(`/dashboard${r}`))!.status(), r).toBe(200);
    expect(await accesibilidad(page), r).toEqual([]);
  }
  expect(errores).toEqual([]);
});

test("otra empresa no ve ventas ni deudas; solo lectura no registra; en el celular cabe", async ({ browser }) => {
  test.setTimeout(100_000);
  const nuevo = async (o = {}) => (await browser.newContext(o)).newPage();
  const [dueno, lector, ajeno] = await Promise.all([nuevo(), nuevo({ viewport: { width: 375, height: 780 } }), nuevo()]);
  const [cDueno, cLector] = [correoNuevo("dv"), correoNuevo("lv")];
  await registrar(dueno, cDueno);
  await crearEmpresa(dueno, "Empresa V");
  const org = await orgDe(cDueno);
  await importar(dueno, FILAS);
  await vender(dueno, "Martillo", "1");
  const url = dueno.url().split("?")[0];

  await registrar(ajeno, correoNuevo("av"));
  await crearEmpresa(ajeno, "Empresa W");
  await ajeno.context().addCookies([{ name: "dc_empresa", value: org, domain: "localhost", path: "/" }]);
  await ajeno.goto(url);
  await expect(ajeno.getByText("V-000001")).toHaveCount(0);
  expect((await ajeno.request.get(`${url}/nota`)).status()).toBe(404);
  expect((await (await nuevo()).request.get(`${url}/nota`, { maxRedirects: 0 })).status()).toBe(307);
  expect(await (await ajeno.request.get("/dashboard/ventas/exportar?formato=csv")).text()).not.toContain("V-000001");

  await registrar(lector, cLector);
  await sql("insert into public.memberships (org_id, user_id, role, email) select $1, id, 'viewer', email from auth.users where email = $2", [org, cLector]);
  await lector.goto(url);
  await expect(h1(lector)).toHaveText("V-000001");
  await expect(lector.getByRole("button", { name: /Anular|Boleta|Factura|Emitir/ })).toHaveCount(0);
  await lector.goto("/dashboard/ventas/nueva");
  await expect(lector).toHaveURL(/\/ventas$/);
  await expect(lector.getByRole("link", { name: "Ventas", exact: true }).first()).toBeInViewport();
  for (const r of ["/ventas", "/ventas/reportes", "/cobranzas", url.split("/dashboard")[1]]) {
    await lector.goto(`/dashboard${r}`);
    expect(await lector.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0);
  }
});

test("comprobantes: boleta, factura, red caída sin duplicar, nota de crédito y baja", async ({ page }) => {
  test.setTimeout(120_000);
  const correo = correoNuevo("factura"), cuenta = randomUUID();
  const modo = (m: string) => fetch(`${URL_PROVEEDORES}/_modo/${cuenta}/${m}`);
  const emitidos = async () => (await (await fetch(`${URL_PROVEEDORES}/_documentos/${cuenta}`)).json()) as Record<string, unknown>[];
  await registrar(page, correo);
  await crearEmpresa(page, "Empresa que factura");
  const org = await orgDe(correo);
  await importar(page, FILAS);

  await page.goto("/dashboard/ventas/facturacion");
  await page.getByLabel("RUTA").fill("https://malo.test/api/v1/12345678");
  await page.getByLabel("TOKEN").fill("token-de-prueba");
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(page.getByText(/Copia la RUTA completa/).first()).toBeVisible();
  await expect(page.getByLabel("TOKEN")).toHaveValue("");
  await page.getByLabel("RUTA").fill(`${URL_PROVEEDORES}/api/v1/${cuenta}`);
  await page.getByLabel("TOKEN").fill("token-de-prueba");
  for (const [c, v] of [["Facturas", "F001"], ["Boletas", "B001"], ["Notas de crédito de facturas", "FC01"], ["Notas de crédito de boletas", "BC01"]]) await page.getByLabel(`${c}: serie`, { exact: true }).fill(v);
  await page.getByLabel("Boletas: siguiente número", { exact: true }).fill("41");
  await page.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(page.getByText("Configuración guardada.").first()).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await page.getByRole("link", { name: "Ver la guía paso a paso" }).click();
  await expect(h1(page)).toHaveText("Cómo configurar boletas y facturas");
  await expect(page.getByText("Desde S/ 70 al mes, con IGV")).toBeVisible();
  await expect(page.getByText(/\*\*|\{\w+\}/)).toHaveCount(0);
  expect(await accesibilidad(page)).toEqual([]);
  const medida = page.viewportSize()!;
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/guia-nubefact.png`, fullPage: true });
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/guia-nubefact-celular.png`, fullPage: true });
  await page.setViewportSize(medida);
  await page.getByRole("link", { name: "Ir a la configuración" }).click();
  await expect(page.getByLabel("RUTA")).toBeVisible();
  await page.reload();
  expect(await page.content()).not.toContain(cuenta);
  expect(JSON.stringify(await sql("select * from public.invoice_settings where org_id = $1", [org]))).not.toContain("token-de-prueba");
  expect(JSON.stringify(await sql("select * from public.audit_log where org_id = $1", [org]))).not.toContain(cuenta);

  // Boleta sin cliente.
  await vender(page, "Martillo", "3");
  await page.getByRole("button", { name: "Factura" }).click();
  await expect(page.getByText(/necesita un cliente con RUC válido/).first()).toBeVisible();
  await page.getByRole("button", { name: "Boleta" }).click();
  await expect(page.getByText("Boleta B001-41")).toBeVisible();
  await expect(page.getByText("Aceptado por SUNAT").first()).toBeVisible();
  await expect(page.getByText(/De prueba: no tiene valor/)).toBeVisible();
  expect(await emitidos()).toMatchObject([{ tipo_de_comprobante: 2, numero: 41, total: "89.70", total_gravada: "76.02", total_igv: "13.68", cliente_denominacion: "CLIENTE VARIOS" }]);
  expect(await accesibilidad(page)).toEqual([]);

  // Factura con la red caída después de registrar: el reintento encuentra la misma.
  await sql("insert into public.customers (org_id, name, tax_id, address) values ($1, 'Constructora Peña', '20600695771', 'Av. Uno 123')", [org]);
  await page.goto("/dashboard/ventas/nueva");
  await agregar(page, "Cemento", "2");
  await page.getByLabel("Buscar cliente (opcional)").fill("Peña");
  await page.getByRole("button", { name: /Constructora Peña/ }).click();
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(h1(page)).toHaveText("V-000002");
  await modo("caido");
  await page.getByRole("button", { name: "Factura" }).click();
  await expect(page.getByText("Sin confirmar").first()).toBeVisible();
  await modo("normal");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByText("Aceptado por SUNAT").first()).toBeVisible();
  expect((await emitidos()).filter((d) => d.tipo_de_comprobante === 1)).toMatchObject([{ serie: "F001", numero: 1, cliente_tipo_de_documento: "6", cliente_direccion: "Av. Uno 123" }]);

  await page.getByText("Anular el comprobante").click();
  await page.getByLabel("Motivo de la nota").fill("Devolución total");
  await page.getByRole("button", { name: "Emitir nota de crédito" }).click();
  await expect(page.getByText("Nota de crédito FC01-1")).toBeVisible();
  expect((await emitidos()).at(-1)).toMatchObject({ tipo_de_comprobante: 3, tipo_de_nota_de_credito: 1, documento_que_se_modifica_serie: "F001", documento_que_se_modifica_numero: 1 });

  // SUNAT demora, se consulta y luego se da de baja.
  await modo("sunat");
  await vender(page, "Martillo", "1");
  await page.getByRole("button", { name: "Boleta" }).click();
  await expect(page.getByText("Enviado, falta SUNAT").first()).toBeVisible();
  await page.getByText("Anular el comprobante").click();
  await expect(page.getByLabel("Motivo de la nota")).toBeVisible();
  await expect(page.getByLabel("Motivo de la baja")).toHaveCount(0);
  await modo("normal");
  await page.getByRole("button", { name: "Consultar estado" }).click();
  await expect(page.getByText("Aceptado por SUNAT").first()).toBeVisible();
  const darDeBaja = async () => {
    if (!(await page.getByLabel("Motivo de la baja").isVisible())) await page.getByText("Anular el comprobante").click();
    await page.getByLabel("Motivo de la baja").fill("Error de precio");
    await page.getByRole("button", { name: "Comunicar baja" }).click();
    await expect(page.getByText("Baja en trámite").first()).toBeVisible();
  };
  // Si SUNAT rechaza la baja, el comprobante vuelve a estar vigente y se puede repetir.
  await modo("sinbaja");
  await darDeBaja();
  await page.getByRole("button", { name: "Consultar estado" }).click();
  await expect(page.getByText(/SUNAT no aceptó la baja, así que el comprobante sigue vigente/).first()).toBeVisible();
  await expect(page.getByText("Aceptado por SUNAT").first()).toBeVisible();
  await modo("normal");
  await darDeBaja();
  await page.getByRole("button", { name: "Consultar estado" }).click();
  await expect(page.getByText("Anulado", { exact: true })).toBeVisible();

  await page.goto("/dashboard/ventas/comprobantes");
  await expect(page.getByRole("row")).toHaveCount(5);
  expect(await accesibilidad(page)).toEqual([]);
});

test("suscripción: solo un cobro confirmado y firmado activa el plan", async ({ page, request }) => {
  test.setTimeout(90_000);
  const correo = correoNuevo("paga");
  const avisar = (tema: string, id: string, secreto = SECRETO_MP) => {
    const ts = Date.now(), peticion = randomUUID();
    const v1 = createHmac("sha256", secreto).update(`id:${id};request-id:${peticion};ts:${ts};`).digest("hex");
    return request.post(`/api/pagos/mercadopago?data.id=${id}&type=${tema}`, { headers: { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": peticion }, data: { type: tema, data: { id } } });
  };
  const cobro = async (preapproval_id: string, transaction_amount: string, status: string) =>
    ((await (await fetch(`${URL_PROVEEDORES}/_cobro`, { method: "POST", body: JSON.stringify({ preapproval_id, transaction_amount, currency_id: "PEN", status: "processed", debit_date: new Date().toISOString(), payment: { id: 1, status } }) })).json()) as { id: string }).id;
  const planes = (org: string) => sql("select plan_id, status from public.subscriptions where org_id = $1 and status <> 'expired' order by created_at", [org]);

  await registrar(page, correo);
  await crearEmpresa(page, "Empresa que paga");
  const org = await orgDe(correo);
  await page.goto("/dashboard/suscripcion");
  await expect(page.getByLabel("Correo de tu cuenta de Mercado Pago")).toHaveValue(correo);
  expect(await accesibilidad(page)).toEqual([]);
  const pagar = async (con: string) => {
    await page.goto("/dashboard/suscripcion");
    await page.getByLabel("Plan", { exact: true }).selectOption("business");
    await page.getByLabel("Correo de tu cuenta de Mercado Pago").fill(con);
    await page.getByRole("button", { name: "Pagar con Mercado Pago" }).click();
  };
  const enMercadoPago = async () => {
    await expect(page.getByRole("heading", { name: "Mercado Pago falso" })).toBeVisible();
    return page.url().split("?")[0].split("/").pop()!;
  };
  const suscripcion = async (id: string) => (await fetch(`${URL_PROVEEDORES}/_suscripcion/${id}`)).json();
  // Mercado Pago rechaza el correo: se dice qué revisar.
  await pagar("rechazado@prueba.test");
  await expect(page.getByText("Revisa que sea el correo de tu cuenta de Mercado Pago").first()).toBeVisible();
  // Corregir el correo da un enlace nuevo y anula el anterior.
  await pagar(`otro-${correo}`);
  const viejo = await enMercadoPago();
  await pagar(correo);
  const ref = await enMercadoPago();
  expect(ref).not.toBe(viejo);
  expect(await suscripcion(viejo)).toMatchObject({ status: "cancelled" });
  expect(await (await fetch(`${URL_PROVEEDORES}/_suscripcion/${ref}`)).json()).toMatchObject({ payer_email: correo, status: "pending", auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: 109, currency_id: "PEN" } });

  // Ya autorizada, aunque el aviso no haya llegado: no se abre un segundo pago.
  const cabeceras = { Authorization: `Bearer ${ENTORNO.MERCADOPAGO_ACCESS_TOKEN}` };
  const poner = (status: string) => fetch(`${URL_PROVEEDORES}/preapproval/${ref}`, { method: "PUT", headers: cabeceras, body: JSON.stringify({ status }) });
  await poner("authorized");
  await pagar(correo);
  await expect(page.getByText(/Ya autorizaste este pago/).first()).toBeVisible();
  await poner("pending");

  // Volver a la página no activa nada, tampoco un aviso sin firma ni un cobro por menos.
  await page.goto("/dashboard/suscripcion?pago=recibido");
  await expect(page.getByText(/se activa cuando Mercado Pago nos lo confirme/)).toBeVisible();
  const bueno = await cobro(ref, "109.00", "approved");
  expect((await avisar("subscription_authorized_payment", bueno, "otro")).status()).toBe(401);
  expect((await request.post(`/api/pagos/mercadopago?data.id=${bueno}&type=subscription_authorized_payment`)).status()).toBe(401);
  expect(await (await avisar("subscription_authorized_payment", await cobro(ref, "1.00", "approved"))).json()).toEqual({ resultado: "no_coincide" });
  expect(await (await avisar("subscription_authorized_payment", await cobro("otra", "109.00", "approved"))).json()).toEqual({ resultado: "desconocido" });
  expect(await planes(org)).toMatchObject([{ status: "trialing" }]);

  expect(await (await avisar("subscription_authorized_payment", bueno)).json()).toEqual({ resultado: "aplicado" });
  expect(await (await avisar("subscription_authorized_payment", bueno)).json()).toEqual({ resultado: "repetido" });
  expect(await planes(org)).toEqual([{ plan_id: "business", status: "active" }]);
  expect((await avisar("subscription_authorized_payment", "999")).status()).toBe(500); // la API falló: que reintente
  expect(await (await avisar("payment", "123")).json()).toEqual({ resultado: "ignorado" });
  await avisar("subscription_authorized_payment", await cobro(ref, "109.00", "rejected"));
  expect(await planes(org)).toEqual([{ plan_id: "business", status: "past_due" }]);

  await page.goto("/dashboard/suscripcion");
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancelar suscripción" }).click();
  await expect(page.getByText(/Cancelado; puedes usarlo hasta/)).toBeVisible();
  expect(await planes(org)).toEqual([{ plan_id: "business", status: "canceled" }]);
  expect(await (await fetch(`${URL_PROVEEDORES}/_suscripcion/${ref}`)).json()).toMatchObject({ status: "cancelled" });
});
