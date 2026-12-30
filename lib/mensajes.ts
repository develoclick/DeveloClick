import { cantidad, dinero, fechaLarga } from "./formato";

/** Textos que el negocio le manda a su cliente. Se pueden cambiar en WhatsApp antes de enviar. */
type Linea = { description: string; quantity: number; unit: string; total: number };

// Un mensaje muy largo no entra en el enlace: el detalle completo va en el PDF.
const MAX = 15;
const detalle = (lineas: Linea[], moneda: string) => [
  ...lineas.slice(0, MAX).map((l) => `• ${cantidad(l.quantity)} ${l.unit} de ${l.description.slice(0, 80)}: ${dinero(l.total, moneda)}`),
  ...(lineas.length > MAX ? [`• y ${lineas.length - MAX} más`] : []),
];
const unir = (...partes: (string | string[] | number | false | null | undefined)[]) => partes.flatMap((p) => (typeof p === "number" ? [] : p || [])).join("\n");
const saludo = (nombre?: string | null) => (nombre ? `Hola, ${nombre}.` : "Hola.");

export function mensajeVenta({ empresa, venta: v, lineas, vence, debe, comprobante, link }: {
  empresa: string; venta: { code: string; customer_name: string | null; currency: string; total: number; returned_total?: number }; lineas: Linea[]; vence?: string | null; debe: number; /** Página de pago abierta. */ link?: string;
  comprobante?: { series: string; number: number; link: string | null; pdf_url: string | null };
}) {
  return unir(
    `${saludo(v.customer_name)} ${link ? `Este es el detalle de tu compra en ${empresa}.` : `Gracias por tu compra en ${empresa}.`}`, "", `Venta ${v.code}`, detalle(lineas, v.currency), `*Total: ${dinero(v.total, v.currency)}*`,
    v.returned_total && `Devuelto después: ${dinero(v.returned_total, v.currency)}`,
    debe > 0 && `Queda por pagar ${dinero(debe, v.currency)}${vence ? `, hasta el ${fechaLarga(vence)}` : ""}.`,
    link && ["", `Paga aquí y avísanos en esa misma página: ${link}`],
    comprobante && ["", `Tu comprobante ${comprobante.series}-${comprobante.number}: ${comprobante.pdf_url ?? comprobante.link}`],
  );
}

export function mensajeCotizacion({ empresa, cotizacion: c, lineas }: {
  empresa: string; cotizacion: { code: string | null; customer_name: string; subject: string | null; currency: string; total: number; valid_until: string }; lineas: Linea[];
}) {
  return unir(
    `${saludo(c.customer_name)} Te escribimos de ${empresa} con la cotización ${c.code}${c.subject ? `, ${c.subject}` : ""}.`, "",
    detalle(lineas, c.currency), `*Total: ${dinero(c.total, c.currency)}*`, `Válida hasta el ${fechaLarga(c.valid_until)}.`, "", "¿La confirmamos?",
  );
}

export const mensajeLink = ({ empresa, cliente, link: l, url }: { empresa: string; cliente: string | null; link: { concept: string; amount: number; currency: string; expires_on: string }; url: string }) => unir(
  `${saludo(cliente)} Te escribimos de ${empresa}. Aquí puedes pagar *${dinero(l.amount, l.currency)}* por ${l.concept}:`, url, "", `Vale hasta el ${fechaLarga(l.expires_on)}. Cuando pagues, avísanos en esa misma página.`,
);

export function mensajeDeuda({ empresa, cliente, deudas, hoy, link }: { link?: string; empresa: string; cliente: string; deudas: { concept: string; currency: string; balance: number; due_on: string }[]; hoy: string }) {
  const cuando = (d: { due_on: string }) => `${d.due_on < hoy ? "venció" : "vence"} el ${fechaLarga(d.due_on)}`;
  const fin = "Si ya lo pagaste, avísanos para registrarlo. Gracias.";
  if (deudas.length === 1) {
    const [d] = deudas;
    return unir(`${saludo(cliente)} Te escribimos de ${empresa}. Tienes un saldo pendiente de *${dinero(d.balance, d.currency)}* por ${d.concept}, que ${cuando(d)}.`, "", link && [`Puedes pagar aquí: ${link}`, ""], fin);
  }
  const suma = new Map<string, number>();
  for (const d of deudas) suma.set(d.currency, (suma.get(d.currency) ?? 0) + Math.round(d.balance * 100));
  return unir(
    `${saludo(cliente)} Te escribimos de ${empresa}. Este es tu saldo pendiente:`, "",
    deudas.slice(0, MAX).map((d) => `• ${d.concept.slice(0, 80)}: ${dinero(d.balance, d.currency)}, ${cuando(d)}`), deudas.length > MAX && `• y ${deudas.length - MAX} más`,
    `*Total: ${[...suma].map(([m, n]) => dinero(n / 100, m)).join(" + ")}*`, "", fin,
  );
}
