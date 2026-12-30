import { randomUUID } from "node:crypto";
import { test, type Browser, type Locator, type Page } from "@playwright/test";
import { URL_PROVEEDORES, URL_WEB } from "../emulador/entorno.mts";
import { clienteNuevo, correoNuevo, cotizar, crearEmpresa, elegirMovimiento, enlaceDelCorreo, importar, ipNueva, registrar, sql } from "../e2e/ayuda";

/** Capturas para docs/manual. Negocio, clientes, proveedores y números inventados. */
const CARPETA = process.env.CAPTURAS ?? "docs/manual/capturas";
const EMPRESA = "Ferretería de ejemplo";
const PRODUCTOS: (string | number)[][] = [
  ["Cable THW 14 AWG", "ELE-014", "Electricidad", "metro", "1.20", "2.10", 350, 100],
  ["Cemento 42.5 kg", "OBR-001", "Obra", "bolsa", "27.40", "32.50", 90, 30],
  ["Clavo 3\" con cabeza", "FIJ-003", "Fijación", "kilo", "4.60", "7.50", 86, 25],
  ["Codo PVC 1/2\"", "GAS-018", "Gasfitería", "unidad", "0.60", "1.50", 22, 50],
  ["Disco de corte 7\"", "HER-027", "Herramientas", "unidad", "6.90", "12.00", 45, 15],
  ["Foco LED 12 W", "ELE-040", "Electricidad", "unidad", "5.20", "9.90", 73, 24],
  ["Martillo 16 oz", "HER-001", "Herramientas", "unidad", "18.50", "29.90", 24, 6],
  ["Pintura látex blanca 4 L", "ACA-002", "Acabados", "balde", "38.00", "56.00", 5, 8],
  ["Tubo PVC 1/2\" x 5 m", "GAS-001", "Gasfitería", "unidad", "9.40", "15.00", 38, 12],
];
const dia = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(Date.now() + n * 86_400_000);
const boton = (p: Page, n: string | RegExp) => p.getByRole("button", { name: n });
const panel = (p: Page, titulo: string) => p.locator("main section").filter({ has: p.getByRole("heading", { name: titulo, exact: true }) }).last();
const cabeza = (p: Page) => p.locator("main h1");
const cabecera = (p: Page) => p.locator("main div:has(> div > h1)").last();

/** Espera el contenido, numera los elementos de `marcas` y recorta a `zona`. Sin zona, toma la ventana. */
async function foto(p: Page, nombre: string, o: { zona?: Locator[]; marcas?: Locator[] } = {}) {
  await p.locator("h1").first().waitFor();
  await p.waitForLoadState("networkidle");
  await p.evaluate((url) => {
    (document.activeElement as HTMLElement | null)?.blur();
    // La barra fija de «Registrar venta» taparía campos en una captura larga.
    for (const x of document.querySelectorAll<HTMLElement>("main *")) if (getComputedStyle(x).position === "sticky") x.style.position = "static";
    scrollTo({ top: 0, behavior: "instant" });
    // La dirección local no existe para el lector: se escribe la real.
    const cambia = (s: string) => s.replaceAll(url, "https://develoclick.com");
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (w.currentNode.nodeValue!.includes(url)) w.currentNode.nodeValue = cambia(w.currentNode.nodeValue!);
    for (const i of document.querySelectorAll("input")) if (i.value.includes(url)) i.value = cambia(i.value);
  }, URL_WEB);
  for (const [i, m] of (o.marcas ?? []).entries()) {
    await m.first().evaluate((el, n) => {
      const r = el.getBoundingClientRect(), d = document.createElement("div");
      d.className = "marca-manual";
      d.textContent = String(n);
      d.style.cssText = `position:absolute;z-index:999;left:${r.left + scrollX - (el.matches("button, select, textarea, input:not([type=checkbox])") || el.matches("a, label") && getComputedStyle(el).borderTopWidth !== "0px" ? 15 : 31)}px;top:${r.top + scrollY + r.height / 2 - 13}px;width:26px;height:26px;border-radius:50%;background:#bd1f23;color:#fff;font:700 14px/26px sans-serif;text-align:center;box-shadow:0 0 0 2.5px #fff,0 2px 6px rgba(10,21,38,.35)`;
      document.body.append(d);
    }, i + 1);
  }
  const path = `${CARPETA}/${nombre}.png`;
  if (!o.zona) await p.screenshot({ path });
  else {
    const c = await Promise.all(o.zona.map(async (z) => (await z.first().boundingBox()) ?? Promise.reject(new Error(`Sin caja en ${nombre}: ${z}`))));
    const m = 22, ancho = p.viewportSize()!.width;
    const x = Math.max(0, Math.min(...c.map((b) => b.x)) - m), y = Math.max(0, Math.min(...c.map((b) => b.y)) - m);
    await p.screenshot({ path, fullPage: true, clip: { x, y, width: Math.min(ancho, Math.max(...c.map((b) => b.x + b.width)) + m) - x, height: Math.max(...c.map((b) => b.y + b.height)) + m - y } });
  }
  await p.evaluate(() => document.querySelectorAll(".marca-manual").forEach((x) => x.remove()));
}
const ventana = async (b: Browser, width = 1120, height = 760, extra = {}) => (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, ...extra })).newPage();
/** Un toque antes de hidratar se pierde: insiste hasta ver el efecto. */
async function hasta(accion: () => Promise<unknown>, visible: Locator) {
  for (let i = 0; i < 12; i++) {
    if (await visible.first().isVisible()) return;
    await accion().catch(() => {});
    await visible.first().waitFor({ timeout: 1200 }).catch(() => {});
  }
  await visible.first().waitFor();
}
async function abrir(p: Page, texto: string) {
  const d = p.locator("details").filter({ has: p.locator("summary", { hasText: new RegExp(`^${texto}$`) }) }).last();
  await d.waitFor();
  await d.evaluate((x: HTMLDetailsElement) => { x.open = true; });
  return d;
}
async function agregar(p: Page, campo: string, q: string) {
  const opcion = boton(p, new RegExp(q));
  await hasta(async () => { await p.getByLabel(campo).fill(""); await p.getByLabel(campo).fill(q); }, opcion);
  await opcion.first().click();
}
async function empezar(p: Page, alias: string, productos = PRODUCTOS) {
  const correo = `${alias}@ferreteria.test`;
  // Libera el correo si el emulador ya lo usó en una pasada anterior.
  await sql("update auth.users set email = id || '@prueba.test' where email = $1", [correo]);
  await registrar(p, correo);
  await crearEmpresa(p, EMPRESA);
  if (productos.length) await importar(p, productos);
  return (await sql<{ org_id: string }>("select org_id from public.memberships where email = $1 order by created_at desc limit 1", [correo]))[0].org_id;
}
async function vender(p: Page, productos: [string, string][], o: { cliente?: string; metodo?: string; credito?: [string, number] } = {}) {
  await p.goto("/dashboard/ventas/nueva");
  for (const [i, [q, n]] of productos.entries()) { await agregar(p, "Agregar de tu inventario", q); await p.getByLabel(`Cantidad de la línea ${i + 1}`).fill(n); }
  if (o.cliente) await agregar(p, "Buscar cliente (opcional)", o.cliente);
  if (o.metodo) await p.getByLabel("Método de pago").selectOption(o.metodo);
  if (o.credito) {
    await p.getByText("Varios métodos o al crédito").click();
    if (o.credito[0]) { await boton(p, "Agregar pago").click(); await p.getByLabel("Importe del pago 1").fill(o.credito[0]); await p.getByLabel("Método del pago 1").selectOption("wallet"); }
    await p.getByLabel("Debe pagar hasta").fill(dia(o.credito[1]));
  }
}
const registrarVenta = async (p: Page) => { await boton(p, /^Registrar venta/).click(); await p.getByRole("heading", { level: 1, name: /^V-/ }).waitFor(); };
async function crearCliente(p: Page, c: { nombre: string; ruc?: string; contacto?: string; telefono?: string; correo?: string; direccion?: string }) {
  await p.goto("/dashboard/clientes/nuevo");
  await p.getByLabel("Nombre o razón social").fill(c.nombre);
  if (c.ruc) await p.getByLabel(/^RUC/).fill(c.ruc);
  if (c.contacto) await p.getByLabel(/^Persona de contacto/).fill(c.contacto);
  if (c.telefono) await p.getByLabel(/^Teléfono/).fill(c.telefono);
  if (c.correo) await p.getByLabel(/^Correo/).fill(c.correo);
  if (c.direccion) await p.getByLabel(/^Dirección/).fill(c.direccion);
}
const CONSTRUCTORA = { nombre: "Constructora Ejemplo S.A.C.", ruc: "20123456786", contacto: "Área de compras", telefono: "900 000 001", correo: "compras@ejemplo.test", direccion: "Av. de Ejemplo 123, Lima" };

