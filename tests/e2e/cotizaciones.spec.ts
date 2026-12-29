import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { accesibilidad, clienteNuevo, correoNuevo, cotizar, crearEmpresa, importar, registrar, sql, vigilarConsola } from "./ayuda";

const FILAS = [["Martillo 16 oz", "HER-1", "Herramientas", "unidad", "18.50", "29.90", 24, 6], ["Cemento 42.5 kg", "CEM-1", "Obra", "bolsa", "27.00", "32.50", 10, 12]];
const h1 = (p: Page) => p.getByRole("heading", { level: 1 });

async function pdf(page: Page) {
  const enlace = page.getByRole("link", { name: /PDF/ });
  const [d] = await Promise.all([page.waitForEvent("download"), enlace.click()]);
  const b = readFileSync(await d.path());
  expect(b.subarray(0, 5).toString()).toBe("%PDF-");
  return { nombre: d.suggestedFilename(), bytes: b, doc: await PDFDocument.load(b, { updateMetadata: false }) };
}

test("de la cuenta nueva a la cotización aceptada", async ({ page }) => {
  test.setTimeout(100_000);
  const errores = vigilarConsola(page);
  await registrar(page, correoNuevo("cotiza"));
  await crearEmpresa(page, "Ferretería Ñandú");
  await importar(page, FILAS);

  // Ajustes y logo grande: el navegador lo reduce antes de enviarlo.
  await page.goto("/dashboard/cotizaciones/ajustes");
  await expect(page.getByLabel("Porcentaje")).toHaveValue("18");
  await page.getByLabel("Empezar desde el número").fill("1350");
  await page.getByLabel("Tus precios").selectOption("no");
  await page.getByLabel(/Condiciones habituales/).fill("Pago al contado.\nEntrega en 48 horas.");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados").first()).toBeVisible();
  await expect(page.getByLabel("Tus precios")).toHaveValue("no");
  const foto = await page.screenshot({ fullPage: true });
  await page.getByLabel("Elegir imagen").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: foto });
  await expect(page.getByAltText("Logo de la empresa")).toBeVisible();
  await page.getByRole("button", { name: "Guardar logo" }).click();
  await expect(page.getByText("Logo guardado.").first()).toBeVisible();
  await page.getByLabel("Elegir imagen").setInputFiles({ name: "falso.png", mimeType: "image/png", buffer: Buffer.from("no soy una imagen") });
  await expect(page.getByText("No pudimos abrir ese archivo")).toBeVisible();

  // Un error de validación no pierde nada de lo escrito.
  await page.goto("/dashboard/cotizaciones/nueva");
  await clienteNuevo(page, "Constructora Peña");
  await page.getByLabel(/^RUC/).fill("20123456789");
  await page.getByLabel(/^Correo/).fill("incompleto");
  const producto = page.getByLabel("Agregar de tu inventario");
  await producto.fill("CEM-1");
  await producto.press("Enter"); // como un lector de códigos
  await expect(page.getByLabel("Descripción de la línea 1")).toHaveValue("Cemento 42.5 kg");
  await expect(page.getByLabel("Precio unitario de la línea 1")).toHaveValue("32.5");
  await page.getByLabel("Cantidad de la línea 1").fill("20");
  await expect(page.getByText("Solo hay 10 en stock")).toBeVisible();
  await page.getByRole("button", { name: "Agregar línea libre" }).click();
  await page.getByLabel("Descripción de la línea 2").fill("Flete a obra");
  await page.getByLabel("Descuento % de la línea 2").fill("10");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("Revisa los campos marcados").first()).toBeVisible();
  await expect(page.getByText("Revisa el correo").first()).toBeVisible();
  await expect(page.getByText("Escribe el precio").first()).toBeVisible();
  await expect(page.getByLabel("Cantidad de la línea 1")).toHaveValue("20");
  await expect(page.getByLabel("Tus precios")).toHaveValue("no");
  await page.getByLabel(/^Correo/).fill("obras@prueba.test");
  await page.getByLabel("Precio unitario de la línea 2").fill("100");
  // 20 × 32.50 + 100 − 10 % = 740; IGV 133.20
  await expect(page.getByLabel("Totales")).toContainText("873.20");
  expect(await accesibilidad(page)).toEqual([]);
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(h1(page)).toHaveText("Borrador");
  await expect(page.getByLabel("Totales")).toContainText("873.20");
  expect((await pdf(page)).nombre).toBe("borrador.pdf");

  // Editar conserva las líneas y permite cambiarlas.
  await page.getByRole("link", { name: "Editar", exact: true }).click();
  await expect(page.getByLabel("Descripción de la línea 2")).toHaveValue("Flete a obra");
  await expect(async () => {
    await page.getByRole("button", { name: "Quitar la línea 2" }).click({ timeout: 500 });
    await expect(page.getByLabel("Descripción de la línea 2")).toHaveCount(0, { timeout: 300 });
  }).toPass();
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByLabel("Totales")).toContainText("767.00");

  await page.getByRole("button", { name: "Emitir cotización" }).click();
  await expect(h1(page)).toHaveText("COT-001350");
  const emitida = await pdf(page);
  expect(emitida.nombre).toBe("COT-001350.pdf");
  expect(emitida.doc.getTitle()).toBe("Cotización COT-001350");
  const url = page.url();
  await page.goto(`${url}/editar`);
  await expect(page).toHaveURL(url); // ya no se edita

  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
  await page.getByLabel("Próxima acción").fill("Llamar a obra");
  await page.getByRole("button", { name: "Guardar seguimiento" }).click();
  await expect(page.getByText("Elige cuándo hacerlo").first()).toBeVisible();
  await page.getByLabel("Cuándo").fill(hoy);
  await page.getByRole("button", { name: "Guardar seguimiento" }).click();
  await expect(page.getByText("Seguimiento guardado.").first()).toBeVisible();
  await page.goto("/dashboard/cotizaciones?ver=seguimiento");
  await expect(page.getByRole("row", { name: /Constructora Peña/ })).toContainText("COT-001350");

  // Nueva versión, y aceptación.
  await page.goto(url);
  await page.getByRole("button", { name: "Crear nueva versión" }).click();
  await expect(page).toHaveURL(/\/editar$/);
  await page.getByLabel("Cantidad de la línea 1").fill("30");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByLabel("Totales")).toContainText("1,150.50");
  await page.getByRole("button", { name: "Emitir cotización" }).click();
  await expect(h1(page)).toHaveText("COT-001350-V2");
  await page.getByRole("button", { name: "Aceptó" }).click();
  await expect(page.getByText(/Registrado el/)).toBeVisible();
  await page.getByRole("link", { name: /Versión 1/ }).click();
  await expect(page.getByText("Esta versión fue reemplazada")).toBeVisible();
  // Cotizar no mueve el inventario.
  expect(await sql("select stock::float s from public.products where sku = 'CEM-1' and org_id = (select org_id from public.quotes where id = $1)", [url.split("/").pop()])).toEqual([{ s: 10 }]);

  // Duplicar parte de cero en número y conserva las líneas; el borrador se puede borrar.
  await page.getByRole("button", { name: "Duplicar" }).click();
  await expect(page).toHaveURL(/\/editar$/);
  await expect(page.getByLabel("Cantidad de la línea 1")).toHaveValue("20");
  await page.getByRole("link", { name: "Volver a la cotización" }).click();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Eliminar borrador" }).click();
  await expect(page).toHaveURL(/\/cotizaciones$/);

  const csv = await (await page.request.get("/dashboard/cotizaciones/exportar?formato=csv")).text();
  expect(csv).toContain("COT-001350-V2");
  expect(csv).not.toContain("Reemplazada");

  await page.goto("/dashboard/clientes?q=peña");
  await page.getByRole("link", { name: "Constructora Peña" }).click();
  await expect(page.getByRole("link", { name: "COT-001350-V2" })).toBeVisible();
  await page.goto("/dashboard/clientes/nuevo");
  await page.getByLabel("Nombre o razón social").fill("Otra con el mismo RUC");
  await page.getByLabel(/^RUC/).fill("20123456789");
  await page.getByRole("button", { name: "Guardar cliente" }).click();
  await expect(page.getByText("Ya tienes un cliente con esa identificación").first()).toBeVisible();

  for (const r of ["", "/cotizaciones", "/cotizaciones/ajustes", "/clientes", "/clientes/nuevo", url.split("/dashboard")[1]]) {
    expect((await page.goto(`/dashboard${r}`))!.status()).toBe(200);
    expect(await accesibilidad(page), r).toEqual([]);
  }
  expect(errores).toEqual([]);
});

