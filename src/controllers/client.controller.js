// =====================================================================
//  VetCare - Equipo 5 (tabla vetcare.clients)
//  Controlador de clientes: recibe la petición HTTP, valida los datos,
//  llama al modelo y traduce los errores de PostgreSQL a mensajes claros.
//  Aquí NO hay SQL: todo el SQL está en src/models/client.model.js
// =====================================================================

const clientModel = require('../models/client.model');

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

function normalizeClientPayload(body, { isUpdate = false } = {}) {
  const { document_number, first_name, last_name, phone, email, address, city } = body;

  const doc = String(document_number ?? '').trim();
  const firstName = String(first_name ?? '').trim();
  const lastName = String(last_name ?? '').trim();
  const phoneTrim = String(phone ?? '').trim();
  const emailTrim = String(email ?? '').trim();
  const addressTrim = String(address ?? '').trim();
  const cityTrim = String(city ?? '').trim();

  if ((!isUpdate && !doc) || !firstName || !lastName || !phoneTrim || !cityTrim) {
    return {
      error: isUpdate
        ? 'Los nombres, apellidos, teléfono y ciudad son obligatorios.'
        : 'El documento, nombre, apellido, teléfono y ciudad son obligatorios.',
      data: null,
    };
  }

  return {
    error: null,
    data: {
      document_number: doc || null,
      first_name: firstName,
      last_name: lastName,
      phone: phoneTrim,
      email: emailTrim || null,
      address: addressTrim || null,
      city: cityTrim,
    },
  };
}

function handlePgError(err, res, fallbackMessage, statusCode = 500) {
  if (err && err.code === '23505') {
    return res.status(400).json({
      ok: false,
      message: 'El número de documento o correo electrónico ya está registrado.',
    });
  }
  if (err && err.code === '23503') {
    return res.status(400).json({
      ok: false,
      message:
        'No se puede completar la operación porque el cliente tiene registros asociados (como mascotas).',
    });
  }
  if (err && err.code === '23502') {
    return res.status(400).json({
      ok: false,
      message: 'Faltan campos obligatorios.',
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
// Endpoints CRUD de clientes
// ---------------------------------------------------------------------

// GET /api/clients?q=texto&date=YYYY-MM-DD
async function getAllClients(req, res) {
  const dateFilter = normalizeDateFilter(req.query.date);
  if (dateFilter === 'INVALID') {
    return res.status(400).json({
      ok: false,
      message: 'El filtro de fecha debe tener el formato YYYY-MM-DD.',
    });
  }

  try {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rows = await clientModel.findAll(search || null, dateFilter);

    return res.json({
      ok: true,
      total: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error('Error en GET /api/clients:', err);
    return handlePgError(err, res, 'Error al consultar los clientes.');
  }
}

// GET /api/clients/:id
async function getClientById(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });
  }

  try {
    const client = await clientModel.findById(id);
    if (!client) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    }

    return res.json({ ok: true, data: client });
  } catch (err) {
    console.error('Error en GET /api/clients/:id:', err);
    return handlePgError(err, res, 'Error al obtener el cliente.');
  }
}

// POST /api/clients
async function createClient(req, res) {
  const { error, data } = normalizeClientPayload(req.body || {}, { isUpdate: false });
  if (error) {
    return res.status(400).json({ ok: false, message: error });
  }

  try {
    const created = await clientModel.create(data);
    return res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error('Error en POST /api/clients:', err);
    return handlePgError(err, res, 'Error al crear el cliente.');
  }
}

// PUT /api/clients/:id
async function updateClient(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });
  }

  const { error, data } = normalizeClientPayload(req.body || {}, { isUpdate: true });
  if (error) {
    return res.status(400).json({ ok: false, message: error });
  }

  try {
    const updated = await clientModel.update(id, data);
    if (!updated) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    }

    return res.json({ ok: true, data: updated });
  } catch (err) {
    console.error('Error en PUT /api/clients/:id:', err);
    return handlePgError(err, res, 'Error al actualizar el cliente.');
  }
}

// DELETE /api/clients/:id
async function deleteClient(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });
  }

  try {
    const deleted = await clientModel.remove(id);
    if (!deleted) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    }

    return res.json({ ok: true, message: 'Cliente eliminado correctamente.' });
  } catch (err) {
    console.error('Error en DELETE /api/clients/:id:', err);
    return handlePgError(err, res, 'Error al eliminar el cliente.');
  }
}

module.exports = {
  getAllClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
};