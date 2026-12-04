const pool = require('../db/pool');

// GET /api/sales (Listado con JOIN)
const getAllSales = async (req, res) => {
    try {
        const { q } = req.query;
        let sql = `
            SELECT 
                T1.id,
                T1.sold_at,
                T1.payment_method,
                T2.first_name || ' ' || T2.last_name AS client_name,
                T2.document_number,
                SUM(T3.quantity * T3.unit_price) AS total_amount,
                COUNT(T3.product_id) AS total_products
            FROM vetcare.sales T1
            JOIN vetcare.clients T2 ON T1.client_id = T2.id
            LEFT JOIN vetcare.sale_items T3 ON T1.id = T3.sale_id
        `;
        const params = [];

        if (q) {
            sql += ` WHERE T2.first_name ILIKE $1 OR T2.last_name ILIKE $1 OR T2.document_number ILIKE $1`;
            params.push(`%${q}%`);
        }

        sql += ` GROUP BY T1.id, T1.sold_at, T1.payment_method, T2.first_name, T2.last_name, T2.document_number ORDER BY T1.sold_at DESC`;

        const { rows } = await pool.query(sql, params);
        res.json({ ok: true, data: rows });
    } catch (error) {
        console.error('Error en GET /api/sales:', error);
        res.status(500).json({ ok: false, message: 'Error al obtener ventas' });
    }
};

// GET /api/sales/:id (Obtiene la venta y sus detalles)
const getSaleById = async (req, res) => {
    try {
        const saleSql = `SELECT * FROM vetcare.sales WHERE id = $1`;
        const itemsSql = `
            SELECT T1.*, T2.name AS product_name 
            FROM vetcare.sale_items T1 
            JOIN vetcare.products T2 ON T1.product_id = T2.id 
            WHERE T1.sale_id = $1
        `;
        
        const saleResult = await pool.query(saleSql, [req.params.id]);
        
        if (saleResult.rows.length === 0) {
            return res.status(404).json({ ok: false, message: 'Venta no encontrada' });
        }
        
        const itemsResult = await pool.query(itemsSql, [req.params.id]);
        const sale = saleResult.rows[0];
        sale.items = itemsResult.rows;

        res.json({ ok: true, data: sale });
    } catch (error) {
        console.error('Error en GET /api/sales/:id:', error);
        res.status(500).json({ ok: false, message: 'Error al obtener la venta' });
    }
};

// POST /api/sales (Guarda venta y detalle juntos con TRANSACCIÓN)
const createSale = async (req, res) => {
    const { client_id, payment_method, items } = req.body;
    // items debe ser un array de objetos: [{ product_id, quantity, unit_price }]
    
    const client = await pool.connect();
    try {
        await client.query('BEGIN'); // Inicia la transacción

        // 1. Insertar la cabecera de la venta
        const saleSql = `
            INSERT INTO vetcare.sales (client_id, payment_method) 
            VALUES ($1, $2) RETURNING id
        `;
        const saleResult = await client.query(saleSql, [client_id, payment_method]);
        const newSaleId = saleResult.rows[0].id;

        // 2. Insertar los detalles
        if (items && items.length > 0) {
            const itemSql = `
                INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price) 
                VALUES ($1, $2, $3, $4)
            `;
            for (const item of items) {
                await client.query(itemSql, [newSaleId, item.product_id, item.quantity, item.unit_price]);
            }
        }

        await client.query('COMMIT'); // Confirma la transacción
        res.status(201).json({ ok: true, message: 'Venta registrada correctamente', saleId: newSaleId });
    } catch (error) {
        await client.query('ROLLBACK'); // Revierte todo si hay error
        console.error('Error en POST /api/sales:', error);
        res.status(500).json({ ok: false, message: 'Error al registrar la venta' });
    } finally {
        client.release();
    }
};

// PUT /api/sales/:id (Edita venta y detalles con TRANSACCIÓN)
const updateSale = async (req, res) => {
    const saleId = req.params.id;
    const { client_id, payment_method, items } = req.body;
    
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 1. Actualizar cabecera
        const saleSql = `
            UPDATE vetcare.sales 
            SET client_id = $1, payment_method = $2 
            WHERE id = $3 RETURNING *
        `;
        const saleResult = await client.query(saleSql, [client_id, payment_method, saleId]);
        
        if (saleResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ ok: false, message: 'Venta no encontrada' });
        }

        // 2. Para simplificar, borramos los items actuales y los insertamos de nuevo
        await client.query(`DELETE FROM vetcare.sale_items WHERE sale_id = $1`, [saleId]);

        if (items && items.length > 0) {
            const itemSql = `
                INSERT INTO vetcare.sale_items (sale_id, product_id, quantity, unit_price) 
                VALUES ($1, $2, $3, $4)
            `;
            for (const item of items) {
                await client.query(itemSql, [saleId, item.product_id, item.quantity, item.unit_price]);
            }
        }

        await client.query('COMMIT');
        res.json({ ok: true, message: 'Venta actualizada correctamente' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error en PUT /api/sales/:id:', error);
        res.status(500).json({ ok: false, message: 'Error al actualizar la venta' });
    } finally {
        client.release();
    }
};

// DELETE /api/sales/:id (Elimina detalles y luego la venta con TRANSACCIÓN)
const deleteSale = async (req, res) => {
    const saleId = req.params.id;
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        // Primero eliminar los hijos (sale_items)
        await client.query(`DELETE FROM vetcare.sale_items WHERE sale_id = $1`, [saleId]);
        
        // Luego eliminar el padre (sales)
        const result = await client.query(`DELETE FROM vetcare.sales WHERE id = $1 RETURNING *`, [saleId]);
        
        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ ok: false, message: 'Venta no encontrada' });
        }

        await client.query('COMMIT');
        res.json({ ok: true, message: 'Venta eliminada correctamente' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error en DELETE /api/sales/:id:', error);
        res.status(500).json({ ok: false, message: 'Error al eliminar la venta' });
    } finally {
        client.release();
    }
};

module.exports = { getAllSales, getSaleById, createSale, updateSale, deleteSale };