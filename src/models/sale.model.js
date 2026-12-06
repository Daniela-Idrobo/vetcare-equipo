// ==============================================================================
// PROYECTO VETCARE - EQUIPO 5 (Tabla: vetcare.sales + vetcare.sale_items)
// Archivo: src/models/sale.model.js
// Contiene las 5 operaciones CRUD parametrizadas ($1, $2...) utilizadas en el backend.
// ==============================================================================

const pool = require('../config/pool');

const SALE_BASE_SELECT = `
    SELECT
        T1.id,
        T1.sold_at,
        T1.payment_method,
        T2.first_name || ' ' || T2.last_name AS client_name,
        T2.document_number,
        COALESCE(SUM(T3.quantity * T3.unit_price), 0) AS total_amount,
        COUNT(T3.product_id)::int AS total_products
    FROM vetcare.sales T1
    JOIN vetcare.clients T2 ON T1.client_id = T2.id
    LEFT JOIN vetcare.sale_items T3 ON T1.id = T3.sale_id
`;

const SALE_GROUP_BY = `
    GROUP BY
        T1.id,
        T1.sold_at,
        T1.payment_method,
        T2.first_name,
        T2.last_name,
        T2.document_number
    ORDER BY T1.sold_at DESC
`;

// 1. LISTAR VENTAS (GET /api/sales)
// Muestra todas las ventas, el cliente y el total calculado mediante JOIN y LEFT JOIN.
// Si llega el parámetro de búsqueda (?q=...), añade dinámicamente el filtro WHERE con ILIKE.
async function findAllSales(search = '') {
    const trimmed = search.trim();
    if (trimmed) {
        const pattern = `%${trimmed}%`;
        const sql = `
            ${SALE_BASE_SELECT}
            WHERE T2.first_name ILIKE $1
               OR T2.last_name ILIKE $1
               OR T2.document_number ILIKE $1
            ${SALE_GROUP_BY}
        `;
        const { rows } = await pool.query(sql, [pattern]);
        return rows;
    }

    const sql = `${SALE_BASE_SELECT} ${SALE_GROUP_BY}`;
    const { rows } = await pool.query(sql);
    return rows;
}

// 2. OBTENER UNA VENTA Y SUS DETALLES (GET /api/sales/:id)
// Ejecuta dos consultas separadas (cabecera en vetcare.sales y detalles en vetcare.sale_items)
// para armar el objeto JSON completo de la factura.
async function findSaleById(id) {
    // Consulta A: Cabecera
    const saleRes = await pool.query('SELECT * FROM vetcare.sales WHERE id = $1', [id]);
    if (saleRes.rows.length === 0) return null;

    // Consulta B: Detalles
    const itemsSql = `
        SELECT
            T1.*,
            T2.name AS product_name
        FROM vetcare.sale_items T1
        JOIN vetcare.products T2 ON T1.product_id = T2.id
        WHERE T1.sale_id = $1
    `;
    const itemsRes = await pool.query(itemsSql, [id]);

    return {
        ...saleRes.rows[0],
        items: itemsRes.rows,
    };
}

// 3. CREAR VENTA (POST /api/sales) - [REQUIERE TRANSACCIÓN BEGIN/COMMIT/ROLLBACK]
// Inserta la cabecera en vetcare.sales y recorre cada ítem para insertarlo en vetcare.sale_items.
async function createSaleWithItems({ client_id, payment_method, items }) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Cabecera
        const saleRes = await client.query(
            'INSERT INTO vetcare.sales (client_id, payment_method) VALUES ($1, $2) RETURNING *',
            [client_id, payment_method]
        );
        const sale = saleRes.rows[0];

        // Detalle (Se ejecuta en un bucle por cada producto)
        const itemSql = `
            INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price)
            VALUES ($1, $2, $3, $4)
            RETURNING *
        `;
        const insertedItems = [];
        for (const item of items) {
            const resItem = await client.query(itemSql, [
                sale.id,
                item.product_id,
                item.quantity,
                item.unit_price,
            ]);
            insertedItems.push(resItem.rows[0]);
        }

        await client.query('COMMIT');
        return { ...sale, items: insertedItems };
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

// 4. ACTUALIZAR VENTA (PUT /api/sales/:id) - [REQUIERE TRANSACCIÓN BEGIN/COMMIT/ROLLBACK]
// Actualiza la cabecera en vetcare.sales, elimina los ítems anteriores y registra los nuevos.
async function updateSaleWithItems(id, { client_id, payment_method, items }) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Cabecera
        const saleRes = await client.query(
            `UPDATE vetcare.sales
             SET client_id = $1, payment_method = $2
             WHERE id = $3
             RETURNING *`,
            [client_id, payment_method, id]
        );

        if (saleRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return null;
        }

        // Detalle (Se borran los anteriores y se insertan los nuevos)
        await client.query('DELETE FROM vetcare.sale_items WHERE sale_id = $1', [id]);

        const itemSql = `
            INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price)
            VALUES ($1, $2, $3, $4)
            RETURNING *
        `;
        const insertedItems = [];
        for (const item of items) {
            const resItem = await client.query(itemSql, [
                id,
                item.product_id,
                item.quantity,
                item.unit_price,
            ]);
            insertedItems.push(resItem.rows[0]);
        }

        await client.query('COMMIT');
        return { ...saleRes.rows[0], items: insertedItems };
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

// 5. ELIMINAR / ANULAR VENTA (DELETE /api/sales/:id) - [REQUIERE TRANSACCIÓN BEGIN/COMMIT/ROLLBACK]
// Elimina primero los registros hijos en vetcare.sale_items y luego la cabecera en vetcare.sales.
async function deleteSaleById(id) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query('DELETE FROM vetcare.sale_items WHERE sale_id = $1', [id]);
        const { rows } = await client.query('DELETE FROM vetcare.sales WHERE id = $1 RETURNING *', [id]);
        await client.query('COMMIT');
        return rows[0] || null;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

module.exports = {
    findAllSales,
    findSaleById,
    createSaleWithItems,
    updateSaleWithItems,
    deleteSaleById,
};