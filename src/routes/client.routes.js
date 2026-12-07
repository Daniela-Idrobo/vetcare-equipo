// Rutas del CRUD de clientes. En app.js se montan bajo /api/clients
const { Router } = require('express');
const clients = require('../controllers/client.controller');

const router = Router();

router.get('/', clients.getAllClients);        // Listar y buscar
router.get('/:id', clients.getClientById);     // Ver uno
router.post('/', clients.createClient);        // Crear
router.put('/:id', clients.updateClient);      // Editar
router.delete('/:id', clients.deleteClient);   // Eliminar

module.exports = router;