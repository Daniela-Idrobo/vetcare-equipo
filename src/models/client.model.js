// ==============================================================================
// PROYECTO VETCARE - EQUIPO 5 (Tabla: vetcare.clients)
// Archivo: src/models/client.model.js
// Contiene las 5 consultas parametrizadas ($1, $2...) utilizadas en el backend.
// ==============================================================================

const pool = require('../config/pool');

const CLIENT_BASE_SELECT = `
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
`;

const CLIENT_GROUP_BY = `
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
    ORDER BY T1.id ASC
`;

// 1. LISTAR CLIENTES (GET /api/clients)
// Muestra todos los clientes y usa LEFT JOIN para contar el número de mascotas.
// Si llega el parámetro de búsqueda (?q=...), añade dinámicamente el filtro WHERE con ILIKE.
async function findAllClients(search = '') {
    const trimmed = search.trim();
    if (trimmed) {
        const pattern = `%${trimmed}%`;
        const sql = `
            ${CLIENT_BASE_SELECT}
            WHERE T1.first_name ILIKE $1
               OR T1.last_name ILIKE $1
               OR T1.document_number ILIKE $1
            ${CLIENT_GROUP_BY}
        `;
        const { rows } = await pool.query(sql, [pattern]);
        return rows;
    }

    const sql = `${CLIENT_BASE_SELECT} ${CLIENT_GROUP_BY}`;
    const { rows } = await pool.query(sql);
    return rows;
}

// 2. OBTENER UN CLIENTE POR ID (GET /api/clients/:id)
// Utilizada para consultar un registro específico y llenar el formulario antes de editar.
async function findClientById(id) {
    const sql = 'SELECT * FROM vetcare.clients T1 WHERE T1.id = $1';
    const { rows } = await pool.query(sql, [id]);
    return rows[0] || null;
}

// 3. CREAR UN CLIENTE (POST /api/clients)
// Inserta los datos de un nuevo cliente y retorna el registro creado para actualizar la UI.
async function createClient({ document_number, first_name, last_name, phone, email, address, city }) {
    const sql = `
        INSERT INTO vetcare.clients
        (document_number, first_name, last_name, phone, email, address, city)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
    `;
    const params = [document_number, first_name, last_name, phone, email, address, city];
    const { rows } = await pool.query(sql, params);
    return rows[0];
}

// 4. EDITAR UN CLIENTE (PUT /api/clients/:id)
// Actualiza los 7 campos permitidos usando el ID en la posición $8.
async function updateClientById(id, { document_number, first_name, last_name, phone, email, address, city }) {
    const sql = `
        UPDATE vetcare.clients
        SET document_number = $1,
            first_name = $2,
            last_name = $3,
            phone = $4,
            email = $5,
            address = $6,
            city = $7
        WHERE id = $8
        RETURNING *
    `;
    const params = [document_number, first_name, last_name, phone, email, address, city, id];
    const { rows } = await pool.query(sql, params);
    return rows[0] || null;
}

// 5. ELIMINAR UN CLIENTE (DELETE /api/clients/:id)
// Elimina físicamente el registro (lanzará error 23503 si tiene mascotas o ventas asociadas).
async function deleteClientById(id) {
    const sql = 'DELETE FROM vetcare.clients WHERE id = $1 RETURNING *';
    const { rows } = await pool.query(sql, [id]);
    return rows[0] || null;
}

module.exports = {
    findAllClients,
    findClientById,
    createClient,
    updateClientById,
    deleteClientById,
};