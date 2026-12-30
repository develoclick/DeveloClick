import { expect, test } from "@playwright/test";
import { accesibilidad, correoNuevo, crearEmpresa, registrar, sql } from "./ayuda";

test("de la web al registro, y del Yape informado al plan activo", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const [correo, interno] = [correoNuevo("yape"), correoNuevo("equipo")], empresa = `Yape ${correo.slice(5, 13)}`, operacion = correo.slice(5, 13).toUpperCase();
  await page.goto("/precios");
  await page.getByRole("main").getByRole("link", { name: "Probar 14 días" }).nth(1).click();
  await expect(page).toHaveURL(/\/registro$/);
  await registrar(page, correo);
  await crearEmpresa(page, empresa);
  await expect(page.getByText(/Tu prueba termina el/)).toHaveCount(0);
  await sql("update public.subscriptions set current_period_end = now() + interval '3 days' where org_id = (select org_id from public.memberships where email = $1)", [correo]);
  await page.reload();
  await expect(page.getByText(/Tu prueba termina el/)).toBeVisible();
  await page.getByRole("link", { name: "Elegir plan" }).click();

  const informar = async () => {
    await page.getByLabel("Qué pagaste").selectOption({ label: "Negocio, 1 año: S/ 1,090.00" });
    await page.getByLabel("Número de operación").fill(operacion);
    await page.getByRole("button", { name: "Ya pagué" }).click();
    await expect(page.getByText(/Estamos revisando tu pago/)).toBeVisible();
  };
  await expect(page.getByText("Yape: 900 000 000, cuenta de prueba")).toBeVisible();
  await page.getByRole("button", { name: "Ya pagué" }).click();
  await expect(page.getByText("Escribe el número de operación", { exact: true })).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await informar();
  await expect(page.getByText("En revisión")).toBeVisible();
  await expect(page.getByText(/Prueba gratis hasta/)).toBeVisible();
  // Un cliente no puede abrir lo interno.
  expect((await page.goto("/admin"))!.status()).toBe(404);

  const admin = await (await browser.newContext()).newPage();
  await registrar(admin, interno);
  await sql("insert into public.platform_admins (user_id) select id from auth.users where email = $1", [interno]);
  await admin.goto("/admin");
  const pago = admin.getByRole("article", { name: `Pago de ${empresa}` });
  await expect(pago).toContainText(operacion);
  expect(await accesibilidad(admin)).toEqual([]);
  await expect(admin.locator("section").filter({ hasText: "Pruebas que terminan en 7 días" }).getByText(empresa)).toBeVisible();
  await pago.getByText("No lo encuentro").click();
  await pago.getByLabel(/Motivo/).fill("No aparece en la cuenta");
  await pago.getByLabel(/Motivo/).press("Enter");
  await expect(pago).toHaveCount(0);

  await page.goto("/dashboard/suscripcion");
  await expect(page.getByText("No confirmado: No aparece en la cuenta")).toBeVisible();
  await informar();
  await admin.reload();
  admin.on("dialog", (d) => d.accept());
  await pago.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(pago).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/^Activo hasta/)).toBeVisible();
  await expect(page.getByText(/S\/\s1,090\.00 por Yape/).first()).toBeVisible();
  await expect(page.getByText(/^Confirmado, hasta/)).toBeVisible();
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/p-plan.png`, fullPage: true });
  await page.setViewportSize({ width: 375, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("la tarea de avisos exige su clave", async ({ request }) => {
  expect((await request.get("/api/tareas/avisos")).status()).toBe(401);
  expect((await request.get("/api/tareas/avisos", { headers: { authorization: "Bearer otra" } })).status()).toBe(401);
  // Sin Resend no envía ni lo aparenta.
  expect(await (await request.get("/api/tareas/avisos", { headers: { authorization: "Bearer tarea-local" } })).json()).toEqual({ activo: false, enviados: 0, fallidos: 0 });
});
