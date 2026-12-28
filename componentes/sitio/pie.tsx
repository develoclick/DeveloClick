import Link from "next/link";
import { PreferenciaCookies } from "@/componentes/sitio/analitica";
import { Logo } from "@/componentes/ui/Logo";
import { APPS, SECTORES } from "@/lib/catalogo";
import { PLANTILLAS } from "@/lib/plantillas";
import { LIBRO_RECLAMACIONES, SITE_EMAIL, WHATSAPP } from "@/lib/site";

const columnas = [
  { titulo: "Aplicaciones", enlaces: APPS.map((a) => ({ href: `/apps/${a.slug}`, texto: a.nombre })) },
  {
    titulo: "Para tu negocio",
    enlaces: [...SECTORES.map((s) => ({ href: `/soluciones/${s.slug}`, texto: s.nombre })), { href: "/precios", texto: "Precios" }, { href: "/demo", texto: "Demostración" }],
  },
  { titulo: "Gratis", enlaces: [...PLANTILLAS.map((p) => ({ href: `/recursos/${p.slug}`, texto: p.nombre })), { href: "/recursos/calculadora-igv", texto: "Calculadora de IGV" }, { href: "/recursos#manual", texto: "Manual del sistema" }] },
  {
    titulo: "Empresa",
    enlaces: [{ href: "/software-a-medida", texto: "Software a medida" }, { href: "/nosotros", texto: "Nosotros" }, { href: "/recursos", texto: "Recursos" }, { href: "/blog", texto: "Blog" }, { href: "/contacto", texto: "Contacto" }],
  },
];

export function Pie() {
  return (
    <footer className="sobre-navy bg-navy text-white">
      <div className="contenedor py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr_1fr]">
          <div>
            <Logo claro />
            <p className="mt-4 text-white/70">Más allá del código.</p>
            <p className="mt-6 text-sm"><a className="text-white/85 underline underline-offset-4 hover:text-white" href={`mailto:${SITE_EMAIL}`}>{SITE_EMAIL}</a></p>
            {WHATSAPP && <p className="mt-2 text-sm"><a className="text-white/85 underline underline-offset-4 hover:text-white" href={`https://wa.me/${WHATSAPP}`}>Escríbenos por WhatsApp</a></p>}
          </div>
          {columnas.map((c) => (
            <nav key={c.titulo} aria-label={c.titulo}>
              <p className="text-sm font-medium">{c.titulo}</p>
              <ul className="mt-3">
                {c.enlaces.map((e) => (
                  <li key={e.href}><Link href={e.href} className="inline-block py-1.5 text-sm text-white/70 hover:text-white">{e.texto}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap justify-between gap-4 border-t border-white/15 pt-6 text-sm text-white/65">
          <p>© 2026 DeveloClick</p>
          <p className="flex flex-wrap gap-x-6 gap-y-2">
            {LIBRO_RECLAMACIONES && <a href={LIBRO_RECLAMACIONES} className="font-medium text-white underline underline-offset-4">Libro de Reclamaciones</a>}
            <Link href="/privacidad" className="hover:text-white">Privacidad</Link>
            <Link href="/terminos" className="hover:text-white">Términos</Link>
            <PreferenciaCookies />
          </p>
        </div>
      </div>
    </footer>
  );
}
