// =====================================================================
//  VetCare - Equipo 5 (tablas vetcare.sales + vetcare.sale_items)
//  Controlador de ventas: valida la cabecera y el detalle, invoca el
//  modelo transaccional y traduce errores de PostgreSQL a mensajes claros.
//  Aquí NO hay SQL: todo el SQL está en src/models/sale.model.js y
//  src/models/product.model.js.
// =====================================================================

const saleModel = require('../models/sale.model');
const productModel = require('../models/product.model');

const ALLOWED_PAYMENT_METHODS = new Set(['Efectivo', 'Tarjeta', 'Transferencia']);

// ---------------------------------------------------------------------
// Helpers internos de validación y manejo de errores
// ---------------------------------------------------------------------
function parseId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeDateFilter(rawDate) {
  if (typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();
  if (!trimmed) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : 'INVALID';
}

function normalizeSalePayload(body) {
  const clientId = Number(body?.client_id);
  const paymentMethod = String(body?.payment_method ?? '').trim();
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  if (!Number.isInteger(clientId) || clientId <= 0) {
    return { error: 'Debe seleccionar un cliente válido.', data: null };
  }

  if (!paymentMethod || !ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
    return {
      error: 'Debe seleccionar un método de pago válido (Efectivo, Tarjeta o Transferencia).',
      data: null,
    };
  }

  if (rawItems.length === 0) {
    return {
      error: 'Debe incluir al menos un producto en el detalle de la venta.',
      data: null,
    };
  }

  const normalizedItems = [];
  for (const item of rawItems) {
    const productId = Number(item?.product_id);
    const quantity = Number(item?.quantity);
    const unitPrice = Number(item?.unit_price);

    if (!Number.isInteger(productId) || productId <= 0) {
      return { error: 'Cada fila del detalle debe tener un producto válido.', data: null };
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { error: 'La cantidad de cada producto debe ser un entero mayor a 0.', data: null };
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return { error: 'El precio unitario debe ser un número válido mayor o igual a 0.', data: null };
    }

    normalizedItems.push({
      product_id: productId,
      quantity,
      unit_price: unitPrice,
    });
  }

  return {
    error: null,
    data: {
      client_id: clientId,
      payment_method: paymentMethod,
      items: normalizedItems,
    },
  };
}

function handleSalePgError(err, res, fallbackMessage, statusCode = 500) {
  if (err && err.code === '23503') {
    return res.status(400).json({
      ok: false,
      message:
        'No se pudo completar la operación por una referencia inválida (cliente o producto inexistente) o registros asociados.',
    });
  }
  if (err && err.code === '23502') {
    return res.status(400).json({
      ok: false,
      message: 'Faltan campos obligatorios en la venta o su detalle.',
    });
  }
  if (err && err.code === '23514') {
    return res.status(400).json({
      ok: false,
      message: 'Uno de los valores ingresados incumple una restricción de rango en la base de datos.',
    });
  }
  if (err && err.code === '22P02') {
    return res.status(400).json({
      ok: false,
      message: 'Formato de parámetro inválido en la solicitud.',
    });
  }
  return res.status(statusCode).json({
    ok: false,
    message: fallbackMessage,
  });
}

// ---------------------------------------------------------------------
// Endpoints de catálogo y ventas
// ---------------------------------------------------------------------

// GET /api/products
async function getProducts(req, res) {
  try {
    const rows = await productModel.findAllProducts();
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/products:', err);
    return handleSalePgError(err, res, 'Error al consultar los productos.');
  }
}

// GET /api/sales?q=texto&date=YYYY-MM-DD
async function getAllSales(req, res) {
  const dateFilter = normalizeDateFilter(req.query.date);
  if (dateFilter === 'INVALID') {
    return res.status(400).json({
      ok: false,
      message: 'El filtro de fecha debe tener el formato YYYY-MM-DD.',
    });
  }

  try {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rows = await saleModel.findAllSales(search || null, dateFilter);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/sales:', err);
    return handleSalePgError(err, res, 'Error al consultar las ventas.');
  }
}

// GET /api/sales/:id
async function getSaleById(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de venta inválido.' });
  }

  try {
    const sale = await saleModel.findSaleById(id);
    if (!sale) {
      return res.status(404).json({ ok: false, message: 'Venta no encontrada.' });
    }
    return res.json({ ok: true, data: sale });
  } catch (err) {
    console.error('Error en GET /api/sales/:id:', err);
    return handleSalePgError(err, res, 'Error al obtener la venta.');
  }
}

// POST /api/sales
async function createSale(req, res) {
  const { error, data } = normalizeSalePayload(req.body || {});
  if (error) {
    return res.status(400).json({ ok: false, message: error });
  }

  try {
    const created = await saleModel.createSaleWithItems(data);
    return res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error('Error en POST /api/sales:', err);
    return handleSalePgError(err, res, 'Error al registrar la venta.');
  }
}

// PUT /api/sales/:id
async function updateSale(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de venta inválido.' });
  }

  const { error, data } = normalizeSalePayload(req.body || {});
  if (error) {
    return res.status(400).json({ ok: false, message: error });
  }

  try {
    const updated = await saleModel.updateSaleWithItems(id, data);
    if (!updated) {
      return res.status(404).json({ ok: false, message: 'Venta no encontrada.' });
    }
    return res.json({ ok: true, data: updated });
  } catch (err) {
    console.error('Error en PUT /api/sales/:id:', err);
    return handleSalePgError(err, res, 'Error al actualizar la venta.');
  }
}

// DELETE /api/sales/:id
async function deleteSale(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de venta inválido.' });
  }

  try {
    const deleted = await saleModel.deleteSaleById(id);
    if (!deleted) {
      return res.status(404).json({ ok: false, message: 'Venta no encontrada.' });
    }
    return res.json({ ok: true, message: 'Venta y detalle anulado correctamente.' });
  } catch (err) {
    console.error('Error en DELETE /api/sales/:id:', err);
    return handleSalePgError(err, res, 'Error al anular la venta.');
  }
}

module.exports = {
  getProducts,
  getAllSales,
  getSaleById,
  createSale,
  updateSale,
  deleteSale,
};