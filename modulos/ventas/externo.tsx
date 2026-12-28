import Link from "next/link";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { anotarComprobante } from "./acciones";
import { etiquetaExterno } from "./metodos";

/** Comprobante hecho fuera de DeveloClick: solo se anota su número. */
export function PanelExterno({ venta, numero, pais, edita, configurar }: { venta: string; numero: string | null; pais: string; edita: boolean; configurar: boolean }) {
  return (
    <Panel titulo="Comprobante de otro sistema">
      <div className="space-y-4 p-5">
        {numero && <div><p className="font-semibold break-words">{numero}</p><p className="text-sm text-gris">Anotado por tu equipo. DeveloClick no lo emitió ni lo comprueba.</p></div>}
        {edita && (numero
          ? <details><summary className="cursor-pointer text-sm text-rojo">Corregir el número</summary><div className="pt-4"><Campos venta={venta} numero={numero} pais={pais} /></div></details>
          : <Campos venta={venta} numero={null} pais={pais} />)}
        {configurar && <p className="text-sm text-gris">¿Quieres emitirlo desde aquí? <Link href="/dashboard/ventas/facturacion" className="text-rojo underline underline-offset-4">Conectar Nubefact</Link></p>}
      </div>
    </Panel>
  );
}

function Campos({ venta, numero, pais }: { venta: string; numero: string | null; pais: string }) {
  return (
    <Formulario accion={anotarComprobante} key={numero}><input type="hidden" name="id" value={venta} />
      <CampoF name="numero" etiqueta={etiquetaExterno(pais)} maxLength={40} autoComplete="off" defaultValue={numero ?? ""} ayuda={numero ? "Déjalo vacío para borrarlo." : undefined} />
      <Enviar variante="secundario" enviando="Guardando…">Guardar número</Enviar>
    </Formulario>
  );
}
