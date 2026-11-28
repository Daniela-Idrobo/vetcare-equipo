require('dotenv').config();
const express = require('express');
const { pool } = require('./db/pool');
const listadoRoutes = require('./routes/listado.routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT current_user AS usuario, current_database() AS base_datos, current_schema() AS esquema'
    );
    res.json({ ok: true, conexion: rows[0] });
  } catch (error) {
    console.error('Error en /api/health:', error);
    res.status(500).json({ ok: false, error: 'Fallo de conexión a Neon' });
  }
});

app.use('/api', listadoRoutes);

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
