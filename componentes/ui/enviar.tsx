"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { estiloBoton, type Variante } from "./boton";
import { Girando } from "./cargador";

/** Botón de envío: se desactiva mientras la acción del servidor está en curso. */
export function Enviar({
  children, enviando = "Guardando…", variante, className, confirmar, name, value,
}: {
  children: ReactNode; enviando?: string; variante?: Variante; className?: string; confirmar?: string; name?: string; value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit" name={name} value={value} disabled={pending}
      className={estiloBoton(variante, className)}
      onClick={confirmar ? (e) => { if (!window.confirm(confirmar)) e.preventDefault(); } : undefined}
    >
      {pending ? <><Girando />{enviando}</> : children}
    </button>
  );
}
