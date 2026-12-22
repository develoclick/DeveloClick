import { Migas } from "./seo";

export function Legal({ titulo, ruta, fecha, entrada, secciones }: { titulo: string; ruta: string; fecha: string; entrada: string; secciones: { t: string; d: string[] }[] }) {
  return (
    <div className="contenedor pt-8 pb-24">
      <Migas ruta={[{ nombre: titulo, href: ruta }]} />
      <article className="prosa mt-10 max-w-[68ch]">
        <h1 className="titulo-1 text-navy">{titulo}</h1>
        <p>Última actualización: {fecha}. {entrada}</p>
        {secciones.map((s) => <section key={s.t}><h2>{s.t}</h2>{s.d.map((x) => <p key={x} className="mt-3">{x}</p>)}</section>)}
      </article>
    </div>
  );
}