test.setTimeout(110_000);
test.use({ actionTimeout: 9_000 });

test("sitio público", async ({ browser }) => {
  const p = await ventana(browser, 1280, 800);
  for (const [ruta, n] of [["/", "sitio-inicio"], ["/apps", "sitio-apps"], ["/apps/inventario", "sitio-app"], ["/precios", "sitio-precios"], ["/recursos", "sitio-recursos"], ["/software-a-medida", "sitio-medida"], ["/contacto", "sitio-contacto"], ["/soluciones/ferreterias", "sitio-soluciones"]]) {
    await p.goto(ruta);
    await p.waitForTimeout(900);
    await foto(p, n);
  }
  await p.goto("/recursos/calculadora-igv");
  await p.waitForTimeout(700);
  await foto(p, "sitio-calculadora");
});

test("cuenta, equipo, empresa y plan", async ({ browser }) => {
  const p = await ventana(browser), ancho = await ventana(browser, 1280, 800);
  await ancho.goto("/registro");
  await foto(ancho, "acceso-registro", { marcas: [ancho.getByLabel("Correo de trabajo"), ancho.getByLabel("Contraseña"), boton(ancho, "Crear cuenta")] });
  await ancho.goto("/login");
  await foto(ancho, "acceso-login", { marcas: [ancho.getByLabel("Correo"), ancho.getByLabel("Contraseña"), boton(ancho, "Iniciar sesión"), ancho.getByRole("link", { name: /Olvid/ })] });
  await ancho.goto("/recuperar-password");
  await foto(ancho, "acceso-recuperar");

  const correo = "ana@ferreteria.test";
  await sql("update auth.users set email = id || '@prueba.test' where email = $1", [correo]);
  await ancho.setExtraHTTPHeaders(ipNueva());
  await ancho.goto("/registro");
  await ancho.getByLabel("Correo de trabajo").fill(correo);
  await ancho.getByLabel("Contraseña").fill("clave-de-prueba-1");
  await boton(ancho, "Crear cuenta").click();
  await ancho.getByText("Te enviamos un enlace").waitFor();
  await foto(ancho, "acceso-confirmar");
  await ancho.goto(await enlaceDelCorreo(correo, "signup"));
  await ancho.getByLabel("Nombre de la empresa").fill(EMPRESA);
  await foto(ancho, "acceso-empresa", { marcas: [ancho.getByLabel("Nombre de la empresa"), ancho.getByLabel(/^País/), boton(ancho, "Continuar")] });
  await boton(ancho, "Continuar").click();
  await ancho.waitForURL(/\/dashboard$/);
  await foto(ancho, "inicio-vacio");
  const estado = await ancho.context().storageState();
  await p.context().addCookies(estado.cookies);

  await p.goto("/dashboard/organizacion");
  await p.getByLabel(/^RUC/).fill("20987654321");
  await p.getByLabel(/^Teléfono/).fill("900 000 000");
  await p.getByLabel(/^Dirección/).fill("Jr. de Ejemplo 456, Lima");
  await foto(p, "empresa-datos", { zona: [cabecera(p), panel(p, "Datos")], marcas: [p.getByLabel("Nombre", { exact: true }), p.getByLabel(/^RUC/), p.getByLabel(/^Teléfono/), p.getByLabel(/^Dirección/), boton(p, "Guardar cambios")] });
  await boton(p, "Guardar cambios").click();
  await p.waitForTimeout(1500);

  await p.goto("/dashboard/usuarios");
  await p.getByLabel("Correo de la persona").fill("luis@ferreteria.test");
  await foto(p, "equipo-invitar", { zona: [panel(p, "Invitar a alguien")], marcas: [p.getByLabel("Correo de la persona"), p.getByLabel("Qué podrá hacer"), boton(p, "Invitar")] });
  await boton(p, "Invitar").click();
  const enlace = p.getByLabel("Enlace de invitación");
  await enlace.waitFor();
  const ruta = new URL(await enlace.inputValue()).pathname;
  await boton(p, "Invitar").waitFor();
  await foto(p, "equipo-enlace", { zona: [panel(p, "Invitar a alguien")], marcas: [boton(p, "Copiar")] });
  const luis = await ventana(browser, 1280, 800);
  await luis.goto(ruta);
  await sql("update auth.users set email = id || '@prueba.test' where email = $1", ["luis@ferreteria.test"]);
  await luis.getByRole("link", { name: "Crear una cuenta" }).click();
  await luis.waitForURL(/\/registro/);
  await registrar(luis, "luis@ferreteria.test", luis.url());
  await boton(luis, "Unirme al equipo").waitFor();
  await foto(luis, "equipo-aceptar", { marcas: [boton(luis, "Unirme al equipo")] });
  await boton(luis, "Unirme al equipo").click();
  await luis.waitForURL(/\/dashboard$/);
  await p.goto("/dashboard/usuarios");
  await p.getByLabel("Correo de la persona").fill("rosa@ferreteria.test");
  await p.getByLabel("Qué podrá hacer").selectOption("viewer");
  await boton(p, "Invitar").click();
  await p.getByLabel("Enlace de invitación").waitFor();
  await p.goto("/dashboard/usuarios");
  await foto(p, "equipo-lista", { zona: [cabecera(p), panel(p, "Personas con acceso"), panel(p, "Invitaciones pendientes")], marcas: [p.getByLabel("Rol"), boton(p, "Aplicar"), boton(p, "Anular")] });
  await p.getByLabel(/^Rebaja máxima/).fill("5");
  await foto(p, "equipo-permisos", { zona: [panel(p, "Qué puede ver y rebajar tu personal")], marcas: [p.getByLabel("Costos y ganancia"), p.getByLabel(/^Rebaja máxima/), boton(p, "Guardar permisos")] });
  await boton(p, "Guardar permisos").click();
  await p.getByText("Permisos guardados.").waitFor();
  await p.goto("/dashboard/organizacion");
  await foto(p, "empresa-actividad", { zona: [panel(p, "Actividad reciente")] });
  await p.goto("/dashboard/suscripcion");
  await foto(p, "plan-estado", { zona: [cabecera(p), panel(p, "Tu suscripción"), panel(p, "Aplicaciones")] });
  const f = p.locator("form").filter({ has: boton(p, "Pagar con Mercado Pago") });
  await foto(p, "plan-contratar", { zona: [p.getByRole("heading", { name: "Contratar o cambiar de plan" }), f, p.locator("main .grid").last()], marcas: [p.getByLabel("Plan", { exact: true }), p.getByLabel(/^Correo de tu cuenta/), boton(p, "Pagar con Mercado Pago")] });
});

