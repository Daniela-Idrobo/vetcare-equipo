-- ==============================================================================
-- PROYECTO VETCARE - EQUIPO 5 (Reportes Clientes)
-- Archivo: sql/reportes_clientes.sql
-- ==============================================================================

-- 1. JOIN de 3 o más tablas
-- ¿Qué clientes han comprado productos, en qué fecha y qué categoría de producto fue?
SELECT 
    T1.first_name, 
    T1.last_name, 
    T2.sold_at, 
    T4.name AS product_name, 
    T5.name AS category_name
FROM vetcare.clients T1
JOIN vetcare.sales T2 ON T1.id = T2.client_id
JOIN vetcare.sale_items T3 ON T2.id = T3.sale_id
JOIN vetcare.products T4 ON T3.product_id = T4.id
JOIN vetcare.categories T5 ON T4.category_id = T5.id;


-- 2. LEFT JOIN
-- ¿Qué clientes están registrados en el sistema pero nunca han agendado una cita para ninguna de sus mascotas?
SELECT 
    T1.document_number,
    T1.first_name, 
    T1.last_name, 
    T2.name AS pet_name
FROM vetcare.clients T1
JOIN vetcare.pets T2 ON T1.id = T2.client_id
LEFT JOIN vetcare.appointments T3 ON T2.id = T3.pet_id
WHERE T3.id IS NULL;


-- 3. Función + GROUP BY
-- ¿Cuántas mascotas hay registradas por cada ciudad de cliente y cuál es su peso promedio?
SELECT 
    T1.city, 
    COUNT(T2.id) AS total_pets, 
    ROUND(AVG(T2.weight_kg), 2) AS avg_weight_kg
FROM vetcare.clients T1
JOIN vetcare.pets T2 ON T1.id = T2.client_id
GROUP BY T1.city;


-- 4. GROUP BY + HAVING
-- ¿Qué clientes han gastado más de $500.000 en total en la tienda de la clínica?
SELECT 
    T1.first_name, 
    T1.last_name, 
    SUM(T3.quantity * T3.unit_price) AS total_spent
FROM vetcare.clients T1
JOIN vetcare.sales T2 ON T1.id = T2.client_id
JOIN vetcare.sale_items T3 ON T2.id = T3.sale_id
GROUP BY 
    T1.id, 
    T1.first_name, 
    T1.last_name
HAVING SUM(T3.quantity * T3.unit_price) > 500000;