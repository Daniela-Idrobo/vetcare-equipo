require('dotenv').config();
const express = require('express');
const pool = require('./db/pool');
const clientsRoutes = require('./routes/clients.routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    ok: true,
    message: 'API VetCare activa - Equipo 5 (clients). Prueba /api/clients',
  });
});

app.get('/api/health', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT current_user AS usuario, current_database() AS base_datos, current_schema() AS esquema'
    );
    res.json({
      ok: true,
      conexion: rows[0],
    });
  } catch (err) {
    console.error('Error en /api/health:', err);
    res.status(500).json({
      ok: false,
      error: 'Fallo de conexion a Neon',
    });
  }
});

app.use('/api', clientsRoutes);

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});