test("inventario y compras", async ({ browser }) => {
  const p = await ventana(browser);
  await empezar(p, "ana.inventario", []);
  await p.goto("/dashboard/inventario/nuevo");
  await p.getByLabel("Nombre", { exact: true }).fill("Brocha de 3 pulgadas");
  await p.getByLabel(/^SKU/).fill("ACA-015");
  await p.getByLabel(/^Costo/).fill("4.20");
  await p.getByLabel(/^Precio de venta/).fill("7.90");
  await p.getByLabel(/^Stock mínimo/).fill("12");
  await p.getByLabel(/^Stock actual/).fill("36");
  await foto(p, "producto-nuevo", { zona: [cabecera(p), p.locator("main form:visible").last()], marcas: [p.getByLabel("Nombre", { exact: true }), p.getByLabel(/^SKU/), p.getByLabel(/^Código de barras/), p.getByLabel(/^Categoría/), p.getByLabel(/^Unidad/), p.getByLabel(/^Costo/), p.getByLabel(/^Precio de venta/), p.getByLabel(/^Stock mínimo/), p.getByLabel(/^Stock actual/)] });

  await p.goto("/dashboard/inventario/importar");
  const celdas = p.getByLabel("Pega aquí tus celdas"), pega = (tercera: string) => celdas.fill(`Nombre\tSKU\tCategoría\tUnidad\tCosto\tPrecio\tStock\tMínimo\nBrocha 3"\tACA-015\tAcabados\tunidad\t4.20\t7.90\t36\t12\nTomacorriente doble\tELE-051\tElectricidad\tunidad\t6.80\t11.50\t${tercera}\t10\nPegamento PVC 1/4 gal\tGAS-030\tGasfitería\tunidad\t24.00\t36.00\t14\t4`);
  await hasta(() => pega("doce"), p.locator("table"));
  await foto(p, "importar-error", { zona: [p.locator("main > div").last()], marcas: [celdas] });
  await pega("20");
  await boton(p, /^Guardar \d/).waitFor();
  await foto(p, "importar-listo", { zona: [p.getByText(/productos encontrados/), p.locator("main table").last(), boton(p, /^Guardar \d/)], marcas: [boton(p, /^Guardar \d/)] });
  await importar(p, PRODUCTOS);
  await p.goto("/dashboard/inventario");
  await foto(p, "productos-lista");
  await p.goto("/dashboard/inventario?ver=reponer");
  await foto(p, "productos-reponer", { zona: [cabecera(p), p.locator("main table").last()] });

  await p.goto("/dashboard/inventario?q=THW");
  await p.getByRole("link", { name: "Cable THW 14 AWG" }).click();
  await panel(p, "Kardex").waitFor();
  const mover = async (tipo: "Entrada" | "Salida" | "Conteo", b: string, n: string, nota: string, nombre?: string) => {
    await elegirMovimiento(p, tipo);
    await p.getByLabel(/¿Cuánto/).fill(n);
    await p.getByLabel(/^Nota/).fill(nota);
    if (nombre) await foto(p, nombre, { zona: [panel(p, "Registrar movimiento")], marcas: [boton(p, "Entrada"), boton(p, "Salida"), boton(p, "Conteo"), p.getByLabel(/¿Cuánto/), p.getByLabel(/^Nota/), boton(p, b)] });
    const antes = await p.locator("tbody tr").count();
    await boton(p, b).click();
    await p.waitForFunction((x) => document.querySelectorAll("tbody tr").length > x, antes);
  };
  await mover("Salida", "Registrar salida", "50", "Se usó en el local", "movimiento-salida");
  await mover("Entrada", "Registrar entrada", "200", "Traslado desde el taller");
  await mover("Conteo", "Guardar conteo", "497", "Conteo de fin de mes", "movimiento-conteo");
  await p.reload();
  await foto(p, "producto-kardex", { zona: [cabecera(p), panel(p, "Kardex")] });

  await p.goto("/dashboard/inventario?q=FIJ-003");
  await p.getByRole("link", { name: /Clavo/ }).click();
  const pres = await abrir(p, "Presentaciones y precio por mayor");
  await hasta(() => boton(p, "Agregar presentación").click(), p.getByLabel("Presentación 1", { exact: true }));
  await p.getByLabel("Presentación 1", { exact: true }).fill("caja");
  await p.getByLabel("Contenido (kilo)").fill("25");
  await p.getByLabel("Precio (PEN)", { exact: true }).last().fill("170");
  await p.getByLabel(/^Precio por kilo/).fill("6.80");
  await p.getByLabel(/^Desde qué cantidad/).fill("20");
  await foto(p, "producto-presentaciones", { zona: [pres], marcas: [p.getByLabel("Presentación 1", { exact: true }), p.getByLabel("Contenido (kilo)"), p.getByLabel("Precio (PEN)", { exact: true }).last(), p.getByLabel(/^Precio por kilo/), p.getByLabel(/^Desde qué cantidad/), boton(p, "Guardar presentaciones y precio")] });
  await boton(p, "Guardar presentaciones y precio").click();
  await p.getByRole("heading", { name: "Otras formas de venderlo" }).waitFor();
  const ed = await abrir(p, "Editar datos del producto");
  await foto(p, "producto-editar", { zona: [ed], marcas: [boton(p, "Guardar cambios"), boton(p, "Archivar producto")] });
  await p.goto("/dashboard/inventario/movimientos");
  await foto(p, "movimientos", { zona: [cabecera(p), p.locator("main tbody tr").nth(4)] });

  // Compra con saldo, proveedor nuevo y una parte en efectivo de la caja.
  await p.goto("/dashboard/caja");
  await p.getByLabel(/Efectivo con el que empiezas/).fill("500");
  await boton(p, "Abrir caja").click();
  await p.getByText("Efectivo ahora").waitFor();
  await p.goto("/dashboard/compras/nueva");
  await hasta(() => boton(p, "Crear proveedor nuevo").click({ timeout: 900 }), p.getByLabel("Nombre o razón social"));
  await p.getByLabel("Nombre o razón social").fill("Distribuidora Ejemplo S.A.C.");
  await p.getByLabel(/^RUC/).fill("20111222333");
  await p.getByLabel(/Número de factura o guía/).fill("F001-000123");
  await agregar(p, "Agregar producto", "Cemento");
  await p.getByLabel("Cantidad", { exact: true }).fill("20");
  await p.getByLabel("Costo por bolsa").fill("35.40");
  await p.getByLabel("Vender cada bolsa a").fill("39.90");
  await boton(p, "Producto nuevo").click();
  const nuevo = p.getByRole("group").filter({ has: p.getByLabel("Código de barras") }).last();
  await nuevo.getByLabel("Producto nuevo").fill("Taladro percutor");
  const taladro = p.getByRole("group", { name: "Taladro percutor" });
  await taladro.getByLabel("SKU").fill("HER-050");
  await taladro.getByLabel("Cantidad").fill("2");
  await taladro.getByLabel("Costo por unidad").fill("118");
  await taladro.getByLabel(/^Vender cada/).fill("169.90");
  await p.getByText("Queda un saldo por pagar").click();
  await p.getByLabel("Pagar hasta").fill(dia(30));
  await p.getByLabel(/Cuánto pagaste ya/).fill("200");
  await p.getByLabel(/El dinero salió de la caja abierta/).check();
  await foto(p, "compra-proveedor", { zona: [cabecera(p), panel(p, "A quién le compraste")], marcas: [p.getByLabel("Nombre o razón social"), p.getByLabel("Fecha de la compra"), p.getByLabel(/Número de factura o guía/)] });
  await foto(p, "compra-lineas", { zona: [panel(p, "Qué compraste")], marcas: [p.getByLabel("Los precios de la factura"), p.getByLabel("Agregar producto"), p.getByLabel("Cantidad", { exact: true }).first(), p.getByLabel("Costo por bolsa"), p.getByLabel("Vender cada bolsa a"), boton(p, "Producto nuevo")] });
  await foto(p, "compra-pago", { zona: [panel(p, "Cómo la pagas"), boton(p, "Registrar compra")], marcas: [p.getByText("Queda un saldo por pagar"), p.getByLabel("Pagar hasta"), p.getByLabel(/Cuánto pagaste ya/), p.getByLabel(/El dinero salió/), boton(p, "Registrar compra")] });
  await boton(p, "Registrar compra").click();
  await p.getByRole("heading", { level: 1, name: /^C-/ }).waitFor();
  await foto(p, "compra-ficha", { zona: [cabecera(p), p.getByLabel("Totales")] });
  await foto(p, "compra-abonar", { zona: [panel(p, "Registrar pago")], marcas: [p.getByLabel(/^Importe en PEN/), p.getByLabel("Método de pago"), boton(p, "Registrar pago")] });
  await p.goto("/dashboard/compras");
  await foto(p, "compras-lista", { zona: [cabecera(p), p.locator("main table").last()] });
  await p.goto("/dashboard/compras/proveedores");
  await p.getByRole("link", { name: /Distribuidora/ }).first().click();
  await p.waitForURL(/proveedores\/.+/);
  await foto(p, "proveedor-ficha", { zona: [cabecera(p), p.locator("main > div").last()] });
});

