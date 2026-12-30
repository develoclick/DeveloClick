import { ArrowRight, Boxes, CalendarClock, Check, FileText, ShoppingCart, X } from "lucide-react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { Anillos } from "@/componentes/sitio/anillos";
import { Captura, CierreCta, EtiquetaEstado, Planes, Preguntas } from "@/componentes/sitio/bloques";
import { CalculadoraTiempo } from "@/componentes/sitio/calculadora-tiempo";
import { Carrusel } from "@/componentes/sitio/carrusel";
import { IconoApp } from "@/componentes/sitio/icono-app";
import { Recorrido } from "@/componentes/sitio/recorrido";
import { metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Red } from "@/componentes/ui/red";
import { clases } from "@/lib/clases";
import { APPS, DIAS_PRUEBA, FACTURA_ELECTRONICA, PLANES, SECTORES } from "@/lib/catalogo";
import { accionPrincipal, PLATAFORMA_ACTIVA } from "@/lib/site";
import { PAGOS_ACTIVOS } from "@/modulos/pagos/mercadopago";

const TITULO = "Sistema de ventas e inventario para pequeñas empresas del Perú";

export const metadata = {
  ...metadatos({
    titulo: TITULO,
    descripcion: "Para ferreterías, distribuidoras y tiendas del Perú: stock, cotizaciones, ventas y cobranzas en un solo sistema. 14 días gratis, sin tarjeta. Desde S/ 45 al mes.",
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
  ...(FACTURA_ELECTRONICA ? [{ t: "Boletas y facturas de SUNAT", d: "Las emites desde la venta con tu propia cuenta de Nubefact, que se contrata aparte. Cada mañana preguntamos a SUNAT por las que faltan." }, { t: "Tu contador recibe el mes ordenado", d: "Un Excel con comprobantes, notas de crédito y compras, y lo que falta resolver antes de declarar." }] : []),
  ...(PAGOS_ACTIVOS ? [{ t: "Pago con Mercado Pago", d: "La suscripción se paga en su plataforma. No vemos ni guardamos tu tarjeta." }] : []),
  { t: "Decimos los límites", d: "Cada aplicación publica lo que no hace. Si no te conviene, lo sabrás antes de pagar." },
];

/** `ficha`: lo que se vería en la aplicación en ese caso, con cifras de ejemplo. La primera fila va destacada. */
type Ficha = [string, string][];
type Caso = { titulo: string; hoy: string; con: string; href: string; enlace: string; ficha: Ficha };
const deSector = (slug: string, n: number, ficha: Ficha): Caso => {
  const x = SECTORES.find((y) => y.slug === slug)!;
  return { ...x.situaciones[n], href: `/soluciones/${slug}`, enlace: x.nombre, ficha };
};
const CASOS: Caso[] = [
  { titulo: "El stock no cuadra", hoy: "El Excel dice 14, en el estante hay 9.", con: "Cada movimiento queda registrado con fecha y responsable.", href: "/apps/inventario", enlace: "Inventario", ficha: [["Conteo de cierre", "−5"], ["Saldo", "9 unidades"]] },
  { titulo: "Cotizaciones olvidadas", hoy: "No sabes qué cotizaciones siguen sin respuesta.", con: "Todas en una lista, con su vencimiento y la próxima acción.", href: "/apps/cotizaciones", enlace: "Cotizaciones", ficha: [["COT-000012", "Vence en 2 días"], ["Próxima acción", "Llamar hoy"]] },
  deSector("ferreterias", 1, [["Cable THW 14 AWG", "37.5 metros"], ["Mínimo", "100 metros"]]),
  { titulo: "Créditos a ciegas", hoy: "Vendes al crédito a quien todavía te debe.", con: "La deuda del cliente a la vista antes de vender.", href: "/apps/cuentas-por-cobrar", enlace: "Cuentas por cobrar con Ventas", ficha: [["Deuda vencida", "S/ 477.00"], ["Atraso", "12 días"]] },
  deSector("distribuidoras", 0, [["Alicate universal 8\"", "18 unidades"], ["Tu acceso", "Solo lectura"]]),
  deSector("ferreterias", 2, [["Cemento 42.5 kg", "9 de 30"], ["Codo PVC 1/2\"", "22 de 50"]]),
  deSector("distribuidoras", 1, [["Costo nuevo", "S/ 27.40"], ["Margen que queda", "16 %"]]),
  { titulo: "El cierre del día", hoy: "Para saber cuánto vendiste, juntas cuadernos y mensajes.", con: "Lo vendido por día, producto y vendedor, ya sumado.", href: "/apps/ventas", enlace: "Clientes y ventas", ficha: [["Vendido hoy", "S/ 1,146.80"], ["Ventas", "4"]] },
];

const FLUJO = [
  { I: FileText, t: "Cotización aceptada", d: "Pasa a venta sin volver a escribirla" },
  { I: ShoppingCart, t: "Venta registrada", d: "Con uno o varios métodos de pago" },
  { I: Boxes, t: "Stock descontado", d: "En el mismo paso" },
  { I: CalendarClock, t: "Saldo por cobrar", d: "Con su fecha de vencimiento" },
];

const ROLES = [
  ["Propietario", "todo, incluido el plan"], ["Administrador", "anula, configura e invita"], ["Empleado", "registra y vende"], ["Solo lectura", "consulta y exporta"],
];

const TRANQUILIDAD = [
  { t: "Al terminar la prueba no se cobra nada", d: "Nunca pedimos tu tarjeta para empezar. Si no contratas, el acceso se pausa." },
  { t: "Tus datos no se borran por eso", d: "Si vuelves, los encuentras como estaban. Si te vas, puedes pedirnos una copia." },
  { t: "Cancelas cuando quieras", d: "Sin permanencia. Conservas el acceso hasta terminar el mes pagado." },
];

const A_MEDIDA = [
  { t: "Sistemas web para tu forma de trabajar", d: "Órdenes, aprobaciones o cálculos que hoy viven en una hoja de Excel." },
  { t: "Conexión entre los sistemas que ya usas", d: "Para no escribir los mismos datos dos veces." },
  { t: "Accesos para clientes y vendedores", d: "Consultan pedidos, saldos o precios sin preguntarte." },
];

const PASOS = [
  { t: "Pega tu lista de Excel", d: "Copias las celdas y las pegas. El sistema marca las filas con errores antes de guardar." },
  { t: "Invita a tu equipo", d: "Cada persona con su acceso: quien solo consulta no puede cambiar nada." },
  { t: "Registra lo que entra y sale", d: "Producto, cantidad y guardar. El saldo se calcula solo." },
];

const FAQ = [
  { p: "¿Para qué empresas está pensado?", r: "Para pequeñas empresas del Perú que venden productos, cotizan o dan crédito. Los planes se pagan en soles. Si manejas stock en varios almacenes o locales, todavía no es para ti: lleva un solo stock por empresa." },
  { p: "¿Necesito instalar algo o comprar un equipo?", r: "No. Funciona en el navegador del celular, la tablet o la computadora que ya tienes. Sí necesitas internet." },
  { p: "¿Cuánto demoro en empezar?", r: "Depende de tu lista. Si la tienes en Excel, la pegas y ves los errores marcados antes de guardar. También puedes empezar solo con una familia de productos." },
  { p: "¿Tengo que usar todas las aplicaciones?", r: "No. Vienen todas en tu plan, pero puedes empezar con una y usar las demás cuando las necesites, con los mismos datos." },
  { p: "¿Emiten facturas electrónicas de SUNAT?", r: FACTURA_ELECTRONICA ? "Sí, en soles y desde Clientes y ventas. Necesitas tu propia cuenta de Nubefact, que se contrata y paga aparte. No cubre detracciones, percepciones, exportación ni guías de remisión." : "Todavía no. Nuestras aplicaciones conviven con el sistema con el que hoy emites tus comprobantes. Estamos preparando la emisión desde Clientes y ventas y la anunciaremos cuando esté probada." },
  { p: "¿Qué significa acceso anticipado?", r: PLATAFORMA_ACTIVA ? "Que la aplicación ya funciona y puedes usarla, pero es nueva y mejora seguido con lo que nos cuentan sus primeros negocios." : "Que la aplicación funciona, pero abrimos cuentas de a poco para acompañar a cada negocio en la puesta en marcha." },
  { p: "¿Quién ve mis datos?", r: "Solo las personas que tú invitas. La separación entre empresas se aplica en la base de datos, no solo en la pantalla." },
  { p: "¿Hay contrato de permanencia?", r: "No. Pagas mes a mes y cancelas cuando quieras; conservas el acceso hasta terminar lo pagado. Si prefieres, pagas el año: 10 meses por 12." },
];

export default function Inicio() {
  const accion = accionPrincipal();
  // En el celular se muestra la pantalla del celular: solo se descarga la que toca.
  const alt = "Lista de productos en Inventario con existencias y precios. Dos productos aparecen marcados por reponer.";
  const { props: celular } = getImageProps({ src: "/producto/movil.png", width: 580, height: 1160, sizes: "280px", alt });
  const { props: escritorio } = getImageProps({ src: "/producto/productos.png", width: 2400, height: 1440, sizes: "(min-width: 64rem) 800px, 100vw", alt, loading: "eager", fetchPriority: "high" });
  return (
    <>
      <section className="oscuro relative overflow-clip">
        <Anillos className="-right-80 -bottom-72 size-[52rem] lg:-top-24 lg:right-auto lg:bottom-auto lg:left-1/2" />
        <div className="contenedor relative grid gap-12 py-14 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-14 lg:py-24">
          <div>
            <h1 className="titulo-1">Controla tu inventario, ventas y cobranzas sin Excel.</h1>
            <p className="entrada mt-6 max-w-[46ch]">Un solo sistema para pequeñas empresas del Perú: ferreterías, distribuidoras y tiendas. Sabes qué tienes, qué vendiste y quién te debe, desde el celular o la computadora.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <BotonEnlace href={accion.href} className="group min-h-12 px-7">{accion.texto}<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></BotonEnlace>
              <BotonEnlace href="/demo" variante="contorno" className="min-h-12 px-7">Ver demostración</BotonEnlace>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] text-gris">
              {["Sin tarjeta", "Sin instalar nada", "Sin permanencia"].map((x) => <li key={x} className="flex items-center gap-2"><Check aria-hidden className="size-4 text-white" />{x}</li>)}
            </ul>
          </div>
          <figure className="parallax-inicio">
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
          <h2 className="titulo-2 max-w-[22ch]">Cinco aplicaciones para manejar tu negocio.</h2>
          <p className="entrada mt-4 max-w-[58ch]">Vienen todas en tu plan y comparten tus datos. Empieza por la que más te urge.</p>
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

      <section className="oscuro relative overflow-clip seccion">
        <div aria-hidden className="resplandor absolute inset-0" />
        <Red className="-top-10 -right-10 max-sm:hidden" />
        <div className="contenedor relative">
          <Carrusel
            etiqueta="Situaciones que resuelve DeveloClick"
            titulo={<div><h2 className="titulo-2 max-w-[20ch]">¿Cuál de estas te pasó esta semana?</h2><p className="entrada mt-4 max-w-[46ch]">Ocho situaciones comunes y lo que verías en la aplicación. Las cifras son de ejemplo.</p></div>}
          >
            {CASOS.map((c) => (
              <article key={c.titulo} className="group flex w-full flex-col rounded-panel border border-white/15 bg-navy-soft p-6 transition-[border-color,transform] duration-200 ease-out hover:-translate-y-1 hover:border-white/40">
                <h3 className="text-xl font-semibold tracking-[-0.02em]">{c.titulo}</h3>
                <p className="mt-3 mb-6 flex gap-2.5 text-gris"><X aria-hidden className="mt-1 size-4 shrink-0 text-white/60" /><span><span className="sr-only">Hoy: </span>{c.hoy}</span></p>
                <dl className="claro mt-auto rounded-control bg-white px-4 shadow-[0_18px_36px_-18px_rgb(0_0_0/0.8)]">
                  {c.ficha.map(([k, v], i) => (
                    <div key={k} className={clases("flex items-baseline justify-between gap-4 py-3", i > 0 && "border-t border-borde text-[0.9375rem]")}>
                      <dt className="text-sm whitespace-nowrap text-gris">{k}</dt><dd className={clases("text-right font-semibold tabular-nums", i === 0 && "sm:text-lg")}>{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 flex min-h-[4.5rem] gap-2.5 font-medium"><Check aria-hidden className="mt-1 size-4 shrink-0" /><span><span className="sr-only">Con DeveloClick: </span>{c.con}</span></p>
                <Link href={c.href} className="mt-4 inline-flex items-center gap-1.5 self-start text-[0.9375rem] underline underline-offset-4">{c.enlace}<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></Link>
              </article>
            ))}
          </Carrusel>
        </div>
      </section>

      <section className="border-t border-borde bg-fondo seccion">
        <div className="contenedor">
          <h2 className="titulo-2 max-w-[22ch]">Lo escribes una vez y se actualiza todo.</h2>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            <div className="rounded-panel border border-borde-fuerte bg-white p-6 sm:p-8 lg:col-span-2">
              <h3 className="text-2xl font-semibold tracking-[-0.025em]">De la cotización a la cobranza</h3>
              <p className="mt-2 max-w-[52ch] text-gris">Con todas las aplicaciones, cada paso deja listo el siguiente.</p>
              <ol className="mt-8 grid gap-6 sm:grid-cols-4 sm:gap-4">
                {FLUJO.map(({ I, t, d }, i) => (
                  <li key={t} className="relative flex gap-4 sm:block">
                    {i < FLUJO.length - 1 && <span aria-hidden className="traza absolute top-6 left-12 hidden h-0.5 w-[calc(100%-2rem)] bg-rojo sm:block" />}
                    <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-navy text-white"><I aria-hidden className="size-5" strokeWidth={1.7} /></span>
                    <div className="sm:mt-4"><p className="font-semibold">{t}</p><p className="mt-1 text-[0.9375rem] text-gris">{d}</p></div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="relative h-[30rem] overflow-clip rounded-panel bg-navy p-6 text-white sm:p-8 lg:row-span-2 lg:h-auto">
              <h3 className="text-2xl font-semibold tracking-[-0.025em]">En el mostrador, el almacén o la calle</h3>
              <p className="mt-2 text-white/75">Todos miran el mismo stock desde su celular.</p>
              <div className="parallax absolute inset-x-0 top-40 mx-auto w-[15.5rem] sm:top-36 lg:top-44 [--desde:4rem] [--hasta:-2rem]">
                <Image src="/producto/movil.png" alt="Lista de productos de Inventario en un celular." width={580} height={1160} sizes="248px" className="h-auto w-full rounded-[1.5rem] border-4 border-navy-soft" />
              </div>
            </div>
            <div className="rounded-panel border border-borde-fuerte bg-white p-6 sm:p-8">
              <h3 className="text-xl font-semibold tracking-[-0.02em]">Cada persona con su acceso</h3>
              <dl className="mt-5">{ROLES.map(([rol, que]) => <div key={rol} className="flex justify-between gap-4 border-t border-borde py-2.5 text-[0.9375rem]"><dt className="font-medium">{rol}</dt><dd className="text-right text-gris">{que}</dd></div>)}</dl>
            </div>
            <div className="flex flex-col overflow-hidden rounded-panel border border-borde-fuerte bg-white">
              <div className="p-6 sm:p-8 sm:pb-6"><h3 className="text-xl font-semibold tracking-[-0.02em]">Reportes ya sumados</h3><p className="mt-2 text-gris">Ventas, ganancia bruta y lo que más sale.</p></div>
              <div className="relative ml-6 min-h-48 flex-1 overflow-hidden rounded-tl-panel border-t border-l border-borde-fuerte sm:ml-8">
                <Image src="/producto/reportes.png" alt="Reporte de ventas del mes con totales y ganancia bruta." width={2000} height={1300} sizes="640px" className="absolute top-0 -left-[6.85rem] h-auto w-[36rem] max-w-none" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="contenedor seccion">
        <div className="grid gap-x-12 gap-y-4 lg:grid-cols-2 lg:items-end">
          <h2 className="titulo-2 max-w-[18ch]">¿Cuánto te cuesta llevarlo a mano?</h2>
          <p className="entrada max-w-[48ch]">Cambia el ejemplo por tus números. No guardamos lo que escribes.</p>
        </div>
        <div className="mt-10"><CalculadoraTiempo plan={PLANES[0].pen} /></div>
        <BotonEnlace href={accion.href} className="group mt-8 min-h-12 px-7">Comprobarlo gratis<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></BotonEnlace>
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

      <section className="oscuro relative overflow-clip seccion">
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
        <ul className="mt-16 grid gap-8 md:grid-cols-3">
          {TRANQUILIDAD.map((x) => <li key={x.t} className="border-t-2 border-navy pt-5"><h3 className="titulo-3">{x.t}</h3><p className="mt-2 text-gris">{x.d}</p></li>)}
        </ul>
      </section>

      <section className="oscuro seccion" aria-labelledby="t-medida">
        <div className="contenedor grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
          <div>
            <h2 id="t-medida" className="titulo-2">¿Tu problema no cabe en una aplicación? Lo construimos.</h2>
            <p className="entrada mt-5 max-w-[44ch]">Desarrollamos software a medida para empresas del Perú, con alcance y precio cerrados antes de empezar.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <BotonEnlace href="/software-a-medida" className="min-h-12 px-7">Ver software a medida</BotonEnlace>
              <BotonEnlace href="/contacto?app=implementacion" variante="contorno" className="min-h-12 px-7">Contar mi caso</BotonEnlace>
            </div>
          </div>
          <ul>{A_MEDIDA.map((x) => <li key={x.t} className="border-t border-white/20 py-5"><h3 className="titulo-3">{x.t}</h3><p className="mt-1.5 text-gris">{x.d}</p></li>)}</ul>
        </div>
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
