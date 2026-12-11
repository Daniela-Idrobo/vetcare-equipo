// =====================================================================
//  VetCare - Equipo 5 (Reportes de Clientes)
//  Modelo de reportes de clientes: aquí vive TODO el SQL de los 4
//  reportes de clientes. Cada función ejecuta UNA consulta escrita a mano
//  y parametrizada ($1, $2, ...), sin ORM ni subconsultas.
//  Alias de tablas: T1, T2, ... en el orden en que aparecen.
// =====================================================================

const pool = require('../config/pool');

// 1. JOIN de 3 o más tablas
// ¿Qué clientes han comprado productos, en qué fecha y qué categoría de producto fue?
// T1 = clients, T2 = sales, T3 = sale_items, T4 = products, T5 = categories
async function findClientPurchases(search = null) {
  const sql = `
    SELECT T1.first_name,
           T1.last_name,
           T2.sold_at,
           T4.name AS product_name,
           T5.name AS category_name
    FROM   vetcare.clients T1
    JOIN   vetcare.sales T2      ON T1.id = T2.client_id
    JOIN   vetcare.sale_items T3 ON T2.id = T3.sale_id
    JOIN   vetcare.products T4   ON T3.product_id = T4.id
    JOIN   vetcare.categories T5 ON T4.category_id = T5.id
    WHERE  ($1::text IS NULL
       OR   T1.first_name      ILIKE $1
       OR   T1.last_name       ILIKE $1
       OR   T1.document_number ILIKE $1
       OR   T4.name            ILIKE $1
       OR   T5.name            ILIKE $1)
    ORDER  BY T2.sold_at DESC, T1.last_name, T1.first_name
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 2. LEFT JOIN
// ¿Qué clientes están registrados en el sistema pero nunca han agendado una cita para ninguna de sus mascotas?
// T1 = clients, T2 = pets, T3 = appointments
// El LEFT JOIN conserva cada mascota aunque no tenga citas (T3.id queda en NULL).
// Se agrupa por cliente y HAVING COUNT(T3.id) = 0 deja solo a los clientes sin
// ninguna cita en TODAS sus mascotas. (Filtrar fila por fila con WHERE T3.id IS NULL
// traería también clientes que tienen otra mascota con citas.)
async function findClientsWithoutAppointments(search = null) {
  const sql = `
    SELECT T1.document_number,
           T1.first_name,
           T1.last_name,
           STRING_AGG(DISTINCT T2.name, ', ' ORDER BY T2.name) AS pet_name
    FROM   vetcare.clients T1
    JOIN   vetcare.pets T2            ON T1.id = T2.client_id
    LEFT JOIN vetcare.appointments T3 ON T2.id = T3.pet_id
    WHERE  ($1::text IS NULL
       OR   T1.first_name      ILIKE $1
       OR   T1.last_name       ILIKE $1
       OR   T1.document_number ILIKE $1
       OR   T2.name            ILIKE $1)
    GROUP  BY T1.id,
              T1.document_number,
              T1.first_name,
              T1.last_name
    HAVING COUNT(T3.id) = 0
    ORDER  BY T1.last_name, T1.first_name
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 3. Función + GROUP BY
// ¿Cuántas mascotas hay registradas por cada ciudad de cliente y cuál es su peso promedio?
// T1 = clients, T2 = pets
async function findPetsByClientCity(search = null) {
  const sql = `
    SELECT T1.city,
           COUNT(T2.id)::int           AS total_pets,
           ROUND(AVG(T2.weight_kg), 2) AS avg_weight_kg
    FROM   vetcare.clients T1
    JOIN   vetcare.pets T2 ON T1.id = T2.client_id
    WHERE  ($1::text IS NULL OR T1.city ILIKE $1)
    GROUP  BY T1.city
    ORDER  BY total_pets DESC, T1.city
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern]);
  return rows;
}

// 4. GROUP BY + HAVING
// ¿Qué clientes han gastado más de $500.000 en total en la tienda de la clínica?
// T1 = clients, T2 = sales, T3 = sale_items
async function findTopSpendingClients({ minSpent = 500000, search = null } = {}) {
  const sql = `
    SELECT T1.first_name,
           T1.last_name,
           SUM(T3.quantity * T3.unit_price) AS total_spent
    FROM   vetcare.clients T1
    JOIN   vetcare.sales T2      ON T1.id = T2.client_id
    JOIN   vetcare.sale_items T3 ON T2.id = T3.sale_id
    WHERE  ($1::text IS NULL
       OR   T1.first_name      ILIKE $1
       OR   T1.last_name       ILIKE $1
       OR   T1.document_number ILIKE $1)
    GROUP  BY T1.id,
              T1.first_name,
              T1.last_name
    HAVING SUM(T3.quantity * T3.unit_price) > $2::numeric
    ORDER  BY total_spent DESC
  `;
  const pattern = search ? `%${search}%` : null;
  const { rows } = await pool.query(sql, [pattern, minSpent]);
  return rows;
}

module.exports = {
  findClientPurchases,
  findClientsWithoutAppointments,
  findPetsByClientCity,
  findTopSpendingClients,
};