test("otra empresa no ve cotizaciones ni PDF, y solo lectura no modifica", async ({ browser }) => {
  test.setTimeout(90_000);
  const nuevo = async () => (await browser.newContext()).newPage();
  const [dueno, lector, ajeno] = await Promise.all([nuevo(), nuevo(), nuevo()]);
  const [cDueno, cLector] = [correoNuevo("dueno"), correoNuevo("lector")];
  await registrar(dueno, cDueno);
  await crearEmpresa(dueno, "Empresa A");
  await importar(dueno, FILAS);
  await cotizar(dueno, { cliente: "Cliente reservado", productos: [["Martillo", "2"]] });
  const url = dueno.url(), cliente = (await dueno.getByRole("link", { name: "Cliente reservado" }).getAttribute("href"))!;

  await registrar(ajeno, correoNuevo("ajeno"));
  await crearEmpresa(ajeno, "Empresa B");
  const [{ org_id }] = await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [cDueno]);
  await ajeno.context().addCookies([{ name: "dc_empresa", value: org_id, domain: "localhost", path: "/" }]);
  expect((await ajeno.request.get(`${url}/pdf`)).status()).toBe(404);
  for (const r of [url, `${url}/editar`, cliente]) {
    await ajeno.goto(r);
    await expect(ajeno.getByText("Cliente reservado")).toHaveCount(0);
  }
  expect(await (await ajeno.request.get("/dashboard/cotizaciones/exportar?formato=csv")).text()).not.toContain("reservado");

  await registrar(lector, cLector);
  await sql("insert into public.memberships (org_id, user_id, role, email) select $1, id, 'viewer', email from auth.users where email = $2", [org_id, cLector]);
  await lector.goto(url);
  await expect(h1(lector)).toHaveText("COT-000001");
  await expect(lector.getByRole("button", { name: /Aceptó|Rechazó|Duplicar|Crear|Guardar/ })).toHaveCount(0);
  for (const r of ["/dashboard/cotizaciones/nueva", "/dashboard/cotizaciones/ajustes"]) {
    await lector.goto(r);
    await expect(lector).toHaveURL(/\/cotizaciones$/);
  }
  const sinSesion = await (await browser.newContext()).request.get(`${url}/pdf`, { maxRedirects: 0 });
  expect(sinSesion.status()).toBe(307);
});

