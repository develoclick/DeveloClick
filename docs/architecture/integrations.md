# Integraciones

| Servicio | Estado | Sin credenciales |
| --- | --- | --- |
| Supabase | Conectado. Recorrido en parte, ver [PROJECT-STATUS.md](../../PROJECT-STATUS.md) | La web funciona; la plataforma queda cerrada |
| AWS (aviso de leads) | Ya existía. Ahora se llama desde el servidor; **envío real no probado** | `LEADS_ENDPOINT=off` lo apaga |
| Resend | Funciona: llegó la confirmación de registro | No envía ni lo aparenta; la invitación muestra un enlace para copiar |
| Vercel Analytics | Activa desde antes | — |
| Google Analytics 4 | ID en `lib/analitica.ts`. Solo en la web pública y con permiso del visitante. La captura automática de datos de formularios debe estar apagada en Google | — |
| Píxel de Meta | Listo y apagado hasta definir `NEXT_PUBLIC_META_PIXEL_ID`. Solo en la web pública y con permiso; quien aceptó solo Google vuelve a responder. Eventos: visita, `Contact` (WhatsApp), `Lead` (formulario), `IrARegistro` (clic) y `CompleteRegistration` (cuenta creada). En Meta deben quedar apagadas las coincidencias avanzadas automáticas | — |
| Botón de WhatsApp | Aparece en la web pública al definir `NEXT_PUBLIC_WHATSAPP` | — |
| Search Console | Variable lista | No se agrega la etiqueta |
| WhatsApp | Variable lista | No se muestra |
| Mercado Pago | Probado con cuentas de prueba; apagado en producción. Ver [subscriptions.md](subscriptions.md) | La pantalla Plan pide escribirnos; el webhook responde 404 |
| Nubefact (SUNAT) | Código listo, **nunca conectado**. Ver [invoicing-specification.md](../products/invoicing-specification.md) | No aparece en el panel; la web dice que no emitimos |

Si un lead no se puede guardar ni avisar por ninguna vía, la persona ve un error con el correo de contacto. Nunca un éxito falso.
