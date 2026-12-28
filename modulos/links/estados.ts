export type EstadoLink = "pending" | "reported" | "paid" | "expired" | "outdated" | "canceled";
export const ESTADOS: Record<EstadoLink, { texto: string; clase: string }> = {
  pending: { texto: "Por pagar", clase: "text-navy" },
  reported: { texto: "Por confirmar", clase: "text-rojo" },
  paid: { texto: "Pagado", clase: "text-verde" },
  expired: { texto: "Vencido", clase: "text-gris" },
  outdated: { texto: "Desactualizado", clase: "text-ambar" },
  canceled: { texto: "Anulado", clase: "text-gris" },
};

export type TipoCuenta = "wallet" | "transfer";
export const TIPOS: Record<TipoCuenta, string> = { wallet: "Billetera (Yape, Plin u otra)", transfer: "Cuenta bancaria" };

const INTERBANCARIO: Record<string, string> = { PE: "CCI", MX: "CLABE", ES: "IBAN" };
export const interbancario = (pais: string) => INTERBANCARIO[pais] ?? "Código para otros bancos";
