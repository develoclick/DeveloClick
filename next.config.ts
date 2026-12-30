import type { NextConfig } from "next";
import { GA_ID, META_ID } from "./lib/analitica";

/**
 * Content Security Policy — variante compatible con generación estática.
 *
 * Decisión documentada: se probó la CSP con nonce por petición (proxy.ts) y
 * funcionaba, pero medido convertía las 23 rutas de estáticas a dinámicas,
 * porque Next solo puede inyectar el nonce durante el SSR. Para un sitio de
 * captación sin contenido de usuario, ese coste no se justifica:
 *
 *   - Lo que se pierde: bloqueo de <script> inline inyectado. La plataforma
 *     sí muestra datos escritos por usuarios, pero solo a través de React, que
 *     los escapa; no hay dangerouslySetInnerHTML con datos de clientes.
 *   - Lo que se conserva: bloqueo de scripts externos no autorizados, de
 *     incrustación en iframes, de inyección de <base>, de secuestro de
 *     formularios y de exfiltración de datos vía connect-src.
 *
 * Pendiente: nonce solo para /dashboard y /admin, que ya son dinámicos.
 */
const esDesarrollo = process.env.NODE_ENV === "development";

/** Google Analytics y Meta solo se permiten si están configurados, y nunca en el panel. */
const csp = (publica: boolean) => {
  const ga = publica && GA_ID, meta = publica && META_ID;
  return [
  "default-src 'self'",
  // 'unsafe-inline' es necesario aquí: Next inyecta scripts inline propios
  // (payload RSC) cuyo contenido cambia en cada build, así que no se pueden
  // cubrir con hashes fijos. Los scripts EXTERNOS siguen limitados a 'self'.
  //
  // Solo en desarrollo: 'unsafe-eval' lo necesita React para los stack traces
  // del overlay de errores, y va.vercel-scripts.com es la build de depuración
  // de la analítica. En producción la analítica se sirve desde /_vercel/, es
  // decir mismo origen, así que no hace falta ningún dominio externo.
  `script-src 'self' 'unsafe-inline'${esDesarrollo ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}${ga ? " https://www.googletagmanager.com" : ""}${meta ? " https://connect.facebook.net" : ""}`,
  // next/image y React escriben atributos style en línea.
  "style-src 'self' 'unsafe-inline'",
  // data: y blob: los necesita next/image para los placeholders.
  `img-src 'self' data: blob:${ga ? " https://www.googletagmanager.com https://*.google-analytics.com" : ""}${meta ? " https://www.facebook.com" : ""}`,
  // next/font autoaloja las tipografías en build: sin dominio externo.
  "font-src 'self'",
  // Salvo la medición, el navegador solo habla con este dominio: Supabase, el correo y el
  // receptor de leads se llaman siempre desde el servidor.
  `connect-src 'self'${ga ? " https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://analytics.google.com" : ""}${meta ? " https://connect.facebook.net https://www.facebook.com" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
  ].join("; ");
};

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp(true) },
  // Evita que el navegador adivine el tipo MIME (vector clásico de XSS).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Impide que el sitio se incruste en iframes de terceros (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  // No filtra la URL completa al navegar hacia dominios externos.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Desactiva APIs del navegador que este sitio no usa.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  // Fuerza HTTPS durante 2 años, incluidos subdominios.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Aísla el sitio de ventanas abiertas por terceros.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  images: {
    // Sin remotePatterns: todas las imágenes del sitio son locales.
    // Añadir aquí un host solo si algún día se sirven imágenes externas
    // (y recordar reflejarlo también en img-src de la CSP).
    // Formatos modernos: el navegador recibe AVIF/WebP cuando los soporta.
    formats: ["image/avif", "image/webp"],
  },

  // No filtrar la versión de Next en las cabeceras de respuesta.
  poweredByHeader: false,

  // URLs canónicas sin barra final, coherentes con los canonical y el sitemap.
  trailingSlash: false,

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Gana la última regla que coincide.
      ...["/dashboard/:path*", "/admin/:path*"].map((source) => ({ source, headers: [{ key: "Content-Security-Policy", value: csp(false) }] })),
      // El token del link va en la dirección: no se mide, no se indexa y no se le cuenta a otra web.
      { source: "/pagar/:path*", headers: [{ key: "Content-Security-Policy", value: csp(false) }, { key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },

  /**
   * Canonicalización de dominio: www -> apex (https://develoclick.com).
   * Vercel también permite hacerlo desde el panel; se deja aquí para que la
   * regla viaje con el repositorio y funcione en cualquier hosting Node.
   */
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.develoclick.com" }],
        destination: "https://develoclick.com/:path*",
        permanent: true,
      },
      // Rutas de la etapa de agencia. Se redirigen para no perder enlaces.
      { source: "/servicios", destination: "/software-a-medida", permanent: true },
      { source: "/proceso", destination: "/nosotros", permanent: true },
    ];
  },
};

export default nextConfig;
