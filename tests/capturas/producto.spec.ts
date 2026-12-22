import { readFileSync } from "node:fs";
import { test } from "@playwright/test";
import { cotizar, crearEmpresa, elegirMovimiento, importar, registrar, sql } from "../e2e/ayuda";

// Catálogo ficticio. No corresponde a ningún negocio real.
const PRODUCTOS: [string, string, string, string, number, number, number, number][] = [
  ["Alicate universal 8\"", "HER-004", "Herramientas", "unidad", 21.5, 34.9, 18, 6],
  ["Bisagra 3\" zincada", "FIJ-031", "Fijación", "par", 2.8, 5.5, 140, 40],
  ["Cable THW 14 AWG", "ELE-014", "Electricidad", "metro", 1.2, 2.1, 350.5, 100],
  ["Cemento 42.5 kg", "OBR-001", "Obra", "bolsa", 27.4, 32.5, 9, 30],
  ["Cinta aislante 20 m", "ELE-022", "Electricidad", "unidad", 2.3, 4.5, 64, 20],
  ["Clavo 3\" con cabeza", "FIJ-003", "Fijación", "kilo", 4.6, 7.5, 86, 25],
  ["Codo PVC 1/2\"", "GAS-018", "Gasfitería", "unidad", 0.6, 1.5, 22, 50],
  ["Disco de corte 7\"", "HER-027", "Herramientas", "unidad", 6.9, 12, 45, 15],
  ["Foco LED 12 W", "ELE-040", "Electricidad", "unidad", 5.2, 9.9, 73, 24],
  ["Lija para fierro n.º 80", "ACA-009", "Acabados", "unidad", 1.1, 2.5, 120, 40],
  ["Martillo 16 oz", "HER-001", "Herramientas", "unidad", 18.5, 29.9, 24, 6],
  ["Pintura látex blanca 4 L", "ACA-002", "Acabados", "balde", 38, 56, 5, 8],
  ["Tubo PVC 1/2\" x 5 m", "GAS-001", "Gasfitería", "unidad", 9.4, 15, 38, 12],
];

test("capturas", async ({ browser }) => {
  test.setTimeout(90_000);
  const c = await browser.newContext({ viewport: { width: 1200, height: 720 }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  // Libera el correo si el emulador ya lo usó en una pasada anterior.
  await sql("update auth.users set email = id || '@prueba.test' where email = 'ana@ferreteria.test'");
  await registrar(p, "ana@ferreteria.test");
  await crearEmpresa(p, "Ferretería de ejemplo");
  await importar(p, PRODUCTOS);
  await p.goto("/dashboard/inventario");
  await p.screenshot({ path: "public/producto/productos.png" });

  await p.goto("/dashboard/inventario?q=THW");
  await p.getByRole("link", { name: "Cable THW 14 AWG" }).click();
  const mover = async (tipo: Parameters<typeof elegirMovimiento>[1], boton: string, cantidad: string, nota: string) => {
    await elegirMovimiento(p, tipo);
    await p.getByLabel(/¿Cuánto/).fill(cantidad);
    await p.getByLabel(/^Nota/).fill(nota);
    const antes = await p.locator("tbody tr").count();
    await p.getByRole("button", { name: boton }).click();
    await p.waitForFunction((n) => document.querySelectorAll("tbody tr").length > n, antes);
  };
  await mover("Salida", "Registrar salida", "50", "Venta mostrador");
  await mover("Salida", "Registrar salida", "120", "Venta a obra");
  await mover("Entrada", "Registrar entrada", "200", "Compra a proveedor");
  await mover("Conteo", "Guardar conteo", "378", "Conteo de cierre");
  const estado = await c.storageState();

  const otra = async (w: number, h: number, escala: number) => (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: escala, storageState: estado })).newPage();
  const k = await otra(1280, 832, 1.5625);
  await k.goto(p.url());
  await k.screenshot({ path: "public/producto/kardex.png" });
  await k.goto("/dashboard/inventario/importar");
  await k.getByLabel("Pega aquí tus celdas").fill("Nombre\tSKU\tCategoría\tUnidad\tCosto\tPrecio\tStock\tMínimo\nBrocha 3\"\tACA-015\tAcabados\tunidad\t4.20\t7.90\t36\t12\nTomacorriente doble\tELE-051\tElectricidad\tunidad\t6.80\t11.50\tdoce\t10\nPegamento PVC 1/4 gal\tGAS-030\tGasfitería\tunidad\t24.00\t36.00\t14\t4");
  await k.screenshot({ path: "public/producto/importar.png" });
  const m = await otra(390, 780, 580 / 390);
  await m.goto("/dashboard/inventario");
  await m.screenshot({ path: "public/producto/movil.png" });

  // Clientes ficticios.
  await k.goto("/dashboard/cotizaciones/ajustes");
  await k.getByLabel("Condiciones habituales").fill("Pago: 50 % al confirmar y saldo contra entrega.\nEntrega en obra dentro de Lima en 48 horas.");
  await k.getByRole("button", { name: "Guardar ajustes" }).click();
  await k.getByText("Ajustes guardados").waitFor();
  const accion = async (a: string, dias: number) => {
    await k.getByLabel("Próxima acción").fill(a);
    await k.getByLabel("Cuándo").fill(new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10));
    await k.getByRole("button", { name: "Guardar seguimiento" }).click();
    await k.getByText("Seguimiento guardado.").waitFor();
  };
  await cotizar(k, { cliente: "Taller Los Pinos", productos: [["Disco de corte", "10"]] });
  await k.getByRole("button", { name: "Aceptó" }).click();
  await k.getByText(/Registrado el/).waitFor();
  await cotizar(k, { cliente: "Condominio Las Flores", asunto: "Pintura de áreas comunes", productos: [["Pintura látex", "24"], ["Lija", "40"]] });
  await accion("Llamar a la administradora", 0);
  await cotizar(k, { cliente: "Minimarket Doña Rosa", productos: [["Foco LED", "30"]] });
  await cotizar(k, { cliente: "Constructora Ejemplo", asunto: "Materiales para el segundo piso", productos: [["Cemento", "60"], ["Tubo PVC", "20"], ["Cable THW", "150"], ["Clavo", "12"]] });
  await accion("Confirmar fecha de entrega", 2);
  const cotizacion = k.url();
  await k.goto("/dashboard/cotizaciones");
  await k.screenshot({ path: "public/producto/cotizaciones.png" });
  const q = await otra(1440, 900, 2400 / 1440);
  await q.goto(cotizacion);
  await q.screenshot({ path: "public/producto/cotizacion.png" });

  const og = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
  const foto = readFileSync("public/producto/productos.png").toString("base64");
  await og.setContent(`<body style="margin:0;height:630px;overflow:hidden;background:#0a1526;color:#fff;font-family:Geist,Inter,'Segoe UI',sans-serif;position:relative">
    <div style="position:absolute;left:64px;top:64px;font-size:30px;font-weight:600">DeveloClick</div>
    <h1 style="position:absolute;left:64px;top:170px;width:470px;margin:0;font-size:54px;line-height:1.08;letter-spacing:-.03em;font-weight:600">Software práctico para gestionar mejor tu negocio.</h1>
    <img src="data:image/png;base64,${foto}" style="position:absolute;left:580px;top:110px;width:900px;border-radius:10px;border:1px solid #334155"></body>`);
  await og.waitForTimeout(300);
  await og.screenshot({ path: "public/og.png" });
});
