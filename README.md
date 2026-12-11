# 🐾 VetCare - Sistema de Gestión Veterinaria

**Proyecto Final - Bases de Datos I**  
*Aplicación web para una clínica veterinaria con SQL escrito a mano sobre PostgreSQL en Neon.*

**Equipo de Trabajo:**
* Carlos Arturo Calderón Garzón
* Joel Camilo Terán Gallardo
* Daniela Idrobo Cardozo

**Tablas Asignadas:**
| # | Tabla del CRUD | El listado muestra (JOIN) | Reto particular | Nivel |
| :--- | :--- | :--- | :--- | :--- |
| **5** | `vetcare.clients` | Número de mascotas asociadas (`vetcare.pets`) | Documento y correo únicos | Básico |
| **8** | `vetcare.sales` + `vetcare.sale_items` | Cliente y productos (`vetcare.clients`, `vetcare.products`) | Guardar venta y detalle juntos (transaccional) | Avanzado |

---

## 📑 Índice
* [Descripción del Proyecto](#-descripción-del-proyecto)
* [Tecnologías Utilizadas](#-tecnologías-utilizadas)
* [Arquitectura y Seguridad](#-arquitectura-y-seguridad)
* [Progreso del Proyecto](#-progreso-del-proyecto)
  * [Avance 1](#-avance-1-base-de-datos-y-listado-relacional)
  * [Avance 2](#-avance-2-crud-completo-transacciones-mvc-y-frontend-responsivo)
  * [Avance 3](#-avance-3-reportes-en-la-app-entrega-final-y-demostración)
* [Capturas de Pantalla](#-capturas-de-pantalla)
  * [Avance 1](#-avance-1--neon-backend-y-control-de-versiones)
  * [Avance 2](#-avance-2--estructura-mvc)
  * [Avance 3](#-avance-3--reportes-búsquedas-filtros-y-gráficas)
* [Instalación y Uso Local](#-instalación-y-uso-local)

---

## 🎯 Descripción del Proyecto

### Módulo de Clientes (`vetcare.clients`)
Gestiona el registro, consulta, búsqueda, edición y eliminación de clientes de la clínica veterinaria, integrando el conteo de mascotas asociadas (`total_pets`) mediante `LEFT JOIN` hacia `vetcare.pets`, filtro por fecha de registro, verificación/bloqueo de documento y control de integridad referencial ante registros dependientes.

### Módulo de Ventas y Detalle (`vetcare.sales` + `vetcare.sale_items` + `vetcare.products`)
Gestiona el historial de ventas y el registro de nuevas compras sobre el catálogo de productos (`vetcare.products`), calculando subtotales y totales, permitiendo búsquedas, filtro por fecha, paginación y anulación transaccional de ventas y sus ítems asociados.

### Módulo de Reportes Analíticos (`reports.html` + `reports.js` + `/api/reports/...`)
Integra ocho consultas analíticas de negocio (cuatro de Clientes y cuatro de Ventas) construidas con SQL manual parametrizado (`JOIN`, `LEFT JOIN`, funciones de agregación `COUNT`, `SUM`, `AVG`, `GROUP BY` y `HAVING`), acompañadas de pestañas agrupadas, filtros dinámicos, validación de rango de fechas, barra de resumen, ordenamiento por columna, gráficas automáticas en `<canvas>` y vista de impresión/PDF.

En conjunto, la aplicación web **VetCare** resuelve los problemas comunes de las clínicas veterinarias (datos duplicados, información dispersa, inconsistencia al registrar compras y falta de métricas) mediante una arquitectura web sobre Node.js, Express y PostgreSQL en Neon, adhiriéndose estrictamente a la **Regla de Oro del curso**: cero uso de ORM, consultas SQL escritas a mano y 100 % parametrizadas (`$1, $2...`) para prevenir inyecciones SQL.

---

## 🛠️ Tecnologías Utilizadas
* **Base de Datos:** PostgreSQL alojada en [Neon.tech](https://neon.tech/)
* **Backend:** Node.js con Express.js
* **Driver DB:** `pg` (node-postgres)
* **Frontend:** HTML5, CSS3 puro con diseño responsivo, Canvas API para gráficas y Vanilla JavaScript (Fetch API)

---

## 🏗️ Arquitectura y Seguridad

* **Patrón MVC y Estructura de Carpetas:** El proyecto se organiza bajo la arquitectura Modelo-Vista-Controlador en `src/`:
  * `src/config/pool.js`: Configuración del pool de conexiones a PostgreSQL en Neon.
  * `src/models/`: Modelos con consultas SQL parametrizadas (`client.model.js`, `product.model.js`, `sale.model.js`, `clientReport.model.js`, `saleReport.model.js`).
  * `src/controllers/`: Controladores que reciben la petición HTTP, validan datos, invocan los modelos y manejan errores (`client.controller.js`, `sale.controller.js`, `report.controller.js`).
  * `src/routes/`: Enrutadores modulares de Express (`client.routes.js`, `sale.routes.js`, `report.routes.js`).
  * `src/views/`: Vistas HTML de los módulos (`clients/index.html`, `clients/form.html`, `sales/sales.html`, `sales/form-sale.html`, `reports/reports.html`).
  * `src/public/`: Recursos estáticos servidos al navegador (`css/style.css`, `js/clients.js`, `js/sales.js`, `js/reports.js`, `js/datepicker.js`, `img/calendario.png`).
  * `src/app.js`: Punto de entrada de Express.
* **Flujo de Peticiones (Vista → Ruta → Controlador → Modelo → DB):** El navegador interactúa con las vistas (`src/views/`) y scripts de cliente (`src/public/js/`), que envían peticiones HTTP (`GET`, `POST`, `PUT`, `DELETE`) mediante `fetch()` hacia las rutas (`src/routes/`). Cada ruta delega en su controlador (`src/controllers/`), encargado de validar parámetros y entradas, aplicar reglas de negocio/transacciones, traducir códigos de error de PostgreSQL y llamar al modelo correspondiente (`src/models/`), el cual ejecuta las consultas SQL parametrizadas sobre el pool de Neon y devuelve los resultados hacia el controlador y la vista.
* **Frontend:** Interfaces limpias, responsivas y usables que consumen la API REST mediante `fetch()`. Incluye navegación global unificada, menú hamburguesa en dispositivos móviles, calendario emergente personalizado, paginación dinámica, modales personalizados, gráficas en `<canvas>`, estilos de impresión (`@media print`) y alertas visuales. Nunca se conecta directamente a la base de datos.
* **Backend:** Construido con Express y la librería `pg`. Alberga toda la lógica de negocio, manejo de transacciones (`BEGIN`, `COMMIT`, `ROLLBACK`) para operaciones compuestas y consultas SQL parametrizadas (`$1, $2...`), evitando cualquier concatenación insegura. Se deshabilita la cabecera `x-powered-by` para evitar exponer información innecesaria del framework.
* **Base de Datos (Neon):** Se implementó el principio de mínimo privilegio:
  * `vetcare_admin`: Rol dueño del esquema y las tablas (usado solo para configuración).
  * `vetcare_app`: Rol de aplicación con permisos limitados (solo `SELECT, INSERT, UPDATE, DELETE`). El backend se conecta exclusivamente con este usuario.

---

## 🚀 Progreso del Proyecto

### ✅ Avance 1: Base de datos y Listado Relacional
* Despliegue de la base de datos `vetcare` en Neon.
* Ejecución de scripts DDL y DML (`00` a `03`).
* Aplicación del principio de mínimo privilegio (`vetcare_app`).
* Creación de la estructura del servidor Express.
* Implementación del endpoint `GET /api/clients` usando un `LEFT JOIN` para calcular dinámicamente el número de mascotas (`total_pets`) por cliente.

### ✅ Avance 2: CRUD Completo, Transacciones, MVC y Frontend Responsivo

#### Módulo de Clientes (`vetcare.clients`)
* Implementación de las 5 operaciones CRUD parametrizadas sin ORM en `src/models/client.model.js`, `src/controllers/client.controller.js` y `src/routes/client.routes.js`: listado general con conteo de mascotas mediante `LEFT JOIN` a `vetcare.pets` (`GET /api/clients`), búsqueda filtrada por nombre, apellido o documento con `ILIKE` (`GET /api/clients?q=...`), consulta por ID (`GET /api/clients/:id`), creación (`POST /api/clients`), edición (`PUT /api/clients/:id`) y eliminación (`DELETE /api/clients/:id`).
* Vistas y lógica frontend en `src/views/clients/index.html`, `src/views/clients/form.html` y `src/public/js/clients.js`: buscador, selector de paginación (`5`, `10`, `20`, `Todos`), modal de confirmación para eliminar y formulario de creación/edición con validación de campos obligatorios (documento, nombres, apellidos, teléfono y ciudad) y mensajes de error del servidor.

#### Módulo de Ventas y Detalle (`vetcare.sales` + `vetcare.sale_items` + `vetcare.products`)
* Implementación de las operaciones en `src/models/sale.model.js`, `src/models/product.model.js`, `src/controllers/sale.controller.js` y `src/routes/sale.routes.js`: consulta del catálogo de productos (`GET /api/products`), listado consolidado de ventas con cliente, documento, método de pago, cantidad de productos y total mediante `JOIN` y `LEFT JOIN` (`GET /api/sales`), búsqueda por cliente o documento (`GET /api/sales?q=...`), consulta de venta con detalle (`GET /api/sales/:id`), registro transaccional (`BEGIN` / `COMMIT` / `ROLLBACK`) de cabecera y líneas de detalle (`POST /api/sales`), actualización transaccional (`PUT /api/sales/:id`) y anulación transaccional de detalle y cabecera (`DELETE /api/sales/:id`).
* Vistas y lógica frontend en `src/views/sales/sales.html`, `src/views/sales/form-sale.html` y `src/public/js/sales.js`: historial de ventas con filtro, paginación y modal de anulación; y formulario de nueva venta con selección de cliente y método de pago, agregación y eliminación dinámica de filas de productos desde PostgreSQL y cálculo automático de subtotales y total general.

#### Organización MVC, Seguridad, Errores y UI/UX
* **Refactorización a MVC:** Reorganización de archivos en `src/config/`, `src/models/`, `src/controllers/`, `src/routes/`, `src/views/` y `src/public/`, estandarizando nombres en singular para modelos, controladores y rutas (`client.*`, `sale.*`, `product.model.js`).
* **Seguridad (Regla de Oro):** Consultas SQL escritas a mano, parametrizadas (`$1, $2...`) y con alias (`T1`, `T2`, `T3`...), sin ORM ni concatenación insegura, además de deshabilitar `x-powered-by` en `src/app.js`.
* **Manejo de Errores DB:** Captura de códigos `23505` (documento o correo duplicado), `23503` (cliente con mascotas o registros asociados que impiden su eliminación), `23502` (campos obligatorios) y `22P02` (formato de parámetro inválido), devolviendo respuestas JSON claras.
* **Experiencia de Usuario (UI/UX):** Estilos en `src/public/css/style.css` con diseño responsivo, menú hamburguesa móvil, selectores desplegables personalizados, alertas visuales y modales de confirmación.

#### Scripts SQL y Preguntas de Negocio (`sql/`)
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

### ✅ Avance 3: Reportes en la App, Entrega Final y Demostración
* **Backend y Frontend de Reportes (`clientReport.model.js`, `saleReport.model.js`, `report.controller.js`, `report.routes.js`, `reports.html`, `reports.js`):** Implementación de los 8 reportes analíticos agrupados por **Reportes de Clientes** y **Reportes de Ventas**, con búsqueda dinámica, filtros específicos (rango de fechas **Desde** / **Hasta**, **Categoría**, **Monto mín. ($)** y **Stock mín.**), validación de rango de fechas inválido, barra de resumen, ordenamiento por columna, paginación, gráficas en `<canvas>` (torta y barras con leyenda lateral) y vista de impresión/PDF (`@media print`).
* **Mejoras en Clientes (`form.html`, `index.html`, `clients.js`):** Modal de verificación de documento al crear un cliente, bloqueo del campo documento en edición, mensajes flash verdes autoocultables, filtro por fecha de registro (`#dateFilter`) y columna **Fecha Registro** ordenada.
* **Mejoras en Ventas (`sales.html`, `form-sale.html`, `sales.js`):** Filtro por fecha (`#dateFilter`), búsqueda dinámica, selectores personalizados (`.custom-select`), precio unitario bloqueado (`readonly`) según producto y mensajes de error individuales por campo.
* **Calendario Personalizado y Estilos (`datepicker.js`, `img/calendario.png`, `style.css`):** Calendario emergente con la paleta de VetCare (`#005F73`), ícono `calendario.png`, `nowrap` en tablas, estilos de reportes/gráficas e impresión.
* **Entrega Final y Demostración:** Repositorio actualizado con `README.md` y carpeta `sql/` listo para la demostración en vivo de 10 minutos.

---

## 📸 Capturas de Pantalla

### Avance 1 — Neon, Backend y Control de Versiones
* **Rama de producción en Neon:**
  ![Resumen de la rama producción en Neon](docs/capturas/neon.png)
* **Bases de datos en Neon:**
  ![Vista general de bases de datos en Neon](docs/capturas/neonbasededatos.png)
* **Script 00 (Roles y BD):**
  ![Script 00 en Neon](docs/capturas/neonscripts00.png)
* **Script 01 (DDL):**
  ![Script 01 DDL en Neon](docs/capturas/neonscripts01.png)
* **Script 02 (DML):**
  ![Script 02 DML en Neon](docs/capturas/neonscripts02.png)
* **Script 03 (Permisos `vetcare_app`):**
  ![Script 03 Permisos en Neon](docs/capturas/neonscripts03.png)
* **Consulta de roles (`pg_roles`):**
  ![Consulta pg_roles](docs/capturas/neonconsultaroles.png)
* **Consulta de conteo en `pets`:**
  ![Consulta SELECT COUNT(*) FROM pets](docs/capturas/neonconsulta.png)
* **Repositorio en GitHub:**
  ![Repositorio vetcare-equipo en GitHub](docs/capturas/github.png)
* **Prueba inicial `GET /api/clients`:**
  ![Respuesta JSON GET /api/clients](docs/capturas/prueba.png)
* **Segunda prueba de endpoints:**
  ![Prueba 2](docs/capturas/prueba2.png)

### Avance 2 — Estructura MVC
* **Árbol de carpetas MVC en VS Code:**
  ![Estructura MVC en VS Code](docs/capturas/modelo%20MVC.png)

### Avance 2 — Módulo de Clientes
* **Listado principal de clientes (`index.html`):**
  ![Listado de clientes](docs/capturas/clientes.png)
* **Selector de orden/paginación en clientes:**
  ![Selector de paginación en clientes](docs/capturas/selecionarordenclientes.png)
* **Listado paginado (5 por página):**
  ![Listado paginado 5 clientes](docs/capturas/selecionar5clientes.png)
* **Formulario nuevo cliente (`form.html`):**
  ![Formulario nuevo cliente](docs/capturas/nuevocliente.png)
* **Validación de campos obligatorios:**
  ![Falta dato en nuevo cliente](docs/capturas/faltadatonuevocliente.png)
* **Datos completos de nuevo cliente:**
  ![Datos nuevo cliente](docs/capturas/datosnuevocliente.png)
* **Cliente creado en listado (`POST /api/clients`):**
  ![Confirmar cliente nuevo](docs/capturas/confirmarclientenuevo.png)
* **Carga de cliente para editar (`GET /api/clients/:id`):**
  ![Editar cliente](docs/capturas/editarcliente.png)
* **Modificación en formulario de edición:**
  ![Cambiar dato editar cliente](docs/capturas/cambiardatoeditarcliente.png)
* **Cambios actualizados en tabla (`PUT /api/clients/:id`):**
  ![Confirmar editar cliente](docs/capturas/confirmareditarcliente.png)
* **Ingreso de documento en buscador:**
  ![Buscar por documento](docs/capturas/buscarpordocumento.png)
* **Resultado filtrado (`GET /api/clients?q=...`):**
  ![Verificar la búsqueda](docs/capturas/verificarlabusqueda.png)
* **Modal de confirmación de eliminación:**
  ![Eliminar cliente](docs/capturas/eliminarcliente.png)
* **Eliminación exitosa (`DELETE /api/clients/:id`):**
  ![Mensaje cliente eliminado](docs/capturas/mensajeclienteeliminado.png)
* **Error `23503` por mascotas asociadas:**
  ![Error integridad referencial cliente](docs/capturas/casocontrariomensajenopuedeeliminar.png)

### Avance 2 — Módulo de Ventas
* **Listado principal de ventas (`sales.html`):**
  ![Listado de ventas](docs/capturas/ventas.png)
* **Selector de cantidad de ventas:**
  ![Selector orden ventas](docs/capturas/seleccionarordenventas.png)
* **Listado paginado de ventas (5 por página):**
  ![Seleccionar 5 ventas](docs/capturas/seleccionar5ventas.png)
* **Búsqueda de ventas por documento:**
  ![Buscar por documento ventas](docs/capturas/buscarpordocumentoventasdecliente.png)
* **Resultados filtrados por cliente:**
  ![Validar búsqueda ventas](docs/capturas/validarbusqueda.png)
* **Formulario de nueva venta (`form-sale.html`):**
  ![Registrar nueva venta](docs/capturas/regustrarnuevaventa.png)
* **Selección de cliente en venta:**
  ![Seleccionar cliente registrar](docs/capturas/seleccionarclienteregistrar.png)
* **Selección de método de pago:**
  ![Seleccionar método de pago registrar](docs/capturas/seleccionarmetodopagoregistrar.png)
* **Selección de producto (`GET /api/products`):**
  ![Seleccionar producto registrar](docs/capturas/seleccionarproductoregistrar.png)
* **Filas dinámicas, subtotales y total:**
  ![Agregar producto registrar](docs/capturas/agregarproductoregistrar.png)
* **Eliminación de fila y registro (`POST /api/sales`):**
  ![Eliminar producto agregado](docs/capturas/eliminarproductoagregadoyconfirmarventa.png)
* **Nueva venta reflejada en `sales.html`:**
  ![Verificar venta hecha](docs/capturas/verificarventahecha.png)
* **Modal de confirmación para anular venta:**
  ![Anular venta](docs/capturas/anularventa.png)
* **Anulación transaccional exitosa (`DELETE /api/sales/:id`):**
  ![Mensaje de venta anulada](docs/capturas/mensajedeventaanulada.png)

### Avance 3 — Reportes, Búsquedas, Filtros y Gráficas
* **Ventana de gestión de clientes y columna Fecha Registro:**
  ![Ventana de clientes](docs/capturas/ventanaclientes.png)
* **Modal de verificación de documento al crear cliente:**
  ![Verificar documento al crear cliente](docs/capturas/verificardocumentoalcrearcliente.png)
* **Confirmación de cliente creado:**
  ![Verificar cliente creado](docs/capturas/verificarclientecreado.png)
* **Búsqueda dinámica en clientes:**
  ![Búsqueda dinámica](docs/capturas/busquedadinamica.png)
* **Filtro por fecha de registro en clientes:**
  ![Filtro por fecha](docs/capturas/filtroporfecha.png)
* **Ventana principal del módulo de reportes:**
  ![Ventana de reportes](docs/capturas/ventanareportes.png)
* **Búsqueda por nombre en reportes:**
  ![Buscar por nombre](docs/capturas/buscarpornombre.png)
* **Filtro por fecha en reportes:**
  ![Filtrar por fecha reporte](docs/capturas/filtrarporfehcareporte.png)
* **Filtro por categoría en reportes:**
  ![Filtrar por categoría](docs/capturas/filtrarporcategoria.png)
* **Visualización gráfica en reportes:**
  ![Graficar reporte](docs/capturas/graficar.png)
* **Vista de impresión / guardado en PDF:**
  ![Imprimir o guardar PDF de informe](docs/capturas/imprimirogusrgarpdfdeinforme.png)

---

## ⚙️ Instalación y Uso Local

Para correr este proyecto en tu máquina local, sigue estos pasos:

1. **Clonar el repositorio:**
   ```bash
   git clone [https://github.com/Daniela-Idrobo/vetcare-equipo.git](https://github.com/Daniela-Idrobo/vetcare-equipo.git)
   cd vetcare-equipo