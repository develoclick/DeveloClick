import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { accesibilidad, correoNuevo, crearEmpresa, elegirMovimiento, entrar, enlaceDelCorreo, importar, ipNueva, registrar, sql, vigilarConsola } from "./ayuda";

const FILAS = [["Martillo 16 oz", "HER-1", "Herramientas", "unidad", "18.50", "29.90", 24, 6], ["Cemento 42.5 kg", "CEM-1", "Obra", "bolsa", "27.00", "32.50", 10, 12]];

test("sin sesión, el panel y lo interno mandan a entrar", async ({ page }) => {
  for (const r of ["/dashboard", "/dashboard/inventario", "/admin/leads"]) {
    await page.goto(r);
    await expect(page).toHaveURL(new RegExp(`/login\\?siguiente=${encodeURIComponent(r)}`));
  }
  const x = await page.request.get("/dashboard/inventario/exportar?formato=csv", { maxRedirects: 0 });
  expect(x.status()).toBe(307);
});

test("de la cuenta nueva al kardex", async ({ page }) => {
  test.setTimeout(90_000);
  const errores = vigilarConsola(page);
  await registrar(page, correoNuevo("dueno"));
  await crearEmpresa(page, "Ferretería de prueba");
  await importar(page, FILAS);
  await expect(page.getByRole("row", { name: /Cemento/ })).toContainText("Por reponer");

  await page.getByLabel(/Buscar por nombre/).fill("her-1");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByRole("link", { name: "Cemento 42.5 kg" })).toHaveCount(0);
  await page.getByRole("link", { name: "Martillo 16 oz" }).click();

  await elegirMovimiento(page, "Salida");
  await page.getByLabel(/¿Cuánto salió/).fill("30");
  await page.getByRole("button", { name: "Registrar salida" }).click();
  await expect(page.getByText("No hay stock suficiente").first()).toBeVisible();
  await page.getByLabel(/¿Cuánto salió/).fill("4");
  await page.getByRole("button", { name: "Registrar salida" }).click();
  await expect(page.getByText("Movimiento registrado.").first()).toBeVisible();
  await expect(page.locator("dl")).toContainText("20 unidad");

  await elegirMovimiento(page, "Conteo");
  await page.getByLabel(/¿Cuánto hay/).fill("5");
  await page.getByRole("button", { name: "Guardar conteo" }).click();
  await expect(page.locator("dl")).toContainText("5 unidad");

  await page.getByText("Editar datos del producto").click();
  await page.getByLabel("Nombre", { exact: true }).fill("Martillo de uña 16 oz");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Martillo de uña 16 oz");
  await page.getByRole("button", { name: "Archivar producto" }).click();
  await expect(page.getByText("Este producto está archivado")).toBeVisible();

  await page.goto("/dashboard/inventario/movimientos");
  const [descarga] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "CSV" }).click()]);
  expect(readFileSync(await descarga.path(), "utf8").split("\r\n")).toHaveLength(5);
  const xlsx = await page.request.get("/dashboard/inventario/exportar?formato=xlsx");
  expect((await xlsx.body()).subarray(0, 2).toString()).toBe("PK");

  // Importar un SKU repetido falla dos veces igual: no se pierde lo pegado ni se guarda a medias.
  await page.goto("/dashboard/inventario/importar");
  await page.getByLabel("Pega aquí tus celdas").fill("Nombre\tSKU\nNuevo\tNUE-1\nRepetido\tCEM-1");
  for (const intento of [1, 2]) {
    await page.getByRole("button", { name: "Guardar 2 productos" }).click();
    await expect(page.getByText(/La fila 3 \(«Repetido»\)/).first(), `intento ${intento}`).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByLabel("Pega aquí tus celdas")).toHaveValue(/NUE-1/);
  }
  expect(await sql("select 1 from public.products where sku = 'NUE-1'")).toHaveLength(0);

  for (const r of ["", "/inventario", "/usuarios", "/organizacion", "/suscripcion", "/inventario/nuevo"]) {
    expect((await page.goto(`/dashboard${r}`))!.status()).toBe(200);
    expect(await accesibilidad(page), r).toEqual([]);
  }
  expect(errores).toEqual([]);
});

