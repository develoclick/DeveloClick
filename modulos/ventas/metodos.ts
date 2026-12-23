export type Metodo = "cash" | "card" | "transfer" | "wallet" | "other";
export const METODOS: Record<Metodo, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", wallet: "Yape, Plin u otra billetera", other: "Otro" };
export const esMetodo = (x: string): x is Metodo => x in METODOS;
export const listaMetodos = Object.entries(METODOS) as [Metodo, string][];
