import { Check, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CierreCta, Portada, Preguntas } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { estiloBoton } from "@/componentes/ui/boton";
import { appPorSlug } from "@/lib/catalogo";
import { PLANTILLAS, plantillaPorSlug } from "@/lib/plantillas";

type Props = { params: Promise<{ plantilla: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => PLANTILLAS.map((p) => ({ plantilla: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = plantillaPorSlug((await params).plantilla);
  return p ? metadatos({ titulo: p.tituloSeo, descripcion: p.descripcionSeo, ruta: `/recursos/${p.slug}` }) : {};
}

const numero = (x: string) => /^(S\/ )?[\d.,]+( %| días)?$/.test(x);

export default async function PaginaPlantilla({ params }: Props) {
  const p = plantillaPorSlug((await params).plantilla);
  if (!p) notFound();
  const app = appPorSlug(p.app)!;
  const descarga = (
    <a href={`/plantillas/${p.archivo}`} download={`${p.slug}.xlsx`} className={estiloBoton("primario", "min-h-12 px-7")}>
      <Download aria-hidden className="size-4" />Descargar en Excel
    </a>
  );
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Recursos", href: "/recursos" }, { nombre: p.nombre, href: `/recursos/${p.slug}` }]} />} titulo={p.titular} entrada={p.entrada}>
        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">{descarga}<span className="text-gris">Gratis, sin registro y sin macros.</span></div>
      </Portada>
      <div className="contenedor py-16 md:py-20">
        <ul className="grid gap-x-10 gap-y-3 md:grid-cols-2">{p.trae.map((x) => <li key={x} className="flex gap-3"><Check aria-hidden className="mt-1 size-4 shrink-0 text-verde" />{x}</li>)}</ul>
        <h2 className="titulo-2 mt-14">{p.ejemplo.titulo}</h2>
        <div tabIndex={0} role="region" aria-label={p.ejemplo.titulo} className="mt-6 overflow-x-auto rounded-panel border border-borde-fuerte">
          <table className="w-full border-collapse text-[0.9375rem] tabular-nums">
            <thead><tr className="bg-navy text-left text-white">{p.ejemplo.cabeceras.map((c) => <th key={c} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">{c}</th>)}</tr></thead>
            <tbody>{p.ejemplo.filas.map((f) => <tr key={f.join()} className="border-t border-borde">{f.map((x, i) => <td key={i} className={`px-4 py-3 whitespace-nowrap ${numero(x) ? "text-right" : ""} ${["Reponer", "Vencido"].includes(x) ? "font-semibold text-rojo" : ""}`}>{x}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="mt-4 max-w-[68ch] text-gris">{p.ejemplo.nota}</p>
        <div className="prosa mt-6 max-w-[68ch]">
          <h2>Cómo usarla</h2>
          <ol>{p.pasos.map((x) => <li key={x}>{x}</li>)}</ol>
          {p.secciones.map((s) => <section key={s.titulo}><h2>{s.titulo}</h2>{s.parrafos.map((x) => <p key={x} className="mt-5">{x}</p>)}</section>)}
          <h2>Hasta dónde llega</h2>
          <p>{p.limite} Cuando llegues a ese punto, mira <Link href={`/apps/${app.slug}`}>{app.nombre}</Link>.</p>
        </div>
        <div className="mt-10">{descarga}</div>
        <div className="mt-16 max-w-[52rem]"><h2 className="titulo-2 mb-6">Preguntas frecuentes</h2><Preguntas items={p.preguntas} /></div>
        <h2 className="titulo-3 mt-14">También te puede servir</h2>
        <ul className="mt-4 space-y-3">{p.lecturas.map((l) => <li key={l.href}><Link href={l.href} className="text-rojo underline underline-offset-4">{l.texto}</Link></li>)}</ul>
      </div>
      <CierreCta titulo={p.cierre.titulo} texto={p.cierre.texto} app={p.app} />
    </>
  );
}
