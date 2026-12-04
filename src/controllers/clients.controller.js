const pool = require('../db/pool');

// GET /api/clients
async function getAllClients(req, res) {
  try {
    const { q } = req.query;
    let sql = `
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
    const params = [];

    // Si el usuario escribe en el buscador
    if (q) {
      sql += ` WHERE T1.first_name ILIKE $1 OR T1.last_name ILIKE $1 OR T1.document_number ILIKE $1 `;
      params.push(`%${q}%`);
    }

    sql += `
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

    const { rows } = await pool.query(sql, params);

    res.json({
      ok: true,
      total: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error('Error en GET /api/clients:', err);
    res.status(500).json({ ok: false, error: 'Error al consultar vetcare.clients' });
  }
}

// GET /api/clients/:id
async function getClientById(req, res) {
  try {
    const sql = `SELECT * FROM vetcare.clients WHERE id = $1`;
    const { rows } = await pool.query(sql, [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (err) {
    console.error('Error en GET /api/clients/:id:', err);
    res.status(500).json({ ok: false, error: 'Error al obtener el cliente' });
  }
}

// POST /api/clients
async function createClient(req, res) {
  const { document_number, first_name, last_name, phone, email, address, city } = req.body;
  try {
    const sql = `
      INSERT INTO vetcare.clients
      (document_number, first_name, last_name, phone, email, address, city)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const { rows } = await pool.query(sql, [document_number, first_name, last_name, phone, email, address, city]);

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (err) {
    // Reto de validación: Documento y correo únicos
    if (err.code === '23505') {
      return res.status(400).json({ ok: false, message: 'El documento o correo ya está registrado.' });
    }
    console.error('Error en POST /api/clients:', err);
    res.status(500).json({ ok: false, error: 'Error al crear el cliente' });
  }
}

// PUT /api/clients/:id
async function updateClient(req, res) {
  const { document_number, first_name, last_name, phone, email, address, city } = req.body;
  try {
    const sql = `
      UPDATE vetcare.clients
      SET document_number = $1, first_name = $2, last_name = $3, phone = $4, email = $5, address = $6, city = $7
      WHERE id = $8
      RETURNING *
    `;
    const { rows } = await pool.query(sql, [document_number, first_name, last_name, phone, email, address, city, req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ ok: false, message: 'El documento o correo ya está registrado por otro cliente.' });
    }
    console.error('Error en PUT /api/clients:', err);
    res.status(500).json({ ok: false, error: 'Error al actualizar el cliente' });
  }
}

// DELETE /api/clients/:id
async function deleteClient(req, res) {
  try {
    const sql = `DELETE FROM vetcare.clients WHERE id = $1 RETURNING *`;
    const { rows } = await pool.query(sql, [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado' });
    }

    res.json({ ok: true, message: 'Cliente eliminado correctamente' });
  } catch (err) {
    // Error si el cliente tiene mascotas
    if (err.code === '23503') {
      return res.status(400).json({ ok: false, message: 'No se puede eliminar: el cliente tiene mascotas registradas.' });
    }
    console.error('Error en DELETE /api/clients:', err);
    res.status(500).json({ ok: false, error: 'Error al eliminar el cliente' });
  }
}

module.exports = {
  getAllClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient
};