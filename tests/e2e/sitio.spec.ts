import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { accesibilidad, correoNuevo, ipNueva, sql, vigilarConsola } from "./ayuda";

test("todas las URL del sitemap: 200, título, descripción, canónica, un h1, sin desborde ni enlaces rotos", async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  const xml = await (await page.request.get("/sitemap.xml")).text();
  const rutas = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(rutas.length).toBeGreaterThan(20);
  const enlaces = new Set<string>(), titulos = new Map<string, string>(), problemas: string[] = [];
  const errores = vigilarConsola(page);
  for (const r of rutas) {
    const x = await page.goto(r);
    const d = await page.evaluate(() => ({
      titulo: document.title,
      descripcion: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
      canonica: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
      og: document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? "",
      h1: document.querySelectorAll("h1").length,
      sobra: document.documentElement.scrollWidth - innerWidth,
      sinAlt: document.querySelectorAll("img:not([alt])").length,
      json: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent!),
      enlaces: [...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href),
    }));
    if (x!.status() !== 200) problemas.push(`${r}: ${x!.status()}`);
    if (!d.titulo || !d.descripcion || !d.og) problemas.push(`${r}: falta metadato`);
    if (new URL(d.canonica || "http://x/").pathname !== r) problemas.push(`${r}: canónica ${d.canonica}`);
    if (d.h1 !== 1) problemas.push(`${r}: ${d.h1} h1`);
    if (d.sobra > 0) problemas.push(`${r}: desborda ${d.sobra}px`);
    if (d.sinAlt) problemas.push(`${r}: imagen sin alt`);
    problemas.push(...(await accesibilidad(page)).map((p) => `${r}: ${p}`));
    if (titulos.has(d.titulo)) problemas.push(`${r}: título repetido con ${titulos.get(d.titulo)}`);
    titulos.set(d.titulo, r);
    d.json.forEach((j) => JSON.parse(j));
    d.enlaces.filter((e) => e.startsWith(baseURL!)).forEach((e) => enlaces.add(e.split("#")[0]));
  }
  await Promise.all([...enlaces].map(async (e) => {
    const s = (await page.request.get(e)).status();
    if (s !== 200) problemas.push(`enlace ${e}: ${s}`);
  }));
  expect(problemas).toEqual([]);
  expect(errores).toEqual([]);
});