test("equipo: la invitación respeta correo y rol, y otra empresa no ve nada", async ({ browser }) => {
  test.setTimeout(90_000);
  const nuevo = async () => (await browser.newContext()).newPage();
  const [dueno, lector, ajeno] = await Promise.all([nuevo(), nuevo(), nuevo()]);
  const correoLector = correoNuevo("lector");
  await registrar(dueno, correoNuevo("dueno"));
  await crearEmpresa(dueno, "Empresa A");
  await importar(dueno, FILAS);
  const producto = new URL((await dueno.getByRole("link", { name: "Martillo 16 oz" }).getAttribute("href"))!, dueno.url()).href;

  await dueno.goto("/dashboard/usuarios");
  await dueno.getByLabel("Correo de la persona").fill(correoLector);
  await dueno.getByLabel("Qué podrá hacer").selectOption("viewer");
  await dueno.getByRole("button", { name: "Invitar" }).click();
  const enlace = await dueno.getByLabel("Enlace de invitación").inputValue();
  const ruta = new URL(enlace).pathname;

  // Otra persona con el enlace no entra.
  await registrar(ajeno, correoNuevo("ajeno"));
  await crearEmpresa(ajeno, "Empresa B");
  await ajeno.goto(ruta);
  await ajeno.getByRole("button", { name: "Unirme al equipo" }).click();
  await expect(ajeno.getByText(/otro correo|correo/i).last()).toBeVisible();
  await expect(ajeno).toHaveURL(new RegExp(ruta));

  // La invitada se registra desde el propio enlace.
  await lector.goto(ruta);
  await lector.getByRole("link", { name: "Crear una cuenta" }).click();
  await lector.waitForURL(/\/registro/);
  await registrar(lector, correoLector, lector.url());
  await expect(lector).toHaveURL(new RegExp(ruta));
  await lector.getByRole("button", { name: "Unirme al equipo" }).click();
  await expect(lector).toHaveURL(/\/dashboard$/);
  await lector.goto(producto);
  await expect(lector.getByRole("heading", { level: 1 })).toHaveText("Martillo 16 oz");
  await expect(lector.getByRole("button", { name: /Registrar|Archivar|Guardar/ })).toHaveCount(0);

  // Aislamiento: URL directa, búsqueda, exportación y cookie manipulada.
  const [org] = await sql<{ org_id: string }>("select org_id from public.memberships where email = $1", [correoLector]);
  await ajeno.context().addCookies([{ name: "dc_empresa", value: org.org_id, domain: "localhost", path: "/" }]);
  await ajeno.goto(producto);
  await expect(ajeno.getByText("Martillo")).toHaveCount(0);
  expect(await (await ajeno.request.get("/dashboard/inventario/exportar?formato=csv")).text()).not.toContain("Martillo");
  await ajeno.goto("/dashboard");
  await expect(ajeno.getByText("Empresa B").first()).toBeVisible();
  for (const p of [ajeno, lector]) expect((await p.goto("/admin/leads"))!.status()).toBe(404);

  // Retirar el acceso surte efecto en la siguiente petición.
  await dueno.reload();
  const fila = dueno.getByRole("listitem").filter({ hasText: correoLector });
  await fila.getByLabel("Rol").selectOption("retirar");
  await fila.getByRole("button", { name: "Aplicar" }).click();
  await expect(fila).toHaveCount(0);
  await lector.goto(producto);
  await expect(lector).toHaveURL(/\/empezar/);
});

test("pantallas de acceso: accesibles, sin desborde y con la contraseña a la vista solo si se pide", async ({ page }) => {
  for (const r of ["/login", "/registro", "/recuperar-password"]) {
    await page.goto(r);
    expect(await accesibilidad(page), r).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0);
  }
  await page.goto("/login");
  const clave = page.getByLabel("Contraseña");
  await clave.fill("una-clave-cualquiera");
  await expect(clave).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Mostrar" }).click();
  await expect(clave).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar" }).click();
  await expect(clave).toHaveAttribute("type", "password");
  await expect(clave).toHaveValue("una-clave-cualquiera");
});

