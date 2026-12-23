// Dibuja los diagramas de flujo de cada módulo como PNG.
// Uso, desde la raíz: node docs/diagramas/generar.mjs   (usa el Chrome instalado)
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";

const CW = 262, CH = 138, MX = 40, MY = 150;
const TAM = { inicio: [212, 60], paso: [212, 72], decision: [224, 104], fin: [212, 60], alto: [212, 72], app: [212, 84] };

// Nodo: [clase, columna, fila, texto]. Flecha: [de, a, lado de salida, lado de llegada, texto?, desvío?]
const D = [
  { id: "0-mapa-general", t: "DeveloClick Business: cómo se conectan las aplicaciones", s: "Una sola cuenta. Clientes, productos y stock se comparten.",
    n: { cot: ["app", 0, 0, "Cotizaciones|Propuesta con PDF"], ven: ["app", 2, 0, "Clientes y ventas|Venta y forma de pago"], fac: ["app", 4, 0, "Boleta o factura|Con Nubefact, en pruebas"], inv: ["app", 1, 1.5, "Inventario|Productos, precios y stock"], cob: ["app", 3, 1.5, "Cuentas por cobrar|Deudas y abonos"] },
    e: [["cot", "ven", "r", "l", "Aceptada: se convierte en venta"], ["ven", "fac", "r", "l", "Se emite el comprobante"], ["inv", "cot", "l", "b", "Precios y stock"], ["ven", "inv", "b", "r", "Descuenta stock"], ["ven", "cob", "b", "l", "Saldo al crédito"]] },
  { id: "1-inventario", t: "Inventario", s: "Saber qué hay, qué falta y quién movió cada producto.",
    n: { a: ["inicio", 0, 0, "Pegas tu lista de Excel o creas el producto"], b: ["decision", 1, 0, "¿Hay filas con errores?"], c: ["alto", 1, 1, "Corriges las filas marcadas"], d: ["paso", 2, 0, "Se guarda con su stock inicial"], e: ["paso", 3, 0, "Registras entrada, salida o conteo"], f: ["decision", 3, 1, "¿Alcanza el stock?"], g: ["alto", 2, 1, "Avisa y no registra la salida"], h: ["paso", 4, 1, "Se actualiza el saldo y queda en el kardex"], i: ["decision", 4, 2, "¿Llegó a su mínimo?"], j: ["paso", 3, 2, "Aparece en «Por reponer»"], k: ["fin", 5, 2, "Stock al día"], l: ["paso", 2, 2, "Compras y registras la entrada"] },
    e: [["a", "b", "r", "l"], ["b", "d", "r", "l", "No"], ["b", "c", "b", "t", "Sí"], ["c", "a", "l", "b"], ["d", "e", "r", "l"], ["e", "f", "b", "t", "Salida"], ["e", "h", "r", "t", "Entrada o conteo"], ["f", "g", "l", "r", "No"], ["f", "h", "r", "l", "Sí"], ["h", "i", "b", "t"], ["i", "j", "l", "r", "Sí"], ["i", "k", "r", "l", "No"], ["j", "l", "l", "r"]] },
  { id: "2-cotizaciones", t: "Cotizaciones", s: "De la propuesta a la venta, sin perder ninguna.",
    n: { a: ["inicio", 0, 0, "Eliges o creas al cliente"], b: ["paso", 1, 0, "Agregas productos, cantidades y descuentos"], c: ["paso", 2, 0, "Guardas el borrador"], d: ["paso", 3, 0, "Emites: recibe número y ya no se edita"], e: ["paso", 4, 0, "Descargas el PDF y lo envías"], f: ["decision", 4, 1, "¿Qué respondió el cliente?"], g: ["fin", 5, 1, "Aceptó: se convierte en venta"], h: ["alto", 4, 2, "No aceptó: queda en el historial"], i: ["paso", 3, 1, "Sin respuesta: pasa a seguimiento"], j: ["decision", 2, 1, "¿Pide cambios o ya venció?"], k: ["paso", 1, 1, "Creas una nueva versión"], l: ["paso", 2, 2, "Vuelves a contactarlo"] },
    e: [["a", "b", "r", "l"], ["b", "c", "r", "l"], ["c", "d", "r", "l"], ["d", "e", "r", "l"], ["e", "f", "b", "t"], ["f", "g", "r", "l"], ["f", "h", "b", "t"], ["f", "i", "l", "r"], ["i", "j", "l", "r"], ["j", "k", "l", "r", "Sí"], ["k", "b", "t", "b"], ["j", "l", "b", "t", "No"], ["l", "i", "r", "b"]] },
  { id: "3-clientes-y-ventas", t: "Clientes y ventas", s: "Venta, pago y stock en un solo paso.",
    n: { z: ["inicio", 0, 1, "Cotización aceptada"], a: ["inicio", 0, 0, "Agregas productos"], b: ["paso", 1, 0, "Eliges al cliente, si quieres"], c: ["decision", 2, 0, "¿Paga todo ahora?"], d: ["paso", 3, 0, "Registras uno o varios métodos de pago"], e: ["paso", 2, 1, "Eliges cliente y fecha límite de pago"], f: ["decision", 4, 0, "¿Alcanza el stock?"], g: ["alto", 4, 1, "Avisa y no registra nada"], h: ["paso", 5, 0, "Venta registrada y stock descontado"], i: ["fin", 5, 1, "Nota de venta en PDF y reportes"], k: ["fin", 3, 2, "El saldo pasa a Cuentas por cobrar"], l: ["alto", 5, 2, "Si hubo un error: se anula y el stock vuelve"] },
    e: [["a", "b", "r", "l"], ["z", "b", "r", "b"], ["b", "c", "r", "l"], ["c", "d", "r", "l", "Sí"], ["c", "e", "b", "t", "No, al crédito"], ["e", "d", "r", "b", "Lo que deja pagado"], ["d", "f", "r", "l"], ["f", "h", "r", "l", "Sí"], ["f", "g", "b", "t", "No"], ["h", "i", "b", "t"], ["i", "l", "b", "t"], ["e", "k", "b", "l", "Al registrar"]] },
  { id: "4-cuentas-por-cobrar", t: "Cuentas por cobrar", s: "Quién te debe, desde cuándo y qué te prometió.",
    n: { a: ["inicio", 0, 0, "Venta al crédito"], b: ["inicio", 0, 1, "Deuda antigua anotada a mano"], c: ["paso", 1, 0, "Lista ordenada por atraso"], d: ["paso", 2, 0, "Llamas al cliente y anotas qué dijo"], e: ["decision", 3, 0, "¿Pagó?"], f: ["paso", 3, 1, "Pones fecha para volver a llamar"], g: ["paso", 4, 0, "Registras el abono"], h: ["decision", 5, 0, "¿Falta saldo?"], i: ["fin", 5, 1, "Deuda pagada"] },
    e: [["a", "c", "r", "l"], ["b", "c", "r", "b"], ["c", "d", "r", "l"], ["d", "e", "r", "l"], ["e", "g", "r", "l", "Sí"], ["e", "f", "b", "t", "No"], ["f", "d", "l", "b"], ["g", "h", "r", "l"], ["h", "i", "b", "t", "No"], ["h", "c", "t", "t", "Sí: vuelve a la lista"]] },
  { id: "5-facturacion", t: "Facturación electrónica", s: "Boleta y factura desde la venta, con tu cuenta de Nubefact. En pruebas.",
    n: { a: ["inicio", 0, 0, "Venta registrada en soles"], b: ["paso", 1, 0, "Eliges boleta o factura"], c: ["decision", 2, 0, "¿Datos del cliente correctos?"], d: ["alto", 2, 1, "Completas RUC, DNI o dirección"], e: ["paso", 3, 0, "Se reserva serie y número"], f: ["paso", 4, 0, "Se envía a Nubefact"], g: ["decision", 5, 0, "¿Hubo respuesta?"], h: ["alto", 4, 1, "Sin confirmar: reintentas con el mismo número"], i: ["decision", 5, 2, "¿SUNAT lo aceptó?"], j: ["fin", 5, 3, "PDF, XML y constancia"], k: ["alto", 4, 2, "Rechazado: corriges y emites otro"], l: ["paso", 4, 3, "Si hay que anular: baja o nota de crédito"] },
    e: [["a", "b", "r", "l"], ["b", "c", "r", "l"], ["c", "e", "r", "l", "Sí"], ["c", "d", "b", "t", "No"], ["d", "b", "l", "b"], ["e", "f", "r", "l"], ["f", "g", "r", "l"], ["g", "h", "b", "r", "No"], ["h", "f", "t", "b"], ["g", "i", "r", "r", "Sí"], ["i", "j", "b", "t", "Sí"], ["i", "k", "l", "r", "No"], ["j", "l", "l", "r"]] },
  { id: "6-saas-registro-y-pago", t: "DeveloClick Business: del registro al plan activo", s: "Cómo un visitante se vuelve cliente.",
    n: { a: ["inicio", 0, 0, "Entra a develoclick.com"], b: ["paso", 1, 0, "Crea su cuenta y confirma su correo"], c: ["paso", 2, 0, "Registra su empresa e invita a su equipo"], d: ["paso", 3, 0, "Prueba todo 14 días, sin tarjeta"], e: ["paso", 4, 0, "Recibe un aviso antes de que termine"], f: ["decision", 4, 1, "¿Elige un plan?"], g: ["alto", 5, 1, "Se pausa el acceso y sus datos se conservan"], h: ["paso", 3, 1, "Paga por Yape o transferencia"], i: ["paso", 2, 1, "Escribe su número de operación"], j: ["decision", 1, 1, "¿El dinero llegó a tu cuenta?"], k: ["fin", 1, 2, "Confirmas en /admin: plan activo"], l: ["alto", 0, 1, "Rechazas con un motivo y puede corregir"], m: ["paso", 3, 2, "Usa sus aplicaciones hasta la fecha pagada"] },
    e: [["a", "b", "r", "l"], ["b", "c", "r", "l"], ["c", "d", "r", "l"], ["d", "e", "r", "l"], ["e", "f", "b", "t"], ["f", "g", "r", "l", "No"], ["f", "h", "l", "r", "Sí"], ["h", "i", "l", "r"], ["i", "j", "l", "r"], ["j", "l", "l", "r", "No"], ["j", "k", "b", "t", "Sí"], ["k", "m", "r", "l"], ["m", "f", "r", "b", "Al terminar"], ["g", "f", "b", "b2", "Vuelve cuando paga"]] },
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function dibujar(d) {
  const P = Object.fromEntries(Object.entries(d.n).map(([k, [c, x, y, t]]) => { const [w, h] = TAM[c]; return [k, { c, w, h, t, x: MX + x * CW + CW / 2, y: MY + y * CH + CH / 2 }]; }));
  // «b2»: mismo lado, corrido, para que dos flechas no se pisen.
  const punto = (p, l) => { const o = l[1] ? 1 : 0; switch (l[0]) { case "r": return [p.x + p.w / 2, p.y]; case "l": return [p.x - p.w / 2, p.y]; case "t": return [p.x, p.y - p.h / 2]; default: return o ? [p.x + p.w / 4, p.y + p.h / 4] : [p.x, p.y + p.h / 2]; } };
  let abajo = 0;
  const flechas = d.e.map(([a, b, s, e, texto]) => {
    const [x1, y1] = punto(P[a], s), [x2, y2] = punto(P[b], e), hs = "lr".includes(s[0]), he = "lr".includes(e[0]);
    let pts;
    if (hs && he) { const mx = s[0] === e[0] ? (s[0] === "r" ? Math.max(x1, x2) + 24 : Math.min(x1, x2) - 24) : (x1 + x2) / 2; pts = Math.abs(y1 - y2) < 1 ? [[x1, y1], [x2, y2]] : [[x1, y1], [mx, y1], [mx, y2], [x2, y2]]; }
    else if (!hs && !he) { const my = s[0] === e[0] ? (s[0] === "b" ? Math.max(y1, y2) + 28 : Math.min(y1, y2) - 26) : (y1 + y2) / 2; abajo = Math.max(abajo, my + 24); pts = Math.abs(x1 - x2) < 1 ? [[x1, y1], [x2, y2]] : [[x1, y1], [x1, my], [x2, my], [x2, y2]]; }
    else pts = hs ? [[x1, y1], [x2, y1], [x2, y2]] : [[x1, y1], [x1, y2], [x2, y2]];
    let et = "";
    if (texto) {
      let lx, ly, ancla = "start";
      if (hs && pts.length === 2) { lx = (x1 + x2) / 2; ly = y1 - 9; ancla = "middle"; if (texto.length > 6) ly = y1 - 12; }
      else if (hs) { lx = s[0] === "r" ? x1 + 10 : x1 - 10; ly = y1 - 9; ancla = s[0] === "r" ? "start" : "end"; }
      else if (pts.length === 4 && s[0] === e[0]) { lx = (x1 + x2) / 2; ly = pts[1][1] + (s[0] === "b" ? -8 : -8); ancla = "middle"; }
      else if (pts.length === 3 && texto.length > 6) { lx = (x1 + x2) / 2; ly = y2 - 10; ancla = "middle"; }
      else { lx = x1 + 10; ly = y1 + 20; }
      et = `<text x="${lx}" y="${ly}" text-anchor="${ancla}" class="et">${esc(texto)}</text>`;
    }
    return `<path d="M${pts.map((p) => p.join(",")).join(" L")}" class="fl" marker-end="url(#p)"/>${et}`;
  }).join("");
  const nodos = Object.values(P).map((p) => {
    const x = p.x - p.w / 2, y = p.y - p.h / 2, [t, sub] = p.t.split("|");
    const forma = p.c === "decision" ? `<polygon points="${p.x},${y} ${x + p.w},${p.y} ${p.x},${y + p.h} ${x},${p.y}" class="n ${p.c}"/>` : `<rect x="${x}" y="${y}" width="${p.w}" height="${p.h}" rx="${["inicio", "fin"].includes(p.c) ? p.h / 2 : 8}" class="n ${p.c}"/>`;
    const m = p.c === "decision" ? 44 : ["inicio", "fin"].includes(p.c) ? 18 : 12;
    return `${forma}<foreignObject x="${x + m}" y="${y}" width="${p.w - 2 * m}" height="${p.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="tx t-${p.c}"><span>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></div></foreignObject>`;
  }).join("");
  const ancho = Math.max(...Object.values(P).map((p) => p.x + CW / 2)) + MX, alto = Math.max(abajo, ...Object.values(P).map((p) => p.y + p.h / 2)) + 82;
  const ley = [["inicio", "Empieza aquí"], ["paso", "Paso"], ["decision", "Pregunta"], ["alto", "Aviso o corrección"], ["fin", "Resultado"]].filter(([c]) => Object.values(P).some((p) => p.c === c));
  const leyenda = ley.map(([c, t], i) => { const x = MX + 26 + i * 190, y = alto - 34; return (c === "decision" ? `<polygon points="${x + 12},${y - 9} ${x + 24},${y} ${x + 12},${y + 9} ${x},${y}" class="n decision"/>` : `<rect x="${x}" y="${y - 8}" width="24" height="16" rx="${c === "paso" || c === "alto" ? 3 : 8}" class="n ${c}"/>`) + `<text x="${x + 32}" y="${y + 5}" class="ley">${t}</text>`; }).join("");
  return { ancho, alto, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}"><defs><marker id="p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#5d6779"/></marker></defs><rect width="100%" height="100%" fill="#fff"/><text x="${MX + 26}" y="62" class="ti">${esc(d.t)}</text><text x="${MX + 26}" y="92" class="su">${esc(d.s)}</text><text x="${ancho - MX - 26}" y="${alto - 29}" text-anchor="end" class="ley">develoclick.com</text>${flechas}${nodos}${leyenda}</svg>` };
}

const CSS = `body{margin:0;background:#fff;font-family:"Segoe UI",Arial,sans-serif}svg{display:block}
.ti{font-size:32px;font-weight:600;fill:#0a1526}.su{font-size:18px;fill:#5d6779}.ley{font-size:15px;fill:#5d6779}
.fl{fill:none;stroke:#5d6779;stroke-width:1.7}.et{font-size:14.5px;font-weight:600;fill:#0a1526;paint-order:stroke;stroke:#fff;stroke-width:6px}
.n{stroke-width:1.6}.paso{fill:#fff;stroke:#8d97a8}.inicio,.app{fill:#0a1526;stroke:#0a1526}.decision{fill:#eef1f6;stroke:#0a1526}.alto{fill:#fdf1f1;stroke:#bd1f23}.fin{fill:#eaf5ef;stroke:#1f6b4a}
.tx{height:100%;display:flex;align-items:center;justify-content:center;text-align:center;font-size:15.5px;line-height:1.25;color:#0a1526}.t-inicio,.t-app{color:#fff}.t-decision{font-weight:600;font-size:14.5px}.t-app{font-weight:600;font-size:18px}.tx small{display:block;font-size:14px;font-weight:400;margin-top:4px;color:#d5dbe5}`;

const carpeta = fileURLToPath(new URL(".", import.meta.url));
const nav = await chromium.launch({ channel: "chrome" });
const guardar = async (html, ancho, alto, nombre, escala = 2) => {
  const p = await nav.newPage({ viewport: { width: Math.ceil(ancho), height: Math.ceil(alto) }, deviceScaleFactor: escala });
  await p.setContent(`<meta charset="utf-8"><style>${CSS}</style>${html}`);
  await p.screenshot({ path: `${carpeta}${nombre}.png`, fullPage: true });
  await p.close();
};
const todos = D.map((d) => ({ id: d.id, ...dibujar(d) }));
for (const t of todos) await guardar(t.svg, t.ancho, t.alto, t.id);
const ancho = Math.max(...todos.map((t) => t.ancho));
await guardar(todos.map((t) => `<div style="border-bottom:2px solid #0a1526">${t.svg}</div>`).join(""), ancho, 900, "todos-los-modulos", 1.5);
await nav.close();
