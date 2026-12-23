/** El dominio vive en una sola variable; sin ella se usa producción. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://develoclick.com").replace(/\/$/, "");
export const SITE_NAME = "DeveloClick";
export const SITE_EMAIL = "develoclick@gmail.com";

/** Solo dígitos con código de país. Vacío: no se muestra WhatsApp en la web. */
export const WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, "");

/** Quién vende y factura las suscripciones. Vacío: no se muestra. */
export const VENDEDOR = { nombre: process.env.NEXT_PUBLIC_VENDEDOR_NOMBRE?.trim() ?? "", ruc: process.env.NEXT_PUBLIC_VENDEDOR_RUC?.trim() ?? "" };

/** Libro de Reclamaciones virtual, obligatorio en Perú para vender por internet. Vacío: no se muestra. */
export const LIBRO_RECLAMACIONES = /^https:\/\//.test(process.env.NEXT_PUBLIC_LIBRO_RECLAMACIONES ?? "") ? process.env.NEXT_PUBLIC_LIBRO_RECLAMACIONES! : "";

/** La plataforma está conectada a Supabase en este despliegue. */
export const PLATAFORMA_ACTIVA = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

/** Llamada principal de la web: registrarse si la plataforma está abierta; si no, pedir acceso. */
export const accionPrincipal = (consulta = "") =>
  PLATAFORMA_ACTIVA ? { href: "/registro", texto: "Probar 14 días" } : { href: `/contacto${consulta}`, texto: "Solicitar acceso" };
