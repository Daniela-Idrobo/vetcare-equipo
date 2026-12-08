// =====================================================================
//  VetCare - Equipo 5 (tabla vetcare.clients)
//  Modelo de clientes: aquí vive TODO el SQL de la tabla clients.
//  Cada función ejecuta UNA consulta escrita a mano y parametrizada
//  ($1, $2, ...). Los valores viajan aparte del SQL, nunca concatenados.
//  Alias de tablas: T1, T2, ... en el orden en que aparecen.
// =====================================================================

const pool = require('../config/pool');

// 1. LISTAR (GET /api/clients y GET /api/clients?q=texto)
// T1 = clients, T2 = pets.
// LEFT JOIN a pets para contar las mascotas de cada cliente, incluidos
// los que no tienen ninguna (para ellos COUNT(T2.id) da 0).
// Si search es null, la condición "$1::text IS NULL" es verdadera y
// trae todos; si trae texto, filtra por nombre, apellido o documento.
async function findAll(search) {
  const sql = `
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
    ORDER  BY T1.id
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 2. BUSCAR UNO POR ID (GET /api/clients/:id)
// T1 = clients. Se usa para llenar el formulario antes de editar.
async function findById(id) {
  const sql = `
    SELECT T1.id, T1.document_number, T1.first_name, T1.last_name,
           T1.phone, T1.email, T1.address, T1.city, T1.created_at
    FROM   vetcare.clients T1
    WHERE  T1.id = $1
  `;
  const { rows } = await pool.query(sql, [id]);
  return rows[0] || null;
}

// 3. CREAR (POST /api/clients)
// T1 = clients. RETURNING devuelve la fila creada, con su id y created_at.
async function create(client) {
  const sql = `
    INSERT INTO vetcare.clients AS T1
           (document_number, first_name, last_name, phone, email, address, city)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING T1.*
  `;
  const params = [
    client.document_number,
    client.first_name,
    client.last_name,
    client.phone,
    client.email,
    client.address,
    client.city,
  ];
  const { rows } = await pool.query(sql, params);
  return rows[0];
}

// 4. EDITAR (PUT /api/clients/:id)
// T1 = clients. El id va de último, en $8. Si no existe, no se actualiza
// ninguna fila. (En el SET las columnas van sin alias: PostgreSQL no lo permite.)
async function update(id, client) {
  const sql = `
    UPDATE vetcare.clients AS T1
    SET    document_number = $1,
           first_name      = $2,
           last_name       = $3,
           phone           = $4,
           email           = $5,
           address         = $6,
           city            = $7
    WHERE  T1.id = $8
    RETURNING T1.*
  `;
  const params = [
    client.document_number,
    client.first_name,
    client.last_name,
    client.phone,
    client.email,
    client.address,
    client.city,
    id,
  ];
  const { rows } = await pool.query(sql, params);
  return rows[0] || null;
}

// 5. ELIMINAR (DELETE /api/clients/:id)
// T1 = clients. Si el cliente tiene mascotas o ventas, PostgreSQL lo impide
// con el error 23503 (llave foránea) y el controller lo convierte en un mensaje.
async function remove(id) {
  const sql = `
    DELETE FROM vetcare.clients AS T1
    WHERE  T1.id = $1
    RETURNING T1.id
  `;
  const { rows } = await pool.query(sql, [id]);
  return rows[0] || null;
}

module.exports = { findAll, findById, create, update, remove };