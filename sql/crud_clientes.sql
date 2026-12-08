-- =====================================================================
--  VetCare - Equipo 5 (tabla vetcare.clients)
--  sql/crud_clientes.sql
--  Las 5 consultas del CRUD, tal como las ejecuta el backend en
--  src/models/client.model.js. Los $1, $2... son los parámetros:
--  sus valores viajan aparte del SQL (nunca se concatena texto).
--  Alias de tablas: T1, T2, ... en el orden en que aparecen.
-- =====================================================================

-- 1. LISTAR Y BUSCAR CLIENTES  ->  GET /api/clients  y  GET /api/clients?q=texto
-- T1 = clients, T2 = pets.
-- LEFT JOIN a pets para contar las mascotas de cada cliente, incluidos los
-- que no tienen ninguna (COUNT(T2.id) ignora los NULL y les da 0).
-- $1 = patrón de búsqueda (por ejemplo '%gabriela%') o NULL para traer todos.
SELECT T1.id,
       T1.document_number,
       T1.first_name,
       T1.last_name,
       CONCAT(T1.first_name, ' ', T1.last_name) AS full_name,
       T1.phone,
       T1.email,
       T1.address,
       T1.city,
       T1.created_at,
       COUNT(T2.id)::int AS total_pets
FROM   vetcare.clients T1
LEFT JOIN vetcare.pets T2 ON T2.client_id = T1.id
WHERE  $1::text IS NULL
   OR  T1.first_name      ILIKE $1
   OR  T1.last_name       ILIKE $1
   OR  T1.document_number ILIKE $1
GROUP  BY T1.id
ORDER  BY T1.id;


-- 2. VER UN CLIENTE  ->  GET /api/clients/:id
-- T1 = clients. Se usa para llenar el formulario antes de editar.  $1 = id
SELECT T1.id, T1.document_number, T1.first_name, T1.last_name,
       T1.phone, T1.email, T1.address, T1.city, T1.created_at
FROM   vetcare.clients T1
WHERE  T1.id = $1;


-- 3. CREAR UN CLIENTE  ->  POST /api/clients
-- T1 = clients. RETURNING devuelve la fila creada (con su id y created_at).
-- Error 23505 si el documento o el correo ya existen (UNIQUE).
INSERT INTO vetcare.clients AS T1
       (document_number, first_name, last_name, phone, email, address, city)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING T1.*;


-- 4. EDITAR UN CLIENTE  ->  PUT /api/clients/:id
-- T1 = clients. $1..$7 = datos del formulario, $8 = id del cliente a editar.
-- En el SET las columnas van sin alias (PostgreSQL no lo permite ahí).
UPDATE vetcare.clients AS T1
SET    document_number = $1,
       first_name      = $2,
       last_name       = $3,
       phone           = $4,
       email           = $5,
       address         = $6,
       city            = $7
WHERE  T1.id = $8
RETURNING T1.*;


-- 5. ELIMINAR UN CLIENTE  ->  DELETE /api/clients/:id
-- T1 = clients. Error 23503 (llave foránea) si tiene mascotas o ventas.  $1 = id
DELETE FROM vetcare.clients AS T1
WHERE  T1.id = $1
RETURNING T1.id;