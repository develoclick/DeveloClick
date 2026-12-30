"use client";

import { Download } from "lucide-react";
import { estiloBoton } from "@/componentes/ui/boton";
import { notificar } from "@/lib/avisos";

/** Descarga el código como imagen, para elegirlo desde la galería en las apps que lo permiten. */
export function GuardarQr({ d, lado, archivo, nombre }: { d: string; lado: number; archivo: string; nombre: string }) {
  const guardar = () => {
    const punto = Math.ceil(900 / lado), lienzo = document.createElement("canvas");
    lienzo.width = lienzo.height = lado * punto;
    const c = lienzo.getContext("2d")!;
    c.fillStyle = "#fff"; c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.scale(punto, punto); c.fillStyle = "#000"; c.fill(new Path2D(d));
    lienzo.toBlob((b) => {
      if (!b) return notificar("error", "No se pudo guardar el código. Haz una captura de pantalla.");
      const a = document.createElement("a"), url = URL.createObjectURL(b);
      a.href = url; a.download = archivo; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, "image/png");
  };
  return <button type="button" onClick={guardar} className={estiloBoton("secundario")}><Download aria-hidden className="size-4" />Guardar QR<span className="sr-only"> de {nombre}</span></button>;
}
