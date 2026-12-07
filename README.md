# 🐾 VetCare - Sistema de Gestión Veterinaria

**Proyecto Final - Bases de Datos I**  
*Aplicación web para una clínica veterinaria con SQL escrito a mano sobre PostgreSQL en Neon.*

**Equipo de Trabajo:**
* Carlos Arturo Calderón Garzón
* Joel Camilo Terán Gallardo
* Daniela Idrobo Cardozo

---

## 🎯 Descripción del Proyecto

### Módulo de Clientes (`vetcare.clients`)
Gestiona el registro, consulta, búsqueda, edición y eliminación de clientes de la clínica veterinaria, integrando el conteo de mascotas asociadas (`total_pets`) mediante `LEFT JOIN` hacia `vetcare.pets` y el control de integridad referencial ante registros dependientes.

### Módulo de Ventas y Detalle (`vetcare.sales` + `vetcare.sale_items` + `vetcare.products`)
Gestiona el historial de ventas y el registro de nuevas compras sobre el catálogo de productos (`vetcare.products`), calculando subtotales y totales, permitiendo búsquedas, paginación y anulación transaccional de ventas y sus ítems asociados.

En conjunto, la aplicación web **VetCare** resuelve los problemas comunes de las clínicas veterinarias (datos duplicados, información dispersa, inconsistencia al registrar compras y falta de métricas) mediante una arquitectura web sobre Node.js, Express y PostgreSQL en Neon, adhiriéndose estrictamente a la **Regla de Oro del curso**: cero uso de ORM, consultas SQL escritas a mano y 100 % parametrizadas (`$1, $2...`) para prevenir inyecciones SQL.

---

