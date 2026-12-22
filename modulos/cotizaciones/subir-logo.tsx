"use client";

import { useState, type ChangeEvent } from "react";
import { Formulario } from "@/componentes/panel/formulario";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { guardarLogo } from "./acciones";

/** Reduce la imagen en el navegador: se puede elegir una foto grande y solo viaja un PNG pequeño. */
async function reducir(archivo: File) {
  const img = new Image();
  img.src = await new Promise<string>((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result as string);
    lector.onerror = mal;
    lector.readAsDataURL(archivo);
  });
  await img.decode();
  const e = Math.min(600 / img.naturalWidth, 240 / img.naturalHeight, 1);
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.floor(img.naturalWidth * e));
  lienzo.height = Math.max(1, Math.floor(img.naturalHeight * e));
  lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL("image/png").split(",")[1];
}

export function SubirLogo({ actual }: { actual: string | null }) {
  const [logo, setLogo] = useState(actual);
  const [error, setError] = useState<string>();
  async function elegir(ev: ChangeEvent<HTMLInputElement>) {
    const archivo = ev.target.files?.[0];
    if (!archivo) return;
    try {
      const r = await reducir(archivo);
      if (r.length > 600_000) return setError("La imagen tiene demasiado detalle. Prueba con el logo sobre fondo blanco.");
      setError(undefined);
      setLogo(r);
    } catch {
      setError("No pudimos abrir ese archivo. Prueba con un PNG o JPG.");
    }
  }
  return (
    <Formulario accion={guardarLogo} className="p-5">
      <input type="hidden" name="logo" value={logo ?? ""} />
      {error && <Aviso>{error}</Aviso>}
      <div className="grid min-h-28 place-items-center rounded-control border border-borde bg-fondo p-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- es un dato en línea, no un archivo que optimizar */}
        {logo ? <img src={`data:image/png;base64,${logo}`} alt="Logo de la empresa" className="max-h-24 max-w-full" /> : <p className="text-sm text-gris">Sin logo, el PDF muestra el nombre de tu empresa.</p>}
      </div>
      <div>
        <label htmlFor="archivo-logo" className="mb-1.5 block text-sm font-medium">Elegir imagen</label>
        <input id="archivo-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={elegir} className="block w-full text-sm text-gris file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-control file:border file:border-solid file:border-borde-fuerte file:bg-white file:px-4 file:text-navy" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Enviar>Guardar logo</Enviar>
        {logo && <button type="button" onClick={() => setLogo(null)} className="min-h-11 cursor-pointer px-2 text-sm text-gris underline underline-offset-4 hover:text-navy">Quitar logo</button>}
      </div>
    </Formulario>
  );
}
