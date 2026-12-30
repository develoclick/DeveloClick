"use server";

import { dentroDelLimite } from "./limite";
import { enviarCorreo } from "./correo";
import { INTERESES, RUBROS } from "./interes";
import { clienteServicio } from "./supabase/servicio";
import { paisDelTelefono } from "./telefono";
import { fallo, valoresDe, type Estado } from "./validacion/comun";
import { esquemaLead, type Lead } from "./validacion/lead";

/**
 * Receptor actual (AWS API Gateway) que reenvía cada solicitud por correo.
 * LEADS_ENDPOINT=off lo desactiva en pruebas.
 */
const ENDPOINT = process.env.LEADS_ENDPOINT
  ?? (process.env.NODE_ENV === "production" ? "https://8x4gau47hh.execute-api.us-east-2.amazonaws.com/default/contacto-api2" : "off");

async function guardarEnBase(l: Lead) {
  const db = clienteServicio();
  if (!db) return false;
  const { error } = await db.from("leads").insert({
    name: l.nombre, email: l.correo, phone: l.telefono, company: l.empresa, sector: l.sector,
    app_interest: l.app, message: l.mensaje, source: l.fuente, landing: l.entrada,
  });
  if (error) console.error("No se guardó el lead", error.code);
  return !error;
}

async function avisarPorCorreo(l: Lead) {
  if (ENDPOINT === "off") return false;
  const pais = paisDelTelefono(l.telefono);
  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // El receptor exige estos nombres de campo; se conserva su contrato.
      body: JSON.stringify({
        type: INTERESES[l.app ?? ""] ?? l.app ?? "Sin especificar", objective: `Rubro: ${RUBROS[l.sector ?? ""] ?? l.sector ?? "sin especificar"}`,
        budget: "Sin especificar", urgency: "Sin especificar", name: l.nombre, email: l.correo,
        whatsapp: l.telefono ? `${l.telefono}${pais ? ` (${pais})` : ""}` : "", company: l.empresa ?? "", description: l.mensaje ?? "",
        references: `Origen: ${l.fuente ?? "desconocido"} · Entrada: ${l.entrada ?? "-"}${l.telefono ? ` · Escribirle por WhatsApp: https://wa.me/${l.telefono.replace(/\D/g, "")}` : ""}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export async function enviarLead(_: Estado, datos: FormData): Promise<Estado> {
  // Campo trampa: solo lo completan los bots. Se responde igual para no delatarlo.
  if (datos.get("web")) return { ok: true };
  const r = esquemaLead.safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  if (!(await dentroDelLimite("lead", 5, 10))) {
    return { ok: false, mensaje: "Recibimos varios envíos seguidos. Espera unos minutos o escríbenos por correo.", valores: valoresDe(datos) };
  }
  const [guardado, avisado] = await Promise.all([guardarEnBase(r.data), avisarPorCorreo(r.data)]);
  if (!guardado && !avisado) {
    return { ok: false, mensaje: "No pudimos enviar tu solicitud. Escríbenos a develoclick@gmail.com y la atendemos igual.", valores: valoresDe(datos) };
  }
  await enviarCorreo({
    para: r.data.correo, asunto: "Recibimos tu solicitud",
    texto: `Hola, ${r.data.nombre}:\n\nRecibimos tu solicitud y te responderemos por este medio para coordinar el siguiente paso.\n\nSi quieres adelantar, responde contando cuántos productos manejas y cómo llevas el stock hoy.\n\nDeveloClick`,
  });
  return { ok: true };
}
