# Facturación electrónica (Perú)

Estado: **construida y apagada.** Probada con un proveedor falso y con los importes de los ejemplos oficiales de Nubefact. **Nunca se ha conectado a Nubefact ni a SUNAT**, por eso la web no la ofrece.

Cada empresa usa **su propia cuenta de Nubefact**, que contrata y paga aparte. DeveloClick no es PSE ni emisor.

## Qué hace

- Boleta y factura de una venta en soles: gravada, exonerada o inafecta, al contado o al crédito en una cuota.
- Nota de crédito por el total y comunicación de baja.
- Estado, PDF, XML y constancia en la ficha de la venta. Lista de comprobantes por resolver.

Fuera: detracción, percepción, ISC, exportación, dólares, anticipos, operaciones gratuitas, notas parciales, notas de débito y guías. La pantalla lo dice.

## Cómo evita duplicar o perder un comprobante

1. La base reserva serie y número antes de llamar a Nubefact.
2. Si no hay respuesta, queda «Sin confirmar». **Reintentar** primero pregunta si ya existe y nunca cambia el número.
3. Si Nubefact ya tenía ese número, se compara el importe con el del QR: si no coincide, no se da por bueno.
4. Lo que Nubefact rechaza sin registrar se puede descartar; si era el último número, se reutiliza.

## Credenciales

RUTA y TOKEN se cifran con AES-256-GCM atados a la empresa. Ningún usuario puede leerlos, tampoco el propietario. El servidor solo llama a `api.nubefact.com` o `*.pse.pe`.

## Para activarla

1. Generar la clave y cargarla en Vercel como `CLAVE_CIFRADO`, junto con `SUPABASE_SERVICE_ROLE_KEY`. **Si se pierde o cambia, cada empresa tendrá que volver a escribir su RUTA y su TOKEN.**

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

2. Crear una cuenta DEMO en nubefact.com y configurarla en Comprobantes → Configuración como «De prueba».
3. Emitir los casos de abajo y revisar cada PDF.
4. Recién entonces cambiar el texto de la web (`lib/catalogo.ts` y la portada).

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
