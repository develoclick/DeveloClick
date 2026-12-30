/**
 * Genera los PDF del manual: `node docs/manual/generar.mjs`.
 * Dos pasadas: la primera averigua en qué página cae cada título y la segunda escribe el índice.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString } from "pdf-lib";
import { FECHA, MANUAL, VERSION } from "./contenido.mjs";

const aqui = dirname(fileURLToPath(import.meta.url)), raiz = join(aqui, "../..");
const b64 = (f) => readFileSync(f).toString("base64");
const logo = `data:image/png;base64,${b64(join(raiz, "public/imagenes/develoclick_logo_PNG.png"))}`;
const logoClaro = `data:image/png;base64,${b64(join(raiz, "public/imagenes/develoclick_logo_light.png"))}`;
const fuente = `data:font/woff2;base64,${b64(join(aqui, "fuente/geist-latin.woff2"))}`;
const VERSIONES = [["1.0", "28 de diciembre de 2026", "Primera edición"], ["1.2", "29 de diciembre de 2026", "El manual se abre desde el panel"], [VERSION, FECHA, "Cómo eliminar tu cuenta o salir de una empresa"]];
/** El anexo interno no se sube al repositorio: sin él se genera solo el manual. */
const anexo = join(aqui, "anexo-interno.mjs"), INTERNO = existsSync(anexo) ? (await import(pathToFileURL(anexo).href)).INTERNO : null;
const sinHtml = (t) => t.replace(/<[^>]+>/g, "");

