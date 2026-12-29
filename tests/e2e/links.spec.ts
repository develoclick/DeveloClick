import { expect, test, type Page } from "@playwright/test";
import { accesibilidad, clienteNuevo, correoNuevo, crearEmpresa, ipNueva, registrar, sql, vigilarConsola } from "./ayuda";

const dia = (d = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(Date.now() + d * 86_400_000);
const FOTOS = process.env.FOTOS;
const foto = async (p: Page, n: string) => { if (FOTOS) await p.screenshot({ path: `${FOTOS}/${n}.png`, fullPage: true }); };
const sinDesborde = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

async function agregarCuenta(page: Page, nombre: string, numero: string, tipo = "wallet", cci?: string) {
  await page.goto("/dashboard/links/cuentas");
  await page.getByLabel("Tipo").selectOption(tipo);
  await page.getByLabel("Cómo se llama").fill(nombre);
  await page.getByLabel("A nombre de").fill("Negocio de Prueba");
  await page.getByLabel("Número de celular o de cuenta").fill(numero);
  if (cci) await page.getByLabel(/^CCI/).fill(cci);
  await page.getByRole("button", { name: "Agregar cuenta" }).click();
  await expect(page.getByText("Cuenta agregada.").first()).toBeVisible();
}
async function avisar(p: Page, operacion: string, cuenta?: string) {
  if (cuenta) await p.getByLabel("A dónde pagaste").selectOption(cuenta);
  await p.getByLabel("Número de operación").fill(operacion);
  await p.getByLabel("Tu nombre").fill("Clienta de Prueba");
  await p.getByRole("button", { name: "Ya pagué, avisar" }).click();
}
const abrir = async (page: Page) => (await page.getByRole("link", { name: "Ver lo que ve tu cliente" }).getAttribute("href"))!;

test("del link al pago confirmado, con un cliente sin cuenta y en celular", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const errores = vigilarConsola(page), correo = correoNuevo("links");
  await registrar(page, correo);
  await crearEmpresa(page, "Negocio Links");

  // Sin una cuenta donde recibir no hay links.
  await page.goto("/dashboard/links");
  await expect(page.getByText("Primero, dónde recibes")).toBeVisible();
  await page.goto("/dashboard/links/nuevo");
  await expect(page.getByText("Falta decir en qué cuenta recibes.")).toBeVisible();
  await page.getByRole("link", { name: "Agregar una cuenta" }).click();
  await page.getByRole("button", { name: "Agregar cuenta" }).click();
  await expect(page.getByText("Escribe el número completo").first()).toBeVisible();
  expect(await accesibilidad(page)).toEqual([]);
  await agregarCuenta(page, "Yape", "900 000 001");
  await agregarCuenta(page, "Banco soles", "000-1111111-0-00", "transfer", "00000011111110000099");

  await page.goto("/dashboard/links/nuevo");
  await page.getByRole("button", { name: "Crear link" }).click();
  await expect(page.getByText("Escribe qué te están pagando").first()).toBeVisible();
  await page.getByLabel("Concepto").fill("Pedido de cable");
  await page.getByLabel("Importe").fill("120.50");
  await clienteNuevo(page, "Obra Secreta SAC");
  expect(await accesibilidad(page)).toEqual([]);
  await page.getByRole("button", { name: "Crear link" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pedido de cable");
  const ficha = page.url(), url = await abrir(page);
  expect(new URL(url).pathname).toMatch(/^\/pagar\/[0-9a-f]{64}$/);
  expect(decodeURIComponent((await page.getByRole("link", { name: "Enviar por WhatsApp" }).getAttribute("href"))!)).toContain(url);

  // Quien paga: otro navegador, sin sesión y en un celular angosto.
  const celular = await browser.newContext({ viewport: { width: 360, height: 740 }, extraHTTPHeaders: ipNueva(), permissions: ["clipboard-read", "clipboard-write"] });
  const p = await celular.newPage(), fallos = vigilarConsola(p);
  const r = (await p.goto(url))!;
  expect([r.status(), r.headers()["x-robots-tag"], r.headers()["referrer-policy"]]).toEqual([200, "noindex, nofollow", "no-referrer"]);
  expect(r.headers()["cache-control"]).toContain("no-store");
  expect(r.headers()["content-security-policy"]).not.toContain("googletagmanager");
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Negocio Links");
  await expect(p.getByText(/S\/\s120\.50/)).toBeVisible();
  const html = await p.content();
  expect(html).not.toContain("Obra Secreta");
  expect(html).not.toContain(correo);
  await sinDesborde(p);
  expect(await accesibilidad(p)).toEqual([]);
  await foto(p, "pagar-celular");
  await p.getByRole("button", { name: /Copiar el número de Yape/ }).click();
  await expect(p.getByText("Copiado")).toBeVisible();
  expect(await p.evaluate(() => navigator.clipboard.readText())).toBe("900000001");
  await p.getByRole("button", { name: "Ya pagué, avisar" }).click();
  await expect(p.getByText("Elige a dónde pagaste").first()).toBeVisible();
  await avisar(p, "555 001", "Yape");
  await expect(p.getByText("Aviso enviado")).toBeVisible();
  await expect(p.getByText("900 000 001")).toHaveCount(0);
  expect(await accesibilidad(p)).toEqual([]);

  // El aviso no paga nada: el negocio lo ve y primero lo rechaza.
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Para atender hoy" })).toBeVisible();
  await expect(page.getByText("Un cliente avisó que pagó un link", { exact: true })).toBeVisible();
  await page.goto(ficha);
  await expect(page.getByText("Por confirmar", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Número de operación")).toHaveValue("555001");
  await foto(page, "link-por-confirmar");
  expect(await accesibilidad(page)).toEqual([]);
  await page.getByText("El dinero no llegó").click();
  await page.getByLabel("Qué pasó").fill("No figura esa operación");
  await page.getByRole("button", { name: "Rechazar aviso" }).click();
  await expect(page.getByText("No confirmado: No figura esa operación")).toBeVisible();
  await p.reload();
  await expect(p.getByText(/no pudo confirmar tu aviso anterior: No figura esa operación/)).toBeVisible();
  await avisar(p, "555002", "Yape");
  await expect(p.getByText("Aviso enviado")).toBeVisible();

  await page.goto(ficha);
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(page.getByText("Lo confirmó")).toBeVisible();
  await p.reload();
  await expect(p.getByText("Pago confirmado").first()).toBeVisible();
  await foto(p, "pagar-confirmado");
  await page.goto("/dashboard/links");
  await expect(page.getByLabel("Links en PEN")).toContainText("120.50");
  expect(await accesibilidad(page)).toEqual([]);
  await foto(page, "links-lista");
  await page.setViewportSize({ width: 360, height: 740 });
  for (const ruta of ["/dashboard/links", ficha, "/dashboard/links/cuentas", "/dashboard/links/nuevo"]) { await page.goto(ruta); await sinDesborde(page); }

  // Un link que no existe no dice nada.
  expect((await p.goto(`/pagar/${"0".repeat(64)}`))!.status()).toBe(404);
  expect((await p.goto("/pagar/x"))!.status()).toBe(404);
  expect(errores).toEqual([]);
  expect(fallos.filter((x) => !x.includes("404"))).toEqual([]);
  await celular.close();
});

test("el link de una deuda registra el abono, avisa operaciones repetidas y se anula con él", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await registrar(page, correoNuevo("deuda-link"));
  await crearEmpresa(page, "Negocio Fiado");
  await agregarCuenta(page, "Plin", "900 000 002");
  await page.goto("/dashboard/cobranzas/nueva");
  await clienteNuevo(page, "Bodega Links");
  await page.getByLabel("De qué es la deuda").fill("Saldo del cuaderno");
  await page.getByLabel("Falta pagar").fill("300");
  await page.getByLabel("Debe pagar hasta").fill(dia(5));
  await page.getByRole("button", { name: "Guardar deuda" }).click();
  await expect(page.getByText("Deuda inicial")).toBeVisible();
  const deuda = page.url();

  const crear = async (importe?: string) => {
    await page.goto(`/dashboard/links/nuevo?deuda=${deuda.split("/").pop()}`);
    if (importe) await page.getByLabel(/^Importe/).fill(importe);
    await page.getByRole("button", { name: "Crear link" }).click();
  };
  await crear("301");
  await expect(page.getByText("ahora falta menos que ese importe").first()).toBeVisible();
  await crear();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Saldo del cuaderno");
  const total = page.url();
  await page.goto(deuda);
  await expect(page.getByRole("link", { name: "Ver link de pago" })).toBeVisible();
  expect(decodeURIComponent((await page.getByRole("link", { name: "Recordar por WhatsApp" }).getAttribute("href"))!)).toMatch(/Puedes pagar aquí: http.*\/pagar\//);
  await crear("100");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Saldo del cuaderno");
  const parte = page.url(), url = await abrir(page);
  const p = await (await browser.newContext({ extraHTTPHeaders: ipNueva() })).newPage();
  await p.goto(url);
  await avisar(p, "OP-77");
  await expect(p.getByText("Aviso enviado")).toBeVisible();
  await page.goto(parte);
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(page.getByText("Lo confirmó")).toBeVisible();
  await page.goto(deuda);
  await expect(page.getByText(/S\/\s200\.00/).first()).toBeVisible();

  // El link por el total quedó desactualizado: ya no pide de más.
  await page.goto(total);
  await expect(page.getByText(/Este link ya no se puede pagar/)).toBeVisible();

  // Con otro link, la misma operación se señala.
  await crear("50");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Saldo del cuaderno");
  const otro = page.url();
  await p.goto(await abrir(page));
  await avisar(p, "op-77");
  await expect(p.getByText("Aviso enviado")).toBeVisible();
  await page.goto(otro);
  await expect(page.getByText(/ya figura en otro cobro/).first()).toBeVisible();

  // Anular el abono anula el link que lo registró.
  await page.goto(deuda);
  await page.getByText("Anular abono").click();
  await page.getByLabel("Motivo").first().fill("Rebotó");
  await page.getByRole("button", { name: "Anular este abono" }).click();
  await expect(page.getByText("Anulado: Rebotó")).toBeVisible();
  await page.goto(parte);
  await expect(page.getByText(/Motivo: Abono anulado: Rebotó/)).toBeVisible();
  expect((await sql<{ n: number }>("select count(*)::int n from public.audit_log where entity = 'link_de_pago' and entity_id = $1", [parte.split("/").pop()]))[0].n).toBe(2);
});
