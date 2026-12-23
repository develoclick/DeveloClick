export const METODOS_MANUALES = { yape: "Yape", plin: "Plin", transferencia: "Transferencia" } as const;
export const MESES = ["1", "3", "6", "12"] as const;
export type Reporte = { id: string; plan_id: string; months: number; amount: number; method: keyof typeof METODOS_MANUALES; reference: string; status: "pending" | "approved" | "rejected"; reason: string | null; covers_until: string | null; created_at: string };
