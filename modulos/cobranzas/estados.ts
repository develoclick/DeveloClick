export type EstadoDeuda = "open" | "today" | "overdue" | "paid" | "canceled";
export const ESTADOS: Record<EstadoDeuda, { texto: string; clase: string }> = {
  open: { texto: "Por vencer", clase: "text-navy" },
  today: { texto: "Vence hoy", clase: "text-ambar" },
  overdue: { texto: "Vencida", clase: "text-rojo" },
  paid: { texto: "Pagada", clase: "text-verde" },
  canceled: { texto: "Cancelada", clase: "text-gris" },
};
export const atraso = (dias: number) => (dias === 1 ? "1 día de atraso" : `${dias} días de atraso`);
