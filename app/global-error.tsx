"use client";

export default function ErrorGlobal({ reset }: { reset: () => void }) {
  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", color: "#0a1526" }}>
        <h1>La página no pudo cargarse.</h1>
        <p>Vuelve a intentarlo en un momento.</p>
        <button type="button" onClick={reset} style={{ padding: "0.75rem 1.25rem" }}>Reintentar</button>
      </body>
    </html>
  );
}
