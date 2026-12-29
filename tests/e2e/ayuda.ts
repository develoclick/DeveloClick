import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { URL_EMULADOR, URL_WEB } from "../emulador/entorno.mts";

export const correoNuevo = (n: string) => `${n}-${randomUUID().slice(0, 8)}@prueba.test`;
const AXE = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const CLAVE = "clave-de-prueba-1";

/** El límite de intentos es por IP; cada persona de prueba usa una distinta. */
export const ipNueva = () => ({ "x-real-ip": `10.${[1, 2, 3].map(() => Math.floor(Math.random() * 250)).join(".")}` });

export async function sql<T = Record<string, unknown>>(consulta: string, params: unknown[] = []) {
  const r = await fetch(`${URL_EMULADOR}/_sql`, { method: "POST", body: JSON.stringify({ sql: consulta, params }) });
  const d = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(d));
  return d as T[];
}

export async function enlaceDelCorreo(para: string, tipo: string) {
  const correos = (await (await fetch(`${URL_EMULADOR}/_correos`)).json()) as { para: string; tipo: string; token_hash: string; redirect_to: string }[];
  const c = correos.findLast((x) => x.para === para && x.tipo === tipo);
  if (!c) throw new Error(`Sin correo ${tipo} para ${para}`);
  // Misma forma que las plantillas documentadas en docs/architecture/authentication.md.
  const u = new URL(c.redirect_to);
  expect(u.origin).toBe(URL_WEB);
  u.searchParams.set("token_hash", c.token_hash);
  u.searchParams.set("type", tipo);
  return u.href;
}

export async function registrar(page: Page, correo: string, desde = "/registro") {
  await page.setExtraHTTPHeaders(ipNueva());
  await page.goto(desde);
  await page.getByLabel("Correo de trabajo").fill(correo);
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText("Te enviamos un enlace").first()).toBeVisible();
  await page.goto(await enlaceDelCorreo(correo, "signup"));
}

export async function crearEmpresa(page: Page, nombre: string) {
  await expect(page).toHaveURL(/\/empezar/);
  await page.getByLabel("Nombre de la empresa").fill(nombre);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

export async function entrar(page: Page, correo: string, clave = CLAVE) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña").fill(clave);
  await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
}

export async function importar(page: Page, filas: (string | number)[][]) {
  await page.goto("/dashboard/inventario/importar");
  await page.getByLabel("Pega aquí tus celdas").fill([["Nombre", "SKU", "Categoría", "Unidad", "Costo", "Precio", "Stock", "Mínimo"], ...filas].map((f) => f.join("\t")).join("\n"));
  await page.getByRole("button", { name: /^Guardar \d/ }).click();
  await expect(page.getByText("Se guardaron")).toBeVisible();
}

/** Falla si la página escribe errores en la consola. */
export function vigilarConsola(page: Page) {
  const errores: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("_vercel/insights")) errores.push(m.text()); });
  page.on("pageerror", (e) => errores.push(String(e)));
  return errores;
}

/** Infracciones WCAG 2.1 A y AA que detecta axe. No sustituye una revisión manual. */
export async function accesibilidad(page: Page) {
  await page.evaluate(AXE);
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe;
    const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
    return r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0].html.slice(0, 140)}`);
  });
}

/** Elige el tipo de movimiento. Un toque anterior a la hidratación se pierde, así que insiste hasta verlo marcado. */
export async function elegirMovimiento(page: Page, tipo: "Entrada" | "Salida" | "Conteo") {
  const boton = page.getByRole("button", { name: tipo, exact: true });
  await expect(async () => {
    await boton.click();
    await expect(boton).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
  }).toPass();
}

/** Crea y emite una cotización a un cliente nuevo con productos del inventario: [texto a buscar, cantidad]. */
export async function cotizar(page: Page, c: { cliente: string; asunto?: string; productos: [string, string][] }) {
  await page.goto("/dashboard/cotizaciones/nueva");
  await clienteNuevo(page, c.cliente);
  if (c.asunto) await page.getByLabel(/^Asunto/).fill(c.asunto);
  for (const [i, [q, n]] of c.productos.entries()) {
    await page.getByLabel("Agregar de tu inventario").fill(q);
    await page.getByRole("button", { name: new RegExp(q) }).click();
    await page.getByLabel(`Cantidad de la línea ${i + 1}`).fill(n);
  }
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await page.getByRole("button", { name: "Emitir cotización" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^COT-/);
}

/** Abre el alta de cliente dentro de la cotización; insiste porque un toque antes de hidratar se pierde. */
export async function clienteNuevo(page: Page, nombre: string) {
  await expect(async () => {
    // Si el toque anterior tardó en verse, el botón ya no está: no hay que insistir.
    if (!(await page.getByLabel("Nombre o razón social").isVisible())) await page.getByRole("button", { name: "Cliente nuevo" }).click({ timeout: 1000 });
    await expect(page.getByLabel("Nombre o razón social")).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByLabel("Nombre o razón social").fill(nombre);
}