test("entrar con Google: cuenta nueva, cuenta existente, cancelar y enlace ajeno", async ({ page, browser }) => {
  const correo = correoNuevo("google");
  const elegir = async (cuenta: string) => { await page.getByLabel("Cuenta").fill(cuenta); await page.getByRole("button", { name: "Seguir" }).click(); };
  const google = page.getByRole("link", { name: "Continuar con Google" });

  // Cancelar vuelve al acceso con una explicación.
  await page.goto("/login?siguiente=/dashboard/inventario");
  await google.click();
  await elegir("");
  await expect(page).toHaveURL(/\/login\?aviso=google&siguiente=%2Fdashboard%2Finventario$/);
  await expect(page.getByText("No se completó el acceso con Google")).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);

  // Cuenta nueva: crea su empresa.
  await page.goto("/registro");
  await google.click();
  await elegir(correo);
  await crearEmpresa(page, "Empresa Google");

  // La misma persona, otra vez desde el registro: a su panel, no a crear otra empresa.
  await page.context().clearCookies();
  await page.goto("/registro");
  await google.click();
  await elegir(correo);
  await expect(page).toHaveURL(/\/dashboard$/);

  // Quien se registró con contraseña entra con Google a la misma cuenta y a la página pedida.
  const conClave = correoNuevo("mixta");
  await page.context().clearCookies();
  await registrar(page, conClave);
  await crearEmpresa(page, "Empresa mixta");
  await page.context().clearCookies();
  await page.goto("/login?siguiente=/dashboard/usuarios");
  await google.click();
  await elegir(conClave);
  await expect(page).toHaveURL(/\/dashboard\/usuarios$/);
  expect(await sql("select id from auth.users where email = $1", [conClave])).toHaveLength(1);

  // Un regreso copiado a otro navegador no abre sesión, y no se puede salir del sitio.
  const otro = await browser.newContext({ extraHTTPHeaders: ipNueva() });
  const ajena = await otro.newPage();
  await ajena.goto("/auth/confirmar?siguiente=/dashboard&via=google&code=inventado");
  await expect(ajena).toHaveURL(/aviso=google/);
  const r = await otro.request.get("/auth/google?siguiente=https://malo.test", { maxRedirects: 0 });
  expect(r.status()).toBe(303);
  expect(new URL(r.headers().location).searchParams.get("redirect_to")).toMatch(/siguiente=%2Fdashboard&via=google$/);
  await otro.close();
});

