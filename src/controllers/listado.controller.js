const { pool } = require('../db/pool');

const obtenerListado = async (req, res) => {
  try {
    const sql = `
      SELECT
        p.id,
        p.name AS pet_name,
        p.sex,
        p.birth_date,
        p.weight_kg,
        p.color,
        p.is_active,
        c.first_name || ' ' || c.last_name AS owner_name,
        c.phone AS owner_phone,
        b.name AS breed_name,
        s.name AS species_name
      FROM vetcare.pets p
      INNER JOIN vetcare.clients c ON p.client_id = c.id
      INNER JOIN vetcare.breeds b ON p.breed_id = b.id
      INNER JOIN vetcare.species s ON b.species_id = s.id
      ORDER BY p.id ASC;
    `;

    const { rows } = await pool.query(sql);

    res.status(200).json({
      ok: true,
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error('Error en obtenerListado:', error);
    res.status(500).json({
      ok: false,
      error: 'Error al consultar la base de datos',
    });
  }
};

module.exports = { obtenerListado };
