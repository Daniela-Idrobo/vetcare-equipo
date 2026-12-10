require('dotenv').config();
const path = require('path');
const express = require('express');
const pool = require('./config/pool');

// 1. Importar las rutas de Clientes, Ventas (incluye /api/products y /api/sales) y Reportes
const clientRoutes = require('./routes/client.routes');
const saleRoutes = require('./routes/sale.routes');
const reportRoutes = require('./routes/report.routes');

const app = express();

// Ocultar que usamos Express por seguridad
app.disable('x-powered-by');

const PORT = process.env.PORT || 3000;

app.use(express.json());

// Servir recursos estáticos (CSS, JS, imágenes) desde src/public
app.use(express.static(path.join(__dirname, 'public')));

// Servir vistas HTML principales desde src/views
const viewsDir = path.join(__dirname, 'views');
app.get(['/', '/index.html'], (req, res) => {
  res.sendFile(path.join(viewsDir, 'clients', 'index.html'));
});
app.get('/form.html', (req, res) => {
  res.sendFile(path.join(viewsDir, 'clients', 'form.html'));
});
app.get('/sales.html', (req, res) => {
  res.sendFile(path.join(viewsDir, 'sales', 'sales.html'));
});
app.get('/form-sale.html', (req, res) => {
  res.sendFile(path.join(viewsDir, 'sales', 'form-sale.html'));
});
app.get('/reports.html', (req, res) => {
  res.sendFile(path.join(viewsDir, 'reports', 'reports.html'));
});

app.get('/api', (req, res) => {
  res.json({
    ok: true,
    message: 'API VetCare activa - Equipo 5. Prueba /api/clients, /api/sales, /api/products o /api/reports',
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

// 2. Activar los endpoints para que el frontend pueda consultarlos
app.use('/api/clients', clientRoutes);
app.use('/api', saleRoutes);
app.use('/api/reports', reportRoutes);

// 404 para rutas de API no encontradas
app.use('/api', (req, res) => {
  res.status(404).json({
    ok: false,
    message: 'Endpoint no encontrado en la API de VetCare',
  });
});

// Middleware global de errores
app.use((err, req, res, next) => {
  console.error('Error no controlado en Express:', err);
  res.status(500).json({
    ok: false,
    message: 'Error interno del servidor',
  });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});