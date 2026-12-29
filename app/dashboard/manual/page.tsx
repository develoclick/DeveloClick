import { Download } from "lucide-react";
import type { Metadata } from "next";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { estiloBoton } from "@/componentes/ui/boton";
import manual from "@/lib/manual.json";
import { SITE_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Manual" };

export default function Manual() {
  return (
    <>
      <Encabezado titulo="Manual" descripcion="Cómo se hace cada cosa, paso a paso y con capturas. Elige un capítulo para abrirlo en su página.">
        <a href={manual.archivo} download className={estiloBoton("primario")}><Download aria-hidden className="size-4" />Descargar PDF</a>
      </Encabezado>
      <Panel titulo="Capítulos">
        <ol className="grid lg:grid-cols-2">{manual.capitulos.map((c, i) => (
          <li key={c.titulo} className="border-b border-borde last:border-0 lg:odd:border-r">
            <a href={`${manual.archivo}#page=${c.pagina}`} target="_blank" rel="noopener" className="flex min-h-14 items-center gap-4 px-5 py-3 hover:bg-fondo">
              <span className="w-6 shrink-0 font-semibold text-rojo tabular-nums">{i + 1}</span>
              <span className="flex-1">{c.titulo}<span className="sr-only"> (abre el PDF en otra pestaña)</span></span>
              <span className="text-sm whitespace-nowrap text-gris tabular-nums">Pág. {c.pagina}</span>
            </a>
          </li>
        ))}</ol>
      </Panel>
      <p className="mt-5 max-w-[70ch] text-sm text-gris">PDF de {manual.paginas} páginas y {manual.megas} MB, versión {manual.version}. En algunos celulares se abre desde el inicio: busca el número de página indicado.</p>
      <p className="mt-2 text-sm text-gris">¿No encuentras la respuesta? Escribe a <a href={`mailto:${SITE_EMAIL}`} className="text-rojo underline underline-offset-4">{SITE_EMAIL}</a>.</p>
    </>
  );
}
