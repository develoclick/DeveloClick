# Manual oficial

- `Manual-DeveloClick.pdf`: para clientes y personal. Se puede compartir.
- El anexo interno (`anexo-interno.mjs` y su PDF) está solo en el equipo: git lo ignora porque el repositorio es público.

El texto está en `contenido.mjs` y el diseño en `generar.mjs`. Al cambiar algo, sube `VERSION` y `FECHA`.

```powershell
node docs/manual/generar.mjs
```

También copia el PDF a `public/manual/`, desde donde se descarga en develoclick.com/recursos, y anota páginas, peso y dónde empieza cada capítulo en `lib/manual.json`, que también usa `/dashboard/manual`. Si cambia la portada, rehaz a mano `public/imagenes/manual-portada.webp` (440 × 622).

El generador comprueba que cada entrada del índice tenga su página correcta; si no, falla.

## Rehacer las capturas

Usan el emulador y datos ficticios, nunca la base real. Hace falta Chrome.

```powershell
$env:PUERTO_WEB = "3200"; $env:SIN_DATOS_DE_PAGO = "1"; node tests/emulador/web.mts build
```

```powershell
$env:PUERTO_WEB = "3200"; npx.cmd playwright test -c playwright.manual.config.ts
```

Las tres hojas `pdf-*.png` son la primera página de los PDF que descarga esa prueba (cotización, nota y ticket), pasada a imagen.
Los círculos rojos se dibujan en `tests/manual/manual.spec.ts`; su orden debe coincidir con la leyenda de `contenido.mjs`.