test("plantillas y calculadora de IGV: se descargan sin registro y calculan bien", async ({ page, request }) => {
  for (const r of ["formato-kardex-excel", "plantilla-inventario-excel", "formato-cotizacion-excel", "cuentas-por-cobrar-excel", "cierre-de-caja-excel", "lista-de-productos-de-ferreteria-excel"]) {
    await page.goto(`/recursos/${r}`);
    const enlace = page.getByRole("link", { name: "Descargar en Excel" }).first();
    await expect(enlace).toHaveAttribute("download", `${r}.xlsx`);
    const x = await request.get((await enlace.getAttribute("href"))!);
    expect([x.status(), x.headers()["content-type"]]).toEqual([200, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
    expect((await x.body()).subarray(0, 2).toString()).toBe("PK");
  }
  await page.goto("/recursos/calculadora-igv");
  await expect(page.getByText("S/ 118.00")).toBeVisible();
  await page.getByLabel("Quitar IGV").check();
  await page.getByLabel("Total con IGV").fill("746.47");
  await expect(page.getByText("S/ 632.60")).toBeVisible();
});

test("manual: se llega desde el pie y el PDF baja completo", async ({ page }) => {
  await page.goto("/precios");
  await page.getByRole("contentinfo").getByRole("link", { name: "Manual del sistema" }).click();
  await expect(page).toHaveURL(/\/recursos#manual$/);
  await expect(page.getByRole("heading", { name: "Manual del sistema" })).toBeInViewport();
  const espera = page.waitForEvent("download");
  await page.getByRole("link", { name: "Descargar el manual" }).click();
  const bajada = await espera;
  expect(bajada.suggestedFilename()).toBe("Manual-DeveloClick.pdf");
  expect(readFileSync(await bajada.path()).equals(readFileSync("public/manual/Manual-DeveloClick.pdf"))).toBe(true);
});

test("software a medida: la portada lleva a la página y el contacto llega con el motivo elegido", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Ver software a medida" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Software a medida");
  await page.getByRole("link", { name: "Contar mi caso" }).first().click();
  await expect(page.locator("select").filter({ hasText: "Software a medida" })).toHaveValue("implementacion");
});

test("rutas antiguas redirigen y lo inexistente da 404", async ({ request }) => {
  for (const [de, a] of [["/servicios", "/software-a-medida"], ["/proceso", "/nosotros"]]) {
    const x = await request.get(de, { maxRedirects: 0 });
    expect([x.status(), x.headers().location]).toEqual([308, a]);
  }
  for (const r of ["/no-existe", "/apps/no-existe", "/soluciones/no-existe", "/blog/no-existe"]) expect((await request.get(r)).status()).toBe(404);
});

test("nada se declara como software disponible antes de abrirse", async ({ request }) => {
  // Al pasar una a "disponible" esta prueba debe cambiar.
  for (const r of ["inventario", "cotizaciones", "ventas", "cuentas-por-cobrar"]) {
    const i = await (await request.get(`/apps/${r}`)).text();
    expect(i).toContain("Acceso anticipado");
    expect(i).not.toContain("SoftwareApplication");
  }
  // Con la clave de cifrado puesta, la web ofrece facturar y dice sus límites.
  const ventas = await (await request.get("/apps/ventas")).text();
  expect(ventas).toContain("con tu propia cuenta de Nubefact, que se paga aparte");
  expect(ventas).not.toContain("Todavía no emite facturas ni boletas");
  expect(await (await request.get("/terminos")).text()).toContain("DeveloClick solo transmite los datos");
});

test("cabeceras de seguridad y privacidad del panel", async ({ request }) => {
  const h = (await request.get("/")).headers();
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["content-security-policy"]).toContain("connect-src 'self'");
  expect(await (await request.get("/robots.txt")).text()).toMatch(/Disallow: \/dashboard/);
});

