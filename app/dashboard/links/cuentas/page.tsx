import type { Metadata } from "next";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { exigirApp } from "@/lib/sesion";
import { agregarCuenta, quitarCuenta } from "@/modulos/links/acciones";
import { listarCuentas } from "@/modulos/links/datos";
import { interbancario, TIPOS } from "@/modulos/links/estados";

export const metadata: Metadata = { title: "Cuentas para recibir pagos" };

export default async function Cuentas() {
  const { supabase, empresa, puedeGestionar } = await exigirApp("links-de-pago");
  const cuentas = await listarCuentas(supabase, empresa.id);
  return (
    <>
      <Encabezado titulo="Dónde recibes" volver={{ href: "/dashboard/links", texto: "Links de pago" }} descripcion="Lo ve quien abre uno de tus links. El dinero va de tu cliente a tu cuenta, sin pasar por DeveloClick." />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_24rem]">
        <Panel titulo="Tus cuentas">
          {cuentas.length ? <ul>{cuentas.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-4 border-b border-borde px-5 py-4 last:border-0">
              <div><p className="font-medium">{c.label} <span className="text-sm font-normal text-gris">en {c.currency}</span></p><p className="tabular-nums">{c.number}</p>{c.interbank && <p className="text-sm text-gris tabular-nums">{interbancario(empresa.country)}: {c.interbank}</p>}<p className="text-sm text-gris">A nombre de {c.holder}</p></div>
              {puedeGestionar && <Formulario accion={quitarCuenta}><input type="hidden" name="id" value={c.id} /><Enviar variante="peligro" enviando="Quitando…" confirmar={`¿Quitar ${c.label}? Deja de verse en todos tus links, también en los que ya enviaste.`}>Quitar</Enviar></Formulario>}
            </li>
          ))}</ul> : <p className="p-5 text-gris">Todavía no hay ninguna. Sin una cuenta no se pueden crear links.</p>}
        </Panel>
        {puedeGestionar ? (
          <Panel titulo="Agregar una cuenta">
            <Formulario accion={agregarCuenta} className="p-5">
              <SelectorF name="tipo" etiqueta="Tipo" defaultValue="wallet">{Object.entries(TIPOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</SelectorF>
              <CampoF name="nombre" etiqueta="Cómo se llama" maxLength={40} autoComplete="off" placeholder="Yape, BCP soles…" />
              <CampoF name="titular" etiqueta="A nombre de" maxLength={120} autoComplete="off" ayuda="Tal como lo ve tu cliente al pagar. Así comprueba que es la cuenta correcta." />
              <CampoF name="numero" etiqueta="Número de celular o de cuenta" maxLength={40} inputMode="tel" autoComplete="off" ayuda="Revísalo dos veces: ahí llegará el dinero." />
              <CampoF name="interbancario" etiqueta={interbancario(empresa.country)} opcional maxLength={40} autoComplete="off" ayuda="Solo para cuentas bancarias." />
              <SelectorF name="moneda" etiqueta="Moneda" defaultValue={empresa.currency}>{[...new Set([empresa.currency, "USD"])].map((m) => <option key={m}>{m}</option>)}</SelectorF>
              <Enviar className="w-full">Agregar cuenta</Enviar>
              <p className="text-sm text-gris">No guardes aquí claves ni códigos de tu banco. Cada cambio queda en el historial de Empresa.</p>
            </Formulario>
          </Panel>
        ) : <p className="text-sm text-gris">Solo el dueño y los administradores cambian las cuentas.</p>}
      </div>
    </>
  );
}
