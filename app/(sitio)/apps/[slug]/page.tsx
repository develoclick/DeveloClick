import { Check, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Captura, CierreCta, EtiquetaEstado, Preguntas } from "@/componentes/sitio/bloques";
import { FormularioLead } from "@/componentes/sitio/formulario-lead";
import { IconoApp } from "@/componentes/sitio/icono-app";
import { JsonLd, Migas, metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { APPS, PLANES, appPorSlug } from "@/lib/catalogo";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => APPS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const app = appPorSlug((await params).slug);
  return app ? metadatos({ titulo: app.tituloSeo, descripcion: app.descripcionSeo, ruta: `/apps/${app.slug}` }) : {};
}

export default async function PaginaApp({ params }: Props) {
  const app = appPorSlug((await params).slug);
  if (!app) notFound();
  const lista = app.estado !== "en-desarrollo";
  const plan = PLANES[0];

  return (
    <>
      {/* Solo se declara como software lo que cualquiera ya puede contratar. */}
      {app.estado === "disponible" && (
        <JsonLd datos={{
          "@context": "https://schema.org", "@type": "SoftwareApplication", name: `DeveloClick ${app.nombre}`, url: `${SITE_URL}/apps/${app.slug}`,
          applicationCategory: "BusinessApplication", operatingSystem: "Web", description: app.descripcionSeo,
          offers: { "@type": "Offer", price: plan.usd, priceCurrency: "USD" },
        }} />
      )}
      <section className="contenedor pt-8 pb-14 md:pb-20">
        <Migas ruta={[{ nombre: "Aplicaciones", href: "/apps" }, { nombre: app.nombre, href: `/apps/${app.slug}` }]} />
        <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="flex items-center gap-2.5 text-lg font-medium"><span className="text-rojo"><IconoApp icono={app.icono} /></span>{app.nombre}</span>
          <EtiquetaEstado estado={app.estado} />
        </div>
        <h1 className="titulo-1 mt-4 max-w-[20ch]">{app.titular}</h1>
        <p className="entrada mt-6 max-w-[60ch]">{app.entrada}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {lista ? (
            <>
              <BotonEnlace href={`/contacto?app=${app.slug}`}>Solicitar acceso</BotonEnlace>
              <BotonEnlace href="/demo" variante="secundario">Ver demostración</BotonEnlace>
              <span className="text-gris sm:ml-3">Desde US$ {plan.usd} o S/ {plan.pen} al mes</span>
            </>
          ) : (
            <BotonEnlace href="#interes">Quiero que me avisen</BotonEnlace>
          )}
        </div>
        {lista && (
          <div className="mt-14">
            <Captura archivo="productos.png" ancho={2400} alto={1440} prioridad alt="Lista de productos con existencias, mínimos, costo y precio." pie="Captura de la aplicación con datos ficticios." />
          </div>
        )}
      </section>

      <section className="border-y border-borde bg-fondo seccion">
        <div className="contenedor grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <h2 className="titulo-2">El problema</h2>
          <ul className="space-y-5 text-lg">{app.problema.map((p) => <li key={p} className="border-t border-borde-fuerte pt-5">{p}</li>)}</ul>
        </div>
      </section>

      <section className="contenedor seccion">
        <h2 className="titulo-2">{lista ? "Qué incluye" : "Qué queremos que incluya"}</h2>
        <div className="mt-10 grid gap-x-12 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {app.funciones.map((f) => (
            <div key={f.titulo}><h3 className="titulo-3">{f.titulo}</h3><p className="mt-2 text-gris">{f.texto}</p></div>
          ))}
        </div>
      </section>

      <section className="border-t border-borde seccion">
        <div className="contenedor grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
          <div>
            <h2 className="titulo-2">{lista ? "Cómo se usa" : "Cómo se usará"}</h2>
            <ol className="mt-8 space-y-6">
              {app.pasos.map((p, i) => (
                <li key={p.titulo} className="grid grid-cols-[2rem_1fr]">
                  <span aria-hidden className="font-semibold text-rojo">{i + 1}</span>
                  <div><h3 className="titulo-3">{p.titulo}</h3><p className="mt-1 text-gris">{p.texto}</p></div>
                </li>
              ))}
            </ol>
          </div>
          {lista ? (
            <Captura archivo="kardex.png" ancho={2000} alto={1300} alt="Kardex de un producto: cada movimiento con su cantidad, saldo, responsable y nota." />
          ) : (
            <p className="border-l-2 border-rojo pl-6 text-lg text-gris">Todavía no hay capturas porque la aplicación no está construida. Preferimos decirlo a mostrarte un diseño que no existe.</p>
          )}
        </div>
      </section>

      <section className="border-y border-borde bg-fondo seccion">
        <div className="contenedor grid gap-12 md:grid-cols-2">
          <div>
            <h2 className="titulo-2">Para quién es</h2>
            <ul className="mt-6 space-y-4">{app.paraQuien.map((x) => <li key={x} className="flex gap-3"><Check aria-hidden className="mt-1 size-4 shrink-0 text-verde" />{x}</li>)}</ul>
          </div>
          <div>
            <h2 className="titulo-2">{lista ? "Lo que no hace" : "Lo que no hará"}</h2>
            <ul className="mt-6 space-y-4">{app.noEs.map((x) => <li key={x} className="flex gap-3"><X aria-hidden className="mt-1 size-4 shrink-0 text-rojo" />{x}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="contenedor seccion grid gap-10 lg:grid-cols-[1fr_1.8fr]">
        <h2 className="titulo-2">Preguntas frecuentes</h2>
        <div>
          <Preguntas items={app.preguntas} />
          {app.lecturas.length > 0 && (
            <div className="mt-10">
              <h3 className="titulo-3">Para profundizar</h3>
              <ul className="mt-3 space-y-2">{app.lecturas.map((l) => <li key={l.href}><Link href={l.href} className="text-rojo underline underline-offset-4 hover:text-rojo-oscuro">{l.texto}</Link></li>)}</ul>
            </div>
          )}
        </div>
      </section>

      {lista ? (
        <CierreCta titulo="Pruébalo con tus propios productos." texto="Solicita acceso y te ayudamos a cargar tu primera lista." app={app.slug} />
      ) : (
        <section id="interes" className="border-t border-borde bg-fondo seccion">
          <div className="contenedor grid gap-10 lg:grid-cols-2">
            <div>
              <h2 className="titulo-2">Ayúdanos a construirla bien.</h2>
              <p className="entrada mt-4 max-w-[45ch]">Déjanos tus datos y cuéntanos cómo lo resuelves hoy. Te avisaremos cuando haya una versión para probar.</p>
            </div>
            <FormularioLead app={app.slug} />
          </div>
        </section>
      )}
    </>
  );
}
