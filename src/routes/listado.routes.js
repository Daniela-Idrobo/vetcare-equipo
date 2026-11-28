const { Router } = require('express');
const { obtenerListado } = require('../controllers/listado.controller');

const router = Router();

router.get('/pets', obtenerListado);

module.exports = router;