test("en el celular, sin Inventario y con lista larga", async ({ browser }) => {
  test.setTimeout(90_000);
  const page = await (await browser.newContext({ viewport: { width: 375, height: 780 }, hasTouch: true })).newPage();
  const correo = correoNuevo("servicios");
  await registrar(page, correo);
  await crearEmpresa(page, "Servicios Solo Cotiza");
  await sql("update public.subscriptions set plan_id = 'cotizaciones', status = 'active' where org_id = (select org_id from public.memberships where email = $1)", [correo]);
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: "Productos" })).toHaveCount(0);
  await page.getByRole("link", { name: "Cotizar" }).click();
  await clienteNuevo(page, "Clínica 健康 🙂"); // el PDF no debe fallar con caracteres que la fuente no tiene
  await expect(page.getByLabel("Agregar de tu inventario")).toHaveCount(0);
  await page.getByLabel("Descripción de la línea 1").fill("Mantenimiento de equipos ".repeat(11).trim());
  await page.getByLabel("Precio unitario de la línea 1").fill("1,250.50");
  await expect(page.getByLabel("Totales")).toContainText("1,250.50");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(h1(page)).toHaveText("Borrador");
  const id = page.url().split("/").pop();
  await sql(`insert into public.quote_items (org_id, quote_id, position, description, unit, quantity, unit_price, total)
    select org_id, quote_id, n, 'Partida ' || n, 'servicio', 1, 10, 10 from public.quote_items, generate_series(2, 90) n where quote_id = $1 and position = 1`, [id]);
  await page.getByRole("button", { name: "Emitir cotización" }).click();
  await expect(h1(page)).toHaveText("COT-000001");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect((await pdf(page)).doc.getPageCount()).toBeGreaterThanOrEqual(4);

  await sql("update public.quotes set valid_until = current_date - 5 where id = $1", [id]);
  await page.goto("/dashboard/cotizaciones?ver=expired");
  await expect(page.getByRole("row", { name: /Clínica/ })).toContainText("Vencida");
});

test("un producto sin precio no se cotiza en cero por descuido", async ({ page }) => {
  await registrar(page, correoNuevo("cero"));
  await crearEmpresa(page, "Taller Sin Precio");
  await importar(page, [["Pieza a medida", "PZA-1", "", "unidad", "36.00", "0", 5, 0]]);
  await page.goto("/dashboard/cotizaciones/nueva");
  await clienteNuevo(page, "Cliente Uno");
  await page.getByLabel("Agregar de tu inventario").fill("PZA-1");
  const opcion = page.getByRole("button", { name: /Pieza a medida/ });
  await expect(opcion).toContainText("Sin precio");
  await opcion.click();
  const precio = page.getByLabel("Precio unitario de la línea 1");
  await expect(precio).toHaveValue("");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("Escribe el precio").first()).toBeVisible();

  // El cero escrito a propósito se permite, con aviso antes de emitir.
  await precio.fill("0");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(h1(page)).toHaveText("Borrador");
  const aviso = page.getByText("Revisa los precios antes de emitir");
  await expect(aviso).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await page.getByRole("link", { name: "Editar", exact: true }).click();
  await precio.fill("50");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByLabel("Totales")).toContainText("50.00");
  await expect(aviso).toHaveCount(0);
});
