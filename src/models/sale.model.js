// =====================================================================
//  VetCare - Equipo 5 (tablas vetcare.sales + vetcare.sale_items)
//  Modelo de ventas: una venta tiene una cabecera (sales) y varias
//  líneas de detalle (sale_items). Crear, editar y anular una venta
//  toca las dos tablas, por eso esas operaciones van en una
//  TRANSACCIÓN: o se guarda todo, o no se guarda nada.
// =====================================================================

const pool = require('../config/pool');

// 1. LISTAR Y BUSCAR VENTAS (GET /api/sales y GET /api/sales?q=texto)
// JOIN con clients para mostrar el nombre del cliente.
// LEFT JOIN con sale_items para calcular el total (si una venta no
// tuviera líneas, COALESCE deja el total en 0).
async function findAllSales(search) {
  const sql = `
    SELECT s.id,
           s.sold_at,
           s.payment_method,
           CONCAT(c.first_name, ' ', c.last_name)        AS client_name,
           c.document_number,
           COALESCE(SUM(si.quantity * si.unit_price), 0) AS total_amount,
           COUNT(si.id)::int                             AS total_products
    FROM   vetcare.sales s
    JOIN   vetcare.clients c ON c.id = s.client_id
    LEFT JOIN vetcare.sale_items si ON si.sale_id = s.id
    WHERE  $1::text IS NULL
       OR  c.first_name      ILIKE $1
       OR  c.last_name       ILIKE $1
       OR  c.document_number ILIKE $1
    GROUP  BY s.id, c.id
    ORDER  BY s.sold_at DESC
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 2. VER UNA VENTA CON SU DETALLE (GET /api/sales/:id)
// Dos consultas: la cabecera y luego sus líneas con el nombre del producto.
async function findSaleById(id) {
  const saleSql = `
    SELECT id, client_id, sold_at, payment_method
    FROM   vetcare.sales
    WHERE  id = $1
  `;
  const saleRes = await pool.query(saleSql, [id]);
  if (saleRes.rows.length === 0) return null;

  const itemsSql = `
    SELECT si.id,
           si.product_id,
           p.name AS product_name,
           si.quantity,
           si.unit_price
    FROM   vetcare.sale_items si
    JOIN   vetcare.products   p ON p.id = si.product_id
    WHERE  si.sale_id = $1
    ORDER  BY si.id
  `;
  const itemsRes = await pool.query(itemsSql, [id]);
  return { ...saleRes.rows[0], items: itemsRes.rows };
}

// Inserta las líneas de una venta usando la MISMA conexión de la transacción
async function insertItems(db, saleId, items) {
  const itemSql = `
    INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price)
    VALUES ($1, $2, $3, $4)
    RETURNING *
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

    const saleSql = `
      INSERT INTO vetcare.sales (client_id, payment_method)
      VALUES ($1, $2)
      RETURNING *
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

    const saleSql = `
      UPDATE vetcare.sales
      SET    client_id = $1,
             payment_method = $2
      WHERE  id = $3
      RETURNING *
    `;
    const { rows } = await db.query(saleSql, [client_id, payment_method, id]);
    if (rows.length === 0) {
      await db.query('ROLLBACK');
      return null;
    }

    await db.query('DELETE FROM vetcare.sale_items WHERE sale_id = $1', [id]);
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
    await db.query('DELETE FROM vetcare.sale_items WHERE sale_id = $1', [id]);
    const { rows } = await db.query(
      'DELETE FROM vetcare.sales WHERE id = $1 RETURNING id',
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