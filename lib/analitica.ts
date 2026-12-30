/**
 * ID de medición de Google Analytics 4. Es público: se ve en la propia web.
 * NEXT_PUBLIC_GA_ID lo cambia; vacía, no se carga nada ni aparece el aviso.
 */
const ID = (process.env.NEXT_PUBLIC_GA_ID ?? (process.env.NODE_ENV === "production" ? "G-L23QK57VMF" : "")).trim();
export const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(ID) ? ID : "";

/** Píxel de Meta (Facebook e Instagram). También es público. Sin NEXT_PUBLIC_META_PIXEL_ID no se carga nada. */
const PIXEL = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").trim();
export const META_ID = /^\d{10,20}$/.test(PIXEL) ? PIXEL : "";

type Ventana = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void } & Record<string, unknown>;
export const ventana = () => window as unknown as Ventana;

/** Nombre con que Meta reconoce cada evento nuestro. Nunca se le envían datos del formulario. */
const EN_META: Record<string, ["track" | "trackCustom", string]> = {
  generate_lead: ["track", "Lead"], contacto_whatsapp: ["track", "Contact"], ir_a_registro: ["trackCustom", "IrARegistro"],
};

/** Solo llega a Google y a Meta si la persona aceptó: sin permiso, `gtag` y `fbq` no existen. */
export const evento = (nombre: string, datos: Record<string, string> = {}) => {
  ventana().gtag?.("event", nombre, datos);
  if (EN_META[nombre]) ventana().fbq?.(...EN_META[nombre]);
};
