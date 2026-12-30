import { expect, test } from "@playwright/test";
import { accesibilidad, correoNuevo, crearEmpresa, importar, registrar, sql, vigilarConsola } from "./ayuda";

const RUTAS = ["/admin", "/admin/clientes", "/admin/operaciones", "/admin/operaciones/exportar?formato=csv", "/admin/ingresos", "/admin/leads"];

test("administración: empresas, uso, registro y exportación, sin datos privados y solo para el equipo", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const correo = correoNuevo("cliente"), interno = correoNuevo("interno"), empresa = `Bodega ${correo.slice(8, 16)}`;
  await registrar(page, correo);
  await crearEmpresa(page, empresa);
  await importar(page, [["Producto reservado", "RES-1", "Abarrotes", "unidad", 5, 9, 20, 3]]);
  const [{ id }] = await sql<{ id: string }>("select org_id id from public.memberships where email = $1", [correo]);
  // Un mes de actividad anterior, para ver el gráfico con datos.
  await sql("insert into public.audit_log (org_id, actor_id, action, entity, created_at) select $1, m.user_id, 'registrar', 'venta', now() - make_interval(days => d) from public.memberships m, generate_series(1, 28) d, generate_series(1, 3) k where m.org_id = $1 and (d * 7 + k) % 5 < 3", [id]);

  // Quien no es del equipo recibe «no existe» en cada ruta, también con la dirección exacta.
  for (const r of [...RUTAS, `/admin/clientes/${id}`]) expect((await page.request.get(r)).status(), r).toBe(404);

  const admin = await (await browser.newContext()).newPage();
  await registrar(admin, interno);
  await sql("insert into public.platform_admins (user_id) select id from auth.users where email = $1", [interno]);
  const errores = vigilarConsola(admin);
  const foto = async (n: string) => { if (process.env.FOTOS) await admin.screenshot({ path: `${process.env.FOTOS}/adm-${n}.png`, fullPage: true }); };

  await admin.goto("/admin");
  await expect(admin.getByRole("heading", { name: "Uso del sistema" })).toBeVisible();
  expect(await accesibilidad(admin)).toEqual([]);
  await foto("resumen");
  const grafico = admin.getByRole("slider", { name: "Operaciones por día" });
  await expect(async () => {
    await grafico.focus();
    await grafico.press("Home");
    await expect(grafico).toHaveAttribute("aria-valuenow", "1", { timeout: 500 });
  }).toPass();
  await grafico.press("ArrowRight");
  await expect(grafico).toHaveAttribute("aria-valuetext", /operaciones/);
  await admin.getByRole("link", { name: "Últimos 7 días" }).click();
  await expect(grafico).toHaveAttribute("aria-valuemax", "7");

  await admin.goto("/admin/clientes");
  await foto("empresas");
  await admin.getByLabel("Buscar por empresa o correo").fill(empresa);
  await admin.getByRole("button", { name: "Aplicar" }).click();
  const fila = admin.getByRole("row").filter({ hasText: empresa });
  await expect(fila).toContainText(correo);
  await expect(fila).toContainText("En prueba");
  await expect(fila).toContainText("1 con uso");
  await expect(fila).toContainText("Inventario");
  expect(await accesibilidad(admin)).toEqual([]);
  await admin.getByRole("link", { name: /^Vencidas o sin plan/ }).click();
  await expect(admin.getByText("Ninguna empresa en esta vista")).toBeVisible();

  await admin.goto(`/admin/clientes/${id}`);
  await expect(admin.getByRole("region", { name: "Trabajadores" })).toContainText(correo);
  await expect(admin.getByText("Producto reservado")).toHaveCount(0);
  expect(await accesibilidad(admin)).toEqual([]);
  await foto("ficha");
  await admin.getByRole("link", { name: "Ver sus operaciones" }).click();
  const registro = admin.getByRole("region", { name: "Registro de operaciones" });
  await expect(registro).toContainText("Agregó productos");
  await expect(registro).not.toContainText("reservado");
  await admin.getByLabel("Módulo").selectOption("ventas");
  await admin.getByRole("button", { name: "Filtrar" }).click();
  await expect(registro).toContainText("Registró una venta");
  await expect(registro).not.toContainText("Agregó productos");
  expect(await accesibilidad(admin)).toEqual([]);
  await foto("operaciones");
  const csv = await (await admin.request.get(`/admin/operaciones/exportar?empresa=${id}&formato=csv`)).text();
  expect(csv).toContain("Fecha,Empresa,Módulo,Operación,Quién");
  expect(csv).toContain("Agregó productos");
  expect(csv).not.toContain("reservado");
  // Una dirección mal escrita no rompe nada.
  await admin.goto("/admin/operaciones?empresa=x&area=toString&desde=2026-02-31&pagina=-4");
  await expect(registro).toBeVisible();
  await admin.goto("/admin/clientes/no-existe");
  await expect(admin.getByText("Esta página no existe.")).toBeVisible();
  errores.length = 0; // el 404 buscado se anota en la consola

  await admin.goto("/admin/ingresos");
  await expect(admin.getByText("Cobrado por mes").first()).toBeVisible();
  expect(await accesibilidad(admin)).toEqual([]);
  await foto("ingresos");
  await admin.setViewportSize({ width: 375, height: 780 });
  for (const r of ["/admin", "/admin/clientes", `/admin/clientes/${id}`, "/admin/operaciones", "/admin/ingresos"]) {
    await admin.goto(r);
    expect(await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0);
    await foto(`movil-${r.replaceAll("/", "").slice(0, 16)}`);
  }
  expect(errores).toEqual([]);
});