test("recuperar contraseña y rechazar enlaces usados", async ({ page }) => {
  const correo = correoNuevo("clave");
  await registrar(page, correo);
  await crearEmpresa(page, "Empresa C");
  await page.context().clearCookies();
  await page.goto("/recuperar-password");
  await page.getByLabel("Correo").fill(correo);
  await page.getByRole("button", { name: /Enviar/ }).click();
  await expect(page.getByText("recibirás un enlace").first()).toBeVisible();
  const enlace = await enlaceDelCorreo(correo, "recovery");
  await page.goto(enlace);
  await expect(page).toHaveURL(/nueva-clave/);
  await page.getByLabel(/ontraseña/).first().fill("otra-clave-larga-2");
  await page.getByRole("button", { name: /Guardar|Cambiar/ }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.context().clearCookies();
  await page.goto(enlace);
  await expect(page.getByText("El enlace venció o ya se usó")).toBeVisible();
  await entrar(page, correo);
  await expect(page.getByText("no coinciden").first()).toBeVisible();
  await entrar(page, correo, "otra-clave-larga-2");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("plan vencido: los datos se conservan; el equipo interno lo reactiva y gestiona el lead", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const [correo, interno] = [correoNuevo("vencido"), correoNuevo("interno")];
  const empresa = `Vencida ${correo.slice(8, 16)}`;
  await registrar(page, correo);
  await crearEmpresa(page, empresa);
  await importar(page, FILAS);
  await sql("update public.subscriptions set current_period_end = now() - interval '1 day' where org_id = (select org_id from public.memberships where email = $1)", [correo]);
  await page.goto("/dashboard/inventario");
  await expect(page).toHaveURL(/suscripcion/);
  await expect(page.getByText("Tus datos siguen guardados").first()).toBeVisible();

  const visita = await (await browser.newContext({ extraHTTPHeaders: ipNueva() })).newPage();
  await visita.goto("/contacto?app=inventario");
  await visita.getByLabel("Nombre", { exact: true }).fill(`Lead ${empresa}`);
  await visita.getByLabel("Correo", { exact: true }).fill("lead@prueba.test");
  await visita.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(visita.getByText("Recibimos tu solicitud.")).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  await registrar(admin, interno);
  await sql("insert into public.platform_admins (user_id) select id from auth.users where email = $1", [interno]);
  await admin.goto("/admin/leads");
  const lead = admin.locator("details").filter({ hasText: `Lead ${empresa}` });
  await lead.locator("summary").click();
  await lead.getByLabel("Estado").selectOption("contactado");
  await lead.getByLabel(/Próxima acción/).fill("Llamar");
  await lead.getByRole("button", { name: "Guardar" }).click();
  await expect(lead.locator("summary")).toContainText("Llamar");

  await admin.goto("/admin/clientes");
  await admin.getByRole("link", { name: empresa }).click();
  await expect(admin.getByRole("heading", { level: 1 })).toHaveText(empresa);
  const cliente = admin.locator("main");
  await cliente.getByLabel("Plan").selectOption("business");
  await cliente.getByLabel("Hasta").fill("2030-01-31");
  await cliente.getByRole("button", { name: "Guardar" }).click();
  await expect(cliente.getByText("Activo", { exact: true }).first()).toBeVisible();
  await page.goto("/dashboard/inventario");
  await expect(page.getByRole("link", { name: "Martillo 16 oz" })).toBeVisible();
});

test("menú lateral: en una pantalla baja se desplaza con barra fina y la opción actual se ve entera", async ({ page }) => {
  const correo = correoNuevo("menu");
  await registrar(page, correo);
  await crearEmpresa(page, "Menú de prueba");
  await page.setViewportSize({ width: 1280, height: 560 });
  const menu = page.getByRole("navigation", { name: "Aplicación" }).last();
  for (const r of ["/dashboard/manual", "/dashboard/clientes", "/dashboard"]) {
    await page.goto(r);
    await expect(async () => {
      const m = await menu.evaluate((n) => {
        const c = n.getBoundingClientRect(), a = n.querySelector("[aria-current]")!.getBoundingClientRect();
        return { entera: a.top >= c.top && a.bottom <= c.bottom, desplaza: n.scrollHeight > n.clientHeight, barra: (n as HTMLElement).offsetWidth - n.clientWidth };
      });
      expect(m.entera).toBe(true);
      expect(m.desplaza).toBe(true);
      expect(m.barra).toBeLessThanOrEqual(10);
    }).toPass();
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/menu${r.replaceAll("/", "-")}.png` });
  }
});

test("manual en el panel: se llega desde el menú, los capítulos abren su página y se descarga", async ({ page }) => {
  const correo = correoNuevo("manual");
  await registrar(page, correo);
  await crearEmpresa(page, "Manual de prueba");
  // También con el plan vencido: es cuando más se busca ayuda.
  await sql("update public.subscriptions set current_period_end = now() - interval '1 day' where org_id = (select org_id from public.memberships where email = $1)", [correo]);
  await page.goto("/dashboard");
  await page.getByRole("navigation", { name: "Aplicación" }).getByRole("link", { name: "Manual" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Manual");
  await expect(page.getByRole("listitem").getByRole("link", { name: /Cotizaciones/ })).toHaveAttribute("href", /^\/manual\/Manual-DeveloClick\.pdf#page=\d+$/);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(18);
  expect(await accesibilidad(page)).toEqual([]);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/manual-pc.png` });
  const espera = page.waitForEvent("download");
  await page.getByRole("link", { name: "Descargar PDF" }).click();
  expect((await espera).suggestedFilename()).toBe("Manual-DeveloClick.pdf");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("button", { name: "Más" }).click();
  await expect(page.getByRole("navigation", { name: "Aplicación" }).getByRole("link", { name: "Manual" })).toBeVisible();
  await page.getByRole("button", { name: "Más" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/manual-cel.png` });
});
