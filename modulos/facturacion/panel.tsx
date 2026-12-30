import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { clases } from "@/lib/clases";
import { fechaCorta } from "@/lib/formato";
import { actualizarDocumento, anularDocumento, descartarDocumento, emitir } from "./acciones";
import { TIPOS } from "./comprobante";
import { ESTADOS, type AjustesFactura, type Documento } from "./datos";

const enlaces = [["pdf_url", "PDF"], ["xml_url", "XML"], ["cdr_url", "Constancia SUNAT"]] as const;

export function EstadoDocumentoEtiqueta({ d }: { d: Documento }) {
  return <span className={clases("font-medium", ESTADOS[d.status].clase)}>{ESTADOS[d.status].texto}</span>;
}
export const numeroDe = (d: Pick<Documento, "series" | "number">) => `${d.series}-${d.number}`;

/** Comprobantes electrónicos de una venta, con lo que se puede hacer en cada estado. */
export function PanelComprobantes({ venta, vigente, ajustes, documentos, externo, devuelto, espera, escribe, gestiona }: {
  venta: string; vigente: boolean; ajustes: AjustesFactura | null; documentos: Documento[]; /** Ya hay una boleta o factura hecha en otro sistema. */ externo: boolean; devuelto: "nada" | "parte" | "todo"; /** Se vendió para cobrar con link y no está pagada. */ espera: boolean; escribe: boolean; gestiona: boolean;
}) {
  if (!documentos.length && (!ajustes || externo)) return null;
  const activo = documentos.find((d) => d.type !== 3 && d.is_demo === ajustes?.is_demo && !["rejected", "voided"].includes(d.status));
  const conNota = documentos.some((d) => d.ref_id === activo?.id && !["rejected", "voided"].includes(d.status));
  const emitido = activo && (activo.status === "accepted" || activo.status === "sent");
  const botones = (
    <Formulario accion={emitir} className="p-5"><input type="hidden" name="venta" value={venta} />
      {espera && <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]"><input type="checkbox" name="entregado" value="si" required className="size-5 shrink-0 accent-navy" />Confirmo que ya entregué el producto</label>}
      {espera && <p className="text-sm text-gris">Queda registrado que lo confirmaste tú.</p>}
      <p className="text-sm text-gris">{ajustes?.is_demo ? "Tu cuenta de Nubefact está marcada como de prueba: lo que emitas no tiene valor ante SUNAT." : "Se envía a SUNAT con la fecha de hoy. No se puede editar después."}</p>
      <div className="grid grid-cols-2 gap-3"><Enviar name="tipo" value="2" enviando="Emitiendo…">Boleta</Enviar><Enviar name="tipo" value="1" variante="secundario" enviando="Emitiendo…">Factura</Enviar></div>
    </Formulario>
  );
  return (
    <Panel titulo="Comprobante electrónico">
      <ul>
        {documentos.map((d) => (
          <li key={d.id} className="space-y-3 border-b border-borde p-5 last:border-0">
            <div>
              <p className="font-semibold">{TIPOS[d.type]} {numeroDe(d)}</p>
              <p><EstadoDocumentoEtiqueta d={d} /> <span className="text-sm text-gris">{fechaCorta(d.issued_on)}</span></p>
              {d.is_demo && <p className="text-sm text-ambar">De prueba: no tiene valor ante SUNAT.</p>}
              {d.before_payment && <p className="text-sm text-gris">Emitido antes del pago{d.created_by_email && ` por ${d.created_by_email}`}: confirmó la entrega.</p>}
              {d.message && <p className="mt-1 text-sm break-words text-gris">{d.message}</p>}
            </div>
            {enlaces.some(([k]) => d[k]) && <p className="flex flex-wrap gap-x-4 text-sm">{enlaces.map(([k, t]) => d[k] && <a key={k} href={d[k]} target="_blank" rel="noreferrer" className="text-rojo underline underline-offset-4">{t}</a>)}</p>}
            {["sent", "voiding"].includes(d.status) && <p className="text-sm text-gris">Lo consultamos solos cada mañana. También puedes hacerlo ahora.</p>}
            {escribe && ["pending", "error", "sent", "voiding"].includes(d.status) && (
              <Formulario accion={actualizarDocumento}><input type="hidden" name="id" value={d.id} /><Enviar variante="secundario" enviando="Consultando…">{d.status === "pending" || d.status === "error" ? "Reintentar" : "Consultar estado"}</Enviar></Formulario>
            )}
            {gestiona && d.status === "error" && <Formulario accion={descartarDocumento}><input type="hidden" name="id" value={d.id} /><Enviar variante="secundario" enviando="Descartando…" confirmar="¿Descartar este intento? Podrás emitir de nuevo.">Descartar intento</Enviar></Formulario>}
          </li>
        ))}
      </ul>
      {devuelto === "parte" && (activo || (ajustes && !externo)) && <p className="border-b border-borde p-5 text-sm text-ambar">{activo ? `Hubo una devolución parcial. La nota de crédito por esa parte se hace en el panel de Nubefact, sobre ${numeroDe(activo)}.` : "Esta venta tiene devoluciones. Emite el comprobante en el panel de Nubefact, por lo que quedó."}</p>}
      {devuelto === "todo" && emitido && !conNota && <p className="border-b border-borde p-5 text-sm text-ambar">Se devolvió toda la venta: falta anular el comprobante con una nota de crédito.</p>}
      {ajustes && escribe && vigente && !activo && !externo && devuelto === "nada" && (
        espera ? <>
          <p className="p-5 text-sm text-gris">Se habilita al confirmar el pago.{!gestiona && " Si ya entregaste, pide al dueño o a un administrador que lo emita."}</p>
          {gestiona && <details className="border-t border-borde"><summary className="cursor-pointer px-5 py-4 font-medium">Ya entregué: emitir antes del pago</summary>{botones}</details>}
        </> : botones
      )}
      {gestiona && emitido && !conNota && (
        <details className="border-t border-borde">
          <summary className="cursor-pointer px-5 py-4 font-medium">Anular el comprobante</summary>
          <div className="space-y-6 px-5 pb-5">
            {activo.status === "sent" ? <p className="text-sm text-gris">Para comunicar la baja, SUNAT debe haber aceptado el comprobante. Usa «Consultar estado».</p> : <Formulario accion={anularDocumento}><input type="hidden" name="id" value={activo.id} />
              <p className="text-sm text-gris">Comunica la baja a SUNAT. Solo se acepta dentro del plazo; si ya pasó, usa la nota de crédito.</p>
              <CampoF id="motivo-baja" name="motivo" etiqueta="Motivo de la baja" maxLength={100} autoComplete="off" /><Enviar variante="peligro" enviando="Enviando…">Comunicar baja</Enviar>
            </Formulario>}
            {devuelto !== "parte" && <Formulario accion={emitir} className="border-t border-borde pt-5"><input type="hidden" name="venta" value={venta} /><input type="hidden" name="tipo" value="3" />
              <p className="text-sm text-gris">Anula la operación por el importe total. Para notas parciales usa el panel de Nubefact.</p>
              <CampoF id="motivo-nota" name="motivo" etiqueta="Motivo de la nota" maxLength={100} autoComplete="off" /><Enviar variante="peligro" enviando="Emitiendo…">Emitir nota de crédito</Enviar>
            </Formulario>}
          </div>
        </details>
      )}
    </Panel>
  );
}
