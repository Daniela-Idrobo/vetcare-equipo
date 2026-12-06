// ==============================================================================
// PROYECTO VETCARE - EQUIPO 5 (Tabla: vetcare.products)
// Archivo: src/models/product.model.js
// Consulta de catálogo utilizada para poblar el selector de productos en ventas.
// ==============================================================================

const pool = require('../config/pool');

// 1. LISTAR PRODUCTOS DEL CATÁLOGO (GET /api/products)
// Obtiene los productos ordenados alfabéticamente con su precio de venta y stock disponible.
async function findAllProducts() {
    const sql = `
        SELECT
            T1.id,
            T1.name,
            T1.sale_price,
            T1.stock
        FROM vetcare.products T1
        ORDER BY T1.name ASC
    `;
    const { rows } = await pool.query(sql);
    return rows;
}

module.exports = {
    findAllProducts,
};