test.describe("Medición de Google y Meta", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("solo se carga con permiso, se puede retirar y no llega al panel", async ({ page, request }) => {
    const pedidos: string[] = [];
    // Al píxel de Meta se le responde vacío: sus llamadas quedan en la cola, donde se pueden leer.
    const aMeta: string[] = [];
    await page.route(/facebook\.(net|com)/, (r) => { aMeta.push(r.request().url()); return r.fulfill({ contentType: "text/javascript", body: "" }); });
    const cola = () => page.evaluate(() => ((window as unknown as { fbq?: { queue: unknown[][] } }).fbq?.queue ?? []).map((a) => a.slice(0, 2).join(" ")));
    await page.route(/googletagmanager|google-analytics/, (r) => { pedidos.push(r.request().url()); return r.fulfill({ contentType: "text/javascript", body: "" }); });
    const errores = vigilarConsola(page);
    const aviso = page.getByRole("region", { name: "Aviso de cookies" });
    const apagado = () => page.evaluate(() => (window as unknown as Record<string, unknown>)["ga-disable-G-PRUEBA0000"]);
    const eventos = () => page.evaluate(() => ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? []).map((a) => String(a[1])));

    await page.goto("/precios");
    await expect(aviso).toBeVisible();
    expect(await accesibilidad(page)).toEqual([]);
    expect(pedidos).toEqual([]);
    await aviso.getByRole("button", { name: "Rechazar" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Cookies" })).toBeVisible();
    await expect(aviso).toHaveCount(0);
    expect(pedidos).toEqual([]);

    await page.getByRole("button", { name: "Cookies" }).click();
    await aviso.getByRole("button", { name: "Aceptar" }).click();
    await expect.poll(() => pedidos.length).toBe(1);
    expect(pedidos[0]).toContain("id=G-PRUEBA0000");
    await expect.poll(() => aMeta).toEqual(["https://connect.facebook.net/es_LA/fbevents.js"]);
    expect(await cola()).toEqual(["set autoConfig", "init 1234567890123456", "consent grant", "track PageView"]);
    // WhatsApp se cuenta sin salir de la página, y el mensaje habla de lo que se estaba viendo.
    const wa = page.getByRole("link", { name: /^WhatsApp \(/ });
    expect(new URL((await wa.getAttribute("href"))!).searchParams.get("text")).toContain("precios");
    await wa.evaluate((a) => { a.addEventListener("click", (e) => e.preventDefault()); (a as HTMLElement).click(); });
    expect((await cola()).at(-1)).toBe("track Contact");
    expect(await apagado()).toBe(false);

    // Al pasar al registro sin recargar, se cuenta el clic y se deja de medir.
    await page.getByRole("main").getByRole("link", { name: "Probar 14 días" }).first().click();
    await expect(page).toHaveURL(/\/registro/);
    await expect.poll(apagado).toBe(true);
    expect(await eventos()).toContain("ir_a_registro");
    expect((await cola()).slice(-2)).toEqual(["trackCustom IrARegistro", "consent revoke"]);

    // Crear la cuenta se cuenta una vez, sin el correo, y se vuelve a apagar.
    await page.setExtraHTTPHeaders(ipNueva()); // el registro se limita por conexión
    const correo = correoNuevo("anuncio");
    await page.getByLabel("Correo de trabajo").fill(correo);
    await page.getByLabel("Contraseña").fill("clave-de-prueba-1");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByText("Te enviamos un enlace").first()).toBeVisible();
    await expect.poll(async () => (await cola()).slice(-3)).toEqual(["consent grant", "track CompleteRegistration", "consent revoke"]);
    expect((await cola()).filter((x) => x.includes("CompleteRegistration"))).toHaveLength(1);
    expect(await eventos()).toContain("sign_up");
    expect(await page.evaluate(() => JSON.stringify([(window as unknown as { fbq: { queue: unknown } }).fbq.queue, (window as unknown as { dataLayer: IArguments[] }).dataLayer.map((a) => [...a])]))).not.toContain(correo);
    await expect.poll(apagado).toBe(true);

    // Quien solo aceptó medir visitas vuelve a responder antes de que entre Meta.
    await page.evaluate(() => localStorage.setItem("dc_analitica", "si"));
    aMeta.length = 0;
    await page.goto("/");
    await expect(aviso).toBeVisible();
    expect(aMeta).toEqual([]);
    expect(errores).toEqual([]);

    expect((await request.get("/")).headers()["content-security-policy"]).toContain("googletagmanager");
    expect((await request.get("/dashboard", { maxRedirects: 0 })).headers()["content-security-policy"] ?? "").not.toMatch(/google|facebook/);
  });
});

test("portada: las pestañas cambian con clic y teclado, y las preguntas publicadas coinciden con las visibles", async ({ page }) => {
  await page.goto("/");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("link")).toHaveAttribute("href", "/apps/inventario");
  await page.getByRole("tab", { name: /^Cotizaciones/ }).click();
  await expect(panel.getByRole("link")).toHaveAttribute("href", "/apps/cotizaciones");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /^Clientes y ventas/ })).toBeFocused();
  await expect(panel.getByRole("link")).toHaveAttribute("href", "/apps/ventas");
  // El panel entra con un fundido de 0.35 s: el contraste se mide cuando ya terminó.
  await panel.evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)));
  expect(await accesibilidad(page)).toEqual([]);
  const datos = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((j) => JSON.parse(j)).find((j) => j["@type"] === "FAQPage");
  expect(datos.mainEntity.map((x: { name: string }) => x.name)).toEqual((await page.locator("summary").allTextContents()).map((x) => x.trim()));
});

test("portada: el carrusel avanza y vuelve, y la calculadora usa los números escritos", async ({ page }) => {
  await page.goto("/");
  const pista = page.getByRole("list", { name: "Situaciones que resuelve DeveloClick" });
  const [anterior, siguiente] = [page.getByRole("button", { name: "Anterior" }), page.getByRole("button", { name: "Siguiente" })];
  const x = () => pista.evaluate((e) => e.scrollLeft);
  await expect(anterior).toHaveAttribute("aria-disabled", "true");
  await siguiente.click();
  await expect.poll(x).toBeGreaterThan(200);
  await expect(anterior).toHaveAttribute("aria-disabled", "false");
  await pista.evaluate((e) => e.scrollTo({ left: e.scrollWidth, behavior: "instant" }));
  await expect(siguiente).toHaveAttribute("aria-disabled", "true");

  await page.getByLabel(/^Horas a la semana/).fill("6");
  await page.getByLabel(/^Lo que te cuesta una hora/).fill("15");
  const resultado = page.locator("[aria-live]").filter({ hasText: "al mes" });
  await expect(resultado).toContainText("S/ 390"); // 6 × 15 × 52 / 12
  await expect(resultado).toContainText("3.0 horas al mes"); // 45 / 15
  await page.getByLabel(/^Lo que te cuesta una hora/).fill("0");
  await expect(resultado).toContainText("Escribe cuánto te cuesta la hora");
});