test("clientes y cotizaciones", async ({ browser }) => {
  const p = await ventana(browser);
  await empezar(p, "ana.cotizaciones");
  await crearCliente(p, CONSTRUCTORA);
  await foto(p, "cliente-nuevo", { zona: [cabecera(p), p.locator("main form:visible").last()], marcas: [p.getByLabel("Nombre o razón social"), p.getByLabel(/^RUC/), p.getByLabel(/^Persona de contacto/), p.getByLabel(/^Teléfono/), p.getByLabel(/^Correo/), p.getByLabel(/^Dirección/), p.getByLabel("Qué precio le cobras"), boton(p, "Guardar cliente")] });
  await boton(p, "Guardar cliente").click();
  await cabeza(p).filter({ hasText: "Constructora" }).waitFor();
  await crearCliente(p, { nombre: "Maestro Ejemplo", telefono: "900 000 002" });
  await p.getByLabel("Qué precio le cobras").selectOption("mayor");
  await boton(p, "Guardar cliente").click();
  await cabeza(p).filter({ hasText: "Maestro" }).waitFor();
  await crearCliente(p, { nombre: "Minimarket Ejemplo", telefono: "900 000 003" });
  await boton(p, "Guardar cliente").click();
  await cabeza(p).filter({ hasText: "Minimarket" }).waitFor();
  await p.goto("/dashboard/clientes");
  await foto(p, "clientes-lista", { zona: [cabecera(p), p.locator("main table").last()] });

  await p.goto("/dashboard/cotizaciones/ajustes");
  await p.getByLabel("Condiciones habituales").fill("Pago: 50 % al confirmar y saldo contra entrega.\nEntrega en obra dentro de Lima en 48 horas.");
  await foto(p, "cotizacion-ajustes", { zona: [cabecera(p), panel(p, "Valores iniciales")], marcas: [p.getByLabel("Impuesto", { exact: true }), p.getByLabel(/^Porcentaje/), p.getByLabel("Tus precios"), p.getByLabel(/^Días de validez/), p.getByLabel(/^Prefijo/), p.getByLabel(/^Empezar desde/), p.getByLabel(/^Condiciones habituales/), boton(p, "Guardar ajustes")] });
  await boton(p, "Guardar ajustes").click();
  await p.getByText("Ajustes guardados").waitFor();
  await p.reload();
  // El logo que sube el negocio: uno inventado.
  const l = await ventana(browser, 420, 200);
  await l.setContent('<body style="margin:0;display:grid;place-items:center;height:200px;font:800 38px sans-serif;color:#0a1526">Ferretería <span style="color:#bd1f23">EJEMPLO</span></body>');
  await p.locator("input[type=file]").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: await l.screenshot() });
  await hasta(async () => {}, boton(p, "Guardar logo"));
  await foto(p, "cotizacion-logo", { zona: [panel(p, "Logo del PDF")] });
  await boton(p, "Guardar logo").click();
  await boton(p, "Quitar logo").waitFor();

  await p.goto("/dashboard/cotizaciones/nueva");
  const buscar = p.getByLabel(/^Buscar cliente|^Cliente/).first();
  await hasta(async () => { await buscar.fill(""); await buscar.fill("Constructora"); }, boton(p, /Constructora/));
  await boton(p, /Constructora/).first().click();
  await p.getByLabel(/^Asunto/).fill("Obra: remodelación del segundo piso");
  for (const [i, [q, n]] of [["Cemento", "60"], ["Tubo PVC", "20"], ["Cable THW", "150"]].entries()) { await agregar(p, "Agregar de tu inventario", q); await p.getByLabel(`Cantidad de la línea ${i + 1}`).fill(n); }
  await hasta(() => boton(p, "Agregar línea libre").click(), p.getByLabel("Descripción de la línea 4"));
  await p.getByLabel("Descripción de la línea 4").fill("Transporte a obra");
  await p.getByLabel("Precio unitario de la línea 4").fill("120");
  await foto(p, "cotizacion-cliente", { zona: [cabecera(p), panel(p, "Cliente")], marcas: [boton(p, "Cambiar cliente")] });
  await foto(p, "cotizacion-lineas", { zona: [panel(p, "Qué cotizas")], marcas: [p.getByLabel("Agregar de tu inventario"), p.getByLabel("Cantidad de la línea 1"), p.getByLabel("Precio unitario de la línea 1"), boton(p, "Agregar línea libre"), p.getByLabel("Totales")] });
  await foto(p, "cotizacion-condiciones", { zona: [panel(p, "Condiciones"), boton(p, "Guardar borrador")], marcas: [p.getByLabel("Moneda"), p.getByLabel("Tus precios"), p.getByLabel("Impuesto", { exact: true }), p.getByLabel(/^Porcentaje/), p.getByLabel("Válida hasta"), p.getByLabel(/^Asunto/), p.getByLabel(/^Condiciones para/), boton(p, "Guardar borrador")] });
  await boton(p, "Guardar borrador").click();
  await boton(p, "Emitir cotización").waitFor();
  await foto(p, "cotizacion-emitir", { zona: [panel(p, "Emitir")], marcas: [boton(p, "Emitir cotización")] });
  await boton(p, "Emitir cotización").click();
  await p.getByRole("heading", { level: 1, name: /^COT-/ }).waitFor();
  await p.reload();
  await foto(p, "cotizacion-emitida", { zona: [cabecera(p), p.getByLabel("Totales")] });
  await p.getByLabel("Próxima acción").fill("Llamar para confirmar la entrega");
  await p.getByLabel("Cuándo").fill(dia(0));
  await foto(p, "cotizacion-seguimiento", { zona: [panel(p, "¿Qué respondió?"), panel(p, "Seguimiento")], marcas: [boton(p, "Aceptó"), boton(p, "Rechazó"), p.getByLabel("Próxima acción"), p.getByLabel("Cuándo"), boton(p, "Guardar seguimiento")] });
  await boton(p, "Guardar seguimiento").click();
  await p.getByText("Seguimiento guardado.").waitFor();
  const url = p.url().split("?")[0], pdf = await p.request.get(`${url}/pdf`);
  (await import("node:fs")).writeFileSync(`${CARPETA}/cotizacion.pdf`, await pdf.body());
  await cotizar(p, { cliente: "Condominio Ejemplo", asunto: "Pintura de áreas comunes", productos: [["Disco de corte", "10"]] });
  await boton(p, "Aceptó").click();
  await p.getByText(/Registrado el/).waitFor();
  await foto(p, "cotizacion-aceptada", { zona: [panel(p, "Aceptada")], marcas: [p.getByRole("link", { name: "Convertir en venta" })] });
  await p.getByRole("link", { name: "Convertir en venta" }).click();
  await cabeza(p).filter({ hasText: /Vender COT/ }).waitFor();
  await boton(p, /^Registrar venta/).waitFor();
  await foto(p, "cotizacion-a-venta", { zona: [cabecera(p), panel(p, "Qué vendes")] });
  await p.goto("/dashboard/cotizaciones");
  await foto(p, "cotizaciones-lista", { zona: [cabecera(p), p.locator("main table").last()] });
});

