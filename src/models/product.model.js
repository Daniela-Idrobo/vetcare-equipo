// =====================================================================
//  VetCare - Equipo 5
//  Modelo de productos: catálogo para el formulario de ventas.
// =====================================================================

const pool = require('../config/pool');

// LISTAR PRODUCTOS ACTIVOS (GET /api/products)
// Llena la lista desplegable de productos al registrar una venta.
async function findAllProducts() {
  const sql = `
    SELECT id, sku, name, sale_price, stock
    FROM   vetcare.products
    WHERE  is_active = TRUE
    ORDER  BY name
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

module.exports = { findAllProducts };