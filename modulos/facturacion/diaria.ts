import "server-only";
import { enviarCorreo } from "@/lib/correo";
import { SITE_URL } from "@/lib/site";
import { clienteServicio } from "@/lib/supabase/servicio";
import { TIPOS } from "./comprobante";
import { FACTURACION_ACTIVA, type Documento } from "./datos";
import { revisar } from "./emision";
import { redactarRechazo, type Novedad } from "./novedades";

type Tomado = Pick<Documento, "id" | "type" | "series" | "number" | "is_demo" | "status" | "total"> & { org_id: string; company: string; emails: string[] | null };

/** Vercel corta a los 60 s y Nubefact puede tardar 25: pasado este tiempo no se empieza otra consulta. */
const LIMITE = 25_000;

/**
 * Pregunta por los comprobantes que esperan respuesta y guarda lo que diga SUNAT.
 * Solo consulta: nunca emite ni reenvía. Lo que no alcance queda para el día siguiente.
 */
export async function consultarPendientes(ahora = Date.now) {
  const cuenta = { activo: true, consultados: 0, resueltos: 0, fallidos: 0, avisos: 0 };
  const db = clienteServicio();
  if (!db || !FACTURACION_ACTIVA) return { ...cuenta, activo: false };
  const inicio = ahora(), aTiempo = () => ahora() - inicio < LIMITE;
  const novedades = new Map<string, { empresa: string; correos: string[]; lista: Novedad[] }>();
  const detenidas = new Set<string>();

  while (aTiempo()) {
    const { data, error } = await db.rpc("claim_documents", { p_limit: 25 });
    if (error) throw new Error(`base_${error.code}`);
    const tomados = data as Tomado[];
    if (!tomados.length) break;
    const porEmpresa = Map.groupBy(tomados, (d) => d.org_id);
    await Promise.all([...porEmpresa].map(async ([org, documentos]) => {
      for (const d of documentos) {
        // Si su cuenta no responde o rechaza la clave, insistir hoy no sirve.
        if (!aTiempo() || detenidas.has(org)) return;
        try {
          const r = await revisar(org, d);
          cuenta.consultados++;
          if (r.detener) detenidas.add(org);
          if (r.problema) { cuenta.fallidos++; continue; }
          if (!r.estado || r.estado === d.status) continue;
          cuenta.resueltos++;
          const bajaRechazada = d.status === "voiding" && r.estado === "accepted";
          // Lo de prueba se ve en el panel; no merece un correo.
          if (d.is_demo || (r.estado !== "rejected" && !bajaRechazada)) continue;
          const n = novedades.get(org) ?? { empresa: d.company, correos: d.emails ?? [], lista: [] };
          n.lista.push({ nombre: `${TIPOS[d.type]} ${d.series}-${d.number}`, motivo: r.mensaje ?? null, baja: bajaRechazada });
          novedades.set(org, n);
        } catch (e) {
          cuenta.fallidos++;
          detenidas.add(org);
          console.error("Consulta diaria", e instanceof Error ? e.message : e);
        }
      }
    }));
  }
  // El panel ya lo muestra: si el correo falla, no se pierde el aviso.
  const enviados = await Promise.all([...novedades.values()].flatMap((n) => n.correos.map((para) => enviarCorreo({ para, ...redactarRechazo(n.empresa, n.lista, SITE_URL) }))));
  cuenta.avisos = enviados.filter(Boolean).length;
  return cuenta;
}
