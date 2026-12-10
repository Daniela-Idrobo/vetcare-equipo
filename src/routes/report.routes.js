// =====================================================================
//  VetCare - Equipo 5
//  Rutas de reportes: expone los endpoints GET de los 4 reportes de
//  Clientes y los 4 reportes de Ventas bajo /api/reports/...
// =====================================================================

const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');

// Reportes de Clientes
router.get('/clients/purchases', reportController.getClientPurchases);
router.get('/clients/without-appointments', reportController.getClientsWithoutAppointments);
router.get('/clients/pets-by-city', reportController.getPetsByClientCity);
router.get('/clients/top-spenders', reportController.getTopSpendingClients);

// Reportes de Ventas
router.get('/sales/traceability', reportController.getSalesTraceability);
router.get('/sales/unsold-products', reportController.getUnsoldProducts);
router.get('/sales/product-performance', reportController.getProductPerformance);
router.get('/sales/high-value', reportController.getHighValueSales);

module.exports = router;