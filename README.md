# 🐾 VetCare - Sistema de Gestión Veterinaria

**Proyecto Final - Bases de Datos I**  
*Aplicación web para una clínica veterinaria con SQL escrito a mano sobre PostgreSQL en Neon.*

**Equipo de Trabajo:**
* Carlos Arturo Calderón Garzón
* Joel Camilo Terán Gallardo
* Daniela Idrobo Cardozo

---

## 🎯 Descripción del Proyecto
Este proyecto corresponde al desarrollo de la aplicación web **VetCare**, integrando los módulos de **Clientes** (`vetcare.clients`) y **Ventas con Detalle** (`vetcare.sales` + `vetcare.sale_items`). Su objetivo principal es resolver los problemas comunes de las clínicas veterinarias (datos duplicados, información dispersa, inconsistencia al registrar compras y falta de métricas) mediante una arquitectura de tres capas: Frontend (HTML/CSS/JS), Backend (Node.js + Express) y Base de Datos (PostgreSQL en Neon).

El desarrollo se adhiere estrictamente a la **Regla de Oro del curso**: cero uso de ORM, consultas SQL escritas a mano y 100% parametrizadas para prevenir inyecciones SQL.

---

## 🛠️ Tecnologías Utilizadas
* **Base de Datos:** PostgreSQL alojada en [Neon.tech](https://neon.tech/)
* **Backend:** Node.js con Express.js
* **Driver DB:** `pg` (node-postgres)
* **Frontend:** HTML5, CSS3 puro con diseño responsivo y Vanilla JavaScript (Fetch API)

---

## 🏗️ Arquitectura y Seguridad

* **Frontend:** Interfaces limpias, responsivas y usables que consumen la API REST mediante `fetch()`. Incluye navegación global unificada, menú hamburguesa en dispositivos móviles, paginación dinámica, modales personalizados y alertas visuales. Nunca se conecta directamente a la base de datos.
* **Backend:** Construido con Express y la librería `pg`. Alberga toda la lógica de negocio, manejo de transacciones (`BEGIN`, `COMMIT`, `ROLLBACK`) para operaciones compuestas y consultas SQL parametrizadas (`$1, $2...`), evitando cualquier concatenación insegura. Se deshabilita la cabecera `x-powered-by` para evitar exponer información innecesaria del framework.
* **Base de Datos (Neon):** Se implementó el principio de mínimo privilegio.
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

### ✅ Avance 2: CRUD Completo, Transacciones y Frontend Responsivo
* **Módulo de Clientes (`vetcare.clients`):** Implementación de las 5 operaciones CRUD en el backend (`GET`, `GET /:id`, `POST`, `PUT`, `DELETE`) y sus respectivas pantallas de listado y formulario.
* **Módulo de Ventas y Detalle (`vetcare.sales` + `vetcare.sale_items`):** Implementación del CRUD y registro conjunto de venta y detalle mediante transacciones SQL (`BEGIN`, `COMMIT`, `ROLLBACK`), garantizando integridad de datos ante errores.
* **Seguridad (Regla de Oro):** Todas las consultas SQL están estrictamente parametrizadas (`$1, $2...`) y estandarizadas con alias de tabla (`T1`, `T2`...). Cero concatenación y sin ORM.
* **Manejo de Errores DB:** 
  * Captura del error `23505` (UNIQUE) para evitar documentos o correos duplicados en clientes.
  * Captura del error `23503` (Foreign Key) para impedir la eliminación de clientes que ya tienen mascotas registradas.
* **Experiencia de Usuario (UI/UX):**
  * Barra de navegación global unificada entre módulos y menú desplegable tipo hamburguesa en pantallas móviles.
  * Paginación desde el frontend con selector de cantidad de registros (`5`, `10`, `20`, `Todos`), navegación entre páginas y estilos visuales para estados deshabilitados.
  * Modales personalizados de confirmación para eliminación/anulación de registros.

### ⏳ Avance 3: Reportes y Entrega Final
* Estructuración de scripts SQL en la carpeta `sql/` (`crud_clientes.sql`, `reportes_clientes.sql`, `crud_sales.sql` y `reportes_sales.sql`) utilizando alias `T1`, `T2`, etc.
* Implementación de las vistas y endpoints de reportes resolviendo preguntas de negocio con SQL avanzado:
  * **Reportes de Clientes:**
    1. **JOIN de 3+ tablas:** ¿Qué clientes han comprado productos, en qué fecha y qué categoría de producto fue?
    2. **LEFT JOIN:** ¿Qué clientes están registrados pero nunca han agendado una cita para sus mascotas?
    3. **Función + GROUP BY:** ¿Cuántas mascotas hay registradas por cada ciudad de cliente y cuál es su peso promedio?
    4. **GROUP BY + HAVING:** ¿Qué clientes han gastado más de $500.000 en total en la tienda de la clínica?
  * **Reportes de Ventas y Detalles:**
    1. **JOIN de 3+ tablas:** Trazabilidad de productos vendidos, fechas, clientes y proveedores.
    2. **LEFT JOIN:** Productos disponibles en inventario que nunca se han vendido.
    3. **Función + GROUP BY:** Unidades totales vendidas y precio promedio histórico por producto.
    4. **GROUP BY + HAVING:** Ventas de alto valor o con mayor variedad de productos para auditoría y fidelización.

---

## 📸 Capturas de Pantalla (Por Agregar)

> *Espacio reservado para añadir las evidencias visuales del funcionamiento de la aplicación en escritorio y dispositivos móviles.*

* **Listado de Clientes:** `<!-- ![Listado de Clientes](ruta/a/captura-clientes.png) -->`
* **Formulario de Cliente (Crear / Editar):** `<!-- ![Formulario de Cliente](ruta/a/captura-form-cliente.png) -->`
* **Listado de Ventas:** `<!-- ![Listado de Ventas](ruta/a/captura-ventas.png) -->`
* **Formulario de Nueva Venta (Detalle Dinámico):** `<!-- ![Formulario de Venta](ruta/a/captura-form-venta.png) -->`
* **Vista Responsiva / Menú Móvil:** `<!-- ![Vista Móvil](ruta/a/captura-movil.png) -->`
* **Módulo de Reportes (Avance 3):** `<!-- ![Reportes](ruta/a/captura-reportes.png) -->`

---

## ⚙️ Instalación y Uso Local

Para correr este proyecto en tu máquina local, sigue estos pasos:

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/Daniela-Idrobo/vetcare-equipo.git
   cd vetcare-app
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Variables de entorno:**
   Crea un archivo `.env` en la raíz del proyecto basándote en el archivo `.env.example`. Debes solicitar la cadena de conexión de Neon al equipo e insertarla así:
   ```env
   PORT=3000
   DATABASE_URL=postgresql://vetcare_app:TU_PASSWORD_AQUI@TU_HOST_NEON/vetcare?sslmode=require
   ```

4. **Iniciar el servidor:**
   ```bash
   npm run dev
   # o alternativamente: node src/app.js
   ```

5. **Abrir la aplicación:**
   Visita [http://localhost:3000](http://localhost:3000) en tu navegador web para acceder a la aplicación.