## 🛠️ Tecnologías Utilizadas
* **Base de Datos:** PostgreSQL alojada en [Neon.tech](https://neon.tech/)
* **Backend:** Node.js con Express.js
* **Driver DB:** `pg` (node-postgres)
* **Frontend:** HTML5, CSS3 puro con diseño responsivo y Vanilla JavaScript (Fetch API)

---

## 🏗️ Arquitectura y Seguridad

* **Patrón MVC y Estructura de Carpetas:** El proyecto se organiza bajo la arquitectura Modelo-Vista-Controlador en `src/`:
  * `src/config/pool.js`: Configuración del pool de conexiones a PostgreSQL en Neon.
  * `src/models/`: Modelos con consultas SQL parametrizadas (`client.model.js`, `product.model.js`, `sale.model.js`).
  * `src/controllers/`: Controladores que reciben la petición HTTP, validan datos, invocan los modelos y manejan errores (`client.controller.js`, `sale.controller.js`).
  * `src/routes/`: Enrutadores modulares de Express (`client.routes.js`, `sale.routes.js`).
  * `src/views/`: Vistas HTML de los módulos (`clients/index.html`, `clients/form.html`, `sales/sales.html`, `sales/form-sale.html`).
  * `src/public/`: Recursos estáticos servidos al navegador (`css/style.css`, `js/clients.js`, `js/sales.js`).
  * `src/app.js`: Punto de entrada de Express.
* **Flujo de Peticiones (Vista → Ruta → Controlador → Modelo → DB):** El navegador interactúa con las vistas (`src/views/`) y scripts de cliente (`src/public/js/`), que envían peticiones HTTP (`GET`, `POST`, `PUT`, `DELETE`) mediante `fetch()` hacia las rutas (`src/routes/`). Cada ruta delega en su controlador (`src/controllers/`), encargado de validar parámetros y entradas, aplicar reglas de negocio/transacciones, traducir códigos de error de PostgreSQL y llamar al modelo correspondiente (`src/models/`), el cual ejecuta las consultas SQL parametrizadas sobre el pool de Neon y devuelve los resultados hacia el controlador y la vista.
* **Frontend:** Interfaces limpias, responsivas y usables que consumen la API REST mediante `fetch()`. Incluye navegación global unificada, menú hamburguesa en dispositivos móviles, paginación dinámica, modales personalizados y alertas visuales. Nunca se conecta directamente a la base de datos.
* **Backend:** Construido con Express y la librería `pg`. Alberga toda la lógica de negocio, manejo de transacciones (`BEGIN`, `COMMIT`, `ROLLBACK`) para operaciones compuestas y consultas SQL parametrizadas (`$1, $2...`), evitando cualquier concatenación insegura. Se deshabilita la cabecera `x-powered-by` para evitar exponer información innecesaria del framework.
* **Base de Datos (Neon):** Se implementó el principio de mínimo privilegio:
  * `vetcare_admin`: Rol dueño del esquema y las tablas (usado solo para configuración).
  * `vetcare_app`: Rol de aplicación con permisos limitados (solo `SELECT, INSERT, UPDATE, DELETE`). El backend se conecta exclusivamente con este usuario.

---

## 🚀 Progreso del Proyecto

### ✅ Avance 1: Base de datos y Listado Relacional
* Despliegue de la base de datos `vetcare` en Neon.
* Ejecución de scripts DDL y DML.
* Aplicación del principio de mínimo privilegio (`vetcare_app`).
* Creación de la estructura del servidor Express.
* Implementación del endpoint `GET /api/clients` usando un `LEFT JOIN` para calcular dinámicamente el número de mascotas (`total_pets`) por cliente.

### ✅ Avance 2: CRUD Completo, Transacciones, MVC y Frontend Responsivo

#### Módulo de Clientes (`vetcare.clients`)
* Implementación de las 5 operaciones CRUD parametrizadas sin ORM en `src/models/client.model.js`, `src/controllers/client.controller.js` y `src/routes/client.routes.js`: listado general con conteo de mascotas mediante `LEFT JOIN` a `vetcare.pets` (`GET /api/clients`), búsqueda filtrada por nombre, apellido o documento con `ILIKE` (`GET /api/clients?q=...`), consulta por ID (`GET /api/clients/:id`), creación (`POST /api/clients`), edición (`PUT /api/clients/:id`) y eliminación (`DELETE /api/clients/:id`).
* Vistas y lógica frontend en `src/views/clients/index.html`, `src/views/clients/form.html` y `src/public/js/clients.js`: buscador, selector de paginación (`5`, `10`, `20`, `Todos`), modal de confirmación para eliminar y formulario de creación/edición con validación de campos obligatorios y mensajes de error del servidor.

#### Módulo de Ventas y Detalle (`vetcare.sales` + `vetcare.sale_items` + `vetcare.products`)
* Implementación de las operaciones en `src/models/sale.model.js`, `src/models/product.model.js`, `src/controllers/sale.controller.js` y `src/routes/sale.routes.js`: consulta del catálogo de productos (`GET /api/products`), listado consolidado de ventas con cliente, documento, método de pago, cantidad de productos y total mediante `JOIN` y `LEFT JOIN` (`GET /api/sales`), búsqueda por cliente o documento (`GET /api/sales?q=...`), consulta de venta con detalle (`GET /api/sales/:id`), registro transaccional (`BEGIN` / `COMMIT` / `ROLLBACK`) de cabecera y líneas de detalle (`POST /api/sales`), actualización transaccional (`PUT /api/sales/:id`) y anulación transaccional de detalle y cabecera (`DELETE /api/sales/:id`).
* Vistas y lógica frontend en `src/views/sales/sales.html`, `src/views/sales/form-sale.html` y `src/public/js/sales.js`: historial de ventas con filtro, paginación y modal de anulación; y formulario de nueva venta con selección de cliente y método de pago, agregación y eliminación dinámica de filas de productos desde PostgreSQL y cálculo automático de subtotales y total general.

#### Organización MVC, Seguridad, Errores y UI/UX
* **Refactorización a MVC:** Reorganización de archivos en `src/config/`, `src/models/`, `src/controllers/`, `src/routes/`, `src/views/` y `src/public/`, estandarizando nombres en singular para modelos, controladores y rutas (`client.*`, `sale.*`, `product.model.js`).
* **Seguridad (Regla de Oro):** Consultas SQL escritas a mano, parametrizadas (`$1, $2...`) y con alias (`T1`, `T2`, `T3`...), sin ORM ni concatenación insegura, además de deshabilitar `x-powered-by` en `src/app.js`.
* **Manejo de Errores DB:** Captura de códigos `23505` (documento o correo duplicado), `23503` (cliente con mascotas o registros asociados que impiden su eliminación), `23502` (campos obligatorios) y `22P02` (formato de parámetro inválido), devolviendo respuestas JSON claras.
* **Experiencia de Usuario (UI/UX):** Estilos en `src/public/css/style.css` con diseño responsivo, menú hamburguesa móvil, selectores desplegables personalizados, alertas visuales y modales de confirmación.

#### Scripts SQL y Preguntas de Negocio (`sql/` y `README.md`)
* Elaboración de los scripts SQL en `sql/`: `sql/crud_clientes.sql`, `sql/crud_sales.sql`, `sql/reportes_clientes.sql` y `sql/reportes_sales.sql`.
* **Preguntas de Negocio — Módulo de Clientes (`sql/reportes_clientes.sql`):**
  1. **JOIN de tres o más tablas:** ¿Qué clientes han comprado productos, en qué fecha y qué categoría de producto fue? (`vetcare.clients`, `vetcare.sales`, `vetcare.sale_items`, `vetcare.products`, `vetcare.categories`).
  2. **LEFT JOIN:** ¿Qué clientes están registrados en el sistema pero nunca han agendado una cita para ninguna de sus mascotas? (`vetcare.clients`, `vetcare.pets`, `vetcare.appointments`).
  3. **Función + GROUP BY:** ¿Cuántas mascotas hay registradas por cada ciudad de cliente y cuál es su peso promedio (`COUNT` y `AVG`)? (`vetcare.clients`, `vetcare.pets`).
  4. **GROUP BY + HAVING:** ¿Qué clientes han gastado más de $500.000 en total en la tienda de la clínica? (`vetcare.clients`, `vetcare.sales`, `vetcare.sale_items`).
* **Preguntas de Negocio — Módulo de Ventas (`sql/reportes_sales.sql`):**
  1. **JOIN de tres o más tablas:** ¿Qué productos se han vendido, en qué fecha, a qué cliente y cuál fue el proveedor de ese producto? (`vetcare.sales`, `vetcare.sale_items`, `vetcare.products`, `vetcare.clients`, `vetcare.suppliers`).
  2. **LEFT JOIN:** ¿Qué productos del catálogo están disponibles en inventario (`stock > 0`) pero nunca se han vendido? (`vetcare.products`, `vetcare.sale_items`).
  3. **Función + GROUP BY:** ¿Cuál es el volumen total vendido (`SUM`) y el precio promedio de venta histórico (`AVG`) para cada producto? (`vetcare.sale_items`, `vetcare.products`).
  4. **GROUP BY + HAVING:** ¿Cuáles son las facturas (ventas) mayoristas o de alto valor que incluyen más de 3 tipos de productos diferentes o cuyo total supere los $200.000? (`vetcare.sales`, `vetcare.clients`, `vetcare.sale_items`).

### ⏳ Avance 3

---

## 📸 Capturas de Pantalla

### Avance 1 (Neon, Backend y Control de Versiones)
* **Rama de producción en Neon:** `<!-- ![Resumen de la rama producción en Neon](ruta/a/neon.png) -->`
* **Bases de datos en Neon:** `<!-- ![Vista general de bases de datos en Neon](ruta/a/neonbasededatos.png) -->`
* **Script 00 (Roles y BD):** `<!-- ![Script 00 en Neon](ruta/a/neonscripts00.png) -->`
* **Script 01 (DDL):** `<!-- ![Script 01 DDL en Neon](ruta/a/neonscripts01.png) -->`
* **Script 02 (DML):** `<!-- ![Script 02 DML en Neon](ruta/a/neonscripts02.png) -->`
* **Script 03 (Permisos `vetcare_app`):** `<!-- ![Script 03 Permisos en Neon](ruta/a/neonscripts03.png) -->`
* **Consulta de roles (`pg_roles`):** `<!-- ![Consulta pg_roles](ruta/a/neonconsultaroles.png) -->`
* **Consulta de conteo en `pets`:** `<!-- ![Consulta SELECT COUNT(*) FROM pets](ruta/a/neonconsulta.png) -->`
* **Repositorio en GitHub:** `<!-- ![Repositorio vetcare-equipo en GitHub](ruta/a/github.png) -->`
* **Prueba inicial `GET /api/clients`:** `<!-- ![Respuesta JSON GET /api/clients](ruta/a/prueba.png) -->`

### Avance 2 — Módulo de Clientes (Figuras 1 a 15 del Informe)
* **Figura 1 — Listado principal de clientes (`index.html`):** `<!-- ![Figura 1](ruta/a/figura-01.png) -->`
* **Figura 2 — Selector de paginación en clientes:** `<!-- ![Figura 2](ruta/a/figura-02.png) -->`
* **Figura 3 — Listado paginado (5 por página):** `<!-- ![Figura 3](ruta/a/figura-03.png) -->`
* **Figura 4 — Formulario nuevo cliente (`form.html`):** `<!-- ![Figura 4](ruta/a/figura-04.png) -->`
* **Figura 5 — Validación de campos obligatorios:** `<!-- ![Figura 5](ruta/a/figura-05.png) -->`
* **Figura 6 — Datos completos de nuevo cliente:** `<!-- ![Figura 6](ruta/a/figura-06.png) -->`
* **Figura 7 — Cliente creado en listado (`POST /api/clients`):** `<!-- ![Figura 7](ruta/a/figura-07.png) -->`
* **Figura 8 — Carga de cliente para editar (`GET /api/clients/:id`):** `<!-- ![Figura 8](ruta/a/figura-08.png) -->`
* **Figura 9 — Modificación en formulario de edición:** `<!-- ![Figura 9](ruta/a/figura-09.png) -->`
* **Figura 10 — Cambios actualizados en tabla (`PUT /api/clients/:id`):** `<!-- ![Figura 10](ruta/a/figura-10.png) -->`
* **Figura 11 — Ingreso de documento en buscador:** `<!-- ![Figura 11](ruta/a/figura-11.png) -->`
* **Figura 12 — Resultado filtrado (`GET /api/clients?q=...`):** `<!-- ![Figura 12](ruta/a/figura-12.png) -->`
* **Figura 13 — Modal de confirmación de eliminación:** `<!-- ![Figura 13](ruta/a/figura-13.png) -->`
* **Figura 14 — Eliminación exitosa (`DELETE /api/clients/:id`):** `<!-- ![Figura 14](ruta/a/figura-14.png) -->`
* **Figura 15 — Error `23503` por mascotas asociadas:** `<!-- ![Figura 15](ruta/a/figura-15.png) -->`

### Avance 2 — Módulo de Ventas (Figuras 16 a 29 del Informe)
* **Figura 16 — Listado principal de ventas (`sales.html`):** `<!-- ![Figura 16](ruta/a/figura-16.png) -->`
* **Figura 17 — Selector de cantidad de ventas:** `<!-- ![Figura 17](ruta/a/figura-17.png) -->`
* **Figura 18 — Listado paginado de ventas (5 por página):** `<!-- ![Figura 18](ruta/a/figura-18.png) -->`
* **Figura 19 — Búsqueda de ventas por documento:** `<!-- ![Figura 19](ruta/a/figura-19.png) -->`
* **Figura 20 — Resultados filtrados por cliente:** `<!-- ![Figura 20](ruta/a/figura-20.png) -->`
* **Figura 21 — Formulario de nueva venta (`form-sale.html`):** `<!-- ![Figura 21](ruta/a/figura-21.png) -->`
* **Figura 22 — Selección de cliente en venta:** `<!-- ![Figura 22](ruta/a/figura-22.png) -->`
* **Figura 23 — Selección de método de pago:** `<!-- ![Figura 23](ruta/a/figura-23.png) -->`
* **Figura 24 — Selección de producto (`GET /api/products`):** `<!-- ![Figura 24](ruta/a/figura-24.png) -->`
* **Figura 25 — Filas dinámicas, subtotales y total:** `<!-- ![Figura 25](ruta/a/figura-25.png) -->`
* **Figura 26 — Eliminación de fila y registro (`POST /api/sales`):** `<!-- ![Figura 26](ruta/a/figura-26.png) -->`
* **Figura 27 — Nueva venta reflejada en `sales.html`:** `<!-- ![Figura 27](ruta/a/figura-27.png) -->`
* **Figura 28 — Modal de confirmación para anular venta:** `<!-- ![Figura 28](ruta/a/figura-28.png) -->`
* **Figura 29 — Anulación transaccional exitosa (`DELETE /api/sales/:id`):** `<!-- ![Figura 29](ruta/a/figura-29.png) -->`

### Avance 2 — Estructura MVC y Arranque del Servidor
* **Árbol de carpetas MVC en VS Code:** `<!-- ![Estructura MVC en VS Code](ruta/a/estructura-mvc.png) -->`
* **Servidor corriendo (`npm run dev` en `http://localhost:3000`):** `<!-- ![Servidor corriendo en puerto 3000](ruta/a/servidor-3000.png) -->`

---

## ⚙️ Instalación y Uso Local

Para correr este proyecto en tu máquina local, sigue estos pasos:

1. **Clonar el repositorio:**
   ```bash
   git clone [https://github.com/Daniela-Idrobo/vetcare-equipo.git](https://github.com/Daniela-Idrobo/vetcare-equipo.git)
   cd vetcare-app