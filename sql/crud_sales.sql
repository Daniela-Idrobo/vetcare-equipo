-- =====================================================================
--  VetCare - Equipo 5 (tablas vetcare.sales + vetcare.sale_items)
--  sql/crud_sales.sql
--  Las consultas del CRUD de ventas, tal como las ejecuta el backend en
--  src/models/sale.model.js y src/models/product.model.js.
--  Los $1, $2... son los parámetros: sus valores viajan aparte del SQL.
--  Alias de tablas: T1, T2, ... en el orden en que aparecen.
-- =====================================================================

-- 0. CATÁLOGO DE PRODUCTOS  ->  GET /api/products
-- T1 = products. Lista desplegable del formulario de ventas (solo activos).
SELECT T1.id, T1.sku, T1.name, T1.sale_price, T1.stock
FROM   vetcare.products T1
WHERE  T1.is_active = TRUE
ORDER  BY T1.name;


-- 1. LISTAR Y BUSCAR VENTAS  ->  GET /api/sales  y  GET /api/sales?q=texto
-- T1 = sales, T2 = clients, T3 = sale_items.
-- JOIN con clients para el nombre del cliente; LEFT JOIN con sale_items
-- para calcular el total y la cantidad de productos de cada venta.
-- $1 = patrón de búsqueda (por ejemplo '%gabriela%') o NULL para traer todas.
SELECT T1.id,
       T1.sold_at,
       T1.payment_method,
       CONCAT(T2.first_name, ' ', T2.last_name)      AS client_name,
       T2.document_number,
       COALESCE(SUM(T3.quantity * T3.unit_price), 0) AS total_amount,
       COUNT(T3.id)::int                             AS total_products
FROM   vetcare.sales T1
JOIN   vetcare.clients T2 ON T2.id = T1.client_id
LEFT JOIN vetcare.sale_items T3 ON T3.sale_id = T1.id
WHERE  $1::text IS NULL
   OR  T2.first_name      ILIKE $1
   OR  T2.last_name       ILIKE $1
   OR  T2.document_number ILIKE $1
GROUP  BY T1.id, T2.id
ORDER  BY T1.sold_at DESC;


-- 2. VER UNA VENTA CON SU DETALLE  ->  GET /api/sales/:id
-- 2a. Cabecera. T1 = sales.  $1 = id de la venta
SELECT T1.id, T1.client_id, T1.sold_at, T1.payment_method
FROM   vetcare.sales T1
WHERE  T1.id = $1;

-- 2b. Líneas de la venta. T1 = sale_items, T2 = products.  $1 = id de la venta
SELECT T1.id,
       T1.product_id,
       T2.name AS product_name,
       T1.quantity,
       T1.unit_price
FROM   vetcare.sale_items T1
JOIN   vetcare.products   T2 ON T2.id = T1.product_id
WHERE  T1.sale_id = $1
ORDER  BY T1.id;


-- 3. CREAR VENTA  ->  POST /api/sales   (TRANSACCIÓN)
-- La cabecera y sus líneas se guardan juntas: si una línea falla,
-- ROLLBACK deshace también la cabecera.
BEGIN;

-- 3a. Cabecera. T1 = sales.  $1 = client_id, $2 = payment_method
INSERT INTO vetcare.sales AS T1 (client_id, payment_method)
VALUES ($1, $2)
RETURNING T1.*;

-- 3b. Una vez por cada producto de la venta. T1 = sale_items.
--     $1 = sale_id, $2 = product_id, $3 = quantity, $4 = unit_price
INSERT INTO vetcare.sale_items AS T1 (sale_id, product_id, quantity, unit_price)
VALUES ($1, $2, $3, $4)
RETURNING T1.*;

COMMIT;     -- si todo salió bien  (si algo falla: ROLLBACK;)


-- 4. EDITAR VENTA  ->  PUT /api/sales/:id   (TRANSACCIÓN)
BEGIN;

-- 4a. Cabecera. T1 = sales.  $1 = client_id, $2 = payment_method, $3 = id
UPDATE vetcare.sales AS T1
SET    client_id      = $1,
       payment_method = $2
WHERE  T1.id = $3
RETURNING T1.*;

-- 4b. Se borran las líneas anteriores... T1 = sale_items.  $1 = id de la venta
DELETE FROM vetcare.sale_items AS T1
WHERE  T1.sale_id = $1;

-- 4c. ...y se insertan las nuevas (una vez por producto, igual que 3b).
INSERT INTO vetcare.sale_items AS T1 (sale_id, product_id, quantity, unit_price)
VALUES ($1, $2, $3, $4)
RETURNING T1.*;

COMMIT;


-- 5. ANULAR VENTA  ->  DELETE /api/sales/:id   (TRANSACCIÓN)
-- Primero las líneas (hijas) y luego la cabecera (madre), porque
-- sale_items tiene una llave foránea hacia sales.
BEGIN;

-- 5a. T1 = sale_items.  $1 = id de la venta
DELETE FROM vetcare.sale_items AS T1
WHERE  T1.sale_id = $1;

-- 5b. T1 = sales.  $1 = id de la venta
DELETE FROM vetcare.sales AS T1
WHERE  T1.id = $1
RETURNING T1.id;

COMMIT;