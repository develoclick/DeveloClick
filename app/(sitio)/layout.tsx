import { Analytics } from "@vercel/analytics/next";
import type { ReactNode } from "react";
import { Analitica } from "@/componentes/sitio/analitica";
import { BotonWhatsapp } from "@/componentes/sitio/boton-whatsapp";
import { Cabecera } from "@/componentes/sitio/cabecera";
import { Origen } from "@/componentes/sitio/origen";
import { Pie } from "@/componentes/sitio/pie";
import { JsonLd } from "@/componentes/sitio/seo";
import { MENSAJE_GENERAL, MENSAJES_WEB } from "@/lib/mensaje-web";
import { SITE_EMAIL, SITE_NAME, SITE_URL } from "@/lib/site";

export default function SitioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="sitio">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2">Saltar al contenido</a>
      <JsonLd datos={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL, slogan: "Más allá del código", email: SITE_EMAIL, areaServed: "PE", contactPoint: { "@type": "ContactPoint", contactType: "sales", email: SITE_EMAIL, url: `${SITE_URL}/contacto`, availableLanguage: "es" }, logo: `${SITE_URL}/imagenes/develoclick_simbolo.png` },
          { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, inLanguage: "es", publisher: { "@id": `${SITE_URL}/#organization` } },
        ],
      }} />
      <Cabecera />
      <main id="contenido">{children}</main>
      <Pie />
      <Origen />
      <BotonWhatsapp mensajes={MENSAJES_WEB} general={MENSAJE_GENERAL} />
      <Analitica />
      {process.env.VERCEL && <Analytics />}
    </div>
  );
}
