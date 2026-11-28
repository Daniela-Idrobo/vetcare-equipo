const { Router } = require('express');
const { getClients } = require('../controllers/clients.controller');

const router = Router();

router.get('/clients', getClients);

module.exports = router;