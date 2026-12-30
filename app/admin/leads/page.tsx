import type { Metadata } from "next";
import Link from "next/link";
import { AreaF, CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel, Vacio } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { fechaHora, fechaLarga } from "@/lib/formato";
import { INTERESES, RUBROS } from "@/lib/interes";
import { exigirInterno } from "@/lib/sesion";
import { paisDelTelefono } from "@/lib/telefono";
import { guardarLead } from "@/modulos/interno/acciones";

export const metadata: Metadata = { title: "Leads" };

const ESTADOS = { nuevo: "Nuevo", contactado: "Contactado", demo: "Demo", propuesta: "Propuesta", ganado: "Ganado", perdido: "Perdido" };
type Lead = { id: string; name: string; email: string; phone: string | null; company: string | null; sector: string | null; app_interest: string | null; message: string | null; source: string | null; landing: string | null; status: keyof typeof ESTADOS; next_action: string | null; next_action_on: string | null; notes: string | null; created_at: string };

/** Con prefijo abre WhatsApp. Los antiguos llegaron sin país: se avisa en vez de adivinarlo. */
function Telefono({ numero }: { numero: string }) {
  if (!numero.startsWith("+")) return <>{numero} <span className="text-gris">(no indicó el país)</span></>;
  const pais = paisDelTelefono(numero);
  return <><a href={`https://wa.me/${numero.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{numero}</a>{pais && ` (${pais})`}</>;
}

export default async function Leads({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { supabase } = await exigirInterno();
  const { estado } = await searchParams;
  const { data, error } = await supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error("No se pudieron leer los leads");
  const todos = data as Lead[];
  const lista = estado ? todos.filter((l) => l.status === estado) : todos.filter((l) => l.status !== "ganado" && l.status !== "perdido");
  return (
    <>
      <Encabezado titulo="Leads" descripcion="Abiertos por defecto. Cada uno debería tener una próxima acción con fecha." />
      <nav aria-label="Estados" className="mb-5 flex flex-wrap gap-2">
        <Link href="/admin/leads" className={`rounded-control border px-3 py-2 text-sm ${!estado ? "border-navy bg-navy text-white" : "border-borde-fuerte bg-white"}`}>Abiertos</Link>
        {Object.entries(ESTADOS).map(([k, t]) => <Link key={k} href={`/admin/leads?estado=${k}`} className={`rounded-control border px-3 py-2 text-sm ${estado === k ? "border-navy bg-navy text-white" : "border-borde-fuerte bg-white"}`}>{t} {todos.filter((l) => l.status === k).length}</Link>)}
      </nav>
      <Panel>
        {lista.length === 0 ? <Vacio titulo="Sin leads en esta vista" texto="Los formularios de la web llegan aquí." /> : lista.map((l) => (
          <details key={l.id} className="border-b border-borde last:border-0">
            <summary className="grid cursor-pointer gap-x-6 gap-y-1 px-5 py-4 hover:bg-fondo md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
              <span><strong className="font-medium">{l.name}</strong>{l.company && <span className="text-gris"> · {l.company}</span>}</span>
              <span className="text-gris">{INTERESES[l.app_interest ?? ""] ?? l.app_interest ?? "Sin especificar"}</span><span>{ESTADOS[l.status]}</span>
              <span className="text-gris">{l.next_action ? `${l.next_action}${l.next_action_on ? `, ${fechaLarga(l.next_action_on)}` : ""}` : "Sin próxima acción"}</span>
            </summary>
            <div className="grid gap-8 border-t border-borde bg-fondo p-5 lg:grid-cols-2">
              <dl className="grid grid-cols-[7rem_1fr] content-start gap-y-2 text-[0.9375rem]">
                {[["Correo", l.email], ["Teléfono", l.phone && <Telefono key="t" numero={l.phone} />], ["Rubro", RUBROS[l.sector ?? ""] ?? l.sector], ["Origen", l.source], ["Entrada", l.landing], ["Recibido", fechaHora(l.created_at)], ["Mensaje", l.message]].map(([t, v]) => v && <div key={t as string} className="contents"><dt className="text-gris">{t}</dt><dd className="break-words whitespace-pre-line">{v}</dd></div>)}
              </dl>
              <Formulario accion={guardarLead}>
                <input type="hidden" name="id" value={l.id} />
                <SelectorF id={`e-${l.id}`} name="estado" etiqueta="Estado" defaultValue={l.status}>{Object.entries(ESTADOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</SelectorF>
                <CampoF id={`a-${l.id}`} name="accion" etiqueta="Próxima acción" opcional defaultValue={l.next_action ?? ""} />
                <CampoF id={`f-${l.id}`} name="fecha" type="date" etiqueta="Fecha" opcional defaultValue={l.next_action_on ?? ""} />
                <AreaF id={`n-${l.id}`} name="notas" etiqueta="Notas" opcional defaultValue={l.notes ?? ""} />
                <Enviar>Guardar</Enviar>
              </Formulario>
            </div>
          </details>
        ))}
      </Panel>
    </>
  );
}
