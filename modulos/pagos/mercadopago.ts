import "server-only";
import { clienteServicio } from "@/lib/supabase/servicio";
import { SITE_URL } from "@/lib/site";

const API = process.env.MERCADOPAGO_API ?? "https://api.mercadopago.com";
const TOKEN = process.env.MERCADOPAGO_ACCESS_TOKEN ?? "";
export const SECRETO_AVISOS = process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "";

/** Sin las tres claves no se ofrece pagar en línea: ni siquiera aparece el botón. */
export const PAGOS_ACTIVOS = Boolean(TOKEN && SECRETO_AVISOS && process.env.SUPABASE_SERVICE_ROLE_KEY);

type Suscripcion = { id: string; status: "pending" | "authorized" | "paused" | "cancelled"; init_point?: string };
type Cobro = {
  id: number | string; preapproval_id: string; status: string; debit_date?: string; date_created?: string;
  transaction_amount: number | string; currency_id: string; payment?: { id?: number; status?: string };
};

async function pedir<T>(ruta: string, cuerpo?: object, metodo = "POST"): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    method: cuerpo ? metodo : "GET",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: cuerpo && JSON.stringify(cuerpo), signal: AbortSignal.timeout(10_000), cache: "no-store",
  });
  if (!r.ok) {
    // El cuerpo puede traer datos del comprador: solo se registra el estado.
    console.error("Mercado Pago respondió", r.status, ruta.split("/")[1]);
    throw new Error(`mercadopago_${r.status}`);
  }
  return (await r.json()) as T;
}

/** Suscripción mensual sin plan asociado, pendiente hasta que la persona registre su medio de pago. */
export async function crearSuscripcion(c: { id: string; importe: number; moneda: string; plan: string; correo: string }) {
  const s = await pedir<Suscripcion>("/preapproval", {
    payer_email: c.correo, reason: `DeveloClick Business: ${c.plan}`.slice(0, 60), external_reference: c.id, status: "pending",
    back_url: `${SITE_URL}/dashboard/suscripcion?pago=recibido`,
    auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: c.importe, currency_id: c.moneda },
  });
  if (!s.id || !s.init_point || !/^https?:\/\//.test(s.init_point)) throw new Error("mercadopago_respuesta");
  return { id: s.id, enlace: s.init_point };
}

export const consultarSuscripcion = (id: string) => pedir<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`);
export const cancelarSuscripcion = (id: string) => pedir<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`, { status: "cancelled" }, "PUT");

/**
 * Procesa un aviso ya verificado. El aviso solo dice qué consultar: importe y
 * estado salen de la API. Lanza si algo falla, para que Mercado Pago reintente.
 */
export async function procesarAviso(tema: string, id: string): Promise<string> {
  const db = clienteServicio();
  if (!db) throw new Error("sin_servicio");
  const llamar = async (fn: string, args: object) => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw new Error(`base_${error.code}`);
    return data as string | null;
  };

  if (tema === "subscription_preapproval") {
    const s = await pedir<Suscripcion>(`/preapproval/${encodeURIComponent(id)}`);
    const estado = s.status === "authorized" ? "authorized" : s.status === "pending" ? null : "canceled";
    if (estado) await llamar("sync_subscription", { p_ref: s.id, p_status: estado });
    return estado ?? "pendiente";
  }
  if (tema === "subscription_authorized_payment") {
    const c = await pedir<Cobro>(`/authorized_payments/${encodeURIComponent(id)}`);
    if (c.payment?.status === "approved") {
      const r = await llamar("apply_subscription_payment", {
        p_ref: c.preapproval_id, p_payment: String(c.id), p_amount: Number(c.transaction_amount), p_currency: c.currency_id,
        p_paid_at: c.debit_date ?? c.date_created ?? new Date().toISOString(),
      });
      if (r === "no_coincide" || r === "desconocido") console.error("Cobro de Mercado Pago por revisar", r, c.id);
      return r ?? "";
    }
    if (c.payment?.status === "rejected") {
      await llamar("sync_subscription", { p_ref: c.preapproval_id, p_status: "past_due" });
      return "rechazado";
    }
    return "en_curso";
  }
  return "ignorado";
}