test("contacto: valida, guarda con origen y no se puede leer desde fuera", async ({ page }, info) => {
  await page.setExtraHTTPHeaders(ipNueva());
  const correo = `lead-${info.project.name}-${Date.now()}@prueba.test`;
  await page.goto("/?utm_source=prueba&utm_campaign=x");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("dc_origen"))).toContain("prueba");
  await page.goto("/contacto?app=cotizaciones");
  await page.getByLabel("Tipo de negocio").selectOption("ferreterias");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByText("Escribe tu nombre")).toBeVisible();
  await page.getByLabel("Nombre", { exact: true }).fill("Persona de prueba");
  await page.getByLabel("Correo", { exact: true }).fill(correo);
  await expect(page.getByLabel("País del teléfono")).toHaveValue("PE");
  await page.getByLabel("País del teléfono").selectOption("CO");
  await page.getByLabel(/^Teléfono o WhatsApp/).fill("987 654 321");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByText("Un número de Colombia tiene 10 cifras")).toBeVisible();
  await expect(page.getByLabel("País del teléfono")).toHaveValue("CO");
  await page.getByLabel("País del teléfono").selectOption("PE");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByText("Recibimos tu solicitud.")).toBeVisible();
  const [l] = await sql("select app_interest, sector, source, status, phone from public.leads where email = $1", [correo]);
  expect(l).toMatchObject({ app_interest: "cotizaciones", sector: "ferreterias", status: "nuevo", phone: "+51 987654321" });
  expect(l.source).toContain("prueba");
});

test("anuncios: el botón de WhatsApp cabe, cambia con la página y Facebook queda como origen", async ({ page }) => {
  await page.goto("/soluciones/ferreterias?fbclid=abc");
  const wa = page.getByRole("link", { name: /^WhatsApp \(/ });
  await expect(wa).toBeInViewport();
  const href = new URL((await wa.getAttribute("href"))!);
  expect(href.pathname).toBe("/51900000000");
  expect(href.searchParams.get("text")).toContain("ferreterías");
  expect(await accesibilidad(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("dc_origen")!).fuente)).toBe("Facebook o Instagram");
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/wa-${page.viewportSize()!.width}.png` });
  await page.goto("/privacidad");
  await expect(page.getByText("Sin tu permiso, no usamos cookies publicitarias.")).toBeVisible();
});

test("antes de pagar se ve el precio final y el Libro de Reclamaciones", async ({ page }) => {
  await page.goto("/precios");
  await expect(page.getByText("con impuestos incluidos")).toBeVisible();
  await expect(page.getByText("O S/ 1,090 al año: pagas 10 meses y usas 12.")).toBeVisible();
  await expect(page.getByRole("row", { name: "Total al mes S/ 115 S/ 179" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/p-precios-${page.viewportSize()!.width}.png`, fullPage: true });
  await expect(page.getByRole("link", { name: "Libro de Reclamaciones" })).toHaveAttribute("href", "https://libro.prueba.test/");
});

test("calculadora de margen", async ({ page }) => {
  await page.goto("/recursos/margen-de-ganancia");
  const campos = page.locator("main input:visible");
  await campos.nth(0).fill("60");
  await campos.nth(1).fill("40");
  await expect(page.locator("main [aria-live]")).toContainText("100.00");
});

test("la navegación funciona con teclado y menú móvil", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    await page.getByRole("button", { name: /menú/i }).click();
    await page.getByRole("link", { name: "Precios" }).first().click();
    await expect(page).toHaveURL(/\/precios$/);
  } else {
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveText(/saltar|contenido/i);
  }
});
