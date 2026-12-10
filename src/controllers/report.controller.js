// =====================================================================
//  VetCare - Equipo 5 (Reportes de Clientes y Ventas)
//  Controlador de reportes: recibe la petición HTTP, lee parámetros
//  opcionales de filtro/umbral, llama al modelo y responde en JSON.
//  Aquí NO hay SQL: todo el SQL vive en los modelos de reportes.
// =====================================================================

const clientReportModel = require('../models/clientReport.model');
const saleReportModel = require('../models/saleReport.model');

// ---------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------
function parseSearch(rawQuery) {
  if (typeof rawQuery !== 'string') return null;
  const trimmed = rawQuery.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parsePositiveNumber(rawValue, fallback) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const num = Number(rawValue);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function handleReportPgError(err, res, fallbackMessage) {
  if (err && err.code === '22P02') {
    return res.status(400).json({
      ok: false,
      message: 'Formato de parámetro inválido en la consulta del reporte.',
    });
  }
  return res.status(500).json({
    ok: false,
    message: fallbackMessage,
  });
}

// ---------------------------------------------------------------------
// 1. Reportes de Clientes (sql/reportes_clientes.sql)
// ---------------------------------------------------------------------

// GET /api/reports/clients/purchases?q=...
async function getClientPurchases(req, res) {
  try {
    const search = parseSearch(req.query.q);
    const rows = await clientReportModel.findClientPurchases(search);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/clients/purchases:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de compras por cliente.');
  }
}

// GET /api/reports/clients/without-appointments?q=...
async function getClientsWithoutAppointments(req, res) {
  try {
    const search = parseSearch(req.query.q);
    const rows = await clientReportModel.findClientsWithoutAppointments(search);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/clients/without-appointments:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de clientes sin citas.');
  }
}

// GET /api/reports/clients/pets-by-city?q=...
async function getPetsByClientCity(req, res) {
  try {
    const search = parseSearch(req.query.q);
    const rows = await clientReportModel.findPetsByClientCity(search);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/clients/pets-by-city:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de mascotas por ciudad.');
  }
}

// GET /api/reports/clients/top-spenders?minSpent=500000&q=...
async function getTopSpendingClients(req, res) {
  const minSpent = parsePositiveNumber(req.query.minSpent, 500000);
  if (minSpent === null) {
    return res.status(400).json({
      ok: false,
      message: 'El parámetro minSpent debe ser un número válido mayor o igual a 0.',
    });
  }

  try {
    const search = parseSearch(req.query.q);
    const rows = await clientReportModel.findTopSpendingClients({ minSpent, search });
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/clients/top-spenders:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de clientes con mayor gasto.');
  }
}

// ---------------------------------------------------------------------
// 2. Reportes de Ventas (sql/reportes_sales.sql)
// ---------------------------------------------------------------------

// GET /api/reports/sales/traceability?q=...
async function getSalesTraceability(req, res) {
  try {
    const search = parseSearch(req.query.q);
    const rows = await saleReportModel.findSalesTraceability(search);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/sales/traceability:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de trazabilidad de ventas.');
  }
}

// GET /api/reports/sales/unsold-products?q=...
async function getUnsoldProducts(req, res) {
  try {
    const search = parseSearch(req.query.q);
    const rows = await saleReportModel.findUnsoldProducts(search);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/sales/unsold-products:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de productos sin ventas.');
  }
}

// GET /api/reports/sales/product-performance?q=...
async function getProductPerformance(req, res) {
  try {
    const search = parseSearch(req.query.q);
    const rows = await saleReportModel.findProductPerformance(search);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/sales/product-performance:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de desempeño de productos.');
  }
}

// GET /api/reports/sales/high-value?minItems=3&minAmount=200000&q=...
async function getHighValueSales(req, res) {
  const minItems = parsePositiveNumber(req.query.minItems, 3);
  const minAmount = parsePositiveNumber(req.query.minAmount, 200000);

  if (minItems === null || minAmount === null) {
    return res.status(400).json({
      ok: false,
      message: 'Los parámetros minItems y minAmount deben ser números válidos mayores o iguales a 0.',
    });
  }

  try {
    const search = parseSearch(req.query.q);
    const rows = await saleReportModel.findHighValueSales({ minItems, minAmount, search });
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/reports/sales/high-value:', err);
    return handleReportPgError(err, res, 'Error al generar el reporte de ventas de alto valor.');
  }
}

module.exports = {
  getClientPurchases,
  getClientsWithoutAppointments,
  getPetsByClientCity,
  getTopSpendingClients,
  getSalesTraceability,
  getUnsoldProducts,
  getProductPerformance,
  getHighValueSales,
};