test("ventas, facturación y reportes", async ({ browser }) => {
  const p = await ventana(browser), cuenta = randomUUID();
  const org = await empezar(p, "ana.ventas");
  await crearCliente(p, CONSTRUCTORA);
  await boton(p, "Guardar cliente").click();
  await cabeza(p).filter({ hasText: "Constructora" }).waitFor();

  await vender(p, [["Martillo", "2"], ["Clavo", "3"]]);
  await p.getByLabel("Con cuánto paga").fill("100");
  await foto(p, "venta-lineas", { zona: [cabecera(p), panel(p, "Qué vendes")], marcas: [p.getByLabel("Agregar de tu inventario"), p.getByLabel("Cantidad de la línea 1"), p.getByLabel("Precio unitario de la línea 1"), boton(p, "Agregar línea libre")] });
  await foto(p, "venta-sin-nubefact", { zona: [panel(p, "Comprobante")], marcas: [p.getByLabel(/^Número de boleta o factura/)] });
  await registrarVenta(p);
  await p.goto(p.url().split("?")[0]);
  await foto(p, "venta-externo", { zona: [panel(p, "Comprobante de otro sistema")] });

  await p.goto("/dashboard/ventas/facturacion");
  await p.getByLabel("RUTA").fill("https://api.nubefact.com/api/v1/00000000-0000-0000-0000-000000000000");
  await p.getByLabel("TOKEN").fill("token-de-prueba");
  await foto(p, "facturacion-credenciales", { zona: [cabecera(p), p.getByLabel("TOKEN"), p.locator("main form:visible").last().getByText("Confírmalo con tu contador."), p.getByLabel("RUTA")], marcas: [p.getByLabel("RUTA"), p.getByLabel("TOKEN"), p.getByLabel("Esta cuenta de Nubefact es"), p.getByLabel(/^Cuando vendes sin/)] });
  await foto(p, "facturacion-series", { zona: [p.getByText("Series y numeración"), boton(p, "Guardar configuración"), p.locator("main form:visible").last()], marcas: [p.getByLabel("Facturas: serie"), p.getByLabel("Facturas: siguiente número"), p.getByLabel("Boletas: serie"), p.getByLabel("Boletas: siguiente número"), boton(p, "Guardar configuración")] });
  for (const [c, v] of [["Facturas", "F001"], ["Boletas", "B001"], ["Notas de crédito de facturas", "FC01"], ["Notas de crédito de boletas", "BC01"]]) await p.getByLabel(`${c}: serie`, { exact: true }).fill(v);
  await p.getByLabel("RUTA").fill(`${URL_PROVEEDORES}/api/v1/${cuenta}`);
  await boton(p, "Guardar configuración").click();
  await p.getByText("Configuración guardada.").waitFor();

  await vender(p, [["Foco LED", "3"]]);
  await p.locator("label").filter({ hasText: /^Boleta$/ }).click();
  await p.getByLabel("Con cuánto paga").fill("50");
  await foto(p, "venta-pago", { zona: [panel(p, "Comprobante"), panel(p, "Pago"), panel(p, "Cliente"), boton(p, /^Registrar venta/)], marcas: [p.getByLabel(/^Buscar cliente/), p.getByLabel("Método de pago"), p.getByLabel("Con cuánto paga"), p.locator("label").filter({ hasText: /^Boleta$/ }), boton(p, /^Registrar venta/)] });
  await registrarVenta(p);
  await p.getByText(/Boleta B001-1 aceptada/).waitFor();
  await foto(p, "venta-boleta", { zona: [cabecera(p), p.getByLabel("Totales")] });
  await foto(p, "comprobante-panel", { zona: [panel(p, "Comprobante electrónico")] });

  await vender(p, [["Cemento", "20"], ["Tubo PVC", "10"]], { cliente: "Constructora", credito: ["300", 15] });
  await p.locator("label").filter({ hasText: /^Factura$/ }).click();
  await foto(p, "venta-credito", { zona: [panel(p, "Pago")], marcas: [p.getByText("Varios métodos o al crédito"), p.getByLabel("Método del pago 1"), p.getByLabel("Importe del pago 1"), p.getByLabel("Debe pagar hasta")] });
  await registrarVenta(p);
  await p.getByText(/Factura F001-1/).first().waitFor();
  const factura = p.url().split("?")[0];
  await p.goto(factura);
  await foto(p, "venta-ficha", { zona: [cabecera(p), p.getByLabel("Totales")] });
  await abrir(p, "Anular el comprobante");
  await foto(p, "comprobante-anular", { zona: [panel(p, "Comprobante electrónico")], marcas: [p.getByLabel("Motivo de la baja"), boton(p, "Comunicar baja"), p.getByLabel("Motivo de la nota"), boton(p, "Emitir nota de crédito")] });
  for (const t of ["nota", "ticket"]) (await import("node:fs")).writeFileSync(`${CARPETA}/${t}.pdf`, await (await p.request.get(`${factura}/${t}`)).body());

  // Nubefact no responde: el comprobante queda sin confirmar y se reintenta.
  const modo = (m: string) => fetch(`${URL_PROVEEDORES}/_modo/${cuenta}/${m}`);
  await modo("caido");
  await vender(p, [["Foco LED", "2"]]);
  await p.locator("label").filter({ hasText: /^Boleta$/ }).click();
  await registrarVenta(p);
  await foto(p, "comprobante-reintentar", { zona: [panel(p, "Comprobante electrónico")], marcas: [boton(p, "Reintentar")] });
  await modo("normal");

  await vender(p, [["Disco de corte", "10"]], { metodo: "wallet" });
  await registrarVenta(p);
  await p.goto(p.url().split("?")[0]);
  const dev = await abrir(p, "Devolver productos");
  await p.getByLabel(/Disco de corte.*Puede devolver/).fill("2");
  await p.getByLabel("Por qué lo devuelve").fill("Le sobraron dos");
  await foto(p, "venta-devolver", { zona: [dev], marcas: [p.getByLabel(/Puede devolver/), p.getByText("Está en buen estado: vuelve al stock"), p.getByLabel("Cómo le devuelves el dinero"), p.getByLabel("Por qué lo devuelve"), boton(p, "Registrar devolución")] });
  await vender(p, [["Codo PVC", "4"]]);
  await registrarVenta(p);
  await p.goto(p.url().split("?")[0]);
  const anula = await abrir(p, "Anular la venta");
  await p.getByLabel("Motivo", { exact: true }).last().fill("Se registró dos veces");
  await foto(p, "venta-anular", { zona: [anula], marcas: [p.getByLabel("Motivo", { exact: true }).last(), boton(p, "Anular venta")] });
  await p.goto("/dashboard/ventas");
  await foto(p, "ventas-lista", { zona: [cabecera(p), p.locator("main table").last()] });
  await p.goto("/dashboard/ventas/comprobantes");
  await foto(p, "comprobantes-lista", { zona: [cabecera(p), p.locator("main table").last()] });
  // Reparte las ventas en varios días para que el reporte muestre un mes.
  await sql("alter table public.sales disable trigger user");
  await sql("update public.sales set sold_on = sold_on - (number % 4)::int where org_id = $1", [org]);
  await sql("alter table public.sales enable trigger user");
  await p.goto(`/dashboard/ventas/reportes?desde=${dia(-10)}&hasta=${dia(0)}`);
  await foto(p, "reportes", { zona: [cabecera(p), panel(p, "Por producto")] });
  await foto(p, "reportes-detalle", { zona: [panel(p, "Por cliente"), panel(p, "Cómo te pagaron")] });
  // La imagen muestra el mes como en una cuenta real, sin los avisos de prueba.
  await sql("update public.electronic_documents set is_demo = false where org_id = $1", [org]);
  await p.goto(`/dashboard/ventas/contador?mes=${dia(0).slice(0, 7)}`);
  await foto(p, "contador", { zona: [cabecera(p), panel(p, "Ventas con comprobante")], marcas: [p.getByLabel("Mes"), p.getByRole("link", { name: "Descargar Excel" })] });
});

