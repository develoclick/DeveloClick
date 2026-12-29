import Link from "next/link";
import type { ComponentProps } from "react";
import { clases } from "@/lib/clases";
import { Girando } from "./cargador";

const base =
  "boton inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 py-2.5 text-[0.9375rem] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";
const variantes = {
  primario: "bg-rojo text-white hover:bg-rojo-oscuro",
  secundario: "border border-borde-fuerte bg-white text-navy hover:border-navy",
  claro: "bg-white text-navy hover:bg-borde",
  contorno: "border border-white/30 text-white hover:border-white",
  peligro: "border border-borde-fuerte bg-white text-rojo hover:border-rojo",
};
export type Variante = keyof typeof variantes;

export const estiloBoton = (variante: Variante = "primario", extra?: string) => clases(base, variantes[variante], extra);

export function BotonEnlace({ variante, className, ...p }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link {...p} className={estiloBoton(variante, className)} />;
}

/** `ocupado`: se desactiva y muestra el logo girando mientras responde el servidor. */
export function Boton({ variante, className, ocupado, disabled, children, ...p }: ComponentProps<"button"> & { variante?: Variante; ocupado?: boolean }) {
  return <button {...p} disabled={disabled || ocupado} className={estiloBoton(variante, className)}>{ocupado && <Girando />}{children}</button>;
}
