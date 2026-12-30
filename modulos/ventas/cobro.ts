/** Cómo va el cobro de una venta. Lo calcula la base (`sale_list.collection`). */
export type Cobro = "paid" | "partial" | "reported" | "waiting" | "credit" | "closed" | "voided";
export const COBROS: Record<Cobro, { texto: string; clase: string }> = {
  paid: { texto: "Pagada", clase: "text-verde" },
  partial: { texto: "Pagada en parte", clase: "text-ambar" },
  reported: { texto: "Pago por confirmar", clase: "text-rojo" },
  waiting: { texto: "Esperando pago", clase: "text-ambar" },
  credit: { texto: "Al crédito", clase: "text-ambar" },
  closed: { texto: "Saldo cerrado", clase: "text-gris" },
  voided: { texto: "Anulada", clase: "text-rojo" },
};
