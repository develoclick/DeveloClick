import { devices, expect, test, type Page } from "@playwright/test";
import { accesibilidad, clienteNuevo, correoNuevo, crearEmpresa, importar, registrar, sql, vigilarConsola } from "./ayuda";

const FILAS = [
  ['Clavo 3"', "CLA-3", "Fijación", "kilo", "4.00", "8.00", 100, 10], ["Cemento Sol 42.5 kg", "CEM-1", "Obra", "bolsa", "27.00", "32.50", 50, 5],
];
const h1 = (p: Page) => p.getByRole("heading", { level: 1 });
const foto = async (p: Page, n: string) => { if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${n}.png`, fullPage: true }); };
const cabe = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const boton = (p: Page, n: string | RegExp) => p.getByRole("button", { name: n });

async function preparar(page: Page, alias: string) {
  const correo = correoNuevo(alias);
  await registrar(page, correo);
  await crearEmpresa(page, "Ferretería Etapa Tres");
  await importar(page, FILAS);
  return (await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correo]))[0].org_id;
}
async function agregar(page: Page, etiqueta: string, q: string, nombre: RegExp) {
  await expect(async () => {
    await page.getByLabel(etiqueta).fill("");
    await page.getByLabel(etiqueta).fill(q);
    await boton(page, nombre).click({ timeout: 2500 });
  }).toPass();
}
/** Un toque antes de hidratar se pierde: insiste hasta ver el efecto. */
async function abrir(page: Page, texto: string, visible: ReturnType<Page["getByLabel"]>) {
  await expect(async () => { if (!(await visible.isVisible())) await page.getByText(texto, { exact: true }).click(); await expect(visible).toBeVisible({ timeout: 700 }); }).toPass();
}
const producto = async (org: string, sku: string) => (await sql<{ id: string; stock: string; cost: string; price: string }>("select id, stock, cost, price from public.products where org_id = $1 and sku = $2", [org, sku]))[0];

test("vender por caja, precio por mayor y devolver una parte", async ({ page }) => {
  test.setTimeout(120_000);
  const errores = vigilarConsola(page), org = await preparar(page, "cajas");
  const { id } = await producto(org, "CLA-3");
  await page.goto(`/dashboard/inventario/${id}`);
  await abrir(page, "Presentaciones y precio por mayor", boton(page, "Agregar presentación"));
  await expect(async () => { await boton(page, "Agregar presentación").click(); await expect(page.getByLabel("Presentación 1", { exact: true })).toBeVisible({ timeout: 700 }); }).toPass();
  await page.getByLabel("Presentación 1", { exact: true }).fill("caja");
  await page.getByLabel("Contenido (kilo)").fill("25");
  await page.getByLabel("Precio (PEN)", { exact: true }).last().fill("180");
  await page.getByLabel("Precio por kilo (PEN)").fill("9");
  await page.getByLabel("Desde qué cantidad (kilo)").fill("20");
  await boton(page, "Guardar presentaciones y precio").click();
  await expect(page.getByText(/Tiene que ser menor que el precio normal/).first()).toBeVisible();
  await page.getByLabel("Precio por kilo (PEN)").fill("7");
  await foto(page, "f1-presentaciones");
  await boton(page, "Guardar presentaciones y precio").click();
  await expect(page.getByRole("heading", { name: "Otras formas de venderlo" })).toBeVisible();
  await expect(page.getByText("Contiene 25 kilo")).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);

  await page.goto("/dashboard/ventas/nueva");
  await agregar(page, "Agregar de tu inventario", "clavo", /Clavo 3/);
  const precio = page.getByLabel("Precio unitario de la línea 1"), cant = page.getByLabel("Cantidad de la línea 1");
  await expect(precio).toHaveValue("8");
  await cant.fill("20");
  await expect(precio).toHaveValue("7");
  await expect(page.getByText("Precio por mayor", { exact: true })).toBeVisible();
  await cant.fill("5");
  await expect(precio).toHaveValue("8");
  await page.getByLabel("Unidad de la línea 1").selectOption("caja");
  await cant.fill("1");
  await expect(precio).toHaveValue("175"); // 25 kilos ya son por mayor
  await expect(page.getByText(/1 caja = 25 kilo\. Stock: 100 kilo/)).toBeVisible();
  // El mismo producto suelto, en otra línea: el stock se mira junto.
  await agregar(page, "Agregar de tu inventario", "clavo", /Clavo 3/);
  await page.getByLabel("Cantidad de la línea 2").fill("80");
  await expect(page.getByText(/Solo hay 100 kilo en stock/)).toHaveCount(2);
  await page.getByLabel("Cantidad de la línea 2").fill("3");
  // Un precio puesto a mano no se pisa al cambiar la cantidad.
  await page.getByLabel("Precio unitario de la línea 2").fill("7.90");
  await page.getByLabel("Cantidad de la línea 2").fill("4");
  await expect(page.getByLabel("Precio unitario de la línea 2")).toHaveValue("7.90");
  await foto(page, "f2-venta");
  expect(await accesibilidad(page)).toEqual([]);
  await boton(page, /^Registrar venta/).click();
  await expect(h1(page)).toHaveText("V-000001");
  expect(Number((await producto(org, "CLA-3")).stock)).toBe(71);

  // Devuelve dos de los cuatro kilos, uno dañado va aparte.
  await page.goto(page.url().split("?")[0]);
  const queda = page.getByLabel(/Clavo 3.*Puede devolver 4 kilo/);
  await abrir(page, "Devolver productos", queda);
  await queda.fill("5");
  await expect(page.getByText("Quedan 4", { exact: true })).toBeVisible();
  await queda.fill("2");
  await expect(page.getByText("Le entregas").locator("..")).toContainText("15.80");
  await expect(page.getByText(/La caja está cerrada/).first()).toBeVisible();
  await boton(page, "Registrar devolución").click();
  await expect(page.getByText("Escribe el motivo").first()).toBeVisible();
  await page.getByLabel("Por qué lo devuelve").fill("Le sobró");
  await foto(page, "f3-devolver");
  await boton(page, "Registrar devolución").click();
  await expect(page.getByRole("heading", { name: "Devoluciones" })).toBeVisible();
  await expect(page.getByText("D-000001")).toBeVisible();
  await expect(boton(page, "Registrar devolución")).toBeHidden();
  await expect(page.getByLabel("Totales").getByText("Quedó en").locator("..")).toContainText("190.80");
  await expect(page.getByText("Anular la venta")).toHaveCount(0);
  expect(Number((await producto(org, "CLA-3")).stock)).toBe(73);
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "f4-devuelta");
  for (const t of ["nota", "ticket"]) expect((await page.request.get(`${page.url()}/${t}`)).headers()["content-type"]).toContain("pdf");
  await page.goto("/dashboard/ventas/reportes");
  await expect(page.getByText("Vendido", { exact: true }).locator("..")).toContainText("190.80");
  expect(errores).toEqual([]);
});

test("un maestro paga por mayor y un empleado con tope no lo decide", async ({ page }) => {
  const org = await preparar(page, "maestro");
  await sql("update public.products set wholesale_price = 30 where org_id = $1 and sku = 'CEM-1'", [org]);
  await page.goto("/dashboard/clientes/nuevo");
  await page.getByLabel("Nombre o razón social").fill("Maestro de prueba");
  await page.getByLabel("Qué precio le cobras").selectOption("mayor");
  await boton(page, "Guardar cliente").click();
  await expect(h1(page)).toHaveText("Maestro de prueba");
  await expect(page.getByText("Precio por mayor").first()).toBeVisible();
  await page.goto("/dashboard/ventas/nueva");
  await agregar(page, "Agregar de tu inventario", "cemento", /Cemento Sol/);
  await expect(page.getByLabel("Precio unitario de la línea 1")).toHaveValue("32.5");
  await agregar(page, "Buscar cliente (opcional)", "maestro", /Maestro de prueba/);
  await expect(page.getByLabel("Precio unitario de la línea 1")).toHaveValue("30");
  await boton(page, /^Registrar venta de S\/\s?30\.00/).click();
  await expect(h1(page)).toHaveText("V-000001");
  // Con tope de descuento, ni el cliente ni el producto muestran esos controles.
  await sql("alter table public.memberships disable trigger user");
  await sql("update public.memberships set role = 'employee' where org_id = $1", [org]);
  await sql("alter table public.memberships enable trigger user");
  await sql("update public.organizations set employee_max_discount = 5 where id = $1", [org]);
  await page.goto("/dashboard/clientes/nuevo");
  await expect(page.getByLabel("Nombre o razón social")).toBeVisible();
  await expect(page.getByLabel("Qué precio le cobras")).toHaveCount(0);
  await page.goto("/dashboard/compras");
  await expect(h1(page)).toHaveText("Productos"); // sin permiso para ver costos
});

test("comprar: stock, costo, producto nuevo, deuda, caja y anular", async ({ page }) => {
  test.setTimeout(120_000);
  const errores = vigilarConsola(page), org = await preparar(page, "compra");
  await page.goto("/dashboard/caja");
  await page.getByLabel(/Efectivo con el que empiezas/).fill("500");
  await boton(page, "Abrir caja").click();
  await expect(page.getByText("Efectivo ahora")).toBeVisible();
  await page.goto("/dashboard/compras");
  await expect(page.getByText("Todavía no hay compras")).toBeVisible();
  await page.goto("/dashboard/compras/nueva");
  await agregar(page, "Agregar producto", "cemento", /Cemento Sol/);
  await page.getByLabel("Cantidad", { exact: true }).fill("20");
  await page.getByLabel("Costo por bolsa").fill("35.40");
  await expect(page.getByText(/Costo por bolsa:.*30\.00.*antes.*27\.00.*sube 11\.1 %/)).toBeVisible();
  await expect(page.getByText(/Lo vendes a S\/\s?32\.50 y te cuesta S\/\s?35\.40 con IGV/)).toBeVisible();
  await page.getByLabel("Vender cada bolsa a").fill("42");
  await expect(page.getByText(/Lo vendes a/)).toHaveCount(0);
  await boton(page, "Producto nuevo").click();
  const nuevo = page.getByRole("group", { name: "Producto nuevo, línea 2" });
  await nuevo.getByLabel("Producto nuevo").fill("Taladro percutor");
  const taladro = page.getByRole("group", { name: "Taladro percutor" });
  await taladro.getByLabel("SKU").fill("TAL-1");
  await taladro.getByLabel("Cantidad").fill("2");
  await taladro.getByLabel("Costo por unidad").fill("118");

  await page.reload();
  await expect(page.getByText("Recuperamos la compra que no terminaste.")).toBeVisible();
  await expect(taladro.getByLabel("SKU")).toHaveValue("TAL-1");
  await page.getByText("Queda un saldo por pagar").click();
  await boton(page, "Registrar compra").click();
  await expect(page.getByText("Para dejar un saldo elige a quién le debes").first()).toBeVisible();
  await boton(page, "Crear proveedor nuevo").click();
  await page.getByLabel("Nombre o razón social").fill("Distribuidora de prueba");
  await page.getByLabel(/Número de factura o guía/).fill("F001-000123");
  await page.getByLabel(/Cuánto pagaste ya/).fill("200");
  await expect(page.getByText(/Quedas debiendo S\/\s?744\.00/)).toBeVisible();
  await page.getByLabel(/El dinero salió de la caja abierta/).check();
  await foto(page, "f5-compra");
  expect(await accesibilidad(page)).toEqual([]);
  await boton(page, "Registrar compra").click();
  await expect(h1(page)).toHaveText("C-000001");
  await expect(page.getByText("Compra registrada.")).toBeVisible();
  await foto(page, "f6-compra-hecha");
  expect(await accesibilidad(page)).toEqual([]);
  const c = await producto(org, "CEM-1");
  expect([Number(c.stock), Number(c.cost), Number(c.price)]).toEqual([70, 30, 42]);
  expect([Number((await producto(org, "TAL-1")).stock), Number((await producto(org, "TAL-1")).cost)]).toEqual([2, 100]);

  await page.getByLabel(/^Importe en PEN/).fill("800");
  await boton(page, "Registrar pago").click();
  await expect(page.getByText("El pago supera lo que falta pagar de la compra.").first()).toBeVisible();
  await page.getByLabel(/^Importe en PEN/).fill("44");
  await boton(page, "Registrar pago").click();
  await expect(page.getByText(/Le debes S\/\s?700\.00/)).toBeVisible();
  await page.goto("/dashboard/compras?ver=pagar");
  await expect(page.getByText("Debes a proveedores").locator("..")).toContainText("700.00");
  await expect(page.getByRole("link", { name: "C-000001" })).toBeVisible();
  await foto(page, "f7-compras");
  expect(await accesibilidad(page)).toEqual([]);
  const hoja = await page.request.get("/dashboard/compras/exportar?formato=csv");
  expect(await hoja.text()).toContain("Distribuidora de prueba,F001-000123");
  await page.goto("/dashboard/caja");
  await expect(page.getByText("Debe haber").locator("..")).toContainText("300.00");

  await page.goto("/dashboard/compras");
  await page.getByRole("link", { name: "C-000001" }).click();
  await abrir(page, "Anular la compra", page.getByLabel("Motivo", { exact: true }).last());
  await page.getByLabel("Motivo", { exact: true }).last().fill("Registrada por error");
  await boton(page, "Anular compra").click();
  await expect(page.getByText(/Anulada el .* Motivo: Registrada por error/)).toBeVisible();
  const d = await producto(org, "CEM-1");
  expect([Number(d.stock), Number(d.cost)]).toEqual([50, 27]);
  await page.goto("/dashboard/caja");
  await expect(page.getByText("Debe haber").locator("..")).toContainText("500.00");
  await page.goto("/dashboard/compras/proveedores");
  await page.getByRole("link", { name: "Distribuidora de prueba" }).click();
  await expect(page.getByText("Le debes").locator("..")).toContainText("0.00");
  expect(await accesibilidad(page)).toEqual([]);
  expect(errores).toEqual([]);
});

test("en el celular: comprar, vender por caja y devolver a quien debe", async ({ browser }) => {
  test.setTimeout(120_000);
  const { viewport, userAgent, hasTouch, isMobile, deviceScaleFactor } = devices["Pixel 7"];
  const ctx = await browser.newContext({ viewport, userAgent, hasTouch, isMobile, deviceScaleFactor });
  const page = await ctx.newPage(), errores = vigilarConsola(page), org = await preparar(page, "celu");
  const { id } = await producto(org, "CLA-3");
  await sql("insert into public.product_units (org_id, product_id, name, factor, price) values ($1, $2, 'caja', 25, 180)", [org, id]);
  await page.goto(`/dashboard/compras/nueva?producto=${id}`);
  await page.getByLabel("Unidad", { exact: true }).selectOption("caja");
  await page.getByLabel("Costo por caja").fill("118");
  await expect(page.getByText(/Entran 25 kilo\. Costo por kilo:.*4\.00.*igual que antes/)).toBeVisible();
  await cabe(page);
  await foto(page, "m1-compra");
  await boton(page, "Registrar compra").click();
  await expect(h1(page)).toHaveText("C-000001");
  await cabe(page);
  await foto(page, "m2-compra");
  expect(Number((await producto(org, "CLA-3")).stock)).toBe(125);

  await page.goto("/dashboard/ventas/nueva");
  await clienteNuevo(page, "Señora Rosa");
  await agregar(page, "Agregar de tu inventario", "clavo", /Clavo 3/);
  await page.getByLabel("Unidad de la línea 1").selectOption("caja");
  await page.getByLabel("Cantidad de la línea 1").fill("2");
  await page.getByText("Varios métodos o al crédito").click();
  await foto(page, "m3-venta");
  await cabe(page);
  await boton(page, /^Registrar venta/).click();
  await expect(h1(page)).toHaveText("V-000001");
  await page.goto(page.url().split("?")[0]);
  const cant = page.getByLabel(/Clavo 3.*Puede devolver 2 caja/);
  await abrir(page, "Devolver productos", cant);
  await cant.fill("1");
  await expect(page.getByText("Baja lo que te debe").locator("..")).toContainText("180.00");
  await expect(page.getByLabel("Cómo le devuelves el dinero")).toHaveCount(0);
  await page.getByLabel(/Está en buen estado/).uncheck();
  await page.getByLabel("Por qué lo devuelve").fill("Llegó mojada");
  await foto(page, "m4-devolver");
  await cabe(page);
  await boton(page, "Registrar devolución").click();
  await expect(page.getByText(/no volvió al stock/)).toBeVisible();
  await expect(page.getByText(/Falta pagar S\/\s?180\.00/)).toBeVisible();
  expect(Number((await producto(org, "CLA-3")).stock)).toBe(75);
  await cabe(page);
  await foto(page, "m5-devuelta");
  expect(await accesibilidad(page)).toEqual([]);
  expect(errores).toEqual([]);
  await ctx.close();
});
