# Facturación electrónica (Perú)

Estado: **construida; se enciende con `CLAVE_CIFRADO`.** El 23/12/2026 se emitieron en Nubefact DEMO dos boletas (recibidas) y una factura (aceptada). El mismo día se aceptaron una nota de crédito (FFF1-2) y una baja (FFF1-3) de facturas emitidas ese día. Las de una factura del día anterior fueron rechazadas («no existe»): al parecer la DEMO no conserva los comprobantes. **No hay comprobantes reales todavía.** La web la ofrece solo donde está encendida.

Cada empresa usa **su propia cuenta de Nubefact**, que contrata y paga aparte. DeveloClick no es PSE ni emisor.

## Qué hace

- Boleta y factura de una venta en soles: gravada, exonerada o inafecta, al contado o al crédito en una cuota.
- Se elige al registrar la venta o se emite después, desde su ficha. Ambos caminos usan `modulos/facturacion/proceso.ts`.
- Nota de crédito por el total y comunicación de baja.
- Estado, PDF, XML y constancia en la ficha de la venta. Lista de comprobantes por resolver.

Fuera: detracción, percepción, ISC, exportación, dólares, anticipos, operaciones gratuitas, notas parciales, notas de débito y guías. La pantalla lo dice.

## Guía para el cliente

`/dashboard/ventas/facturacion/guia`: DEMO, pagos, alta en SUNAT, contrato y paso a la cuenta real. El texto está en `lib/guia-nubefact.json` y lo comparten el sistema y el manual; ahí están también los precios de Nubefact que muestra la web. **Revisarlo cada 3 meses** contra nubefact.com/precios y ayuda.nubefact.com.

- Confirmado en su ayuda: RUTA y TOKEN no cambian al pasar a producción, la numeración vuelve a 1, el contrato es de 12 meses como mínimo y no hace falta certificado propio.
- Sin confirmar: la ruta de menús de SUNAT (sale de guías de otros proveedores), cuánto dura la DEMO y el precio por exceso de comprobantes.
- El formulario propone FFF1 y BBB1, las series que Nubefact trae de fábrica.

## Cómo evita duplicar o perder un comprobante

1. La base reserva serie y número antes de llamar a Nubefact.
2. Si no hay respuesta, queda «Sin confirmar». **Reintentar** primero pregunta si ya existe y nunca cambia el número.
3. Si Nubefact ya tenía ese número, se compara el importe con el del QR: si no coincide, no se da por bueno.
4. Lo que Nubefact rechaza sin registrar se puede descartar; si era el último número, se reutiliza.
5. Si SUNAT rechaza una baja, el comprobante vuelve a «Aceptado» con el motivo. Solo se pide la baja de lo ya aceptado.

## Credenciales

RUTA y TOKEN se cifran con AES-256-GCM atados a la empresa. Ningún usuario puede leerlos, tampoco el propietario. El servidor solo llama a `api.nubefact.com` o `*.pse.pe`.

## Para activarla

1. Generar la clave y cargarla en Vercel como `CLAVE_CIFRADO`, junto con `SUPABASE_SERVICE_ROLE_KEY`. **Si se pierde o cambia, cada empresa tendrá que volver a escribir su RUTA y su TOKEN.**

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

2. Crear una cuenta DEMO en nubefact.com y configurarla en Comprobantes → Configuración como «De prueba».
3. Emitir los casos de abajo y revisar cada PDF.
4. Los textos de la web cambian solos al publicar con la clave (`FACTURA_ELECTRONICA` en `lib/catalogo.ts`).
5. Usar en Production la misma clave que en local: comparten base de datos y las credenciales guardadas dependen de ella.

## Por comprobar con la cuenta DEMO

- [ ] Boleta sin documento: enviamos `-` como número. El manual no dice qué va ahí.
- [ ] Factura al contado, al crédito y con descuento.
- [ ] Precio con muchos decimales y venta con impuesto por agregar.
- [ ] Nota de crédito y baja de boleta y de factura.
- [ ] Que el QR traiga los campos en el orden que esperamos.

## Por confirmar con un contador

- [ ] Desde qué importe una boleta exige documento (usamos S/ 700).
- [ ] Plazo de baja y cuándo corresponde nota de crédito.
- [ ] Tratamiento de ventas sin IGV: exonerado o inafecto.
- [ ] Emitir un comprobante días después de la venta: sale con la fecha del envío.
