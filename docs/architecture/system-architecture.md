# Arquitectura

```
Navegador ──► Next.js en Vercel ──► Supabase (Auth + Postgres con RLS)
                    ├──► Resend (correos, opcional)
                    └──► AWS API Gateway (aviso de leads, ya existía)
```

El navegador solo habla con nuestro dominio (`connect-src 'self'`). Nunca recibe claves ni llama a Supabase.

## Capas

| Carpeta | Contenido |
| --- | --- |
| `app/(sitio)` | Web pública, estática |
| `app/(acceso)` | Entrar, registro, recuperar, invitación |
| `app/dashboard` | Panel de cada empresa |
| `app/admin` | Uso interno de DeveloClick |
| `modulos/<app>` | Lógica de cada aplicación: lectura, acciones, formularios |
| `lib` | Sesión, Supabase, validación, catálogo |
| `supabase/migrations` | Esquema, permisos y funciones |

**Las reglas de negocio viven en la base de datos** (stock, límites, permisos). La interfaz las repite para dar mejores mensajes, no para proteger.

## Agregar una aplicación

1. Migración con tablas que lleven `org_id`, RLS y pruebas de aislamiento.
2. `modulos/<app>` y sus rutas, que empiezan con `exigirApp("<app>")`.
3. Marcarla disponible en la tabla `apps` y en `lib/catalogo.ts`.

## Desviaciones respecto del encargo

| Sugerido | Decisión |
| --- | --- |
| shadcn / Radix | No se usan. Bastan elementos nativos: `details`, `select`, `table` |
| React Hook Form | No se usa. Server Actions con Zod conservan lo escrito y funcionan sin JavaScript |
| TanStack Table | No se usa. Orden, filtros y páginas se resuelven en el servidor |
| Recharts | Todavía no hay gráficos que lo justifiquen |
| Framer Motion | Retirado |
| Tema oscuro y versión en inglés | Retirados: duplicaban contenido y el mercado inicial es Perú |

Resultado medido en la home (móvil simulado, CPU ×4, 1.6 Mbps): ver [PROJECT-STATUS.md](../../PROJECT-STATUS.md).
