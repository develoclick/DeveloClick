import { readFileSync } from "node:fs";
import { test, type Page } from "@playwright/test";
import { clienteNuevo, cotizar, crearEmpresa, elegirMovimiento, importar, registrar, sql } from "../e2e/ayuda";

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

/** Espera a que llegue el contenido: antes de eso se ve la señal de carga, que no tiene título. */
async function fotografiar(p: Page, path: string) {
  await p.locator("main h1").first().waitFor();
  await p.waitForLoadState("networkidle");
  await p.screenshot({ path });
}

test("capturas", async ({ browser }) => {
  test.setTimeout(150_000);
  const c = await browser.newContext({ viewport: { width: 1200, height: 720 }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  // Libera el correo si el emulador ya lo usó en una pasada anterior.
  await sql("update auth.users set email = id || '@prueba.test' where email = 'ana@ferreteria.test'");
  await registrar(p, "ana@ferreteria.test");
  await crearEmpresa(p, "Ferretería de ejemplo");
  await importar(p, PRODUCTOS);
  await p.goto("/dashboard/inventario");
  await fotografiar(p, "public/producto/productos.png");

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
  await fotografiar(k, "public/producto/kardex.png");
  await k.goto("/dashboard/inventario/importar");
  await k.getByLabel("Pega aquí tus celdas").fill("Nombre\tSKU\tCategoría\tUnidad\tCosto\tPrecio\tStock\tMínimo\nBrocha 3\"\tACA-015\tAcabados\tunidad\t4.20\t7.90\t36\t12\nTomacorriente doble\tELE-051\tElectricidad\tunidad\t6.80\t11.50\tdoce\t10\nPegamento PVC 1/4 gal\tGAS-030\tGasfitería\tunidad\t24.00\t36.00\t14\t4");
  await fotografiar(k, "public/producto/importar.png");
  const m = await otra(390, 780, 580 / 390);
  await m.goto("/dashboard/inventario");
  await fotografiar(m, "public/producto/movil.png");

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
  await fotografiar(k, "public/producto/cotizaciones.png");
  const q = await otra(1440, 900, 2400 / 1440);
  await q.goto(cotizacion);
  await fotografiar(q, "public/producto/cotizacion.png");

  // Ventas y cobranzas, con los mismos clientes ficticios.
  const dia = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(Date.now() + n * 86_400_000);
  const vender = async (productos: [string, string][], cliente?: string, credito?: { paga: string; vence: number }) => {
    await k.goto("/dashboard/ventas/nueva");
    for (const [i, [texto, n]] of productos.entries()) {
      await k.getByLabel("Agregar de tu inventario").fill(texto);
      await k.getByRole("button", { name: new RegExp(texto) }).click();
      await k.getByLabel(`Cantidad de la línea ${i + 1}`).fill(n);
    }
    if (cliente) {
      await k.getByLabel("Buscar cliente (opcional)").fill(cliente);
      await k.getByRole("button", { name: new RegExp(cliente) }).click();
    }
    if (credito) {
      await k.getByText("Varios métodos o al crédito").click();
      await k.getByRole("button", { name: "Agregar pago" }).click();
      await k.getByLabel("Importe del pago 1").fill(credito.paga);
      await k.getByLabel("Método del pago 1").selectOption("transfer");
      await k.getByLabel("Debe pagar hasta").fill(dia(credito.vence));
    }
    await k.getByRole("button", { name: /^Registrar venta/ }).click();
    await k.getByRole("heading", { level: 1, name: /^V-/ }).waitFor();
  };
  await vender([["Martillo", "2"], ["Clavo", "3"]]);
  await vender([["Foco LED", "20"]], "Minimarket Doña Rosa");
  await vender([["Lija", "25"], ["Cinta aislante", "6"]]);
  await vender([["Tubo PVC", "20"], ["Cable THW", "150"], ["Disco de corte", "6"], ["Clavo", "12"]], "Constructora Ejemplo", { paga: "300", vence: 15 });
  const venta = k.url();
  const anotar = async (cliente: string, telefono: string, concepto: string, importe: string, fecha: number, vence: number) => {
    await k.goto("/dashboard/cobranzas/nueva");
    await clienteNuevo(k, cliente);
    await k.getByLabel(/^Teléfono/).fill(telefono);
    await k.getByLabel("De qué es la deuda").fill(concepto);
    await k.getByLabel("Falta pagar").fill(importe);
    await k.getByLabel("Fecha de la deuda").fill(dia(fecha));
    await k.getByLabel("Debe pagar hasta").fill(dia(vence));
    await k.getByRole("button", { name: "Guardar deuda" }).click();
    await k.getByText("Deuda inicial").waitFor();
  };
  await anotar("Carpintería El Roble", "999 000 002", "Saldo de noviembre", "164.50", -52, -37);
  await anotar("Hostal Mirador", "999 000 003", "Pintura del segundo piso", "448.00", -10, 5);
  await anotar("Obras Menores Ejemplo", "999 000 001", "Materiales de baño", "620.00", -40, -12);
  await k.getByLabel(/^Importe en/).fill("200");
  await k.getByLabel("Método de pago").selectOption("wallet");
  await k.getByRole("button", { name: "Registrar abono" }).click();
  await k.getByText("Abono registrado.").waitFor();
  await k.getByLabel("Qué te respondió").fill("Paga el resto cuando le depositen la valorización.");
  await k.getByLabel(/^Volver a llamar/).fill(dia(2));
  await k.getByRole("button", { name: "Guardar gestión" }).click();
  await k.getByText("Gestión anotada.").waitFor();
  const deuda = k.url();
  for (const [ruta, archivo] of [[deuda, "deuda"], ["/dashboard/ventas/reportes", "reportes"]]) { await k.goto(ruta); await fotografiar(k, `public/producto/${archivo}.png`); }
  for (const [ruta, archivo] of [[venta, "venta"], ["/dashboard/cobranzas", "cobranzas"]]) { await q.goto(ruta); await fotografiar(q, `public/producto/${archivo}.png`); }

  // Links de pago: cuentas y clientes inventados.
  await k.goto("/dashboard/links/cuentas");
  for (const [tipo, nombre, numero] of [["wallet", "Yape", "900 000 000"], ["transfer", "Banco de ejemplo, soles", "000-0000000-0-00"]]) {
    await k.getByLabel("Tipo").selectOption(tipo);
    await k.getByLabel("Cómo se llama").fill(nombre);
    await k.getByLabel("A nombre de").fill("Ferretería de ejemplo");
    await k.getByLabel("Número de celular o de cuenta").fill(numero);
    await k.getByRole("button", { name: "Agregar cuenta" }).click();
    await k.getByRole("button", { name: "Quitar" }).nth(tipo === "wallet" ? 0 : 1).waitFor();
  }
  const pagador = await (await browser.newContext()).newPage();
  const linkDe = async (concepto: string, importe: string, cliente: string, operacion?: string) => {
    await k.goto("/dashboard/links/nuevo");
    await k.getByLabel("Concepto").fill(concepto);
    await k.getByLabel("Importe").fill(importe);
    await clienteNuevo(k, cliente);
    await k.getByRole("button", { name: "Crear link" }).click();
    const ver = k.getByRole("link", { name: "Ver lo que ve tu cliente" });
    await ver.waitFor();
    if (!operacion) return;
    await pagador.goto((await ver.getAttribute("href"))!);
    await pagador.getByLabel("A dónde pagaste").selectOption("Yape");
    await pagador.getByLabel("Número de operación").fill(operacion);
    await pagador.getByLabel("Tu nombre").fill(cliente);
    await pagador.getByRole("button", { name: "Ya pagué, avisar" }).click();
    await pagador.getByText("Aviso enviado").waitFor();
    await k.reload();
  };
  const confirmar = async () => { await k.getByRole("button", { name: "Confirmar pago" }).click(); await k.getByText("Lo confirmó").waitFor(); };
  await linkDe("Pedido de pintura", "336", "Panadería San Ejemplo", "00184512");
  await confirmar();
  await linkDe("Adelanto de herramientas", "150", "Taller Ejemplo Norte");
  await linkDe("Materiales para techo", "890", "Condominio Ejemplo Sur", "00184977");
  await q.goto(k.url());
  await fotografiar(q, "public/producto/link.png");
  await k.goto("/dashboard/links");
  await fotografiar(k, "public/producto/links.png");

  const og = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
  const foto = readFileSync("public/producto/productos.png").toString("base64");
  await og.setContent(`<body style="margin:0;height:630px;overflow:hidden;background:#0a1526;color:#fff;font-family:Geist,Inter,'Segoe UI',sans-serif;position:relative">
    <div style="position:absolute;left:64px;top:64px;font-size:30px;font-weight:600">DeveloClick</div>
    <h1 style="position:absolute;left:64px;top:170px;width:470px;margin:0;font-size:54px;line-height:1.08;letter-spacing:-.03em;font-weight:600">Software práctico para gestionar mejor tu negocio.</h1>
    <img src="data:image/png;base64,${foto}" style="position:absolute;left:580px;top:110px;width:900px;border-radius:10px;border:1px solid #334155"></body>`);
  await og.waitForTimeout(300);
  await og.screenshot({ path: "public/og.png" });
});
