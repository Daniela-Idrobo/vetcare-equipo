<<<<<<< HEAD
const clientModel = require('../models/client.model');

=======
// =====================================================================
//  VetCare - Equipo 5 (tabla vetcare.clients)
//  Controlador de clientes: recibe la petición HTTP, valida los datos,
//  llama al modelo y traduce los errores de PostgreSQL a mensajes claros.
//  Aquí NO hay SQL: todo el SQL está en src/models/client.model.js
// =====================================================================

const Client = require('../models/client.model');

// Convierte el :id de la URL en número entero positivo (o null si no sirve)
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728
function parseId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

<<<<<<< HEAD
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
      message: 'No se puede completar la operación porque el cliente tiene registros asociados (como mascotas o ventas).',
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

// GET /api/clients
async function getAllClients(req, res) {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const rows = await clientModel.findAllClients(search);

    return res.json({
      ok: true,
      total: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error('Error en GET /api/clients:', err);
    return handlePgError(err, res, 'Error al consultar los clientes.');
=======
// Quita espacios; si queda vacío devuelve null
function clean(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

// Limpia y valida los datos del formulario
function readClient(body) {
  const client = {
    document_number: clean(body.document_number),
    first_name: clean(body.first_name),
    last_name: clean(body.last_name),
    phone: clean(body.phone),
    email: clean(body.email),              // vacío -> null (no choca con UNIQUE)
    address: clean(body.address),
    city: clean(body.city) || 'Bogotá',    // vacío -> valor por defecto
  };

  const missing = !client.document_number || !client.first_name
               || !client.last_name || !client.phone;
  if (missing) {
    return { error: 'Documento, nombre, apellido y teléfono son obligatorios.' };
  }
  return { client };
}

// Traduce los códigos de error de PostgreSQL a mensajes para el usuario
function handleDbError(err, res, fallbackMessage) {
  console.error(err);
  const messages = {
    '23505': 'Ya existe un cliente con ese número de documento o correo.',
    '23503': 'No se puede eliminar: el cliente tiene mascotas o ventas registradas.',
    '23502': 'Faltan campos obligatorios.',
    '22P02': 'Uno de los datos enviados tiene un formato inválido.',
    '22001': 'Uno de los datos es demasiado largo.',
  };
  if (messages[err.code]) {
    return res.status(400).json({ ok: false, message: messages[err.code] });
  }
  return res.status(500).json({ ok: false, message: fallbackMessage });
}

// GET /api/clients  (y GET /api/clients?q=texto)
async function getAllClients(req, res) {
  try {
    const search = clean(req.query.q);
    const rows = await Client.findAll(search);
    res.json({ ok: true, total: rows.length, data: rows });
  } catch (err) {
    handleDbError(err, res, 'Error al consultar los clientes.');
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728
  }
}

// GET /api/clients/:id
async function getClientById(req, res) {
  const id = parseId(req.params.id);
<<<<<<< HEAD
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });
  }

  try {
    const client = await clientModel.findClientById(id);
    if (!client) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    }

    return res.json({ ok: true, data: client });
  } catch (err) {
    console.error('Error en GET /api/clients/:id:', err);
    return handlePgError(err, res, 'Error al obtener el cliente.');
=======
  if (!id) return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });

  try {
    const client = await Client.findById(id);
    if (!client) return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    res.json({ ok: true, data: client });
  } catch (err) {
    handleDbError(err, res, 'Error al obtener el cliente.');
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728
  }
}

// POST /api/clients
async function createClient(req, res) {
<<<<<<< HEAD
  const { document_number, first_name, last_name, phone, email, address, city } = req.body;

  if (!document_number || !first_name || !last_name) {
    return res.status(400).json({
      ok: false,
      message: 'El documento, nombre y apellido son obligatorios.',
    });
  }

  try {
    const created = await clientModel.createClient({
      document_number: String(document_number).trim(),
      first_name: String(first_name).trim(),
      last_name: String(last_name).trim(),
      phone: phone ? String(phone).trim() : null,
      email: email ? String(email).trim() : null,
      address: address ? String(address).trim() : null,
      city: city ? String(city).trim() : null,
    });

    return res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error('Error en POST /api/clients:', err);
    return handlePgError(err, res, 'Error al crear el cliente.');
=======
  const { client, error } = readClient(req.body || {});
  if (error) return res.status(400).json({ ok: false, message: error });

  try {
    const created = await Client.create(client);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    handleDbError(err, res, 'Error al crear el cliente.');
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728
  }
}

// PUT /api/clients/:id
async function updateClient(req, res) {
  const id = parseId(req.params.id);
<<<<<<< HEAD
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });
  }

  const { document_number, first_name, last_name, phone, email, address, city } = req.body;
  if (!document_number || !first_name || !last_name) {
    return res.status(400).json({
      ok: false,
      message: 'El documento, nombre y apellido son obligatorios.',
    });
  }

  try {
    const updated = await clientModel.updateClientById(id, {
      document_number: String(document_number).trim(),
      first_name: String(first_name).trim(),
      last_name: String(last_name).trim(),
      phone: phone ? String(phone).trim() : null,
      email: email ? String(email).trim() : null,
      address: address ? String(address).trim() : null,
      city: city ? String(city).trim() : null,
    });

    if (!updated) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    }

    return res.json({ ok: true, data: updated });
  } catch (err) {
    console.error('Error en PUT /api/clients/:id:', err);
    return handlePgError(err, res, 'Error al actualizar el cliente.');
=======
  if (!id) return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });

  const { client, error } = readClient(req.body || {});
  if (error) return res.status(400).json({ ok: false, message: error });

  try {
    const updated = await Client.update(id, client);
    if (!updated) return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    res.json({ ok: true, data: updated });
  } catch (err) {
    handleDbError(err, res, 'Error al actualizar el cliente.');
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728
  }
}

// DELETE /api/clients/:id
async function deleteClient(req, res) {
  const id = parseId(req.params.id);
<<<<<<< HEAD
  if (!id) {
    return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });
  }

  try {
    const deleted = await clientModel.deleteClientById(id);
    if (!deleted) {
      return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    }

    return res.json({ ok: true, message: 'Cliente eliminado correctamente.' });
  } catch (err) {
    console.error('Error en DELETE /api/clients/:id:', err);
    return handlePgError(err, res, 'Error al eliminar el cliente.');
=======
  if (!id) return res.status(400).json({ ok: false, message: 'ID de cliente inválido.' });

  try {
    const deleted = await Client.remove(id);
    if (!deleted) return res.status(404).json({ ok: false, message: 'Cliente no encontrado.' });
    res.json({ ok: true, message: 'Cliente eliminado correctamente.' });
  } catch (err) {
    handleDbError(err, res, 'Error al eliminar el cliente.');
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728
  }
}

module.exports = {
  getAllClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
<<<<<<< HEAD
};
=======
};
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728
