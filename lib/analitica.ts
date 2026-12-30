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
  generate_lead: ["track", "Lead"], contacto_whatsapp: ["track", "Contact"], ir_a_registro: ["trackCustom", "IrARegistro"], sign_up: ["track", "CompleteRegistration"],
};

/** Solo llega a Google y a Meta si la persona aceptó: sin permiso, `gtag` y `fbq` no existen. */
export const evento = (nombre: string, datos: Record<string, string> = {}) => {
  ventana().gtag?.("event", nombre, datos);
  if (EN_META[nombre]) ventana().fbq?.(...EN_META[nombre]);
};

/** Clave y valor con que se guarda el permiso. Con Meta incluye publicidad: un «sí» dado solo para medir visitas no alcanza. */
export const CLAVE_PERMISO = "dc_analitica", PERMISO_SI = META_ID ? "todo" : "si";

/**
 * Cuenta creada: lo único que se mide fuera de la web pública, para saber qué anuncio trajo registros.
 * Solo si la persona aceptó y llegó desde la web en esta misma visita. Enciende, avisa y vuelve a apagar; no envía el correo.
 */
export function medirRegistro() {
  const v = ventana();
  try { if (localStorage.getItem(CLAVE_PERMISO) !== PERMISO_SI) return; } catch { return; }
  if (!v.gtag && !v.fbq) return;
  v[`ga-disable-${GA_ID}`] = false;
  v.fbq?.("consent", "grant");
  evento("sign_up");
  v.fbq?.("consent", "revoke");
  // Google junta los eventos antes de enviarlos: apagarlo al instante lo perdería. De vuelta en la web pública manda Analitica.
  setTimeout(() => { if (!v.dc_en_la_web) v[`ga-disable-${GA_ID}`] = true; }, 6000);
}
