import { ArrowRight, Check } from "lucide-react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { Anillos } from "@/componentes/sitio/anillos";
import { Captura, CierreCta, EtiquetaEstado, Planes, Preguntas } from "@/componentes/sitio/bloques";
import { IconoApp } from "@/componentes/sitio/icono-app";
import { Recorrido } from "@/componentes/sitio/recorrido";
import { metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { clases } from "@/lib/clases";
import { APPS, DIAS_PRUEBA, FACTURA_ELECTRONICA, PLANES } from "@/lib/catalogo";
import { accionPrincipal, PLATAFORMA_ACTIVA } from "@/lib/site";
import { PAGOS_ACTIVOS } from "@/modulos/pagos/mercadopago";

const TITULO = "Sistema de inventario, ventas y cobranzas para pymes | DeveloClick";

export const metadata = {
  ...metadatos({
    titulo: TITULO,
    descripcion: "Controla stock, cotizaciones, ventas y cuentas por cobrar desde el celular o la computadora. Pruébalo 14 días sin tarjeta. Desde S/ 45 al mes por empresa.",
    ruta: "/",
  }),
  title: { absolute: TITULO },
};

/** Hechos comprobables en la propia web. Sin clientes ni resultados inventados. */
const HECHOS = [
  { n: `S/ ${PLANES[0].pen}`, t: "al mes por empresa, con impuestos incluidos" },
  { n: `${DIAS_PRUEBA} días`, t: "de prueba completa, sin poner una tarjeta" },
  { n: String(APPS.length), t: "aplicaciones que comparten productos y clientes" },
  { n: "Cero", t: "permanencia: cancelas cuando quieras" },
];

const RESPALDO = [
  { t: "Cada empresa, separada", d: "La separación se aplica en la base de datos. Solo entra quien tú invitas, con el acceso que le des." },
  { t: "Todo queda registrado", d: "Cada movimiento guarda fecha y responsable. Lo que se anula conserva su motivo." },
  { t: "Tus datos salen contigo", d: "Exportas a Excel o CSV cuando quieras, sin pedir permiso." },
  ...(FACTURA_ELECTRONICA ? [{ t: "Boletas y facturas de SUNAT", d: "Las emites desde la venta con tu propia cuenta de Nubefact, que se contrata aparte." }] : []),
  ...(PAGOS_ACTIVOS ? [{ t: "Pago con Mercado Pago", d: "La suscripción se paga en su plataforma. No vemos ni guardamos tu tarjeta." }] : []),
  { t: "Decimos los límites", d: "Cada aplicación publica lo que no hace. Si no te conviene, lo sabrás antes de pagar." },
];

const PROBLEMAS = [
  { hoy: "El Excel dice 14, en el estante hay 9.", con: "Cada movimiento queda registrado con fecha y responsable.", href: "/apps/inventario", app: "Inventario" },
  { hoy: "Te enteras de que falta un producto cuando lo piden.", con: "Una lista con todo lo que llegó a su mínimo.", href: "/apps/inventario", app: "Inventario" },
  { hoy: "No sabes qué cotizaciones siguen sin respuesta.", con: "Todas en una lista, con su vencimiento.", href: "/apps/cotizaciones", app: "Cotizaciones" },
  { hoy: "Vendes al crédito a quien todavía te debe.", con: "La deuda del cliente a la vista antes de vender.", href: "/apps/cuentas-por-cobrar", app: "Cuentas por cobrar con Ventas" },
];

const PASOS = [
  { t: "Pega tu lista de Excel", d: "Copias las celdas y las pegas. El sistema marca las filas con errores antes de guardar." },
  { t: "Invita a tu equipo", d: "Cada persona con su acceso: quien solo consulta no puede cambiar nada." },
  { t: "Registra lo que entra y sale", d: "Producto, cantidad y guardar. El saldo se calcula solo." },
];

const FAQ = [
  { p: "¿Tengo que contratar todas las aplicaciones?", r: "No. Puedes contratar solo la que necesitas y sumar otras después sin volver a cargar tus datos." },
  { p: "¿Emiten facturas electrónicas de SUNAT?", r: FACTURA_ELECTRONICA ? "Sí, en soles y desde Clientes y ventas. Necesitas tu propia cuenta de Nubefact, que se contrata y paga aparte. No cubre detracciones, percepciones, exportación ni guías de remisión." : "Todavía no. Nuestras aplicaciones conviven con el sistema con el que hoy emites tus comprobantes. Estamos preparando la emisión desde Clientes y ventas y la anunciaremos cuando esté probada." },
  { p: "¿Qué significa acceso anticipado?", r: PLATAFORMA_ACTIVA ? "Que la aplicación ya funciona y puedes usarla, pero es nueva y mejora seguido con lo que nos cuentan sus primeros negocios." : "Que la aplicación funciona, pero abrimos cuentas de a poco para acompañar a cada negocio en la puesta en marcha." },
  { p: "¿Quién ve mis datos?", r: "Solo las personas que tú invitas. La separación entre empresas se aplica en la base de datos, no solo en la pantalla." },
  { p: "¿Hay contrato de permanencia?", r: "No. El pago es mensual y puedes cancelar cuando quieras; conservas el acceso hasta terminar el mes pagado." },
];

export default function Inicio() {
  const accion = accionPrincipal();
  // En el celular se muestra la pantalla del celular: solo se descarga la que toca.
  const alt = "Lista de productos en Inventario con existencias y precios. Dos productos aparecen marcados por reponer.";
  const { props: celular } = getImageProps({ src: "/producto/movil.png", width: 580, height: 1160, sizes: "280px", alt });
  const { props: escritorio } = getImageProps({ src: "/producto/productos.png", width: 2400, height: 1440, sizes: "(min-width: 64rem) 800px, 100vw", alt, loading: "eager", fetchPriority: "high" });
  return (
    <>
      <section className="oscuro relative overflow-hidden">
        <Anillos className="-right-80 -bottom-72 size-[52rem] lg:-top-24 lg:right-auto lg:bottom-auto lg:left-1/2" />
        <div className="contenedor relative grid gap-12 py-14 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-14 lg:py-24">
          <div>
            <h1 className="titulo-1">Controla tu inventario, ventas y cobranzas sin Excel.</h1>
            <p className="entrada mt-6 max-w-[46ch]">Un sistema sencillo para ferreterías, distribuidoras y tiendas. Sabes qué tienes, qué vendiste y quién te debe, desde el celular o la computadora.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <BotonEnlace href={accion.href} className="group min-h-12 px-7">{accion.texto}<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></BotonEnlace>
              <BotonEnlace href="/demo" variante="contorno" className="min-h-12 px-7">Ver demostración</BotonEnlace>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] text-gris">
              {["Sin tarjeta", "Sin instalar nada", "Sin permanencia"].map((x) => <li key={x} className="flex items-center gap-2"><Check aria-hidden className="size-4 text-white" />{x}</li>)}
            </ul>
          </div>
          <figure>
            <div className="relative mx-auto max-w-[280px] sm:max-w-none lg:-mr-[max(8rem,calc((100vw-74rem)/2+6rem))]">
              <picture>
                <source media="(max-width: 639px)" srcSet={celular.srcSet} sizes={celular.sizes} width={580} height={1160} />
                {/* eslint-disable-next-line jsx-a11y/alt-text -- el texto alternativo llega en las propiedades */}
                <img {...escritorio} className="h-auto w-full rounded-panel border border-white/20 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)]" />
              </picture>
            </div>
            <figcaption className="mt-4 text-center text-sm text-gris sm:text-left">Pantalla real de Inventario, con datos ficticios.</figcaption>
          </figure>
        </div>
      </section>

      <section aria-label="Condiciones" className="border-b border-borde">
        <dl className="contenedor grid grid-cols-2 lg:grid-cols-4">
          {HECHOS.map((h, i) => (
            <div key={h.t} className={clases("flex flex-col-reverse justify-end py-7 md:py-10", i % 2 ? "border-l border-borde pl-5 lg:pl-8" : "pr-5", i === 2 && "lg:border-l lg:border-borde lg:pl-8", i > 1 && "border-t border-borde lg:border-t-0")}>
              <dt className="mt-2 max-w-[24ch] text-[0.9375rem] text-gris">{h.t}</dt>
              <dd className="text-3xl font-semibold tracking-[-0.035em] tabular-nums md:text-4xl">{h.n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bg-fondo seccion">
        <div className="contenedor">
          <h2 className="titulo-2 max-w-[22ch]">Cuatro aplicaciones para manejar tu negocio.</h2>
          <p className="entrada mt-4 max-w-[58ch]">Contrata solo la que necesitas. Cuando sumas otra, tus productos y clientes ya están ahí.</p>
          <div className="mt-12">
            <Recorrido pasos={APPS.map((a) => ({
              id: a.slug, nombre: a.nombre, resumen: a.resumen, icono: <IconoApp icono={a.icono} />,
              panel: (
                <>
                  {a.capturas && <Captura {...(a.slug === "inventario" ? a.capturas.uso : a.capturas.principal)} sizes="(min-width: 64rem) 800px, 100vw" />}
                  <div className="mt-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                    <h3 className="text-2xl font-semibold tracking-[-0.025em]">{a.titular}</h3>
                    <EtiquetaEstado estado={a.estado} />
                  </div>
                  <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-3">
                    {a.funciones.slice(0, 3).map((f) => <li key={f.titulo} className="flex gap-2.5"><Check aria-hidden className="mt-1 size-4 shrink-0 text-verde" />{f.titulo}</li>)}
                  </ul>
                  <Link href={`/apps/${a.slug}`} className="group mt-6 inline-flex items-center gap-1.5 font-medium text-rojo underline-offset-4 hover:underline">Conocer {a.nombre} <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></Link>
                </>
              ),
            }))} />
          </div>
        </div>
      </section>

      <section className="contenedor seccion">
        <h2 className="titulo-2">Lo que cambia en tu día a día.</h2>
        <div className="mt-12 overflow-hidden rounded-panel border border-borde-fuerte">
          <div aria-hidden className="hidden grid-cols-2 text-sm font-medium md:grid"><span className="bg-fondo px-8 py-4 text-gris">Hoy</span><span className="bg-navy px-8 py-4 text-white">Con DeveloClick</span></div>
          {PROBLEMAS.map((p, i) => (
            <div key={p.hoy} className={clases("grid md:grid-cols-2", i > 0 && "border-t border-borde-fuerte md:border-borde")}>
              <p className="bg-fondo px-6 py-5 text-lg text-gris md:px-8 md:py-7"><span className="mb-1 block text-sm md:hidden">Hoy</span>{p.hoy}</p>
              <div className="px-6 py-5 md:px-8 md:py-7">
                <p className="text-lg font-medium"><span className="mb-1 block text-sm font-normal text-gris md:hidden">Con DeveloClick</span>{p.con}</p>
                <Link href={p.href} className="mt-1.5 inline-block text-[0.9375rem] text-rojo underline underline-offset-4 hover:text-rojo-oscuro">{p.app}</Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-borde bg-fondo seccion">
        <div className="contenedor grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
          <div>
            <h2 className="titulo-2">Empiezas con la lista que ya tienes.</h2>
            <ol className="mt-10">
              {PASOS.map((p, i) => (
                <li key={p.t} className="relative grid grid-cols-[2.25rem_1fr] gap-x-4 pb-8 last:pb-0">
                  {i < PASOS.length - 1 && <span aria-hidden className="absolute top-9 bottom-0 left-[1.0625rem] w-0.5 bg-borde-fuerte" />}
                  <span aria-hidden className="grid size-9 place-items-center rounded-full bg-navy text-sm font-semibold text-white tabular-nums">{i + 1}</span>
                  <div className="pt-1"><h3 className="titulo-3">{p.t}</h3><p className="mt-1.5 text-gris">{p.d}</p></div>
                </li>
              ))}
            </ol>
            <BotonEnlace href={accion.href} className="mt-10">Empezar con mi lista</BotonEnlace>
          </div>
          <div className="aparece"><Captura archivo="importar.png" ancho={2000} alto={1300} sizes="(min-width: 64rem) 640px, 100vw" alt="Vista previa de productos pegados desde Excel, con una fila marcada porque el precio no es un número." /></div>
        </div>
      </section>

      <section className="oscuro relative overflow-hidden seccion">
        <Anillos className="-bottom-72 -left-64 hidden size-[40rem] lg:block" />
        <div className="contenedor relative grid gap-12 lg:grid-cols-[1fr_1.7fr]">
          <div>
            <h2 className="titulo-2">Tu información, bajo tu control.</h2>
            <p className="entrada mt-5 max-w-[38ch]">Le confías a un sistema tus precios, tus clientes y tus deudas. Esto es lo que hacemos para cuidarlos.</p>
          </div>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {RESPALDO.map((x) => <li key={x.t} className="border-t border-white/20 py-6"><h3 className="titulo-3">{x.t}</h3><p className="mt-2 text-gris">{x.d}</p></li>)}
          </ul>
        </div>
      </section>

      <section className="contenedor seccion">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <h2 className="titulo-2 max-w-[20ch]">Un precio por empresa, no por cada usuario.</h2>
          <Link href="/precios" className="group inline-flex items-center gap-1.5 font-medium text-rojo underline-offset-4 hover:underline">Comparar los planes <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></Link>
        </div>
        <div className="mt-12"><Planes /></div>
      </section>

      <section className="border-t border-borde bg-fondo seccion">
        <div className="contenedor grid gap-10 lg:grid-cols-[1fr_1.8fr]">
          <div>
            <h2 className="titulo-2">Preguntas frecuentes</h2>
            <p className="mt-4 text-gris">¿Te queda otra duda? <Link href="/contacto" className="text-rojo underline underline-offset-4 hover:text-rojo-oscuro">Escríbenos</Link>.</p>
          </div>
          <Preguntas items={FAQ} />
        </div>
      </section>

      <CierreCta titulo="Trae tu Excel y prueba con tus productos." texto="Pega tu lista, invita a tu equipo y decide después de dos semanas de uso real." app="inventario" />
    </>
  );
}
