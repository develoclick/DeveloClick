import Link from "next/link";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Copiar } from "@/componentes/ui/copiar";
import { Enviar } from "@/componentes/ui/enviar";
import { cobrarVentaConLink } from "./acciones";

const enlace = "text-rojo underline underline-offset-4";

/** El link de una venta con saldo: crearlo, enviarlo o revisar el aviso. */
export function CobroVenta({ venta, link, hoy, vence, escribe, emite, documento }: {
  venta: string; link: { id: string; url: string; state: string; parte: string | null } | null; hoy: string; vence: string; escribe: boolean;
  /** Se puede elegir un comprobante para cuando pague. */ emite: boolean; documento: 1 | 2 | null;
}) {
  const luego = documento && emite ? <p className="text-sm text-gris">Al confirmar el pago se emite la {documento === 1 ? "factura" : "boleta"}.</p> : null;
  if (link?.state === "reported") return (
    <div className="space-y-3 border-t border-borde p-5"><p>Tu cliente avisó que pagó. Comprueba que el dinero llegó.</p>{luego}<BotonEnlace href={`/dashboard/links/${link.id}`} className="w-full">Revisar y confirmar</BotonEnlace></div>
  );
  if (link) return (
    <div className="space-y-3 border-t border-borde p-5">
      <p className="font-medium">Link de pago listo{link.parte && ` por ${link.parte}`}</p>{luego}
      <Copiar texto={link.url}>Copiar link</Copiar>
      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm"><a href={link.url} target="_blank" rel="noopener noreferrer" className={enlace}>Ver lo que ve tu cliente</a><Link href={`/dashboard/links/${link.id}`} className={enlace}>Ya me pagó, confirmar</Link></p>
    </div>
  );
  if (!escribe) return null;
  return (
    <details className="border-t border-borde"><summary className="cursor-pointer px-5 py-4 font-medium">Generar link de pago</summary>
      <Formulario accion={cobrarVentaConLink} className="px-5 pb-5"><input type="hidden" name="venta" value={venta} />
        <p className="text-sm text-gris">Tu cliente ve los productos, el importe y tus cuentas, y te avisa cuando paga.</p>
        <CampoF name="vale" type="date" etiqueta="El link vale hasta" min={hoy} defaultValue={vence} />
        {emite && <SelectorF name="comprobante" etiqueta="Al confirmar el pago, emitir" defaultValue={documento ? String(documento) : ""}><option value="">Nada, lo haré después</option><option value="2">Boleta</option><option value="1">Factura</option></SelectorF>}
        <Enviar className="w-full" enviando="Creando…">Crear link</Enviar>
      </Formulario>
    </details>
  );
}
