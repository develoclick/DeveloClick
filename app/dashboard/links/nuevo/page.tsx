import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Encabezado } from "@/componentes/panel/piezas";
import { Aviso } from "@/componentes/ui/campo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { fechaEn } from "@/lib/cotizacion";
import { dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { leerDeuda } from "@/modulos/cobranzas/datos";
import { listarCuentas } from "@/modulos/links/datos";
import { FormularioLink } from "@/modulos/links/formulario";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Nuevo link de pago" };

export default async function Nuevo({ searchParams }: { searchParams: Promise<{ deuda?: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, puedeGestionar } = await exigirApp("links-de-pago");
  if (!puedeEscribir) redirect("/dashboard/links");
  const id = (await searchParams).deuda;
  const [cuentas, x] = await Promise.all([listarCuentas(supabase, empresa.id), id && apps.includes("cuentas-por-cobrar") ? leerDeuda(supabase, empresa.id, id) : null]);
  const d = x?.deuda.pending ? x.deuda : null;
  if (id && !d) redirect("/dashboard/cobranzas");
  const monedas = [empresa.currency, "USD"].filter((m, i, t) => t.indexOf(m) === i && cuentas.some((c) => c.currency === m));
  const sinCuenta = d ? !monedas.includes(d.currency) : !monedas.length;
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Nuevo link de pago" volver={d ? { href: `/dashboard/cobranzas/${d.id}`, texto: `Deuda de ${d.customer_name}` } : { href: "/dashboard/links", texto: "Links de pago" }} />
      {sinCuenta ? (
        <div className="space-y-5">
          <Aviso tipo="info">{d ? `Para cobrar esta deuda falta una cuenta que reciba ${d.currency}.` : "Falta decir en qué cuenta recibes."}{!puedeGestionar && " Pídele al dueño o a un administrador que la agregue."}</Aviso>
          {puedeGestionar && <BotonEnlace href="/dashboard/links/cuentas">Agregar una cuenta</BotonEnlace>}
        </div>
      ) : (
        <FormularioLink clave={randomUUID()} monedas={monedas} fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"} hoy={fechaEn(empresa.country)} vence={fechaEn(empresa.country, 7)}
          deuda={d && { id: d.id, cliente: d.customer_name, concepto: d.concept, moneda: d.currency, saldo: String(d.balance), saldoTexto: dinero(d.balance, d.currency) }} />
      )}
    </div>
  );
}
