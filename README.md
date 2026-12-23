# DeveloClick

Web pública y plataforma **DeveloClick Business**: aplicaciones de gestión por suscripción para negocios pequeños. Next.js 16, React 19, Tailwind 4 y Supabase.

Estado y pendientes: [PROJECT-STATUS.md](PROJECT-STATUS.md).

## Empezar

```bash
npm install
npm run dev          # solo la web, sin plataforma
```

Para probar también la plataforma, sin Docker ni cuentas externas, en dos terminales:

```bash
npm run emulador     # Postgres embebido con las migraciones reales
npm run dev:local    # http://localhost:3100
```

El emulador imita la parte de Supabase que usamos. **No es Supabase** y pierde los datos al cerrarse. Mercado Pago y Nubefact también son falsos: `node tests/emulador/proveedores.mts`. No envía correos: los enlaces de confirmación aparecen en http://127.0.0.1:54999/_correos.

Para usar la base real de Supabase, con las variables públicas en `.env.local`:

```bash
npm run dev:supabase # http://localhost:3100. Los datos son reales y se conservan
```

`dev:local` y las pruebas ignoran `.env.local`: siempre usan el emulador.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm test` | Pruebas unitarias y de base de datos |
| `npm run test:e2e` | Compila y recorre la aplicación con el Chrome instalado |
| `npm run capturas` | Regenera las imágenes de producto desde la aplicación real |
| `npm run lint` / `npm run typecheck` | Calidad de código |
| `node tests/rendimiento.mjs <url>` | Mide peso, LCP y CLS en móvil simulado |

`test:e2e` y `capturas` arrancan su propia web: el puerto 3100 debe estar libre. Para no cerrar la tuya, usa otro con la variable `PUERTO_WEB` (por ejemplo, 3200). Nunca usan la base real.

`test:e2e` y `capturas` dejan un build que apunta al emulador. Ejecuta `npm run build` antes de `npm start`.

## Poner en marcha la plataforma

1. Crear el proyecto de Supabase y aplicar `supabase/migrations/` en orden (`npx supabase link` y `npx supabase db push`).
2. Configurar Auth y las plantillas según [authentication.md](docs/architecture/authentication.md).
3. Cargar en Vercel las variables de `.env.example`.
4. Registrarse y agregarse a `platform_admins` según [permissions.md](docs/architecture/permissions.md).
5. Completar la lista de [security.md](docs/architecture/security.md).

`main` se publica automáticamente en Vercel.

## Artículos

Un archivo en `content/blog/*.mdx` basta: listado, sitemap y RSS se generan solos. No se aceptan cifras sin fuente ni autores ficticios.

## Documentación

- Negocio: [docs/business](docs/business)
- Arquitectura: [docs/architecture](docs/architecture)
- Productos: [docs/products](docs/products)
