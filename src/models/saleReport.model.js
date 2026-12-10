// =====================================================================
//  VetCare - Equipo 5 (Reportes de Ventas)
//  Modelo de reportes de ventas: aquí vive TODO el SQL de los 4
//  reportes de ventas. Cada función ejecuta UNA consulta escrita a mano
//  y parametrizada ($1, $2, ...), sin ORM ni subconsultas.
//  Alias de tablas: T1, T2, ... en el orden en que aparecen.
// =====================================================================

const pool = require('../config/pool');

// 1. JOIN de 3 o más tablas
// ¿Qué productos se han vendido, en qué fecha, a qué cliente y cuál fue el proveedor de ese producto?
// T1 = sales, T2 = sale_items, T3 = products, T4 = clients, T5 = suppliers
async function findSalesTraceability(search = null) {
  const sql = `
    SELECT T1.sold_at,
           T4.first_name || ' ' || T4.last_name AS client_name,
           T3.name AS product_name,
           T2.quantity,
           T5.name AS supplier_name
    FROM   vetcare.sales T1
    JOIN   vetcare.sale_items T2 ON T1.id = T2.sale_id
    JOIN   vetcare.products T3   ON T2.product_id = T3.id
    JOIN   vetcare.clients T4    ON T1.client_id = T4.id
    JOIN   vetcare.suppliers T5  ON T3.supplier_id = T5.id
    WHERE  ($1::text IS NULL
       OR   T4.first_name      ILIKE $1
       OR   T4.last_name       ILIKE $1
       OR   T4.document_number ILIKE $1
       OR   T3.name            ILIKE $1
       OR   T5.name            ILIKE $1)
    ORDER  BY T1.sold_at DESC
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 2. LEFT JOIN
// ¿Qué productos del catálogo están disponibles en inventario pero nunca se han vendido?
// T1 = products, T2 = sale_items
async function findUnsoldProducts(search = null) {
  const sql = `
    SELECT T1.id AS product_id,
           T1.name AS product_name,
           T1.stock,
           T1.sale_price
    FROM   vetcare.products T1
    LEFT JOIN vetcare.sale_items T2 ON T1.id = T2.product_id
    WHERE  T2.sale_id IS NULL
      AND  T1.stock > 0
      AND  ($1::text IS NULL OR T1.name ILIKE $1 OR T1.sku ILIKE $1)
    ORDER  BY T1.name
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 3. Función + GROUP BY
// ¿Cuál es el volumen total vendido y el precio promedio de venta histórico para cada producto?
// T1 = sale_items, T2 = products
async function findProductPerformance(search = null) {
  const sql = `
    SELECT T2.name AS product_name,
           SUM(T1.quantity)           AS total_units_sold,
           ROUND(AVG(T1.unit_price), 2) AS average_selling_price
    FROM   vetcare.sale_items T1
    JOIN   vetcare.products T2 ON T1.product_id = T2.id
    WHERE  ($1::text IS NULL OR T2.name ILIKE $1 OR T2.sku ILIKE $1)
    GROUP  BY T2.id,
              T2.name
    ORDER  BY total_units_sold DESC
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 4. GROUP BY + HAVING
// ¿Cuáles son las facturas (ventas) "Mayoristas" o de alto valor que incluyen más de 3 tipos de productos diferentes o cuyo total supere los $200.000?
// T1 = sales, T2 = clients, T3 = sale_items
async function findHighValueSales({ minItems = 3, minAmount = 200000, search = null } = {}) {
  const sql = `
    SELECT T1.id AS sale_id,
           T2.first_name || ' ' || T2.last_name AS client_name,
           T1.sold_at,
           COUNT(DISTINCT T3.product_id)    AS distinct_products_bought,
           SUM(T3.quantity * T3.unit_price) AS sale_total_value
    FROM   vetcare.sales T1
    JOIN   vetcare.clients T2    ON T1.client_id = T2.id
    JOIN   vetcare.sale_items T3 ON T1.id = T3.sale_id
    WHERE  ($1::text IS NULL
       OR   T2.first_name      ILIKE $1
       OR   T2.last_name       ILIKE $1
       OR   T2.document_number ILIKE $1)
    GROUP  BY T1.id,
              T2.first_name,
              T2.last_name,
              T1.sold_at
    HAVING COUNT(DISTINCT T3.product_id) > $2::numeric
        OR SUM(T3.quantity * T3.unit_price) > $3::numeric
    ORDER  BY sale_total_value DESC
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern, minItems, minAmount]);
  return rows;
}

module.exports = {
  findSalesTraceability,
  findUnsoldProducts,
  findProductPerformance,
  findHighValueSales,
};