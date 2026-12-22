import { Panel, Vacio } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";

export default function NoEncontrado() {
  return <Panel><Vacio titulo="No encontramos ese registro" texto="Puede que no exista o que pertenezca a otra empresa."><BotonEnlace href="/dashboard">Volver al inicio</BotonEnlace></Vacio></Panel>;
}
