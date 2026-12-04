-- ==============================================================================
-- PROYECTO VETCARE - EQUIPO 5 (Tabla: vetcare.clients)
-- Archivo: sql/crud_clientes.sql
-- Contiene las 5 consultas parametrizadas ($1, $2...) utilizadas en el backend.
-- ==============================================================================

-- 1. LISTAR CLIENTES (GET /api/clients)
-- Muestra todos los clientes y usa LEFT JOIN para contar el número de mascotas.
-- La línea comentada de WHERE es la que se añade dinámicamente si hay búsqueda.
SELECT
    T1.id,
    T1.document_number,
    T1.first_name,
    T1.last_name,
    CONCAT(T1.first_name, ' ', T1.last_name) AS full_name,
    T1.phone,
    T1.email,
    T1.address,
    T1.city,
    T1.created_at,
    COUNT(DISTINCT T2.id)::int AS total_pets
FROM vetcare.clients T1
LEFT JOIN vetcare.pets T2 ON T2.client_id = T1.id
-- WHERE T1.first_name ILIKE $1 OR T1.last_name ILIKE $1 OR T1.document_number ILIKE $1
GROUP BY
    T1.id,
    T1.document_number,
    T1.first_name,
    T1.last_name,
    T1.phone,
    T1.email,
    T1.address,
    T1.city,
    T1.created_at
ORDER BY T1.id ASC;


-- 2. OBTENER UN CLIENTE POR ID (GET /api/clients/:id)
-- Utilizada para llenar el formulario antes de editar.
SELECT * FROM vetcare.clients T1 WHERE T1.id = $1;


-- 3. CREAR UN CLIENTE (POST /api/clients)
-- Inserta los datos y retorna el registro creado para actualizar la UI.
INSERT INTO vetcare.clients
(document_number, first_name, last_name, phone, email, address, city)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING *;


-- 4. EDITAR UN CLIENTE (PUT /api/clients/:id)
-- Actualiza los 7 campos permitidos usando el ID en la posición $8.
UPDATE vetcare.clients
SET document_number = $1, 
    first_name = $2, 
    last_name = $3, 
    phone = $4, 
    email = $5, 
    address = $6, 
    city = $7
WHERE id = $8
RETURNING *;


-- 5. ELIMINAR UN CLIENTE (DELETE /api/clients/:id)
-- Elimina físicamente el registro (lanzará error 23503 si tiene mascotas).
DELETE FROM vetcare.clients WHERE id = $1 RETURNING *;