import { devices, expect, test, type Page } from "@playwright/test";
import { accesibilidad, correoNuevo, crearEmpresa, importar, registrar, sql, vigilarConsola } from "./ayuda";

const FILAS = [
  ['Tubo PVC 1/2"', "TUB-12", "Gasfitería", "unidad", "6.00", "9.50", 40, 5], ['Tubo PVC 3/4"', "TUB-34", "Gasfitería", "unidad", "8.00", "12.50", 40, 5],
  ["Pintura látex blanca", "PIN-1", "Pintura", "galón", "28.00", "42.00", 10, 2], ["Cemento Sol 42.5 kg", "CEM-1", "Obra", "bolsa", "27.00", "32.50", 50, 5],
];
const buscador = (p: Page) => p.getByLabel("Agregar de tu inventario");
const opcion = (p: Page, n: RegExp) => p.getByRole("button", { name: n });
const h1 = (p: Page) => p.getByRole("heading", { level: 1 });

async function buscar(page: Page, q: string, nombre: RegExp) {
  await expect(async () => {
    await buscador(page).fill("");
    await buscador(page).fill(q);
    await expect(opcion(page, nombre)).toBeVisible({ timeout: 2500 });
  }).toPass();
}
async function agregar(page: Page, q: string, nombre: RegExp) { await buscar(page, q, nombre); await opcion(page, nombre).click(); }
async function preparar(page: Page, alias: string) {
  const correo = correoNuevo(alias);
  await registrar(page, correo);
  await crearEmpresa(page, "Ferretería Mostrador");
  await importar(page, FILAS);
  return (await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correo]))[0].org_id;
}
const ventas = async (org: string) => (await sql<{ n: number }>("select count(*)::int n from public.sales where org_id = $1", [org]))[0].n;

