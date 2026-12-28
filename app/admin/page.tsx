import type { Metadata } from "next";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel, Vacio } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { META_MRR, PLANES } from "@/lib/catalogo";
import { cantidad, dinero, fechaHora, fechaLarga } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { revisarPago } from "@/modulos/interno/acciones";
import { METODOS_MANUALES } from "@/modulos/pagos/opciones";

export const metadata: Metadata = { title: "Resumen" };

type Resumen = {
  mrr: number; paying: number; trials: number; signups_30d: number; active_7d: number;
  ending: { id: string; name: string; ends: string; last_use: string | null; email: string }[];
  reports: { id: string; company: string; plan: string; months: number; amount: number; method: keyof typeof METODOS_MANUALES; reference: string; email: string; created_at: string }[];
};

export default async function Interno() {
  const { supabase } = await exigirInterno();
  const { data, error } = await supabase.rpc("admin_overview");
  if (error) throw new Error("No se pudo leer el resumen");
  const r = data as Resumen, mrr = Number(r.mrr);
  // Sin clientes todavía se estima con Negocio; después, con lo que pagan de verdad.
  const medio = r.paying ? mrr / r.paying : PLANES[1].usd;
  const faltan = Math.max(0, Math.ceil((META_MRR - mrr) / medio));
  const cifras = [["Pagan", r.paying], ["En prueba", r.trials], ["Altas en 30 días", r.signups_30d], ["Con uso en 7 días", r.active_7d]] as const;
  return (
    <>
      <Encabezado titulo="Resumen" descripcion="Ingreso mensual a precio de lista, sin descontar impuestos ni comisiones. Un pago anual cuenta como 10 de 12 meses." />
      <Panel>
        <div className="p-5">
          <p className="text-3xl font-semibold tabular-nums">US$ {cantidad(mrr)} <span className="text-base font-normal text-gris">de US$ {cantidad(META_MRR)} al mes</span></p>
          <div role="progressbar" aria-label="Avance hacia la meta mensual" aria-valuenow={Math.min(mrr, META_MRR)} aria-valuemin={0} aria-valuemax={META_MRR} className="mt-4 h-2 overflow-hidden rounded-full bg-borde"><div className="h-full bg-rojo" style={{ width: `${Math.min(100, (mrr / META_MRR) * 100)}%` }} /></div>
          <p className="mt-3 text-gris">{faltan ? `Faltan unos ${cantidad(faltan)} clientes de US$ ${cantidad(Math.round(medio))} al mes${r.paying ? ", tu promedio actual" : ", el precio de Negocio"}.` : "Meta alcanzada."}</p>
        </div>
        <dl className="grid border-t border-borde sm:grid-cols-4">{cifras.map(([t, v], i) => <div key={t} className={`px-5 py-4 ${i ? "border-t border-borde sm:border-t-0 sm:border-l" : ""}`}><dt className="text-sm text-gris">{t}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{cantidad(v)}</dd></div>)}</dl>
      </Panel>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <Panel titulo="Pagos por confirmar">
          {r.reports.length === 0 ? <Vacio titulo="Nada por confirmar" texto="Aquí llegan los pagos por Yape, Plin o transferencia." /> : r.reports.map((p) => (
            <article key={p.id} aria-label={`Pago de ${p.company}`} className="border-b border-borde p-5 last:border-0">
              <h3 className="font-semibold">{p.company}</h3>
              <p className="mt-1"><strong className="tabular-nums">{dinero(p.amount, "PEN")}</strong> por {METODOS_MANUALES[p.method]}, operación <strong>{p.reference}</strong></p>
              <p className="mt-1 text-sm text-gris">{p.plan}, {p.months} {p.months === 1 ? "mes" : "meses"}. {p.email}, {fechaHora(p.created_at)}</p>
              <Formulario accion={revisarPago} className="mt-4">
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="decision" value="aprobar" />
                <Enviar confirmar={`¿Ya viste ${dinero(p.amount, "PEN")} en tu cuenta? El plan se activa al confirmar.`}>Confirmar pago</Enviar>
              </Formulario>
              {/* Formulario aparte: con Enter en el motivo nunca se confirma un pago. */}
              <details className="mt-3"><summary className="cursor-pointer py-1 text-sm text-gris">No lo encuentro</summary>
                <Formulario accion={revisarPago} className="mt-3">
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="decision" value="rechazar" />
                  <CampoF id={`m-${p.id}`} name="motivo" etiqueta="Motivo, lo verá el cliente" /><Enviar variante="secundario">Rechazar</Enviar>
                </Formulario>
              </details>
            </article>
          ))}
        </Panel>
        <Panel titulo="Pruebas que terminan en 7 días">
          {r.ending.length === 0 ? <Vacio titulo="Ninguna esta semana" texto="Llama a estas empresas antes de que termine su prueba." /> : (
            <ul>{r.ending.map((e) => <li key={e.id} className="border-b border-borde px-5 py-4 last:border-0"><p className="font-medium">{e.name}</p><p className="text-sm text-gris">{e.email}. Termina el {fechaLarga(e.ends)}. {e.last_use ? `Último uso: ${fechaLarga(e.last_use)}.` : "Nunca registró nada."}</p></li>)}</ul>
          )}
        </Panel>
      </div>
    </>
  );
}