const ESTILO = `
@font-face { font-family: Geist; src: url(${fuente}); font-weight: 100 900; }
:root { --navy: #0a1526; --rojo: #bd1f23; --gris: #55606e; --linea: #dfe3e8; --fondo: #f5f7f9; }
@page { size: A4; margin: 25mm 20mm 22mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 400 10pt/1.55 Geist, sans-serif; color: var(--navy); font-variant-numeric: tabular-nums; }
p { margin: 0 0 3mm; orphans: 3; widows: 3; } a { color: inherit; text-decoration: none; }
ul, ol { margin: 0 0 4mm; padding-left: 5mm; } li { margin-bottom: 1.2mm; } li::marker { color: var(--rojo); }
.portada { page: portada; position: relative; width: 210mm; height: 297mm; overflow: hidden; background: var(--navy); color: #fff; padding: 30mm 24mm; }
.portada .aros { position: absolute; right: -58mm; bottom: -58mm; width: 164mm; transform: rotate(165deg); } .portada > :not(.aros) { position: relative; }
.portada .logo { width: 98mm; display: block; margin-left: -3mm; }
.portada h1 { font-size: 43pt; line-height: 1.04; letter-spacing: -.035em; font-weight: 650; margin: 52mm 0 7mm; max-width: 130mm; }
.portada .bajada { font-size: 14pt; line-height: 1.45; max-width: 108mm; color: #d5dbe4; }
.portada .aviso { display: inline-block; border-left: 1.2mm solid var(--rojo); padding-left: 4mm; font-weight: 600; font-size: 11pt; margin-bottom: 0; }
.portada .pie { position: absolute; left: 24mm; bottom: 26mm; font-size: 10pt; line-height: 1.6; color: #d5dbe4; } .portada .pie b { color: #fff; font-size: 11.5pt; }
.previa { page: previa; break-before: page; } .previa > h1 { font-size: 24pt; letter-spacing: -.025em; margin: 0 0 5mm; font-weight: 650; } .previa:not(.indice) h2 { margin: 6mm 0 2mm; } .previa:not(.indice) .tabla { margin-bottom: 3mm; } .previa .tabla tbody th, .previa .tabla td { padding-block: 1.45mm; }
.previa .logo { width: 56mm; margin-bottom: 7mm; display: block; }
.indice { columns: 1; } .indice div { display: flex; align-items: baseline; gap: 2mm; }
.indice .n1 { font-weight: 650; font-size: 10.5pt; margin-top: 3.1mm; break-after: avoid; } .indice .n1 i { color: var(--rojo); font-style: normal; width: 8mm; flex: none; }
.indice .n2 { padding-left: 10mm; font-size: 9pt; line-height: 1.5; color: #343f4d; }
.indice div::before { content: none; } .indice u { flex: 1; border-bottom: .25mm dotted #aeb6c0; text-decoration: none; transform: translateY(-1mm); } .indice em { font-style: normal; min-width: 7mm; text-align: right; }
.figuras div { font-size: 8.6pt; line-height: 1.62; } .figuras span { max-width: 138mm; }
.capitulo { break-before: page; }
.apertura { background: var(--navy); color: #fff; margin: 0 0 9mm; padding: 11mm 11mm 10mm; border-radius: 2.5mm; break-inside: avoid; }
.apertura b { display: block; color: #ff8d90; font-size: 10.5pt; font-weight: 600; margin-bottom: 2mm; }
.apertura h1 { font-size: 27pt; line-height: 1.1; letter-spacing: -.03em; margin: 0 0 3mm; font-weight: 650; } .apertura p { font-size: 12pt; line-height: 1.45; margin: 0; color: #d5dbe4; max-width: 125mm; }
h2 { font-size: 15.5pt; line-height: 1.25; letter-spacing: -.02em; font-weight: 650; margin: 9mm 0 3.5mm; break-after: avoid; } h2 i { color: var(--rojo); font-style: normal; margin-right: 2.5mm; }
.apertura + h2 { margin-top: 0; }
h3 { font-size: 11.5pt; font-weight: 650; margin: 6mm 0 2.5mm; break-after: avoid; } h4 { font-size: 10pt; font-weight: 650; margin: 0 0 1.4mm; }
.ruta, .quien { font-size: 9.2pt; margin-bottom: 1.4mm; break-after: avoid; } .ruta, .quien { padding-left: 27mm; text-indent: -27mm; } .ruta span, .quien span { display: inline-block; width: 27mm; text-indent: 0; color: var(--gris); } .ruta i { font-style: normal; color: var(--rojo); padding: 0 .6mm; }
p:has(+ figure), p:has(+ .par), h3 + p:has(+ .pasos) { break-after: avoid; } #fig-link-publico-2 img { clip-path: inset(6mm 0 0 round 1.6mm); margin-top: -6mm; }
.quien + figure, .ruta + figure { margin-top: 4mm; } .quien + ol, .quien + p:not(.ruta), .ruta + p:not(.quien), .quien + h3 { margin-top: 3.5mm; }
figure { margin: 3mm auto 5mm; width: var(--w); break-inside: avoid; text-align: center; } figure img { max-width: 100%; max-height: 172mm; border: .3mm solid var(--linea); border-radius: 1.6mm; display: block; margin: 0 auto; }
figcaption { font-size: 8.4pt; line-height: 1.4; color: var(--gris); margin-top: 2mm; text-align: left; } figcaption b.nf { color: var(--navy); font-weight: 650; }
.par, .tres { display: flex; justify-content: space-between; gap: 6mm; break-inside: avoid; } .par figure, .tres figure { margin: 3mm 0 5mm; flex: 0 1 var(--w); } .par { align-items: flex-start; }
.leyenda, .pasos, .corta { break-inside: avoid; } .leyenda { width: 100%; border-collapse: collapse; margin: 0 0 6mm; font-size: 9.2pt; line-height: 1.45; } .leyenda tr { break-inside: avoid; } .leyenda td, .leyenda th { text-align: left; vertical-align: top; padding: 1.5mm 3mm 1.5mm 0; border-bottom: .2mm solid var(--linea); } .leyenda th { width: 47mm; font-weight: 600; } .leyenda td:first-child { width: 9mm; }
.marca { display: block; width: 5mm; height: 5mm; border-radius: 50%; background: var(--rojo); color: #fff; font-size: 7.6pt; line-height: 5mm; text-align: center; font-weight: 700; }
.pasos { list-style: none; padding: 0; counter-reset: p; } .pasos li { counter-increment: p; position: relative; padding-left: 10mm; margin-bottom: 2.4mm; break-inside: avoid; min-height: 6mm; } .pasos li::before { content: counter(p); position: absolute; left: 0; top: 0; width: 6mm; height: 6mm; border-radius: 1.4mm; background: var(--navy); color: #fff; font-size: 8.4pt; font-weight: 650; line-height: 6mm; text-align: center; }
.caja { border-radius: 2mm; padding: 4.2mm 5.5mm; margin: 5mm 0; break-inside: avoid; background: var(--fondo); border: .25mm solid var(--linea); font-size: 9.4pt; } .caja p, .caja ul { margin-bottom: 0; } .caja li:last-child { margin-bottom: 0; }
.ojo { background: #fdf1f1; border-color: #efc6c7; } .ojo h4 { color: var(--rojo); } .reglas { background: #fff; border: .4mm solid var(--navy); }
.tabla { width: 100%; border-collapse: collapse; margin: 2.5mm 0 6mm; font-size: 9pt; line-height: 1.42; } .tabla thead { display: table-header-group; } .tabla tr { break-inside: avoid; } .tabla thead tr { background: var(--navy); } .tabla thead th { color: #fff; font-weight: 600; text-align: left; padding: 2mm 3mm; }
.tabla tbody th, .tabla td { text-align: left; vertical-align: top; padding: 1.8mm 3mm; border-bottom: .2mm solid var(--linea); } .tabla tbody th { font-weight: 600; width: 34%; } .tabla tbody tr:nth-child(even) { background: var(--fondo); }
.matriz { font-size: 8.5pt; } .matriz tbody th { font-weight: 500; width: 40%; } .matriz td, .matriz thead th { width: 15%; } .si { color: #17663b; font-weight: 600; } .no { color: #8a94a0; }
.sitio td:nth-child(2) { white-space: nowrap; } .ref { font-weight: 600; text-decoration: underline; text-decoration-color: #c9ced6; text-underline-offset: .8mm; }
.flujo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; margin: 3mm 0 5mm; counter-reset: f; } .flujo div { border: .3mm solid var(--navy); border-radius: 2mm; padding: 3mm 4mm; break-inside: avoid; counter-increment: f; } .flujo b { display: block; } .flujo b::before { content: counter(f) "  "; color: var(--rojo); white-space: pre; } .flujo span { font-size: 8.8pt; line-height: 1.4; display: block; color: var(--gris); }
.formula { background: var(--navy); color: #fff; border-radius: 2mm; padding: 4mm 5.5mm; margin: 5mm 0; font-size: 9.6pt; break-inside: avoid; }
.planes { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; margin: 2mm 0 6mm; break-inside: avoid; } .planes > div { border: .4mm solid var(--linea); border-radius: 2.5mm; padding: 6mm; } .planes h3 { margin: 0; font-size: 13pt; } .planes .precio { font-size: 25pt; font-weight: 650; letter-spacing: -.03em; line-height: 1.2; margin: 1mm 0 0; } .planes small { font-size: 10pt; font-weight: 400; letter-spacing: 0; } .planes .fuerte { background: var(--navy); color: #fff; border-color: var(--navy); } .planes .para { margin: 0; font-size: 9.2pt; opacity: .85; }
.contra { page: portada; break-before: page; width: 210mm; height: 297mm; background: var(--navy); color: #fff; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; } .contra .logo { width: 108mm; } .contra p { margin: 12mm 0 0; font-size: 12pt; line-height: 1.7; color: #d5dbe4; } .contra p b { color: #fff; }
@page portada { margin: 0; }
`;

