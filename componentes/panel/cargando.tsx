/** Lo que se ve al instante mientras llega la página: confirma que el toque funcionó. */
export default function Cargando() {
  const barra = "rounded bg-borde motion-safe:animate-pulse";
  return (
    <div role="status">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden>
        <div className={`mb-7 h-8 w-52 max-w-full ${barra}`} />
        <div className="space-y-5 rounded-panel border border-borde bg-white p-5">
          {["w-2/3", "w-1/2", "w-3/4", "w-2/5", "w-3/5"].map((w) => <div key={w} className={`h-5 ${w} ${barra}`} />)}
        </div>
      </div>
    </div>
  );
}
