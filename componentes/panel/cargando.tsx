import { LogoCargando } from "@/componentes/ui/cargador";

/** Lo que se ve al instante mientras llega la página: confirma que el toque funcionó. */
export default function Cargando() {
  return <div className="min-h-[60vh]"><div role="status" className="velo lg:left-60"><LogoCargando /></div></div>;
}
