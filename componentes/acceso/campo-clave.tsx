"use client";

import { Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";
import { CampoF } from "@/componentes/panel/formulario";

/** Contraseña con botón para verla. El texto del botón no dice «contraseña» para no confundirse con la etiqueta. */
export function CampoClave({ etiqueta, ayuda, autoComplete }: { etiqueta: string; ayuda?: string; autoComplete: "current-password" | "new-password" }) {
  const [visible, setVisible] = useState(false);
  const I = visible ? EyeOff : Eye;
  return (
    <CampoF
      name="clave" type={visible ? "text" : "password"} etiqueta={etiqueta} ayuda={ayuda} autoComplete={autoComplete} spellCheck={false} autoCapitalize="none"
      icono={<Lock aria-hidden className="size-[1.125rem]" strokeWidth={1.7} />}
      accesorio={
        <button type="button" aria-controls="clave" onClick={() => setVisible(!visible)} className="flex h-full items-center gap-1.5 rounded-control px-3 text-sm text-gris hover:text-navy">
          <I aria-hidden className="size-4" />{visible ? "Ocultar" : "Mostrar"}
        </button>
      }
    />
  );
}