test("el buscador entiende cómo escribe la gente", async ({ page }) => {
  await preparar(page, "busca");
  await page.goto("/dashboard/ventas/nueva");
  await buscar(page, "tubo 1/2", /Tubo PVC 1\/2/);
  await expect(opcion(page, /Tubo PVC 3\/4/)).toHaveCount(0);
  await buscar(page, "latex", /látex/);
  await buscar(page, "pvc tubos", /Tubo PVC 3\/4/);
  // Con un error de escritura propone, pero Enter no agrega un producto que quizá no era.
  await buscar(page, "cemeto", /Cemento Sol/);
  await expect(page.getByText("No está escrito así. ¿Buscabas esto?")).toBeVisible();
  await buscador(page).press("Enter");
  await expect(page.getByLabel("Cantidad de la línea 1")).toHaveCount(0);
  await page.goto("/dashboard/inventario?q=cemeto");
  await expect(page.getByText(/Esto es lo más parecido/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Cemento Sol 42.5 kg" })).toBeVisible();
});

test("sin internet o al recargar no se pierde la venta, ni se registra dos veces", async ({ page, context }) => {
  const org = await preparar(page, "corte");
  await page.goto("/dashboard/ventas/nueva");
  await agregar(page, "cemento", /Cemento Sol/);
  await page.getByLabel("Cantidad de la línea 1").fill("3");
  await expect(page.getByText("por debajo de tu costo")).toHaveCount(0);
  await page.getByLabel("Precio unitario de la línea 1").fill("20");
  await expect(page.getByText("Este precio está por debajo de tu costo.")).toBeVisible();
  await page.getByLabel("Precio unitario de la línea 1").fill("32.50");
  await page.getByLabel(/^Con cuánto paga/).fill("100");

  await page.reload();
  await expect(page.getByText("Recuperamos la venta que no terminaste.")).toBeVisible();
  await expect(page.getByLabel("Cantidad de la línea 1")).toHaveValue("3");
  await expect(page.getByLabel(/^Con cuánto paga/)).toHaveValue("100");

  await context.setOffline(true);
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(page.getByText("No hubo respuesta del servidor.")).toBeVisible();
  await expect(page.getByLabel("Cantidad de la línea 1")).toHaveValue("3");
  expect(await ventas(org)).toBe(0);
  await context.setOffline(false);

  // Llega al servidor, pero la respuesta se pierde: el siguiente intento encuentra la misma venta.
  await page.route("**/dashboard/ventas/nueva", async (r) => { if (r.request().method() !== "POST") return r.fallback(); await r.fetch(); await r.abort(); });
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect.poll(() => ventas(org)).toBe(1);
  await expect(page.getByRole("button", { name: /^Registrar venta/ })).toBeEnabled();
  await page.unroute("**/dashboard/ventas/nueva");
  await page.reload(); // la clave del intento también sobrevive
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(h1(page)).toHaveText("V-000001");
  await expect(page.getByText(/Ya había llegado en el intento anterior/)).toBeVisible();
  expect(await ventas(org)).toBe(1);

  // Siguiente venta: empieza vacía.
  await page.getByRole("link", { name: "Siguiente venta" }).click();
  await expect(h1(page)).toHaveText("Nueva venta");
  await expect(page.getByText("Recuperamos la venta")).toHaveCount(0);
  await expect(page.getByLabel("Cantidad de la línea 1")).toHaveCount(0);

  // Y se puede descartar lo recuperado.
  await agregar(page, "latex", /látex/);
  await page.reload();
  await page.getByRole("button", { name: "Empezar de cero" }).click();
  await expect(page.getByLabel("Cantidad de la línea 1")).toHaveCount(0);
  await page.reload();
  await expect(buscador(page)).toBeVisible();
  await expect(page.getByText("Recuperamos la venta")).toHaveCount(0);
});

test("en el celular: menú con Ventas, tres productos y cobrar sin bajar", async ({ browser }) => {
  test.setTimeout(80_000);
  const { viewport, userAgent, hasTouch, isMobile, deviceScaleFactor } = devices["Pixel 7"];
  const ctx = await browser.newContext({ viewport, userAgent, hasTouch, isMobile, deviceScaleFactor });
  const page = await ctx.newPage(), errores = vigilarConsola(page);
  await preparar(page, "movil");
  await page.goto("/dashboard");
  const menu = page.getByRole("navigation", { name: "Aplicación" });
  await expect(menu.getByRole("link")).toHaveText(["Inicio", "Ventas", "Productos", "Por cobrar"]);
  await expect(async () => {
    await menu.getByRole("button", { name: "Más" }).click();
    await expect(menu.getByRole("link", { name: "Clientes" })).toBeVisible({ timeout: 700 });
  }).toPass();
  expect(await accesibilidad(page)).toEqual([]);
  await menu.getByRole("link", { name: "Clientes" }).click();
  await expect(h1(page)).toHaveText("Clientes");
  await expect(menu.getByRole("link", { name: "Equipo" })).toBeHidden();

  await page.goto("/dashboard/ventas/nueva");
  await agregar(page, "tubo 1/2", /Tubo PVC 1\/2/);
  await agregar(page, "latex", /látex/);
  await agregar(page, "cemento", /Cemento Sol/);
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.getByRole("button", { name: /^Registrar venta de S\/\s?84\.00/ })).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel("Descuento % de la línea 1")).toBeHidden();
  await page.getByRole("button", { name: "Unidad y descuento de la línea 1" }).click();
  await page.getByLabel("Descuento % de la línea 1").fill("10");
  await expect(page.getByLabel("Unidad de la línea 1")).toBeVisible();
  const medida = await page.evaluate(() => ({ alto: document.documentElement.scrollHeight / innerHeight, sobra: document.documentElement.scrollWidth - innerWidth }));
  console.log("pantallas de alto:", medida.alto.toFixed(2));
  expect(medida.sobra).toBeLessThanOrEqual(0);
  expect(await accesibilidad(page)).toEqual([]);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/venta.png`, fullPage: true });
  await page.getByLabel(/^Con cuánto paga/).fill("100");
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(page.getByText(/Entrega de vuelto S\/\s?16\.95/)).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/hecha.png` });
  await page.goto("/dashboard");
  await expect(h1(page)).toHaveText("Ferretería Mostrador");
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/inicio.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errores).toEqual([]);
  await ctx.close();
});
