import { expect, test, type Page } from "@playwright/test";
import { accesibilidad, clienteNuevo, correoNuevo, crearEmpresa, importar, registrar, sql, vigilarConsola } from "./ayuda";

const FILAS = [["Cemento Sol 42.5 kg", "CEM-1", "Obra", "bolsa", "27.00", "30.00", 50, 5]];
const soles = (n: string) => new RegExp(`S/\\s?${n.replace(".", "\\.")}`);
const foto = async (p: Page, n: string) => { if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${n}.png`, fullPage: true }); };

async function empresa(page: Page, alias: string) {
  const correo = correoNuevo(alias);
  await registrar(page, correo);
  await crearEmpresa(page, "Ferretería Mostrador");
  await importar(page, FILAS);
  return { correo, org: (await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correo]))[0].org_id };
}
async function agregarCemento(page: Page) {
  await expect(async () => {
    await page.getByLabel("Agregar de tu inventario").fill("");
    await page.getByLabel("Agregar de tu inventario").fill("cemento");
    await expect(page.getByRole("button", { name: /Cemento Sol/ })).toBeVisible({ timeout: 2500 });
  }).toPass();
  await page.getByRole("button", { name: /Cemento Sol/ }).click();
}
async function venderFiado(page: Page, cliente: string, nuevo: boolean) {
  await page.goto("/dashboard/ventas/nueva");
  await agregarCemento(page);
  if (nuevo) { await clienteNuevo(page, cliente); await page.getByLabel(/^Teléfono/).fill("987 654 321"); }
  else { await page.getByLabel("Buscar cliente (opcional)").fill(cliente); await page.getByRole("button", { name: new RegExp(cliente) }).click(); }
  await page.getByText("Varios métodos o al crédito").click();
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(page.getByText(/Venta registrada/).first()).toBeVisible();
}

test("un día de caja: abrir, vender, abonar a toda la cuenta, gastar y cerrar con diferencia", async ({ page }) => {
  test.setTimeout(120_000);
  const errores = vigilarConsola(page);
  await empresa(page, "caja");
  await page.goto("/dashboard/caja");
  await page.getByRole("button", { name: "Abrir caja" }).click();
  await expect(page.getByText("Escribe el importe").first()).toBeVisible();
  await page.getByLabel(/^Efectivo con el que empiezas/).fill("100");
  await page.getByRole("button", { name: "Abrir caja" }).click();
  await expect(page.getByRole("heading", { name: "Efectivo ahora" })).toBeVisible();

  // Contado: 30. Luego dos ventas fiadas de 30 al mismo cliente.
  await page.goto("/dashboard/ventas/nueva");
  await agregarCemento(page);
  await page.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(page.getByText(/Venta registrada/).first()).toBeVisible();
  const url = page.url().split("?")[0];
  const ticket = await page.request.get(`${url}/ticket`);
  expect(ticket.headers()["content-type"]).toBe("application/pdf");
  expect(ticket.headers()["content-disposition"]).toContain("inline");
  if (process.env.FOTOS) (await import("node:fs")).writeFileSync(`${process.env.FOTOS}/ticket.pdf`, await ticket.body());
  await venderFiado(page, "Maestro Quispe", true);
  const wa = page.getByRole("link", { name: "Enviar por WhatsApp" });
  const enlace = new URL((await wa.getAttribute("href"))!);
  expect(enlace.origin + enlace.pathname).toBe("https://wa.me/51987654321");
  expect(enlace.searchParams.get("text")).toMatch(/Hola, Maestro Quispe\. Gracias por tu compra en Ferretería Mostrador\.[\s\S]*1 bolsa de Cemento[\s\S]*Queda por pagar S\/\s?30\.00, hasta el/);
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "venta-hecha");
  await venderFiado(page, "Maestro Quispe", false);

  // Un solo pago de 45 cubre la primera y la mitad de la segunda.
  await page.getByRole("link", { name: "Maestro Quispe" }).click();
  await expect(page.getByRole("heading", { name: /^Debe S\/\s?60\.00/ })).toBeVisible();
  expect(new URL((await page.getByRole("link", { name: "Recordar por WhatsApp" }).getAttribute("href"))!).searchParams.get("text")).toMatch(/\*Total: S\/\s?60\.00\*/);
  await page.getByLabel(/^Importe en PEN/).fill("61");
  await page.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByText(/supera todo lo que debe/).first()).toBeVisible();
  await page.getByLabel(/^Importe en PEN/).fill("45");
  await page.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByText(/repartido en 2 deudas/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Debe S\/\s?15\.00/ })).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "cliente");
  // Pagar lo último hace desaparecer el formulario; la página lo dice por sí sola.
  await page.getByLabel(/^Importe en PEN/).fill("15");
  await page.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByRole("heading", { name: /^Debe/ })).toHaveCount(0);

  await page.goto("/dashboard/caja");
  await page.getByLabel(/^Importe/).fill("12.50");
  await page.getByLabel("Para qué").fill("Pasajes");
  await page.getByRole("button", { name: "Anotar" }).click();
  await expect(page.getByText("Salida anotada.").first()).toBeVisible();
  const ahora = page.locator("section", { hasText: "Efectivo ahora" }).first();
  await expect(ahora).toContainText(soles("177.50")); // 100 + 30 + 60 − 12.50
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "caja");
  // En el celular nada se sale de la pantalla.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [r, n] of [["/dashboard/caja", "movil-caja"], [new URL(url).pathname, "movil-venta"]]) {
    await page.goto(r);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await foto(page, n);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/dashboard/caja");
  await page.getByLabel(/^Efectivo que contaste/).fill("170");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(page.getByText(/Faltaron S\/\s?7\.50/)).toBeVisible();
  await expect(page.getByText(/En el último cierre se contaron S\/\s?170\.00/)).toBeVisible();
  await foto(page, "cierre");
  await page.goto("/dashboard/ventas/nueva");
  await expect(page.getByText(/La caja está cerrada/).first()).toBeVisible();
  expect(errores).toEqual([]);
});

test("el empleado no ve costos, no pasa el tope de rebaja y cierra la caja a ciegas", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const { org } = await empresa(page, "dueno");
  await page.goto("/dashboard/usuarios");
  await page.getByLabel(/^Rebaja máxima/).fill("5");
  await page.getByRole("button", { name: "Guardar permisos" }).click();
  await expect(page.getByText(/Permisos guardados/).first()).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "permisos");

  const ctx = await browser.newContext(), e = await ctx.newPage(), correo = correoNuevo("empleado");
  await registrar(e, correo);
  await expect(e).toHaveURL(/\/empezar/);
  await sql("insert into public.memberships (org_id, user_id, role, email) select $1, id, 'employee', email from auth.users where email = $2", [org, correo]);

  await e.goto("/dashboard");
  await expect(e.getByText("Inventario a precio de venta")).toBeVisible();
  await expect(e.getByText("Inventario a costo")).toHaveCount(0);
  await e.goto("/dashboard/inventario");
  await expect(e.getByRole("columnheader", { name: "Precio" })).toBeVisible();
  for (const c of ["Costo", "Margen"]) await expect(e.getByRole("columnheader", { name: c })).toHaveCount(0);
  const csv = await (await e.request.get("/dashboard/inventario/exportar?formato=csv")).text();
  expect(csv).toContain("Cemento");
  expect(csv).not.toMatch(/Costo|27/);
  await e.getByRole("link", { name: "Cemento Sol 42.5 kg" }).click();
  await expect(e.getByText("Margen")).toHaveCount(0);
  await expect(e.getByLabel(/^Costo/)).toHaveCount(0);
  // Edita la ficha sin tocar costo ni precio.
  await e.getByText("Editar datos del producto").click();
  await expect(e.getByLabel(/^Precio de venta/)).toHaveCount(0);
  await e.getByLabel("Nombre").fill("Cemento Sol gris");
  await e.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(e.getByText("Producto actualizado.").first()).toBeVisible();
  expect(await sql("select cost::float, price::float from public.products where org_id = $1", [org])).toEqual([{ cost: 27, price: 30 }]);

  await e.goto("/dashboard/ventas/nueva");
  await agregarCemento(e);
  await e.getByLabel("Precio unitario de la línea 1").fill("26");
  await expect(e.getByText(/Tu rol puede rebajar hasta 5 %/)).toBeVisible();
  await expect(e.getByText("por debajo de tu costo")).toHaveCount(0);
  await e.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(e.getByText(/ese precio baja más de lo que tu rol permite/).first()).toBeVisible();
  await e.getByLabel("Precio unitario de la línea 1").fill("28.50");
  await expect(e.getByText(/Tu rol puede rebajar/)).toHaveCount(0);
  await e.getByRole("button", { name: /^Registrar venta/ }).click();
  await expect(e.getByText(/Venta registrada/).first()).toBeVisible();
  await e.goto("/dashboard/ventas/reportes");
  await expect(e.getByText("Vendido", { exact: true })).toBeVisible();
  await expect(e.getByText(/ganancia bruta/i)).toHaveCount(0);

  await e.goto("/dashboard/caja");
  await e.getByLabel(/^Efectivo con el que empiezas/).fill("50");
  await e.getByRole("button", { name: "Abrir caja" }).click();
  await expect(e.getByText("El dueño o un administrador verá si cuadró.")).toBeVisible();
  await expect(e.getByText("Debe haber")).toHaveCount(0);
  await e.getByLabel(/^Efectivo que contaste/).fill("50");
  e.once("dialog", (d) => d.accept());
  await e.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(e.getByText("Está cerrada.")).toBeVisible();
  await expect(e.getByText("Cierres anteriores")).toHaveCount(0);
  await ctx.close();
  await page.goto("/dashboard/caja");
  await expect(page.getByText("Cuadró")).toBeVisible();
});