test("venta con link", async ({ browser }) => {
  const p = await ventana(browser), cuenta = randomUUID();
  await empezar(p, "ana.ventalink");
  await p.goto("/dashboard/links/cuentas");
  await p.getByLabel("Cómo se llama").fill("Yape");
  await p.getByLabel("A nombre de").fill("Ferretería de ejemplo");
  await p.getByLabel("Número de celular o de cuenta").fill("900 000 001");
  await boton(p, "Agregar cuenta").click();
  await p.getByText("Cuenta agregada.").first().waitFor();
  await p.goto("/dashboard/ventas/facturacion");
  await p.getByLabel("RUTA").fill(`${URL_PROVEEDORES}/api/v1/${cuenta}`);
  await p.getByLabel("TOKEN").fill("token-de-prueba");
  await p.getByLabel("Esta cuenta de Nubefact es").selectOption("real");
  for (const [c, v] of [["Facturas", "F001"], ["Boletas", "B001"], ["Notas de crédito de facturas", "FC01"], ["Notas de crédito de boletas", "BC01"]]) await p.getByLabel(`${c}: serie`, { exact: true }).fill(v);
  await boton(p, "Guardar configuración").click();
  await p.getByText("Configuración guardada.").first().waitFor();
  await p.goto("/dashboard/ventas/nueva");
  await agregar(p, "Agregar de tu inventario", "Pintura");
  await p.getByLabel("Cantidad de la línea 1").fill("2");
  await clienteNuevo(p, "Panadería Ejemplo");
  for (const t of ["Cobrar con link", "Boleta"]) await p.locator("label").filter({ hasText: new RegExp(`^${t}$`) }).click();
  const pastilla = (t: string) => p.locator("label").filter({ hasText: new RegExp(`^${t}$`) });
  await foto(p, "venta-link", { zona: [panel(p, "Pago"), panel(p, "Comprobante"), boton(p, /^Registrar venta/)], marcas: [pastilla("Cobrar con link"), p.getByLabel("El link vale hasta"), pastilla("Boleta"), boton(p, /^Registrar venta/)] });
});

