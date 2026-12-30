import { expect, test } from "@playwright/test";
import { ENTORNO, URL_PROVEEDORES } from "../emulador/entorno.mts";
import { accesibilidad, correoNuevo, crearEmpresa, entrar, importar, registrar, sql } from "./ayuda";

test("eliminar la cuenta: cancela el cobro, bloquea, se puede reabrir y el equipo la borra a los 30 días", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const correo = correoNuevo("cierra"), empleado = correoNuevo("ayuda"), interno = correoNuevo("interno"), empresa = `Bodega ${correo.slice(7, 15)}`;
  const foto = async (p: typeof page, n: string) => {
    const antes = p.viewportSize()!;
    if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/cie-${n}.png`, fullPage: true });
    await p.setViewportSize({ width: 375, height: 812 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth), `${n} cabe en el celular`).toBeLessThanOrEqual(375);
    if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/cie-${n}-m.png`, fullPage: true });
    await p.setViewportSize(antes);
  };
  const errores: string[] = [];
  // El Mercado Pago falso responde 401 a su propio ícono: solo cuentan los errores de nuestras páginas.
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("_vercel/insights") && m.location().url !== `${URL_PROVEEDORES}/favicon.ico`) errores.push(`${m.text()} ${m.location().url}`); });
  page.on("pageerror", (e) => errores.push(String(e)));
  await registrar(page, correo);
  await crearEmpresa(page, empresa);
  await importar(page, [["Martillo", "M-1", "Herramientas", "unidad", 5, 9, 20, 3]]);
  const [{ id }] = await sql<{ id: string }>("select org_id id from public.memberships where email = $1", [correo]);

  // Una persona del equipo no puede cerrarla: solo salir.
  const otro = await (await browser.newContext()).newPage();
  await registrar(otro, empleado);
  await sql("insert into public.memberships (org_id, user_id, role, email) select $1, id, 'employee', email from auth.users where email = $2", [id, empleado]);
  await otro.goto("/dashboard/organizacion/eliminar");
  await expect(otro).toHaveURL(/\/dashboard\/organizacion$/);
  await expect(otro.getByRole("button", { name: "Salir de la empresa" })).toBeVisible();

  // Suscripción activa en Mercado Pago.
  await page.goto("/dashboard/suscripcion");
  await page.getByRole("button", { name: "Pagar con Mercado Pago" }).click();
  await expect(page.getByRole("heading", { name: "Mercado Pago falso" })).toBeVisible();
  const ref = page.url().split("?")[0].split("/").pop()!;
  const enMP = async () => (await (await fetch(`${URL_PROVEEDORES}/_suscripcion/${ref}`)).json()).status;
  await fetch(`${URL_PROVEEDORES}/preapproval/${ref}`, { method: "PUT", headers: { Authorization: `Bearer ${ENTORNO.MERCADOPAGO_ACCESS_TOKEN}` }, body: JSON.stringify({ status: "authorized" }) });
  await sql("select public.apply_subscription_payment($1, $2, 109, 'PEN', now())", [ref, `p-${ref}`]);

  // Un enlace antiguo que Mercado Pago ya no reconoce no impide cerrar.
  await sql("insert into public.checkouts (org_id, plan_id, amount, provider_ref) values ($1, 'basico', 45, $2)", [id, `viejo-${ref}`]);

  await page.goto("/dashboard/organizacion");
  await page.getByRole("link", { name: "Eliminar mi cuenta" }).click();
  await expect(page.getByText("Cancelamos tu cobro mensual")).toBeVisible();
  await expect(page.getByText("tú y la otra persona")).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "eliminar");
  expect(await (await page.request.get((await page.getByRole("link", { name: "Productos en Excel" }).getAttribute("href"))!)).body()).toBeTruthy();

  // Un nombre mal escrito no cancela nada.
  await page.getByLabel(/^Escribe «/).fill("Otra");
  await page.getByRole("button", { name: "Cerrar mi cuenta" }).click();
  await expect(page.getByText("El nombre no coincide")).toBeVisible();
  expect(await enMP()).toBe("authorized");

  await page.getByLabel(/^Escribe «/).fill(empresa.toUpperCase());
  await page.getByLabel(/^¿Por qué te vas/).fill("Cerré el local");
  await page.getByRole("button", { name: "Cerrar mi cuenta" }).click();
  await expect(page).toHaveURL(/\/cuenta-cerrada$/);
  expect(await enMP()).toBe("cancelled");
  await expect(page.getByText("Se cerró el")).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "cerrada");

  // Nadie entra, tampoco a una descarga con la dirección exacta ni al volver a iniciar sesión.
  for (const p of [page, otro]) for (const r of ["/dashboard", "/dashboard/ventas", "/dashboard/inventario/exportar?formato=csv"]) {
    await p.goto(r);
    await expect(p).toHaveURL(/\/cuenta-cerrada$/);
  }
  await expect(otro.getByText("Solo la persona dueña puede reabrirla")).toBeVisible();
  await expect(otro.getByRole("button", { name: "Reabrir la cuenta" })).toHaveCount(0);
  await page.context().clearCookies();
  await entrar(page, correo);
  await expect(page).toHaveURL(/\/cuenta-cerrada$/);

  await page.getByRole("button", { name: "Reabrir la cuenta" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/dashboard/inventario");
  await expect(page.getByText("Martillo").first()).toBeVisible();

  // Quien tiene otra empresa abierta sigue trabajando en ella.
  await otro.goto("/empezar");
  await otro.getByLabel("Nombre de la empresa").fill("Mi negocio aparte");
  await otro.getByRole("button", { name: "Continuar" }).click();
  await expect(otro).toHaveURL(/\/dashboard$/);
  await page.goto("/dashboard/organizacion/eliminar");
  await page.getByLabel(/^Escribe «/).fill(empresa);
  await page.getByRole("button", { name: "Cerrar mi cuenta" }).click();
  await expect(page).toHaveURL(/\/cuenta-cerrada$/);
  await otro.context().addCookies([{ name: "dc_empresa", value: id, domain: "localhost", path: "/" }]);
  await otro.goto("/dashboard/organizacion");
  await expect(otro.getByLabel("Nombre")).toHaveValue("Mi negocio aparte");
  await expect(otro.getByText("una cuenta cerrada")).toBeVisible();

  const aparte = `Sin confirmar ${ref.slice(0, 8)}`;
  // Si Mercado Pago no confirma la cancelación de una suscripción activa, la cuenta no se cierra.
  await sql("insert into public.organizations (id, name) values (gen_random_uuid(), $1)", [aparte]);
  await sql("insert into public.memberships (org_id, user_id, role, email) select o.id, u.id, 'owner', u.email from public.organizations o, auth.users u where o.name = $2 and u.email = $1", [correo, aparte]);
  await sql("insert into public.subscriptions (org_id, plan_id, status, current_period_end, provider, provider_ref) select m.org_id, 'business', 'active', now() + interval '9 days', 'mercadopago', $2 from public.memberships m join public.organizations o on o.id = m.org_id where o.name = $3 and m.email = $1", [correo, `perdida-${ref}`, aparte]);
  await page.goto("/dashboard/organizacion/eliminar");
  await page.getByLabel(/^Escribe «/).fill(aparte);
  await page.getByRole("button", { name: "Cerrar mi cuenta" }).click();
  await expect(page.getByText("no cerramos la cuenta").first()).toBeVisible();
  await sql("delete from public.organizations where name = $1", [aparte]);

  // El equipo: antes de 30 días no hay botón; después borra escribiendo el nombre.
  const admin = await (await browser.newContext()).newPage();
  await registrar(admin, interno);
  await sql("insert into public.platform_admins (user_id) select id from auth.users where email = $1", [interno]);
  await admin.goto(`/admin/clientes/${id}`);
  await expect(admin.getByRole("heading", { name: "Cuenta cerrada" })).toBeVisible();
  await expect(admin.getByRole("button", { name: "Borrar para siempre" })).toHaveCount(0);
  await sql("update public.organizations set closed_at = now() - interval '31 days' where id = $1", [id]);
  await admin.goto("/admin");
  await expect(admin.getByRole("listitem").filter({ hasText: empresa }).filter({ hasText: "borra sus datos" })).toBeVisible();
  await admin.goto(`/admin/clientes/${id}`);
  expect(await accesibilidad(admin)).toEqual([]);
  await foto(admin, "admin");
  await admin.getByLabel(/^Escribe «/).fill(empresa);
  await admin.getByRole("button", { name: "Borrar para siempre" }).click();
  await expect(admin).toHaveURL(/\/admin\/clientes$/);
  expect(await sql("select 1 from public.products where org_id = $1", [id])).toEqual([]);
  expect(await sql("select 1 from auth.users where email = $1", [correo])).toEqual([]);
  await admin.goto("/admin/ingresos");
  await expect(admin.getByRole("row").filter({ hasText: empresa })).toContainText("(eliminada)");
  // La otra persona conserva su acceso y su empresa.
  await otro.goto("/dashboard");
  await expect(otro.getByText("Mi negocio aparte").first()).toBeVisible();
  expect(errores).toEqual([]);
});

test("salir de una empresa ajena quita el acceso", async ({ page }) => {
  const correo = correoNuevo("sale");
  await registrar(page, correo);
  await sql("with o as (insert into public.organizations (name) values ('Ajena') returning id) insert into public.memberships (org_id, user_id, role, email) select o.id, u.id, 'viewer', u.email from o, auth.users u where u.email = $1", [correo]);
  await page.goto("/dashboard/organizacion");
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Salir de la empresa" }).click();
  await expect(page).toHaveURL(/\/empezar$/);
  expect(await sql("select 1 from public.memberships where email = $1", [correo])).toEqual([]);
});
