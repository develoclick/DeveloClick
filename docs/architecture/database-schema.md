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
| `product_units` | Presentaciones de cada producto. Sin acceso directo: se leen en `product_list` |
| `stock_movements` | Kardex, solo se agrega |
| `customers` | Clientes de cada empresa. La comparten Cotizaciones, Ventas y Cuentas por cobrar |
| `quotes`, `quote_items` | Cotizaciones y sus líneas |
| `quote_settings` | Impuesto, numeración, condiciones y logo |
| `sales`, `sale_items`, `sale_payments` | Ventas, líneas con su costo y pagos |
| `sale_returns`, `sale_return_items` | Devoluciones de una venta |
| `suppliers`, `purchases`, `purchase_items`, `purchase_payments` | Proveedores, compras, líneas con su costo y pagos. Solo para quien ve costos |
| `receivables`, `receivable_payments`, `receivable_notes` | Deudas, abonos y gestiones |
| `collection_accounts`, `payment_links`, `payment_link_reports` | Dónde recibe el negocio (con el código QR de sus billeteras, como texto), links de pago y avisos de «ya pagué» |
| `cash_sessions`, `cash_movements` | Caja: apertura, cierre y movimientos. Sin acceso directo: `cash_status` y `cash_history` |
| `payment_reports`, `billing_notices` | Pagos informados por Yape o transferencia y avisos de vencimiento enviados |
| `checkouts`, `subscription_payments` | Intenciones de compra de planes y cobros de Mercado Pago |
| `invoice_settings`, `invoice_series`, `electronic_documents` | Credenciales cifradas de Nubefact, numeración y comprobantes |
| `leads` | Solicitudes de la web |

Vistas `payment_link_list` y `payment_link_report_list` (estado del link y operación repetida), `movement_log` (movimientos con producto y responsable) y `quote_list` (cotizaciones con cliente y vencimiento calculado). `sale_list`, `receivable_list` y `purchase_list` hacen lo mismo con ventas, deudas y compras. Usan `security_invoker`, así que aplican el RLS de quien consulta.

## Funciones que llama la aplicación

`create_organization`, `create_invitation`, `accept_invitation`, `update_member`, `org_access`, `create_products`, `save_product_units`, `record_movement`, `inventory_summary`, `save_quote`, `set_quote_status`, `copy_quote`, `save_quote_settings`, `set_quote_logo`, `quotes_summary`, `register_sale`, `void_sale`, `register_return`, `register_purchase`, `pay_purchase`, `void_purchase_payment`, `void_purchase`, `purchases_summary`, `set_external_document`, `sales_report`, `create_receivable`, `record_receivable_payment`, `void_receivable_payment`, `add_collection_note`, `cancel_receivable`, `receivables_summary`, `add_collection_account`, `archive_collection_account`, `set_collection_qr`, `create_payment_link`, `charge_sale_with_link`, `confirm_payment_link`, `reject_link_report`, `cancel_payment_link`, `payment_links_summary`, `start_checkout`, `save_invoice_settings`, `reserve_document`, `discard_document`, `admin_set_subscription`, `admin_dashboard`, `admin_companies`, `admin_company`, `admin_events`, `admin_income`, `am_i_platform_admin`.

Solo el servidor, con la clave de servicio: `attach_checkout`, `apply_subscription_payment`, `sync_subscription`, `finish_document`, `public_payment_link`, `report_link_payment`.

## Reglas

- El stock no se puede escribir directamente: solo cambia con un movimiento.
- Los movimientos no se editan ni se borran.
- `create_products` guarda todo o nada; si un código se repite, devuelve el número de fila.
- SKU y código de barras son únicos por empresa. El SKU no distingue mayúsculas.
- Un producto o un cliente no se borra, se archiva.
- Una cotización emitida no cambia. Solo se borran borradores.
- Una venta, una devolución, una compra, un abono o una deuda no se borran ni se editan: se anulan con motivo.
- El número de cotización se asigna al emitir, de una en una por empresa.

Las migraciones ya aplicadas no se editan: se crea otra.
