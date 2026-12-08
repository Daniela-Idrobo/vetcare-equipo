// =====================================================================
//  VetCare - Equipo 5 (tablas vetcare.sales + vetcare.sale_items)
//  Modelo de ventas: una venta tiene una cabecera (sales) y varias
//  líneas de detalle (sale_items). Crear, editar y anular una venta
//  toca las dos tablas, por eso esas operaciones van en una
//  TRANSACCIÓN: o se guarda todo, o no se guarda nada.
//  Alias de tablas: T1, T2, ... en el orden en que aparecen.
// =====================================================================

const pool = require('../config/pool');

// 1. LISTAR Y BUSCAR VENTAS (GET /api/sales y GET /api/sales?q=texto)
// T1 = sales, T2 = clients, T3 = sale_items.
// JOIN con clients para mostrar el nombre del cliente.
// LEFT JOIN con sale_items para calcular el total (si una venta no
// tuviera líneas, COALESCE deja el total en 0).
async function findAllSales(search) {
  const sql = `
    SELECT T1.id,
           T1.sold_at,
           T1.payment_method,
           CONCAT(T2.first_name, ' ', T2.last_name)      AS client_name,
           T2.document_number,
           COALESCE(SUM(T3.quantity * T3.unit_price), 0) AS total_amount,
           COUNT(T3.id)::int                             AS total_products
    FROM   vetcare.sales T1
    JOIN   vetcare.clients T2 ON T2.id = T1.client_id
    LEFT JOIN vetcare.sale_items T3 ON T3.sale_id = T1.id
    WHERE  $1::text IS NULL
       OR  T2.first_name      ILIKE $1
       OR  T2.last_name       ILIKE $1
       OR  T2.document_number ILIKE $1
    GROUP  BY T1.id, T2.id
    ORDER  BY T1.sold_at DESC
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 2. VER UNA VENTA CON SU DETALLE (GET /api/sales/:id)
// Dos consultas: la cabecera y luego sus líneas con el nombre del producto.
async function findSaleById(id) {
  // T1 = sales
  const saleSql = `
    SELECT T1.id, T1.client_id, T1.sold_at, T1.payment_method
    FROM   vetcare.sales T1
    WHERE  T1.id = $1
  `;
  const saleRes = await pool.query(saleSql, [id]);
  if (saleRes.rows.length === 0) return null;

  // T1 = sale_items, T2 = products
  const itemsSql = `
    SELECT T1.id,
           T1.product_id,
           T2.name AS product_name,
           T1.quantity,
           T1.unit_price
    FROM   vetcare.sale_items T1
    JOIN   vetcare.products   T2 ON T2.id = T1.product_id
    WHERE  T1.sale_id = $1
    ORDER  BY T1.id
  `;
  const itemsRes = await pool.query(itemsSql, [id]);
  return { ...saleRes.rows[0], items: itemsRes.rows };
}

// Inserta las líneas de una venta usando la MISMA conexión de la transacción
// T1 = sale_items
async function insertItems(db, saleId, items) {
  const itemSql = `
    INSERT INTO vetcare.sale_items AS T1 (sale_id, product_id, quantity, unit_price)
    VALUES ($1, $2, $3, $4)
    RETURNING T1.*
  `;
  const inserted = [];
  for (const item of items) {
    const { rows } = await db.query(itemSql, [
      saleId,
      item.product_id,
      item.quantity,
      item.unit_price,
    ]);
    inserted.push(rows[0]);
  }
  return inserted;
}

// 3. CREAR VENTA (POST /api/sales) - TRANSACCIÓN
// Guarda la cabecera y todas sus líneas. Si una línea falla (por ejemplo,
// un producto que no existe), ROLLBACK deshace también la cabecera.
async function createSaleWithItems({ client_id, payment_method, items }) {
  const db = await pool.connect();          // una sola conexión para toda la transacción
  try {
    await db.query('BEGIN');

    // T1 = sales
    const saleSql = `
      INSERT INTO vetcare.sales AS T1 (client_id, payment_method)
      VALUES ($1, $2)
      RETURNING T1.*
    `;
    const { rows } = await db.query(saleSql, [client_id, payment_method]);
    const sale = rows[0];

    const insertedItems = await insertItems(db, sale.id, items);

    await db.query('COMMIT');
    return { ...sale, items: insertedItems };
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();                           // devuelve la conexión al pool
  }
}

// 4. EDITAR VENTA (PUT /api/sales/:id) - TRANSACCIÓN
// Actualiza la cabecera, borra las líneas anteriores y guarda las nuevas.
async function updateSaleWithItems(id, { client_id, payment_method, items }) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');

    // T1 = sales
    const saleSql = `
      UPDATE vetcare.sales AS T1
      SET    client_id = $1,
             payment_method = $2
      WHERE  T1.id = $3
      RETURNING T1.*
    `;
    const { rows } = await db.query(saleSql, [client_id, payment_method, id]);
    if (rows.length === 0) {
      await db.query('ROLLBACK');
      return null;
    }

    // T1 = sale_items
    await db.query('DELETE FROM vetcare.sale_items AS T1 WHERE T1.sale_id = $1', [id]);
    const insertedItems = await insertItems(db, id, items);

    await db.query('COMMIT');
    return { ...rows[0], items: insertedItems };
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }
}

// 5. ANULAR VENTA (DELETE /api/sales/:id) - TRANSACCIÓN
// Primero se borran las líneas (hijas) y luego la cabecera (madre),
// porque sale_items tiene una llave foránea hacia sales.
async function deleteSaleById(id) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // T1 = sale_items
    await db.query('DELETE FROM vetcare.sale_items AS T1 WHERE T1.sale_id = $1', [id]);
    // T1 = sales
    const { rows } = await db.query(
      'DELETE FROM vetcare.sales AS T1 WHERE T1.id = $1 RETURNING T1.id',
      [id]
    );
    await db.query('COMMIT');
    return rows[0] || null;
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }
}

module.exports = {
  findAllSales,
  findSaleById,
  createSaleWithItems,
  updateSaleWithItems,
  deleteSaleById,
};