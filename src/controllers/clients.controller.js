const pool = require('../db/pool');

async function getClients(req, res) {
  try {
    const sql = `
      SELECT
        c.id,
        c.document_number,
        c.first_name,
        c.last_name,
        CONCAT(c.first_name, ' ', c.last_name) AS full_name,
        c.phone,
        c.email,
        c.address,
        c.city,
        c.created_at,
        COUNT(DISTINCT p.id)::int AS total_pets
      FROM vetcare.clients c
      LEFT JOIN vetcare.pets p ON p.client_id = c.id
      GROUP BY
        c.id,
        c.document_number,
        c.first_name,
        c.last_name,
        c.phone,
        c.email,
        c.address,
        c.city,
        c.created_at
      ORDER BY c.id ASC
    `;

    const { rows } = await pool.query(sql);

    res.json({
      ok: true,
      total: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error('Error en GET /api/clients:', err);
    res.status(500).json({
      ok: false,
      error: 'Error al consultar vetcare.clients',
    });
  }
}

module.exports = { getClients };