/** Valores locales, sin ningún secreto real. */
export const PUERTO_EMULADOR = 54999;
/** PUERTO_WEB=3200 permite probar mientras 3100 está ocupado. */
export const PUERTO_WEB = Number(process.env.PUERTO_WEB ?? 3100);
export const ANON = "clave-anonima-local";
export const SERVICIO = "clave-de-servicio-local";
export const URL_EMULADOR = `http://127.0.0.1:${PUERTO_EMULADOR}`;
export const URL_WEB = `http://localhost:${PUERTO_WEB}`;

export const ENTORNO = {
  NEXT_PUBLIC_SITE_URL: URL_WEB,
  NEXT_PUBLIC_SUPABASE_URL: URL_EMULADOR,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON,
  SUPABASE_SERVICE_ROLE_KEY: SERVICIO,
  // Ninguna prueba debe escribir al receptor real ni enviar correos.
  LEADS_ENDPOINT: "off",
  RESEND_API_KEY: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
