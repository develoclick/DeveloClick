"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { Boton } from "@/componentes/ui/boton";
import { notificar } from "@/lib/avisos";
import { guardarQr } from "./acciones";
import { esQr } from "./qr";

/** Lee el código de una foto o captura, aunque tenga marco o fondo. La imagen no sale del equipo: solo viaja el texto. */
async function leerQr(archivo: File) {
  const [{ default: jsQR }, img] = await Promise.all([import("jsqr"), createImageBitmap(archivo)]);
  try {
    for (const tope of [1000, 1800, 600]) {
      const e = Math.min(1, tope / Math.max(img.width, img.height));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.max(1, Math.round(img.width * e));
      lienzo.height = Math.max(1, Math.round(img.height * e));
      const c = lienzo.getContext("2d", { willReadFrequently: true })!;
      c.fillStyle = "#fff"; c.fillRect(0, 0, lienzo.width, lienzo.height); // un PNG transparente se leería en negro
      c.drawImage(img, 0, 0, lienzo.width, lienzo.height);
      const r = jsQR(c.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height);
      if (r?.data) return r.data;
    }
    return null;
  } finally { img.close(); }
}

export function SubirQr({ cuenta, nombre, tiene }: { cuenta: string; nombre: string; tiene: boolean }) {
  const campo = useRef<HTMLInputElement>(null);
  const [ocupado, empezar] = useTransition();
  const [error, setError] = useState<string>();
  const enviar = (qr: string | null) => empezar(async () => {
    const r = await guardarQr(cuenta, qr);
    if (r.ok) { setError(undefined); notificar("ok", r.mensaje!); } else setError(r.mensaje);
  });
  function elegir(ev: ChangeEvent<HTMLInputElement>) {
    const archivo = ev.target.files?.[0];
    ev.target.value = ""; // permite elegir el mismo archivo otra vez
    if (!archivo) return;
    empezar(async () => {
      let qr: string | null;
      try { qr = await leerQr(archivo); } catch { return setError("No pudimos abrir ese archivo. Prueba con un PNG o JPG."); }
      if (!qr) return setError("No encontramos un código QR en esa imagen. Usa una captura completa y nítida.");
      if (!esQr(qr)) return setError("Ese código no parece de una billetera.");
      const r = await guardarQr(cuenta, qr);
      if (r.ok) { setError(undefined); notificar("ok", r.mensaje!); } else setError(r.mensaje);
    });
  }
  return (
    <div>
      <input ref={campo} type="file" accept="image/png,image/jpeg,image/webp" onChange={elegir} aria-label={`Imagen del QR de ${nombre}`} className="sr-only" tabIndex={-1} />
      <div className="flex flex-wrap gap-2.5">
        <Boton type="button" variante="secundario" ocupado={ocupado} onClick={() => campo.current?.click()}>{tiene ? "Cambiar QR" : "Agregar QR"}</Boton>
        {tiene && <button type="button" disabled={ocupado} onClick={() => enviar(null)} className="min-h-11 cursor-pointer px-2 text-sm text-gris underline underline-offset-4 hover:text-navy">Quitar QR</button>}
      </div>
      {error && <p role="alert" className="mt-2 max-w-80 text-sm text-rojo">{error}</p>}
    </div>
  );
}
