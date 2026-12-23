/**
 * Mercado Pago y Nubefact falsos, SOLO para pruebas. Imitan la forma documentada
 * de sus respuestas; no demuestran que la integración funcione con los reales.
 */
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { ENTORNO, PUERTO_PROVEEDORES, URL_PROVEEDORES } from "./entorno.mts";

type Doc = Record<string, unknown> & { items: { subtotal: string; igv: string; total: string }[] };
const suscripciones = new Map<string, Record<string, unknown>>();
const cobros = new Map<string, Record<string, unknown>>();
const documentos = new Map<string, { cuerpo: Doc; aceptado: boolean; baja?: boolean }>();
/** Por cuenta de Nubefact: normal | caido (registra pero no responde) | sunat (SUNAT demora) | sinbaja (SUNAT rechaza la baja). */
const modos = new Map<string, string>();
const c2 = (x: unknown) => Math.round(Number(x || 0) * 100);

function nubefact(cuenta: string, d: Doc): [number, object] | null {
  const clave = `${cuenta}/${d.tipo_de_comprobante}/${d.serie}/${d.numero}`, modo = modos.get(cuenta) ?? "normal", ya = documentos.get(clave);
  const [dia, mes, ano] = String(d.fecha_de_emision ?? "").split("-");
  const respuesta = (x: NonNullable<typeof ya>) => ({
    enlace: `https://ejemplo.test/${clave}`, enlace_del_pdf: `https://ejemplo.test/${clave}.pdf`, enlace_del_xml: `https://ejemplo.test/${clave}.xml`, enlace_del_cdr: "",
    aceptada_por_sunat: x.aceptado, sunat_responsecode: x.aceptado ? "0" : null, sunat_description: x.aceptado ? "Ha sido aceptada" : null, sunat_soap_error: "", anulado: Boolean(x.baja && x.aceptado),
    cadena_para_codigo_qr: `20600695771 | 0${x.cuerpo.tipo_de_comprobante} | ${x.cuerpo.serie} | ${x.cuerpo.numero} | ${x.cuerpo.total_igv} | ${x.cuerpo.total} | ${x.cuerpo.fecha_de_emision} | 6 | 20600695771 | hash`,
  });
  if (d.operacion === "generar_comprobante") {
    if (ya) return [400, { errors: "Este documento ya existe en NubeFacT", codigo: 23 }];
    const suma = (k: "subtotal" | "igv" | "total") => d.items.reduce((t, i) => t + c2(i[k]), 0);
    const base = c2(d.total_gravada) + c2(d.total_exonerada) + c2(d.total_inafecta);
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
    if (suma("subtotal") !== base || suma("igv") !== c2(d.total_igv) || suma("total") !== c2(d.total)) return [400, { errors: "Los totales no coinciden con las líneas", codigo: 21 }];
    if (`${ano}-${mes}-${dia}` !== hoy) return [400, { errors: "La fecha debe ser la de hoy", codigo: 21 }];
    if (d.tipo_de_comprobante === 3 && !documentos.has(`${cuenta}/${d.documento_que_se_modifica_tipo}/${d.documento_que_se_modifica_serie}/${d.documento_que_se_modifica_numero}`)) return [400, { errors: "No existe el documento que se modifica", codigo: 21 }];
    const x = { cuerpo: d, aceptado: modo !== "sunat" };
    documentos.set(clave, x);
    return modo === "caido" ? null : [200, respuesta(x)];
  }
  if (!ya) return [400, { errors: "El documento no existe", codigo: 24 }];
  if (d.operacion === "generar_anulacion") { ya.baja = true; return [200, { sunat_ticket_numero: "1", aceptada_por_sunat: false }]; }
  if (d.operacion === "consultar_anulacion") return [200, modo === "sinbaja" ? { aceptada_por_sunat: false, sunat_description: "Comprobante a dar de baja no se encuentra registrado en SUNAT" } : { aceptada_por_sunat: true }];
  if (modo !== "sunat") ya.aceptado = true;
  return [200, respuesta(ya)];
}

createServer(async (req, res) => {
  const u = new URL(req.url!, URL_PROVEEDORES);
  let texto = "";
  for await (const t of req) texto += t;
  const cuerpo = texto ? JSON.parse(texto) : {};
  const json = (estado: number, d: object) => { res.writeHead(estado, { "Content-Type": "application/json" }); res.end(JSON.stringify(d)); };
  const [, a, b, c] = u.pathname.split("/");
  if (u.pathname === "/") return json(200, {});
  if (a === "_modo") { modos.set(b, c); return json(200, {}); }
  if (a === "_documentos") return json(200, [...documentos].filter(([k]) => k.startsWith(`${b}/`)).map(([, x]) => x.cuerpo));
  if (a === "_cobro") { const id = String(Date.now()) + Math.floor(Math.random() * 1000); cobros.set(id, { id, ...cuerpo }); return json(200, { id }); }
  if (a === "_suscripcion") return json(200, suscripciones.get(b) ?? {});
  if (a === "pagar") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end("<h1>Mercado Pago falso</h1>"); }
  if (a === "api") {
    if (req.headers.authorization !== 'Token token="token-de-prueba"') return json(401, { errors: "No se pudo autenticar", codigo: 10 });
    const r = nubefact(c, cuerpo);
    return r ? json(...r) : req.socket.destroy();
  }
  if (req.headers.authorization !== `Bearer ${ENTORNO.MERCADOPAGO_ACCESS_TOKEN}`) return json(401, {});
  if (a === "preapproval" && req.method === "POST") {
    if (!cuerpo.back_url || !cuerpo.payer_email || cuerpo.payer_email.startsWith("rechazado") || cuerpo.reason.length > 60 || cuerpo.auto_recurring.transaction_amount <= 0) return json(400, {});
    const id = randomUUID().replaceAll("-", ""), s = { id, ...cuerpo, init_point: `${URL_PROVEEDORES}/pagar/${id}` };
    suscripciones.set(id, s);
    return json(201, s);
  }
  if (a === "preapproval" && suscripciones.has(b)) { if (req.method === "PUT") Object.assign(suscripciones.get(b)!, cuerpo); return json(200, suscripciones.get(b)!); }
  if (a === "authorized_payments" && cobros.has(b)) return json(200, cobros.get(b)!);
  json(404, {});
}).listen(PUERTO_PROVEEDORES, "127.0.0.1", () => console.log(`Proveedores falsos en ${URL_PROVEEDORES}`));
