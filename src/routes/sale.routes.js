const express = require('express');
const router = express.Router();

const {
    getAllProducts,
    getAllSales,
    getSaleById,
    createSale,
    updateSale,
    deleteSale
} = require('../controllers/sale.controller');

// Productos para el formulario de ventas
router.get('/products', getAllProducts);

// Operaciones CRUD de ventas
router.get('/sales', getAllSales);
router.get('/sales/:id', getSaleById);
router.post('/sales', createSale);
router.put('/sales/:id', updateSale);
router.delete('/sales/:id', deleteSale);

module.exports = router;
const express = require('express');
const router = express.Router();

const {
    getAllProducts,
    getAllSales,
    getSaleById,
    createSale,
    updateSale,
    deleteSale
} = require('../controllers/sale.controller');

// Productos para el formulario de ventas
router.get('/products', getAllProducts);

// Operaciones CRUD de ventas
router.get('/sales', getAllSales);
router.get('/sales/:id', getSaleById);
router.post('/sales', createSale);
router.put('/sales/:id', updateSale);
router.delete('/sales/:id', deleteSale);

module.exports = router;