test("caja, cobranzas, links e inicio", async ({ browser }) => {
  const p = await ventana(browser);
  await empezar(p, "ana.caja");
  await p.goto("/dashboard/caja");
  await p.getByLabel(/Efectivo con el que empiezas/).fill("100");
  await foto(p, "caja-abrir", { zona: [cabecera(p), panel(p, "Abrir caja")], marcas: [p.getByLabel(/Efectivo con el que empiezas/), boton(p, "Abrir caja")] });
  await boton(p, "Abrir caja").click();
  await p.getByText("Efectivo ahora").waitFor();
  await vender(p, [["Martillo", "3"]]);
  await registrarVenta(p);
  await p.goto("/dashboard/caja");
  await p.getByLabel(/^Importe/).fill("15");
  await p.getByLabel("Para qué").fill("Pasajes a la distribuidora");
  await foto(p, "caja-gasto", { zona: [panel(p, "Gastos, retiros e ingresos")], marcas: [p.getByLabel("Qué pasó"), p.getByLabel(/^Importe/), p.getByLabel("Para qué"), boton(p, "Anotar")] });
  await boton(p, "Anotar").click();
  await panel(p, "Gastos, retiros e ingresos").getByText("Pasajes a la distribuidora").waitFor();
  await p.getByLabel(/^Efectivo que contaste/).fill("174.70");
  await foto(p, "caja-cerrar", { zona: [panel(p, "Efectivo ahora"), panel(p, "Cerrar caja")], marcas: [p.getByText("Debe haber"), p.getByLabel(/^Efectivo que contaste/), p.getByLabel(/^Observación/), boton(p, "Cerrar caja")] });
  p.on("dialog", (d) => d.accept());
  await boton(p, "Cerrar caja").click();
  await panel(p, "Cierres anteriores").waitFor();
  await foto(p, "caja-cierres", { zona: [panel(p, "Cierres anteriores")] });

  await p.goto("/dashboard/cobranzas/nueva");
  const anotar = async (cliente: string, tel: string, concepto: string, importe: string, desde: number, vence: number, n?: string) => {
    await p.goto("/dashboard/cobranzas/nueva");
    await clienteNuevo(p, cliente);
    await p.getByLabel(/^Teléfono/).fill(tel);
    await p.getByLabel("De qué es la deuda").fill(concepto);
    await p.getByLabel("Falta pagar").fill(importe);
    await p.getByLabel("Fecha de la deuda").fill(dia(desde));
    await p.getByLabel("Debe pagar hasta").fill(dia(vence));
    if (n) await foto(p, n, { zona: [cabecera(p), panel(p, "Cuánto y hasta cuándo"), boton(p, "Guardar deuda")], marcas: [p.getByLabel("Nombre o razón social"), p.getByLabel(/^Teléfono/), p.getByLabel("De qué es la deuda"), p.getByLabel("Falta pagar"), p.getByLabel("Fecha de la deuda"), p.getByLabel("Debe pagar hasta"), boton(p, "Guardar deuda")] });
    await boton(p, "Guardar deuda").click();
    await p.getByText("Deuda inicial").waitFor();
  };
  await anotar("Carpintería Ejemplo", "900 000 004", "Saldo de noviembre", "164.50", -52, -37, "deuda-nueva");
  const chica = p.url();
  await anotar("Hostal Ejemplo", "900 000 005", "Pintura del segundo piso", "448.00", -10, 5);
  await anotar("Obras Menores Ejemplo", "900 000 006", "Materiales de baño", "620.00", -40, -12);
  await p.getByLabel(/^Importe en/).fill("200");
  await p.getByLabel("Método de pago").selectOption("wallet");
  await foto(p, "deuda-abono", { zona: [panel(p, "Registrar abono")], marcas: [p.getByLabel(/^Importe en/), p.getByLabel("Método de pago"), p.getByLabel("Cuándo pagó"), boton(p, "Registrar abono")] });
  await boton(p, "Registrar abono").click();
  await p.getByText("Abono registrado.").waitFor();
  await p.getByLabel("Qué te respondió").fill("Paga el resto cuando le depositen la valorización.");
  await p.getByLabel(/^Volver a llamar/).fill(dia(0));
  await foto(p, "deuda-gestion", { zona: [panel(p, "Anotar gestión")], marcas: [p.getByLabel("Qué te respondió"), p.getByLabel(/^Volver a llamar/), p.getByLabel(/^Nueva fecha de pago/), boton(p, "Guardar gestión")] });
  await boton(p, "Guardar gestión").click();
  await p.getByText("Gestión anotada.").waitFor();
  await p.reload();
  await foto(p, "deuda-ficha", { zona: [cabecera(p), panel(p, "Abonos"), panel(p, "Gestiones")] });
  await p.goto("/dashboard/cobranzas");
  await foto(p, "cobranzas-lista", { zona: [cabecera(p), p.locator("main table").last()] });
  await p.goto("/dashboard/clientes?q=Carpinter");
  await p.getByRole("link", { name: /Carpinter/ }).first().click();
  await p.waitForURL(/clientes\/.+/);
  await foto(p, "cliente-ficha", { zona: [cabecera(p), p.locator("main > div").last()] });

  // Links de pago
  await p.goto("/dashboard/links/cuentas");
  for (const [i, [tipo, nombre, numero]] of [["wallet", "Yape", "900 000 000"], ["transfer", "Banco de ejemplo, soles", "000-0000000-0-00"]].entries()) {
    await p.getByLabel("Tipo").selectOption(tipo);
    await p.getByLabel("Cómo se llama").fill(nombre);
    await p.getByLabel("A nombre de").fill(EMPRESA);
    await p.getByLabel("Número de celular o de cuenta").fill(numero);
    if (i) await foto(p, "links-cuenta", { zona: [cabecera(p), panel(p, "Tus cuentas"), panel(p, "Agregar una cuenta")], marcas: [p.getByLabel("Tipo"), p.getByLabel("Cómo se llama"), p.getByLabel("A nombre de"), p.getByLabel("Número de celular o de cuenta"), boton(p, "Agregar cuenta")] });
    await boton(p, "Agregar cuenta").click();
    await boton(p, "Quitar").nth(i).waitFor();
  }
  const crear = async (concepto: string, importe: string, cliente: string, n?: string) => {
    await p.goto("/dashboard/links/nuevo");
    await p.getByLabel("Concepto").fill(concepto);
    await p.getByLabel("Importe").fill(importe);
    await clienteNuevo(p, cliente);
    if (n) await foto(p, n, { zona: [cabecera(p), panel(p, "Quién te paga"), panel(p, "Qué te van a pagar"), boton(p, "Crear link")], marcas: [p.getByLabel("Concepto"), p.getByLabel("Importe"), p.getByLabel("El link vale hasta"), p.getByLabel("Nombre o razón social"), boton(p, "Crear link")] });
    await boton(p, "Crear link").click();
    const ver = p.getByRole("link", { name: "Ver lo que ve tu cliente" });
    await ver.waitFor();
    return (await ver.getAttribute("href"))!;
  };
  await crear("Adelanto de herramientas", "150", "Taller Ejemplo");
  const url = await crear("Pedido de pintura", "336", "Panadería Ejemplo", "link-nuevo");
  await foto(p, "link-listo", { zona: [cabecera(p), p.locator("main section").first()], marcas: [boton(p, "Copiar link"), p.getByText("Enviar por WhatsApp"), p.getByRole("link", { name: "Ver lo que ve tu cliente" })] });
  const m = await ventana(browser, 420, 800);
  await m.goto(url);
  await foto(m, "link-publico-1");
  await m.getByLabel("A dónde pagaste").selectOption("Yape");
  await m.getByLabel("Número de operación").fill("00184512");
  await m.getByLabel("Tu nombre").fill("Panadería Ejemplo");
  await foto(m, "link-publico-2", { zona: [m.locator("form").last()], marcas: [m.getByLabel("A dónde pagaste"), m.getByLabel("Número de operación"), m.getByLabel("Tu nombre"), boton(m, "Ya pagué, avisar")] });
  await boton(m, "Ya pagué, avisar").click();
  await m.getByText("Aviso enviado").waitFor();
  await p.reload();
  await foto(p, "link-aviso", { zona: [cabecera(p), panel(p, "Avisos de pago")] });
  await foto(p, "link-confirmar", { zona: [panel(p, "Confirmar el pago")], marcas: [p.getByLabel("Cómo te pagó"), p.getByLabel(/^Número de operación/), p.getByLabel("Cuándo llegó"), boton(p, "Confirmar pago")] });
  await p.goto("/dashboard/links");
  await foto(p, "links-lista", { zona: [cabecera(p), p.locator("main table").last()] });
  await p.goto(chica);

  const g = await ventana(browser, 1280, 860, { storageState: await p.context().storageState() });
  await g.goto("/dashboard");
  await foto(g, "inicio");
  const c = await ventana(browser, 390, 780, { storageState: await p.context().storageState(), isMobile: true, hasTouch: true });
  for (const [r, n] of [["/dashboard", "movil-inicio"], ["/dashboard/ventas/nueva", "movil-venta"], ["/dashboard/cobranzas", "movil-cobranzas"]]) { await c.goto(r); await foto(c, n); }
});

test("administración interna", async ({ browser }) => {
  const p = await ventana(browser, 1280, 800), correo = correoNuevo("interno");
  await registrar(p, correo);
  await crearEmpresa(p, "Equipo interno");
  await sql("insert into public.platform_admins (user_id) select id from auth.users where email = $1", [correo]);
  const v = await ventana(browser, 1280, 800);
  await v.goto("/contacto");
  await v.setExtraHTTPHeaders(ipNueva());
  await v.getByLabel(/^Nombre|^Tu nombre/).first().fill("Persona de ejemplo");
  await v.getByLabel(/^Correo/).first().fill("persona@ejemplo.test");
  await v.locator("form button[type=submit]").first().click();
  await v.waitForTimeout(2500);
  for (const [r, n] of [["/admin", "admin-resumen"], ["/admin/clientes", "admin-clientes"], ["/admin/leads", "admin-leads"]]) { await p.goto(r); if (n !== "admin-resumen") await p.locator("main details").first().evaluate((d: HTMLDetailsElement) => { d.open = true; }); await foto(p, n); }
});
