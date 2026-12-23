# Autenticación

Supabase Auth con correo y contraseña (mínimo 10 caracteres). La sesión va en cookies que gestiona el servidor.

## Configurar el proyecto de Supabase

Los ajustes viven en `supabase/config.toml`. Se revisan con `npx supabase config diff` y se guardan con `npx supabase config push`. Solo cambia lo que el archivo declara.

1. **Direcciones, confirmación de correo y mínimo de 10 caracteres:** guardados el 22 de diciembre de 2026. Quitar `localhost` de las direcciones permitidas antes de abrir al público.
2. **SMTP propio:** Resend, con el dominio `develoclick.com` y remitente `hola@develoclick.com`. Se configura en el panel de Supabase; la clave no pasa por el repositorio. Límite actual: 30 correos por hora. El dominio no tiene buzón: las respuestas no llegan a nadie.
3. **Plantillas:** guardadas desde `supabase/plantillas/`. Requieren SMTP propio en el plan gratuito.
4. **Protección contra contraseñas filtradas:** activarla si el plan lo permite.

Confirmar registro:

```html
<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=signup">Confirmar mi cuenta</a>
```

Restablecer contraseña:

```html
<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">Cambiar mi contraseña</a>
```

`RedirectTo` siempre incluye `?siguiente=…`, por eso se agrega con `&`.

## Detalles

- `?siguiente=` solo admite rutas internas (`lib/rutas.ts`).
- Recuperar contraseña responde lo mismo exista o no la cuenta.
- Los intentos se limitan por IP en memoria de cada instancia; frena el abuso casual. Supabase aplica además sus propios límites.
- Sin variables de Supabase, `/login` muestra «acceso anticipado» y el panel redirige ahí.

Pendiente: segundo factor y cierre de sesión en todos los dispositivos.
