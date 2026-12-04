-- ==============================================================================
-- PROYECTO VETCARE - EQUIPO 5 (Tabla: vetcare.sales + vetcare.sale_items)
-- Archivo: sql/crud_sales.sql
-- Contiene las 5 operaciones CRUD parametrizadas ($1, $2...) utilizadas en el backend.
-- ==============================================================================

-- 1. LISTAR VENTAS (GET /api/sales)
-- Muestra todas las ventas, el cliente y el total calculado.
-- La línea comentada de WHERE es la que se añade dinámicamente si hay búsqueda.
SELECT 
    T1.id,
    T1.sold_at,
    T1.payment_method,
    T2.first_name || ' ' || T2.last_name AS client_name,
    T2.document_number,
    SUM(T3.quantity * T3.unit_price) AS total_amount,
    COUNT(T3.product_id) AS total_products
FROM vetcare.sales T1
JOIN vetcare.clients T2 ON T1.client_id = T2.id
LEFT JOIN vetcare.sale_items T3 ON T1.id = T3.sale_id
-- WHERE T2.first_name ILIKE $1 OR T2.last_name ILIKE $1 OR T2.document_number ILIKE $1
GROUP BY 
    T1.id, 
    T1.sold_at, 
    T1.payment_method, 
    T2.first_name, 
    T2.last_name, 
    T2.document_number 
ORDER BY T1.sold_at DESC;


-- 2. OBTENER UNA VENTA Y SUS DETALLES (GET /api/sales/:id)
-- Son dos consultas separadas en el backend para armar el objeto JSON.
-- Consulta A: Cabecera
SELECT * FROM vetcare.sales WHERE id = $1;

-- Consulta B: Detalles
SELECT 
    T1.*, 
    T2.name AS product_name 
FROM vetcare.sale_items T1 
JOIN vetcare.products T2 ON T1.product_id = T2.id 
WHERE T1.sale_id = $1;


-- 3. CREAR VENTA (POST /api/sales) - [REQUIERE TRANSACCIÓN BEGIN/COMMIT]
-- Cabecera
INSERT INTO vetcare.sales (client_id, payment_method) 
VALUES ($1, $2) RETURNING id;

-- Detalle (Se ejecuta en un bucle por cada producto)
INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price) 
VALUES ($1, $2, $3, $4);


-- 4. ACTUALIZAR VENTA (PUT /api/sales/:id) - [REQUIERE TRANSACCIÓN BEGIN/COMMIT]
-- Cabecera
UPDATE vetcare.sales 
SET client_id = $1, payment_method = $2 
WHERE id = $3 RETURNING *;

-- Detalle (Se borran los anteriores y se insertan los nuevos)
DELETE FROM vetcare.sale_items WHERE sale_id = $1;
INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price) 
VALUES ($1, $2, $3, $4);


-- 5. ELIMINAR VENTA (DELETE /api/sales/:id) - [REQUIERE TRANSACCIÓN BEGIN/COMMIT]
-- Primero eliminar hijos y luego el padre
DELETE FROM vetcare.sale_items WHERE sale_id = $1;
DELETE FROM vetcare.sales WHERE id = $1 RETURNING *;