import { CircleCheck, Clock, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Panel } from "@/componentes/panel/panel";
import { Aviso } from "@/componentes/ui/campo";
import { Copiar } from "@/componentes/ui/copiar";
import { Enviar } from "@/componentes/ui/enviar";
import { dinero, fechaLarga } from "@/lib/formato";
import { dentroDelLimite } from "@/lib/limite";
import { SITE_EMAIL } from "@/lib/site";
import { enlaceWhatsapp, numeroWhatsapp } from "@/lib/whatsapp";
import { leerLinkPublico, type LinkPublico } from "@/modulos/links/datos";
import { interbancario } from "@/modulos/links/estados";
import { avisarPago } from "@/modulos/links/publico";

type Props = { params: Promise<{ token: string }> };

// Un título igual para todos: la vista previa en un chat no revela quién cobra ni cuánto.
export const metadata: Metadata = { title: "Link de pago", description: "Abre el link para ver los datos del pago.", robots: { index: false, follow: false }, referrer: "no-referrer" };

function Cerrado({ l }: { l: LinkPublico }) {
  if (l.state === "paid" || l.state === "reported") {
    const pagado = l.state === "paid", I = pagado ? CircleCheck : Clock;
    return (
      <div className="flex gap-4 p-6"><I aria-hidden className={`size-7 shrink-0 ${pagado ? "text-verde" : "text-ambar"}`} />
        <div role="status"><p className="text-lg font-semibold">{pagado ? "Pago confirmado" : "Aviso enviado"}</p>
          <p className="mt-1 text-gris">{pagado ? `${l.company} confirmó que recibió el dinero el ${fechaLarga(l.paid_on!)}.` : `${l.company} está comprobando que el dinero llegó. Guarda tu constancia y vuelve a esta página para ver la respuesta.`}</p></div>
      </div>
    );
  }
  return <div className="p-6"><p className="text-lg font-semibold">Este link ya no está vigente</p><p className="mt-1 text-gris">{l.state === "expired" ? `Venció el ${fechaLarga(l.expires_on)}.` : "El cobro cambió o se anuló."} No pagues con datos anteriores: pídele uno nuevo a {l.company}.</p></div>;
}

export default async function Pagar({ params }: Props) {
  const { token } = await params;
  if (!(await dentroDelLimite("ver-link", 60, 5))) return <main className="mx-auto max-w-lg px-4 py-16"><Aviso>Demasiados intentos. Espera unos minutos y vuelve a abrir el link.</Aviso></main>;
  const l = await leerLinkPublico(token);
  if (!l) notFound();
  const importe = dinero(l.amount, l.currency), abierto = l.state === "pending";
  const contacto = numeroWhatsapp(l.phone, l.country);
  return (
    <div className="min-h-dvh bg-fondo">
      <main className="mx-auto max-w-lg space-y-5 px-4 py-8 sm:py-12">
        <header>
          <p className="text-gris">{abierto ? "Pago a" : "Link de"}</p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] break-words">{l.company}</h1>
        </header>
        <Panel>
          <dl className="space-y-4 p-6">
            <div><dt className="text-sm text-gris">Importe</dt><dd className="text-4xl font-semibold tracking-[-0.03em] tabular-nums">{importe}</dd></div>
            <div><dt className="text-sm text-gris">Concepto</dt><dd className="break-words">{l.concept}</dd></div>
            {abierto && <div><dt className="text-sm text-gris">Vale hasta</dt><dd>{fechaLarga(l.expires_on)}</dd></div>}
          </dl>
          {!abierto && <div className="border-t border-borde"><Cerrado l={l} /></div>}
        </Panel>
        {l.rejected && <Aviso>{l.company} no pudo confirmar tu aviso anterior: {l.rejected}</Aviso>}
        {abierto && (l.accounts.length === 0 ? <Aviso tipo="info">{l.company} está cambiando sus cuentas. Consúltale antes de pagar.</Aviso> : (
          <>
            <Panel titulo="1. Paga a una de estas cuentas">
              <ul>{l.accounts.map((a) => (
                <li key={a.id} className="border-b border-borde px-5 py-4 last:border-0">
                  <div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="font-semibold">{a.label}</p><p className="text-lg break-all tabular-nums">{a.number}</p></div><Copiar texto={a.number.replace(/ /g, "")} nombre={`el número de ${a.label}`}>Copiar</Copiar></div>
                  {a.interbank && <div className="mt-3 flex items-start justify-between gap-4"><p className="min-w-0 text-sm text-gris">{interbancario(l.country)}<span className="block text-base break-all text-navy tabular-nums">{a.interbank}</span></p><Copiar texto={a.interbank.replace(/ /g, "")} nombre={`el ${interbancario(l.country)} de ${a.label}`}>Copiar</Copiar></div>}
                  <p className="mt-2 text-sm">A nombre de <strong className="font-semibold">{a.holder}</strong></p>
                </li>
              ))}</ul>
              <p className="flex gap-2.5 border-t border-borde px-5 py-4 text-sm"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-verde" />Antes de enviar, comprueba que el nombre que muestra tu banco o billetera sea ese.</p>
            </Panel>
            <Panel titulo={`2. Avísale a ${l.company}`}>
              <Formulario accion={avisarPago} className="p-5">
                <input type="hidden" name="token" value={token} />
                <SelectorF name="cuenta" etiqueta="A dónde pagaste" defaultValue={l.accounts.length === 1 ? l.accounts[0].id : ""}>{l.accounts.length > 1 && <option value="" disabled>Elige una cuenta</option>}{l.accounts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</SelectorF>
                <CampoF name="operacion" etiqueta="Número de operación" maxLength={40} autoComplete="off" ayuda="Está en la constancia de tu banco o billetera." />
                <CampoF name="nombre" etiqueta="Tu nombre" maxLength={120} autoComplete="name" />
                <Enviar className="w-full" enviando="Enviando…">Ya pagué, avisar</Enviar>
                <p className="text-sm text-gris">Avisar no cobra nada. {l.company} comprobará que el dinero llegó.</p>
              </Formulario>
            </Panel>
          </>
        ))}
        {contacto && <p className="text-center"><a href={enlaceWhatsapp(l.phone, l.country, `Hola, tengo una consulta sobre el pago de ${importe} por ${l.concept}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-rojo underline underline-offset-4">Preguntar por WhatsApp</a></p>}
        <footer className="space-y-2 border-t border-borde pt-5 text-sm text-gris">
          <p>El dinero va directo a {l.company}. DeveloClick solo muestra esta página: no recibe tu pago ni te pedirá claves, tarjetas o códigos.</p>
          <p>¿No reconoces este cobro? No pagues y escríbenos a <a href={`mailto:${SITE_EMAIL}`} className="underline underline-offset-4">{SITE_EMAIL}</a>. <Link href="/privacidad" className="underline underline-offset-4">Privacidad</Link></p>
        </footer>
      </main>
    </div>
  );
}
