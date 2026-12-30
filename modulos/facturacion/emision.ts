import "server-only";
import { descifrar } from "@/lib/cifrado";
import { fechaEn } from "@/lib/cotizacion";
import { clienteServicio } from "@/lib/supabase/servicio";
import { armar, esElMismo, estadoBaja, estadoDe, type EstadoDocumento, type Respuesta, type VentaFacturable } from "./comprobante";
import type { Documento } from "./datos";
import { llamar, type Resultado } from "./nubefact";

const texto = (r: Respuesta) => [r.sunat_description, r.sunat_note, r.sunat_soap_error].filter(Boolean).join(" · ") || null;
const enlace = (u?: string) => (u && /^https:\/\//.test(u) ? u : null);

async function abrir(org: string) {
  const db = clienteServicio();
  if (!db) throw new Error("Facturación sin clave de servicio");
  const { data, error } = await db.from("invoice_settings").select("route_cipher, token_cipher, is_demo, zero_tax_code").eq("org_id", org).maybeSingle();
  if (error || !data) throw new Error("No se pudo leer la configuración de facturación");
  const credenciales = { ruta: descifrar(data.route_cipher, org), token: descifrar(data.token_cipher, org) };
  const guardar = async (doc: string, estado: EstadoDocumento, d: Record<string, unknown> = {}) => {
    const r = await db.rpc("finish_document", { p_document: doc, p_status: estado, p_data: d });
    if (r.error) throw new Error(`No se guardó el comprobante: ${r.error.code}`);
  };
  return { credenciales, guardar, prueba: data.is_demo as boolean, codigoSinImpuesto: data.zero_tax_code as number };
}
const mensajeBaja = (r: Respuesta) => (estadoBaja(r) === "accepted" ? `SUNAT no aceptó la baja, así que el comprobante sigue vigente. ${texto(r) ?? ""}`.trim() : texto(r));
const referencia = (d: Pick<Documento, "type" | "series" | "number">) => ({ tipo_de_comprobante: d.type, serie: d.series, numero: d.number });

/**
 * Envía un comprobante ya numerado. Se puede repetir sin riesgo: antes de reenviar
 * uno sin confirmar se pregunta a Nubefact si lo tiene, y nunca se cambia el número.
 */
export async function enviar(org: string, pais: string, d: Documento, v: VentaFacturable, modifica?: Documento) {
  const { credenciales, guardar, prueba, codigoSinImpuesto } = await abrir(org);
  if (prueba !== d.is_demo) return "La cuenta de Nubefact cambió entre prueba y real desde que se reservó este número.";
  const consultar = () => llamar(credenciales, { operacion: "consultar_comprobante", ...referencia(d) });
  const aceptar = (r: Respuesta, extra = {}) => guardar(d.id, estadoDe(r), { message: texto(r), link: enlace(r.enlace), pdf_url: enlace(r.enlace_del_pdf), xml_url: enlace(r.enlace_del_xml), cdr_url: enlace(r.enlace_del_cdr), ...extra });

  const yaEstaba = async (r: Resultado) => {
    if (r.tipo !== "ok") return false;
    const mismo = esElMismo(r.datos, d.total);
    if (mismo) await aceptar(r.datos);
    else if (mismo === false) await guardar(d.id, "error", { message: `Nubefact ya tiene ${d.series}-${d.number} con otro importe. Descarta este y corrige el siguiente número en la configuración.` });
    else await guardar(d.id, "pending", { message: `Nubefact ya tiene ${d.series}-${d.number}, pero no pudimos comprobar que sea este. Revísalo en su panel.` });
    return true;
  };

  if (d.status === "pending" && d.message) {
    const previa = await consultar();
    if (await yaEstaba(previa)) return null;
    if (previa.tipo === "incierto") { await guardar(d.id, "pending", { message: previa.mensaje }); return null; }
  }
  const hoy = fechaEn(pais);
  const r = await llamar(credenciales, armar({
    tipo: d.type, serie: d.series, numero: d.number, fecha: hoy, motivo: d.reason, modifica: modifica && { tipo: modifica.type, serie: modifica.series, numero: modifica.number },
  }, v, codigoSinImpuesto));
  if (r.tipo === "ok") await aceptar(r.datos, { issued_on: hoy });
  else if (r.tipo === "incierto") await guardar(d.id, "pending", { message: r.mensaje });
  else if (r.codigo === 23) {
    if (!(await yaEstaba(await consultar()))) await guardar(d.id, "pending", { message: r.mensaje });
  } else await guardar(d.id, "error", { message: r.mensaje });
  return null;
}

type Consultado = Pick<Documento, "id" | "type" | "series" | "number" | "is_demo" | "status" | "total">;
/** `detener`: la cuenta no responde o no autoriza; preguntar por otro dará lo mismo. */
type Revision = { estado?: EstadoDocumento; mensaje?: string | null; problema?: string; detener?: boolean };

/** Pregunta cómo va: por SUNAT, o por la baja si está en trámite. Nunca emite. */
export async function revisar(org: string, d: Consultado): Promise<Revision> {
  const { credenciales, guardar, prueba } = await abrir(org);
  if (prueba !== d.is_demo) return { problema: "La cuenta de Nubefact cambió entre prueba y real desde que se emitió." };
  const baja = d.status === "voiding";
  const r = await llamar(credenciales, { operacion: baja ? "consultar_anulacion" : "consultar_comprobante", ...referencia(d) });
  // Sin confirmar y Nubefact no lo tiene: no llegó. Se reintenta a mano, porque reenviar es emitir.
  if (r.tipo === "error" && r.codigo === 24 && d.status === "pending") return { estado: "pending" };
  if (r.tipo !== "ok") return { problema: r.mensaje, detener: r.tipo === "incierto" || [10, 11, 12, 50, 51].includes(r.codigo) };
  // De uno sin confirmar no se sabe si el número es suyo o de otro hecho en el panel de Nubefact.
  if (d.status === "pending" && !esElMismo(r.datos, d.total)) return { estado: "pending" };
  const estado = baja ? estadoBaja(r.datos) : estadoDe(r.datos), mensaje = baja ? mensajeBaja(r.datos) : texto(r.datos);
  await guardar(d.id, estado, baja ? { message: mensaje } : { message: mensaje, link: enlace(r.datos.enlace), pdf_url: enlace(r.datos.enlace_del_pdf), xml_url: enlace(r.datos.enlace_del_xml), cdr_url: enlace(r.datos.enlace_del_cdr) });
  return { estado, mensaje };
}

export const consultarEstado = async (org: string, d: Documento) => (await revisar(org, d)).problema ?? null;

export async function pedirBaja(org: string, d: Documento, motivo: string) {
  const { credenciales, guardar, prueba } = await abrir(org);
  if (prueba !== d.is_demo) return "La cuenta de Nubefact cambió entre prueba y real desde que se emitió.";
  const r = await llamar(credenciales, { operacion: "generar_anulacion", ...referencia(d), motivo, codigo_unico: "" });
  if (r.tipo !== "ok") return `Nubefact no registró la baja: ${r.mensaje}`;
  // Primero queda en trámite: la base solo deja volver a «aceptado» desde ahí.
  await guardar(d.id, "voiding", { message: texto(r.datos), reason: motivo });
  if (estadoBaja(r.datos) !== "voiding") await guardar(d.id, estadoBaja(r.datos), { message: mensajeBaja(r.datos) });
  return null;
}
