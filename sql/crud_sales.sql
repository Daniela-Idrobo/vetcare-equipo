-- =====================================================================
--  VetCare - Equipo 5 (tablas vetcare.sales + vetcare.sale_items)
--  sql/crud_sales.sql
--  Las consultas del CRUD de ventas, tal como las ejecuta el backend en
--  src/models/sale.model.js y src/models/product.model.js.
--  Los $1, $2... son los parámetros: sus valores viajan aparte del SQL.
-- =====================================================================

-- 0. CATÁLOGO DE PRODUCTOS  ->  GET /api/products
-- Llena la lista desplegable del formulario de ventas (solo productos activos).
SELECT id, sku, name, sale_price, stock
FROM   vetcare.products
WHERE  is_active = TRUE
ORDER  BY name;


-- 1. LISTAR Y BUSCAR VENTAS  ->  GET /api/sales  y  GET /api/sales?q=texto
-- JOIN con clients para el nombre del cliente; LEFT JOIN con sale_items
-- para calcular el total y la cantidad de productos de cada venta.
-- $1 = patrón de búsqueda (por ejemplo '%gabriela%') o NULL para traer todas.
SELECT s.id,
       s.sold_at,
       s.payment_method,
       CONCAT(c.first_name, ' ', c.last_name)        AS client_name,
       c.document_number,
       COALESCE(SUM(si.quantity * si.unit_price), 0) AS total_amount,
       COUNT(si.id)::int                             AS total_products
FROM   vetcare.sales s
JOIN   vetcare.clients c ON c.id = s.client_id
LEFT JOIN vetcare.sale_items si ON si.sale_id = s.id
WHERE  $1::text IS NULL
   OR  c.first_name      ILIKE $1
   OR  c.last_name       ILIKE $1
   OR  c.document_number ILIKE $1
GROUP  BY s.id, c.id
ORDER  BY s.sold_at DESC;


-- 2. VER UNA VENTA CON SU DETALLE  ->  GET /api/sales/:id
-- 2a. Cabecera.  $1 = id de la venta
SELECT id, client_id, sold_at, payment_method
FROM   vetcare.sales
WHERE  id = $1;

-- 2b. Líneas de la venta, con el nombre de cada producto.  $1 = id de la venta
SELECT si.id,
       si.product_id,
       p.name AS product_name,
       si.quantity,
       si.unit_price
FROM   vetcare.sale_items si
JOIN   vetcare.products   p ON p.id = si.product_id
WHERE  si.sale_id = $1
ORDER  BY si.id;


-- 3. CREAR VENTA  ->  POST /api/sales   (TRANSACCIÓN)
-- La cabecera y sus líneas se guardan juntas: si una línea falla,
-- ROLLBACK deshace también la cabecera.
BEGIN;

-- 3a. Cabecera.  $1 = client_id, $2 = payment_method
INSERT INTO vetcare.sales (client_id, payment_method)
VALUES ($1, $2)
RETURNING *;

-- 3b. Una vez por cada producto de la venta.
--     $1 = sale_id, $2 = product_id, $3 = quantity, $4 = unit_price
INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price)
VALUES ($1, $2, $3, $4)
RETURNING *;

COMMIT;     -- si todo salió bien  (si algo falla: ROLLBACK;)


-- 4. EDITAR VENTA  ->  PUT /api/sales/:id   (TRANSACCIÓN)
BEGIN;

-- 4a. Cabecera.  $1 = client_id, $2 = payment_method, $3 = id de la venta
UPDATE vetcare.sales
SET    client_id      = $1,
       payment_method = $2
WHERE  id = $3
RETURNING *;

-- 4b. Se borran las líneas anteriores...  $1 = id de la venta
DELETE FROM vetcare.sale_items
WHERE  sale_id = $1;

-- 4c. ...y se insertan las nuevas (una vez por producto, igual que 3b).
INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price)
VALUES ($1, $2, $3, $4)
RETURNING *;

COMMIT;


-- 5. ANULAR VENTA  ->  DELETE /api/sales/:id   (TRANSACCIÓN)
-- Primero las líneas (hijas) y luego la cabecera (madre), porque
-- sale_items tiene una llave foránea hacia sales.
BEGIN;

-- 5a.  $1 = id de la venta
DELETE FROM vetcare.sale_items
WHERE  sale_id = $1;

-- 5b.  $1 = id de la venta
DELETE FROM vetcare.sales
WHERE  id = $1
RETURNING id;

COMMIT;