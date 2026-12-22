# Esquema de datos

Fuente de verdad: `supabase/migrations/`.

| Tabla | Para qué |
| --- | --- |
| `organizations` | Empresas |
| `memberships` | Quién pertenece a qué empresa y con qué rol |
| `invitations` | Invitaciones; guarda solo el hash del token |
| `apps`, `plans`, `plan_apps` | Catálogo y límites |
| `subscriptions` | Planes contratados. Una empresa puede tener varios |
| `audit_log` | Quién hizo qué |
| `platform_admins` | Equipo de DeveloClick. Solo se edita por SQL |
| `categories`, `products` | Catálogo de cada empresa |
| `stock_movements` | Kardex, solo se agrega |
| `customers` | Clientes de cada empresa. La usará también Ventas |
| `quotes`, `quote_items` | Cotizaciones y sus líneas |
| `quote_settings` | Impuesto, numeración, condiciones y logo |
| `leads` | Solicitudes de la web |

Vistas `movement_log` (movimientos con producto y responsable) y `quote_list` (cotizaciones con cliente y vencimiento calculado). Usan `security_invoker`, así que aplican el RLS de quien consulta.

## Funciones que llama la aplicación

`create_organization`, `create_invitation`, `accept_invitation`, `update_member`, `org_access`, `create_products`, `record_movement`, `inventory_summary`, `save_quote`, `set_quote_status`, `copy_quote`, `save_quote_settings`, `set_quote_logo`, `quotes_summary`, `admin_set_subscription`, `am_i_platform_admin`.

## Reglas

- El stock no se puede escribir directamente: solo cambia con un movimiento.
- Los movimientos no se editan ni se borran.
- `create_products` guarda todo o nada; si un código se repite, devuelve el número de fila.
- SKU y código de barras son únicos por empresa. El SKU no distingue mayúsculas.
- Un producto o un cliente no se borra, se archiva.
- Una cotización emitida no cambia. Solo se borran borradores.
- El número de cotización se asigna al emitir, de una en una por empresa.

Las migraciones ya aplicadas no se editan: se crea otra.
