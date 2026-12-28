/** Valores locales, sin ningún secreto real. */
export const PUERTO_EMULADOR = 54999;
/** PUERTO_WEB=3200 permite probar mientras 3100 está ocupado. */
export const PUERTO_WEB = Number(process.env.PUERTO_WEB ?? 3100);
export const ANON = "clave-anonima-local";
export const SERVICIO = "clave-de-servicio-local";
export const URL_EMULADOR = `http://127.0.0.1:${PUERTO_EMULADOR}`;
export const PUERTO_PROVEEDORES = 54998;
export const URL_PROVEEDORES = `http://127.0.0.1:${PUERTO_PROVEEDORES}`;
export const SECRETO_MP = "secreto-de-avisos-local";
export const URL_WEB = `http://localhost:${PUERTO_WEB}`;

export const ENTORNO = {
  NEXT_PUBLIC_SITE_URL: URL_WEB,
  NEXT_PUBLIC_SUPABASE_URL: URL_EMULADOR,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON,
  SUPABASE_SERVICE_ROLE_KEY: SERVICIO,
  // Ninguna prueba debe escribir al receptor real ni enviar correos.
  LEADS_ENDPOINT: "off",
  RESEND_API_KEY: "",
  // Mercado Pago y Nubefact falsos (proveedores.mts): ninguna prueba sale a internet.
  MERCADOPAGO_API: URL_PROVEEDORES,
  MERCADOPAGO_ACCESS_TOKEN: "token-mp-local",
  MERCADOPAGO_WEBHOOK_SECRET: SECRETO_MP,
  DATOS_DE_PAGO: process.env.SIN_DATOS_DE_PAGO ? "" : "Yape: 900 000 000, cuenta de prueba | Banco de prueba: 000-000",
  CRON_SECRET: "tarea-local",
  NEXT_PUBLIC_GA_ID: "G-PRUEBA0000",
  NEXT_PUBLIC_VENDEDOR_NOMBRE: "Vendedor de prueba",
  NEXT_PUBLIC_VENDEDOR_RUC: "10000000000",
  NEXT_PUBLIC_LIBRO_RECLAMACIONES: "https://libro.prueba.test/",
  NUBEFACT_BASE: URL_PROVEEDORES,
  CLAVE_CIFRADO: process.env.SIN_FACTURACION ? "" : Buffer.from("clave-local-sin-valor-de-32-byte").toString("base64"),
  NEXT_TELEMETRY_DISABLED: "1",
};
