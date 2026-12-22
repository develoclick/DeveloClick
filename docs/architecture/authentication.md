# Autenticación

Supabase Auth con correo y contraseña (mínimo 10 caracteres). La sesión va en cookies que gestiona el servidor.

## Configurar el proyecto de Supabase

1. **Authentication → URL Configuration:** Site URL `https://develoclick.com`; en Redirect URLs agregar `https://develoclick.com/auth/confirmar**`.
2. **Confirmar correo:** activado. Las invitaciones dependen de que el correo esté verificado.
3. **Contraseñas:** longitud mínima 10 y protección contra contraseñas filtradas, si el plan lo permite.
4. **SMTP propio** (Resend u otro). El servicio de correo incluido en Supabase no está pensado para producción.
5. **Plantillas:** cambiar el enlace para que funcione también si se abre en otro dispositivo.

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
