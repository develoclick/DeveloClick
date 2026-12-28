import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Totales = { opening: number; sales: number; collections: number; refunds: number; ins: number; outs: number; expected: number; other: { currency: string; total: number }[] };
export type MovimientoCaja = { id: string; type: "in" | "out"; amount: number; reason: string; created_by_email: string | null; created_at: string };
export type Caja = {
  session: {
    id: string; opening: number; opened_at: string; opened_by_email: string | null; movements: MovimientoCaja[];
    /** Nulo para el empleado: cuenta el dinero sin saber cuánto debería haber. */
    totals: Totales | null;
  } | null;
  last_counted: number | null;
};
export type Cierre = Totales & { id: string; opened_at: string; opened_by_email: string | null; closed_at: string; closed_by_email: string | null; counted: number; note: string | null };

export async function estadoCaja(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("cash_status", { p_org: org });
  if (error) throw new Error("No se pudo leer la caja");
  return (data ?? { session: null, last_counted: null }) as Caja;
}

export async function cierres(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("cash_history", { p_org: org });
  if (error) throw new Error("No se pudieron leer los cierres");
  return data as Cierre[];
}
