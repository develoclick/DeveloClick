import Link from "next/link";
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
export function PanelComprobantes({ venta, vigente, ajustes, documentos, escribe, gestiona }: {
  venta: string; vigente: boolean; ajustes: AjustesFactura | null; documentos: Documento[]; escribe: boolean; gestiona: boolean;
}) {
  if (!ajustes && !documentos.length) return gestiona && vigente ? (
    <Panel titulo="Comprobante electrónico"><p className="p-5 text-gris">Emite facturas y boletas con tu cuenta de Nubefact. <Link href="/dashboard/ventas/facturacion" className="text-rojo underline underline-offset-4">Configurar</Link></p></Panel>
  ) : null;
  const activo = documentos.find((d) => d.type !== 3 && d.is_demo === ajustes?.is_demo && !["rejected", "voided"].includes(d.status));
  const conNota = documentos.some((d) => d.ref_id === activo?.id && !["rejected", "voided"].includes(d.status));
  const emitido = activo && (activo.status === "accepted" || activo.status === "sent");
  return (
    <Panel titulo="Comprobante electrónico">
      <ul>
        {documentos.map((d) => (
          <li key={d.id} className="space-y-3 border-b border-borde p-5 last:border-0">
            <div>
              <p className="font-semibold">{TIPOS[d.type]} {numeroDe(d)}</p>
              <p><EstadoDocumentoEtiqueta d={d} /> <span className="text-sm text-gris">{fechaCorta(d.issued_on)}</span></p>
              {d.is_demo && <p className="text-sm text-ambar">De prueba: no tiene valor ante SUNAT.</p>}
              {d.message && <p className="mt-1 text-sm break-words text-gris">{d.message}</p>}
            </div>
            {enlaces.some(([k]) => d[k]) && <p className="flex flex-wrap gap-x-4 text-sm">{enlaces.map(([k, t]) => d[k] && <a key={k} href={d[k]} target="_blank" rel="noreferrer" className="text-rojo underline underline-offset-4">{t}</a>)}</p>}
            {escribe && ["pending", "error", "sent", "voiding"].includes(d.status) && (
              <Formulario accion={actualizarDocumento}><input type="hidden" name="id" value={d.id} /><Enviar variante="secundario" enviando="Consultando…">{d.status === "pending" || d.status === "error" ? "Reintentar" : "Consultar estado"}</Enviar></Formulario>
            )}
            {gestiona && d.status === "error" && <Formulario accion={descartarDocumento}><input type="hidden" name="id" value={d.id} /><Enviar variante="secundario" enviando="Descartando…" confirmar="¿Descartar este intento? Podrás emitir de nuevo.">Descartar intento</Enviar></Formulario>}
          </li>
        ))}
      </ul>
      {ajustes && escribe && vigente && !activo && (
        <Formulario accion={emitir} className="p-5"><input type="hidden" name="venta" value={venta} />
          <p className="text-sm text-gris">{ajustes.is_demo ? "Tu cuenta de Nubefact está marcada como de prueba: lo que emitas no tiene valor ante SUNAT." : "Se envía a SUNAT con la fecha de hoy. No se puede editar después."}</p>
          <div className="grid grid-cols-2 gap-3"><Enviar name="tipo" value="2" enviando="Emitiendo…">Boleta</Enviar><Enviar name="tipo" value="1" variante="secundario" enviando="Emitiendo…">Factura</Enviar></div>
        </Formulario>
      )}
      {gestiona && emitido && !conNota && (
        <details className="border-t border-borde">
          <summary className="cursor-pointer px-5 py-4 font-medium">Anular el comprobante</summary>
          <div className="space-y-6 px-5 pb-5">
            {activo.status === "sent" ? <p className="text-sm text-gris">Para comunicar la baja, SUNAT debe haber aceptado el comprobante. Usa «Consultar estado».</p> : <Formulario accion={anularDocumento}><input type="hidden" name="id" value={activo.id} />
              <p className="text-sm text-gris">Comunica la baja a SUNAT. Solo se acepta dentro del plazo; si ya pasó, usa la nota de crédito.</p>
              <CampoF id="motivo-baja" name="motivo" etiqueta="Motivo de la baja" maxLength={100} autoComplete="off" /><Enviar variante="peligro" enviando="Enviando…">Comunicar baja</Enviar>
            </Formulario>}
            <Formulario accion={emitir} className="border-t border-borde pt-5"><input type="hidden" name="venta" value={venta} /><input type="hidden" name="tipo" value="3" />
              <p className="text-sm text-gris">Anula la operación por el importe total. Para notas parciales usa el panel de Nubefact.</p>
              <CampoF id="motivo-nota" name="motivo" etiqueta="Motivo de la nota" maxLength={100} autoComplete="off" /><Enviar variante="peligro" enviando="Emitiendo…">Emitir nota de crédito</Enviar>
            </Formulario>
          </div>
        </details>
      )}
    </Panel>
  );
}
