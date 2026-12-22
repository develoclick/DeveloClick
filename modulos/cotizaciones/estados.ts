export type EstadoCotizacion = "draft" | "sent" | "accepted" | "rejected" | "expired" | "replaced";

export const ESTADOS: Record<EstadoCotizacion, { texto: string; clase: string }> = {
  draft: { texto: "Borrador", clase: "text-gris" },
  sent: { texto: "Enviada", clase: "text-navy" },
  accepted: { texto: "Aceptada", clase: "text-verde" },
  rejected: { texto: "Rechazada", clase: "text-rojo" },
  expired: { texto: "Vencida", clase: "text-ambar" },
  replaced: { texto: "Reemplazada", clase: "text-gris" },
};
