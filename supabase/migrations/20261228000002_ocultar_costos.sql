-- Cierra la lectura directa de los costos. Aplicar DESPUÉS de publicar la web
-- que lee product_list: la versión anterior pide products.cost y dejaría de mostrar el inventario.

revoke select on public.products, public.stock_movements, public.sale_items from authenticated;
grant select (id, org_id, category_id, name, sku, barcode, unit, price, min_stock, stock, archived_at, created_at, updated_at, needs_restock)
  on public.products to authenticated;
grant select (id, org_id, product_id, type, quantity, stock_after, note, created_by, created_by_email, created_at)
  on public.stock_movements to authenticated;
grant select (id, org_id, sale_id, position, product_id, sku, description, unit, quantity, unit_price, discount, total, moved_stock)
  on public.sale_items to authenticated;