/** Arcos del logotipo, como fondo de la portada. */
function aros() {
  let d = "";
  for (const [i, r] of [70, 95, 120, 145].entries()) for (const [a, l, rojo] of [[-80 + i * 9, 95, 1], [40 + i * 6, 70, 1], [130 - i * 5, 80, 0], [225 + i * 7, 60, 0]]) {
    const q = (g) => `${(160 + r * Math.cos((g * Math.PI) / 180)).toFixed(1)} ${(160 + r * Math.sin((g * Math.PI) / 180)).toFixed(1)}`;
    d += `<path d="M${q(a)} A${r} ${r} 0 0 1 ${q(a + l)}" stroke="${rojo ? "#bd1f23" : "#2b3a52"}"/>`;
  }
  return `<svg class="aros" viewBox="0 0 320 320" fill="none" stroke-width="7" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
}

function armar(doc, paginas = {}) {
  const n = Object.fromEntries(doc.capitulos.map((x, i) => [x.id, i + 1])), pag = (id) => paginas[id] ?? "00";
  const secciones = {}, figuras = [];
  const cuerpo = doc.capitulos.map((x, i) => {
    let k = 0;
    secciones[x.id] = [];
    const html = x.html().join("\n")
      .replace(/<h2 id="([^"]+)">(.*?)<\/h2>/g, (_, id, t) => { k++; secciones[x.id].push([id, `${i + 1}.${k}`, t]); return `<h2 id="${id}"><i>${i + 1}.${k}</i>${t}</h2>`; })
      .replace(/<figure data-f="([^"]+)"([^>]*)>(.*?)<figcaption>(.*?)<\/figcaption>/g, (_, f, attr, img, pie) => { figuras.push([`fig-${f}`, figuras.length + 1, pie]); return `<figure id="fig-${f}"${attr}>${img}<figcaption><b class="nf">Figura ${figuras.length}.</b> ${pie}</figcaption>`; })
      .replace(/(<(?:span|a)[^>]*data-n="([^"]+)"[^>]*>)(<\/)/g, (_, a, id, z) => `${a}${n[id]}${z}`)
      .replace(/(<span data-p="([^"]+)">)(<\/)/g, (_, a, id, z) => `${a}${pag(id)}${z}`);
    return `<section class="capitulo" style="page: cap${i + 1}"><div class="apertura"><b>Capítulo ${i + 1}</b><h1 id="${x.id}">${x.t}</h1><p>${x.lema}</p></div>${html}</section>`;
  }).join("\n");
  const fila = (cl, id, a, t) => `<div class="${cl}">${a}<a href="#${id}">${t}</a><u></u><em>${pag(id)}</em></div>`;
  const indice = doc.capitulos.map((x, i) => fila("n1", x.id, `<i>${i + 1}</i>`, x.t) + secciones[x.id].map(([id, k, t]) => fila("n2", id, "", `${k}&ensp;${sinHtml(t)}`)).join("")).join("");
  const borde = (texto) => `@top-left { content: "DeveloClick · ${doc.titulo}"; font: 500 8pt Geist; color: #55606e; vertical-align: bottom; padding-bottom: 6mm; } @top-right { content: "${texto}"; font: 600 8pt Geist; color: #0a1526; vertical-align: bottom; padding-bottom: 6mm; } @bottom-left { content: "Versión ${VERSION} · ${FECHA}${doc === INTERNO ? " · Uso interno" : ""}"; font: 400 8pt Geist; color: #55606e; vertical-align: top; padding-top: 6mm; } @bottom-right { content: counter(page); font: 650 10pt Geist; color: #bd1f23; vertical-align: top; padding-top: 5.5mm; }`;
  const conLista = figuras.length > 5;
  const usa = [["Círculos rojos", "Cada número de una imagen corresponde a la fila con el mismo número, justo debajo."], ["Cuadros azules", "Pasos en orden. Sigue la numeración."], ["Dónde está", "El camino desde el menú hasta la pantalla."], ["Quién puede", "Los roles que ven o usan esa función."], ["Reglas del sistema", "Lo que el sistema siempre cumple y no se puede cambiar."]];
  const ids = [...doc.capitulos.flatMap((x) => [x.id, ...secciones[x.id].map(([id]) => id)]), ...figuras.map(([id]) => id)];
  const html = `<!doctype html><html lang="es-PE"><head><meta charset="utf-8"><base href="${pathToFileURL(aqui)}/"><title>DeveloClick · ${doc.titulo}</title><style>${ESTILO}
@page previa { ${borde("Índice y referencias")} } ${doc.capitulos.map((x, i) => `@page cap${i + 1} { ${borde(`${i + 1}. ${x.t}`)} }`).join("\n")}</style></head><body>
<section class="portada">${aros()}<img class="logo" src="${logoClaro}" alt="DeveloClick"><h1>${doc.titulo}</h1><p class="bajada">${doc.bajada}</p><p class="pie"><b>${doc.aviso}</b><br>Versión ${VERSION} · ${FECHA}<br>develoclick.com</p></section>
<section class="previa"><img class="logo" src="${logo}" alt="DeveloClick"><h1>Sobre este documento</h1>
<table class="tabla"><thead><tr><th>Dato</th><th>Detalle</th></tr></thead><tbody>${doc.control.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody></table>
<h2>Cómo leerlo</h2><table class="tabla"><thead><tr><th>Señal</th><th>Qué indica</th></tr></thead><tbody>${usa.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody></table>
<div class="caja nota"><h4>Sobre las imágenes</h4><p>Son pantallas reales del sistema con datos inventados. Los negocios, personas, documentos, cuentas y números de operación que aparecen no existen. Según el tamaño de tu pantalla, algunos elementos pueden verse en otra posición.</p></div>
<h2>Control de versiones</h2><table class="tabla"><thead><tr><th>Versión</th><th>Fecha</th><th>Cambios</th></tr></thead><tbody>${VERSIONES.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</tbody></table></section>
<section class="previa indice"><h1 id="indice">Índice</h1>${indice}${conLista ? fila("n1", "lista-figuras", "<i></i>", "Lista de figuras") : ""}</section>
${cuerpo}
${conLista ? `<section class="previa indice figuras"><h1 id="lista-figuras">Lista de figuras</h1>${figuras.map(([id, k, t]) => fila("", id, "", `<span>${k}. ${sinHtml(t).split(/(?<=[a-záéíóú0-9»])\. /)[0].replace(/\.$/, "")}</span>`)).join("")}</section>` : ""}
<section class="contra"><img class="logo" src="${logoClaro}" alt="DeveloClick"><p><b>Más allá del código</b><br>develoclick.com<br>develoclick@gmail.com</p></section></body></html>`;
  return { html, ids: conLista ? [...ids, "lista-figuras"] : ids.filter((id) => !id.startsWith("fig-")) };
}

/** Página (desde 1) de cada ancla enlazada del PDF. */
async function dondeCae(bytes) {
  const pdf = await PDFDocument.load(bytes), hojas = new Map(pdf.getPages().map((x, i) => [x.ref.toString(), i + 1])), sale = {};
  const anota = (nombre, destino) => {
    const d = pdf.context.lookup(destino), a = d instanceof PDFDict ? d.lookup(PDFName.of("D")) : d;
    if (a instanceof PDFArray) sale[nombre] = hojas.get(a.get(0).toString());
  };
  const viejos = pdf.catalog.lookup(PDFName.of("Dests"));
  if (viejos instanceof PDFDict) for (const [k, v] of viejos.entries()) anota(k.decodeText(), v);
  const recorre = (nodo) => {
    const x = nodo.lookup(PDFName.of("Names")), hijos = nodo.lookup(PDFName.of("Kids"));
    if (x) for (let i = 0; i < x.size(); i += 2) { const k = x.lookup(i); if (k instanceof PDFString || k instanceof PDFHexString) anota(k.decodeText(), x.get(i + 1)); }
    if (hijos) for (let i = 0; i < hijos.size(); i++) recorre(hijos.lookup(i));
  };
  const nombres = pdf.catalog.lookup(PDFName.of("Names"));
  if (nombres instanceof PDFDict && nombres.has(PDFName.of("Dests"))) recorre(nombres.lookup(PDFName.of("Dests")));
  return { sale, total: hojas.size };
}

const navegador = await chromium.launch({ channel: "chrome" });
await Promise.all([MANUAL, INTERNO].filter(Boolean).map(async (doc) => {
  const p = await navegador.newPage(), temporal = join(aqui, `.${doc.archivo}.html`);
  const imprime = async (paginas) => {
    const { html, ids } = armar(doc, paginas);
    writeFileSync(temporal, html);
    await p.goto(pathToFileURL(temporal).href);
    await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
    // 220 puntos por pulgada bastan para papel; más solo engorda la descarga.
    // Se incrustan antes: el navegador no deja redibujar imágenes abiertas desde el disco.
    const rutas = await p.$$eval("figure img", (t) => t.map((i) => i.src));
    const datos = rutas.map((x) => (x.startsWith("file:") ? `data:image/png;base64,${readFileSync(fileURLToPath(x)).toString("base64")}` : x));
    await p.evaluate(async (datos) => {
      for (const [i, img] of [...document.querySelectorAll("figure img")].entries()) {
        img.src = datos[i];
        await img.decode();
        const ancho = Math.min(img.naturalWidth, Math.round((img.getBoundingClientRect().width / 96) * 220)), alto = Math.round((img.naturalHeight * ancho) / img.naturalWidth);
        const hoja = Object.assign(document.createElement("canvas"), { width: ancho, height: alto }), c = hoja.getContext("2d");
        c.imageSmoothingQuality = "high"; c.fillStyle = "#fff"; c.fillRect(0, 0, ancho, alto); c.drawImage(img, 0, 0, ancho, alto);
        img.src = hoja.toDataURL("image/jpeg", 0.85);
        await img.decode();
      }
    }, datos);
    const bytes = await p.pdf({ preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
    return { bytes, ids, ...(await dondeCae(bytes)) };
  };
  try {
    const uno = await imprime(), dos = await imprime(uno.sale);
    const faltan = dos.ids.filter((id) => !dos.sale[id]), movidos = dos.ids.filter((id) => dos.sale[id] !== uno.sale[id]);
    if (faltan.length || movidos.length) throw new Error(`Índice incorrecto en ${doc.archivo}: faltan ${faltan}; se movieron ${movidos}`);
    const final = await (await PDFDocument.load(dos.bytes, { updateMetadata: false })).save({ useObjectStreams: true });
    writeFileSync(join(aqui, doc.archivo), final);
    if (doc === MANUAL) {
      // La web y el panel muestran estos datos.
      writeFileSync(join(raiz, "public/manual", doc.archivo), final);
      const paginas = (await PDFDocument.load(final, { updateMetadata: false })).getPageCount();
      writeFileSync(join(raiz, "lib/manual.json"), `${JSON.stringify({ archivo: `/manual/${doc.archivo}`, version: VERSION, fecha: FECHA, paginas, megas: Math.ceil(final.length / 1e6), capitulos: doc.capitulos.map((x) => ({ titulo: x.t, pagina: dos.sale[x.id] })) }, null, 2)}\n`);
    }
    console.log(`${doc.archivo}: ${dos.total} páginas, ${dos.ids.length} entradas de índice comprobadas, ${(final.length / 1e6).toFixed(1)} MB`);
  } finally { rmSync(temporal, { force: true }); }
}));
await navegador.close();
