/**
 * ID de medición de Google Analytics 4. Es público: se ve en la propia web.
 * NEXT_PUBLIC_GA_ID lo cambia; vacía, no se carga nada ni aparece el aviso.
 */
const ID = (process.env.NEXT_PUBLIC_GA_ID ?? (process.env.NODE_ENV === "production" ? "G-L23QK57VMF" : "")).trim();
export const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(ID) ? ID : "";

type Ventana = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void } & Record<string, unknown>;
export const ventana = () => window as unknown as Ventana;

/** Solo llega a Google si la persona aceptó: sin permiso, `gtag` no existe. */
export const evento = (nombre: string, datos: Record<string, string> = {}) => ventana().gtag?.("event", nombre, datos);
