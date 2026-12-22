"use client";

import { Boton } from "@/componentes/ui/boton";

export default function ErrorPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="contenedor py-24">
      <h1 className="titulo-2">No pudimos cargar esta página.</h1>
      <p className="entrada mt-4 max-w-[50ch]">Vuelve a intentarlo. Si sigue fallando, escríbenos a develoclick@gmail.com{error.digest && <> con el código {error.digest}</>}.</p>
      <Boton className="mt-8" onClick={reset}>Reintentar</Boton>
    </main>
  );
}
