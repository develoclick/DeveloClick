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

## Acceso con Google

`/auth/google` pide a Supabase la dirección de Google (PKCE) y la vuelta entra por `/auth/confirmar?siguiente=…&via=google`. El botón aparece solo cuando Google está encendido en Supabase (`lib/google.ts`, con un minuto de memoria), sin variables nuevas.

Para encenderlo:

1. **Google Cloud**, proyecto propio de DeveloClick → **Google Auth Platform**. En *Branding*: nombre, correo de soporte, `https://develoclick.com`, `/privacidad`, `/terminos` y dominio autorizado `develoclick.com`. En *Audience*: externo. En *Data Access*: `openid`, `userinfo.email` y `userinfo.profile`, nada más.
2. **Clients → Create client → Web application.** Origen: `https://develoclick.com`. Dirección de regreso: la que muestra Supabase, `https://<proyecto>.supabase.co/auth/v1/callback`.
3. **Supabase → Authentication → Providers → Google:** pegar Client ID y Client Secret y activar. El secreto no pasa por el repositorio ni por Vercel.
4. **Audience → Publish app.** En modo de prueba solo entran los correos de la lista.

La pantalla de Google puede mostrar `<proyecto>.supabase.co` en lugar de la marca hasta que Google la verifique.

Un correo que ya tiene cuenta entra a la misma. Si esa cuenta nunca se confirmó, Supabase descarta su contraseña: nadie puede reservar el correo de otro.

## Detalles

- `?siguiente=` solo admite rutas internas (`lib/rutas.ts`).
- Recuperar contraseña responde lo mismo exista o no la cuenta.
- Los intentos se limitan por IP en memoria de cada instancia; frena el abuso casual. Supabase aplica además sus propios límites.
- Sin variables de Supabase, `/login` muestra «acceso anticipado» y el panel redirige ahí.

Pendiente: segundo factor y cierre de sesión en todos los dispositivos.
