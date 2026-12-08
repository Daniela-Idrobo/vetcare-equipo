// =====================================================================
//  VetCare - Equipo 5 (tablas vetcare.sales y vetcare.sale_items)
//  Controlador de ventas: recibe la petición HTTP, valida los datos,
//  coordina la transacción con el modelo y traduce errores de PostgreSQL
//  a mensajes claros.
//  Aquí NO hay SQL: todo el SQL está en src/models/sale.model.js
// =====================================================================

const saleModel = require('../models/sale.model');
const productModel = require('../models/product.model');

// ---------------------------------------------------------------------
// Helpers internos de validación y manejo de errores
// ---------------------------------------------------------------------
function parseId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validateSalePayload(body) {
  const clientId = Number(body.client_id);
  const paymentMethod = typeof body.payment_method === 'string' ? body.payment_method.trim() : '';
  const items = Array.isArray(body.items) ? body.items : [];

  if (!Number.isInteger(clientId) || clientId <= 0) {
    return { error: 'Debe seleccionar un cliente válido.', data: null };
  }
  if (!paymentMethod) {
    return { error: 'Debe seleccionar un método de pago.', data: null };
  }
  if (items.length === 0) {
    return { error: 'La venta debe incluir al menos un producto.', data: null };
  }

  const normalizedItems = [];
  for (const item of items) {
    const productId = Number(item.product_id);
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unit_price);

    if (!Number.isInteger(productId) || productId <= 0) {
      return { error: 'Uno de los productos seleccionados no es válido.', data: null };
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { error: 'La cantidad de cada producto debe ser mayor que cero.', data: null };
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return { error: 'El precio unitario no es válido.', data: null };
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

function handleSalePgError(err, res, fallbackMessage) {
  if (err && err.code === '23503') {
    return res.status(400).json({
      ok: false,
      message: 'El cliente o alguno de los productos especificados no existe en la base de datos.',
    });
  }
  if (err && err.code === '23505') {
    return res.status(400).json({
      ok: false,
      message: 'Ya existe un registro con los mismos datos únicos.',
    });
  }
  if (err && err.code === '23514') {
    return res.status(400).json({
      ok: false,
      message: 'Método de pago no permitido. Use Efectivo, Tarjeta, Transferencia o Nequi.',
    });
  }
  if (err && err.code === '22P02') {
    return res.status(400).json({
      ok: false,
      message: 'Uno de los valores enviados tiene un formato inválido.',
    });
  }
  return res.status(500).json({
    ok: false,
    message: fallbackMessage,
  });
}

// ---------------------------------------------------------------------
// Catálogo para formulario de ventas
// ---------------------------------------------------------------------

// GET /api/products
async function getAllProducts(req, res) {
  try {
    const rows = await productModel.findAllProducts();
    return res.json({ ok: true, data: rows });
  } catch (err) {
    console.error('Error en GET /api/products:', err);
    return handleSalePgError(err, res, 'Error al obtener los productos.');
  }
}

// ---------------------------------------------------------------------
// Endpoints CRUD de ventas
// ---------------------------------------------------------------------

// GET /api/sales?q=texto
async function getAllSales(req, res) {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rows = await saleModel.findAllSales(search || null);
    return res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    console.error('Error en GET /api/sales:', err);
    return handleSalePgError(err, res, 'Error al obtener las ventas.');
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
  const { error, data } = validateSalePayload(req.body || {});
  if (error) {
    return res.status(400).json({ ok: false, message: error });
  }

  try {
    const createdSale = await saleModel.createSaleWithItems(data);
    return res.status(201).json({
      ok: true,
      message: 'Venta registrada correctamente.',
      saleId: createdSale.id,
      data: createdSale,
    });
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

  const { error, data } = validateSalePayload(req.body || {});
  if (error) {
    return res.status(400).json({ ok: false, message: error });
  }

  try {
    const updatedSale = await saleModel.updateSaleWithItems(id, data);
    if (!updatedSale) {
      return res.status(404).json({ ok: false, message: 'Venta no encontrada.' });
    }
    return res.json({
      ok: true,
      message: 'Venta actualizada correctamente.',
      data: updatedSale,
    });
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
    const deletedSale = await saleModel.deleteSaleById(id);
    if (!deletedSale) {
      return res.status(404).json({ ok: false, message: 'Venta no encontrada.' });
    }
    return res.json({ ok: true, message: 'Venta eliminada correctamente.' });
  } catch (err) {
    console.error('Error en DELETE /api/sales/:id:', err);
    return handleSalePgError(err, res, 'Error al eliminar la venta.');
  }
}

module.exports = {
  getAllProducts,
  getAllSales,
  getSaleById,
  createSale,
  updateSale,
  deleteSale,
};