// =====================================================================
//  VetCare - Equipo 5
//  Modelo de productos: catálogo para el formulario de ventas.
//  Alias de tablas: T1, T2, ... en el orden en que aparecen.
// =====================================================================

const pool = require('../config/pool');

// LISTAR PRODUCTOS ACTIVOS (GET /api/products)
// T1 = products. Llena la lista desplegable al registrar una venta.
async function findAllProducts() {
  const sql = `
    SELECT T1.id, T1.sku, T1.name, T1.sale_price, T1.stock
    FROM   vetcare.products T1
    WHERE  T1.is_active = TRUE
    ORDER  BY T1.name
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

module.exports = { findAllProducts };