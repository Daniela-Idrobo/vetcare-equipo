// =====================================================================
//  VetCare - Equipo 5 (tabla vetcare.clients)
//  Modelo de clientes: aquí vive TODO el SQL de la tabla clients.
//  Cada función ejecuta UNA consulta escrita a mano y parametrizada
//  ($1, $2, ...). Los valores viajan aparte del SQL, nunca concatenados.
// =====================================================================

const pool = require('../config/pool');

// 1. LISTAR (GET /api/clients y GET /api/clients?q=texto)
// LEFT JOIN a pets para contar las mascotas de cada cliente, incluidos
// los que no tienen ninguna (para ellos COUNT(p.id) da 0).
// Si search es null, la condición "$1::text IS NULL" es verdadera y
// trae todos; si trae texto, filtra por nombre, apellido o documento.
async function findAll(search) {
  const sql = `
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
    ORDER  BY c.id
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 2. BUSCAR UNO POR ID (GET /api/clients/:id)
// Se usa para llenar el formulario antes de editar.
async function findById(id) {
  const sql = `
    SELECT id, document_number, first_name, last_name,
           phone, email, address, city, created_at
    FROM   vetcare.clients
    WHERE  id = $1
  `;
  const { rows } = await pool.query(sql, [id]);
  return rows[0] || null;
}

// 3. CREAR (POST /api/clients)
// RETURNING * devuelve la fila recién creada, con su id y created_at.
async function create(client) {
  const sql = `
    INSERT INTO vetcare.clients
           (document_number, first_name, last_name, phone, email, address, city)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *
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
// El id va de último, en $8. Si no existe, no se actualiza ninguna fila.
async function update(id, client) {
  const sql = `
    UPDATE vetcare.clients
    SET    document_number = $1,
           first_name      = $2,
           last_name       = $3,
           phone           = $4,
           email           = $5,
           address         = $6,
           city            = $7
    WHERE  id = $8
    RETURNING *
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
// Si el cliente tiene mascotas o ventas, PostgreSQL lo impide con el
// error 23503 (llave foránea) y el controller lo convierte en un mensaje.
async function remove(id) {
  const sql = `
    DELETE FROM vetcare.clients
    WHERE  id = $1
    RETURNING id
  `;
  const { rows } = await pool.query(sql, [id]);
  return rows[0] || null;
}

module.exports = { findAll, findById, create, update, remove };