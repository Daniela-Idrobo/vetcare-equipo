-- =====================================================================
--  VetCare - Equipo 5 (tabla vetcare.clients)
--  sql/crud_clientes.sql
--  Las 5 consultas del CRUD, tal como las ejecuta el backend en
--  src/models/client.model.js. Los $1, $2... son los parámetros:
--  sus valores viajan aparte del SQL (nunca se concatena texto).
-- =====================================================================

-- 1. LISTAR Y BUSCAR CLIENTES  ->  GET /api/clients  y  GET /api/clients?q=texto
-- LEFT JOIN a pets para contar las mascotas de cada cliente, incluidos los
-- que no tienen ninguna (COUNT(p.id) ignora los NULL y les da 0).
-- $1 = patrón de búsqueda (por ejemplo '%gabriela%') o NULL para traer todos.
SELECT c.id,
       c.document_number,
       c.first_name,
       c.last_name,
       CONCAT(c.first_name, ' ', c.last_name) AS full_name,
       c.phone,
       c.email,
       c.address,
       c.city,
       c.created_at,
       COUNT(p.id)::int AS total_pets
FROM   vetcare.clients c
LEFT JOIN vetcare.pets p ON p.client_id = c.id
WHERE  $1::text IS NULL
   OR  c.first_name      ILIKE $1
   OR  c.last_name       ILIKE $1
   OR  c.document_number ILIKE $1
GROUP  BY c.id
ORDER  BY c.id;


-- 2. VER UN CLIENTE  ->  GET /api/clients/:id
-- Se usa para llenar el formulario antes de editar.  $1 = id
SELECT id, document_number, first_name, last_name,
       phone, email, address, city, created_at
FROM   vetcare.clients
WHERE  id = $1;


-- 3. CREAR UN CLIENTE  ->  POST /api/clients
-- RETURNING * devuelve la fila creada (con su id y created_at).
-- Error 23505 si el documento o el correo ya existen (UNIQUE).
INSERT INTO vetcare.clients
       (document_number, first_name, last_name, phone, email, address, city)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING *;


-- 4. EDITAR UN CLIENTE  ->  PUT /api/clients/:id
-- $1..$7 = datos del formulario, $8 = id del cliente a editar.
UPDATE vetcare.clients
SET    document_number = $1,
       first_name      = $2,
       last_name       = $3,
       phone           = $4,
       email           = $5,
       address         = $6,
       city            = $7
WHERE  id = $8
RETURNING *;


-- 5. ELIMINAR UN CLIENTE  ->  DELETE /api/clients/:id
-- Error 23503 (llave foránea) si el cliente tiene mascotas o ventas.  $1 = id
DELETE FROM vetcare.clients
WHERE  id = $1
RETURNING id;