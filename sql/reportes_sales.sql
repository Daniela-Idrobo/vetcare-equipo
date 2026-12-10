-- ==============================================================================
-- PROYECTO VETCARE - EQUIPO 5 (Reportes)
-- Archivo: sql/reportes_sales.sql
-- Contiene las 4 preguntas de negocio de nivel avanzado (Ventas y Detalles).
-- ==============================================================================

-- 1. JOIN de 3 o más tablas
-- Pregunta: ¿Qué productos se han vendido, en qué fecha, a qué cliente y cuál fue el proveedor de ese producto?
-- Justificación: Cruza 5 tablas (sales, sale_items, products, suppliers, clients) para tener trazabilidad completa de un ítem vendido.
SELECT 
    T1.sold_at,
    T4.first_name || ' ' || T4.last_name AS client_name,
    T3.name AS product_name,
    T2.quantity,
    T5.name AS supplier_name
FROM vetcare.sales T1
JOIN vetcare.sale_items T2 ON T1.id = T2.sale_id
JOIN vetcare.products T3 ON T2.product_id = T3.id
JOIN vetcare.clients T4 ON T1.client_id = T4.id
JOIN vetcare.suppliers T5 ON T3.supplier_id = T5.id
ORDER BY T1.sold_at DESC;


-- 2. LEFT JOIN
-- Pregunta: ¿Qué productos del catálogo están disponibles en inventario pero nunca se han vendido?
-- Justificación: Ayuda a identificar inventario estancado o productos que no tienen salida cruzando productos con el historial de ventas.
SELECT 
    T1.id AS product_id,
    T1.name AS product_name,
    T1.stock,
    T1.sale_price
FROM vetcare.products T1
LEFT JOIN vetcare.sale_items T2 ON T1.id = T2.product_id
WHERE T2.sale_id IS NULL AND T1.stock > 0;


-- 3. Función + GROUP BY
-- Pregunta: ¿Cuál es el volumen total vendido y el precio promedio de venta histórico para cada producto?
-- Justificación: Permite analizar el rendimiento de cada producto en la tienda sumando las cantidades y promediando los precios.
SELECT 
    T2.name AS product_name,
    SUM(T1.quantity) AS total_units_sold,
    ROUND(AVG(T1.unit_price), 2) AS average_selling_price
FROM vetcare.sale_items T1
JOIN vetcare.products T2 ON T1.product_id = T2.id
GROUP BY 
    T2.id,
    T2.name
ORDER BY total_units_sold DESC;


-- 4. GROUP BY + HAVING
-- Pregunta: ¿Cuáles son las facturas (ventas) "Mayoristas" o de alto valor que incluyen más de 3 tipos de productos diferentes o cuyo total supere los $200.000?
-- Justificación: Detecta transacciones grandes para auditoría o para fidelizar a los clientes que hacen compras grandes en un solo recibo.
SELECT 
    T1.id AS sale_id,
    T2.first_name || ' ' || T2.last_name AS client_name,
    T1.sold_at,
    COUNT(T3.product_id) AS distinct_products_bought,
    SUM(T3.quantity * T3.unit_price) AS sale_total_value
FROM vetcare.sales T1
JOIN vetcare.clients T2 ON T1.client_id = T2.id
JOIN vetcare.sale_items T3 ON T1.id = T3.sale_id
GROUP BY 
    T1.id,
    T2.first_name,
    T2.last_name,
    T1.sold_at
HAVING COUNT(T3.product_id) > 3 OR SUM(T3.quantity * T3.unit_price) > 200000
ORDER BY sale_total_value DESC;