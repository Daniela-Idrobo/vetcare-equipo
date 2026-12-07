<<<<<<< HEAD
const express = require('express');
const router = express.Router();
const clientController = require('../controllers/client.controller');

router.get('/', clientController.getAllClients);
router.get('/:id', clientController.getClientById);
router.post('/', clientController.createClient);
router.put('/:id', clientController.updateClient);
router.delete('/:id', clientController.deleteClient);
=======
// Rutas del CRUD de clientes. En app.js se montan bajo /api/clients
const { Router } = require('express');
const clients = require('../controllers/client.controller');

const router = Router();

router.get('/', clients.getAllClients);        // Listar y buscar
router.get('/:id', clients.getClientById);     // Ver uno
router.post('/', clients.createClient);        // Crear
router.put('/:id', clients.updateClient);      // Editar
router.delete('/:id', clients.deleteClient);   // Eliminar
>>>>>>> 111add9385e4ff5812a69231ce45245a7d5c2728

module.exports = router;