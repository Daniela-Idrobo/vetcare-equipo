# 🐾 VetCare - Módulo de Clientes

**Proyecto Final - Bases de Datos I**  
*Aplicación web para una clínica veterinaria con SQL escrito a mano sobre PostgreSQL en Neon.*

**Equipo 5:**
* Carlos Arturo Calderón Garzón
* Joel Camilo Terán Gallardo
* Daniela Idrobo Cardozo

---

## 🎯 Descripción del Proyecto
Este proyecto corresponde al módulo de **Clientes** (`vetcare.clients`) de la aplicación VetCare. Su objetivo principal es resolver los problemas comunes de las clínicas veterinarias (datos duplicados, información dispersa y falta de métricas) mediante una arquitectura de tres capas: Frontend (HTML/CSS/JS), Backend (Node.js + Express) y Base de Datos (PostgreSQL en Neon).

El desarrollo se adhiere estrictamente a la **Regla de Oro del curso**: cero uso de ORM, consultas SQL escritas a mano y 100% parametrizadas para prevenir inyecciones SQL.

---

## 🛠️ Tecnologías Utilizadas
* **Base de Datos:** PostgreSQL alojada en [Neon.tech](https://neon.tech/)
* **Backend:** Node.js con Express.js
* **Driver DB:** `pg` (node-postgres)
* **Frontend:** HTML5, CSS3 puro y Vanilla JavaScript (Fetch API)

---

## 🏗️ Arquitectura y Seguridad

* **Frontend:** Interfaces limpias y usables que consumen la API REST mediante `fetch()`. Incluye modales personalizados y alertas visuales. Nunca se conecta directamente a la base de datos.
* **Backend:** Construido con Express y la librería `pg`. Alberga toda la lógica de negocio y las consultas SQL parametrizadas (`$1, $2...`), evitando cualquier concatenación insegura.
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

### ✅ Avance 2: CRUD Completo y Frontend
* Implementación de las 5 operaciones CRUD en el backend (`GET`, `GET /:id`, `POST`, `PUT`, `DELETE`).
* **Seguridad (Regla de Oro):** Todas las consultas SQL están estrictamente parametrizadas (`$1, $2...`). Cero concatenación.
* **Manejo de Errores DB:** 
  * Captura del error `23505` (UNIQUE) para evitar documentos o correos duplicados.
  * Captura del error `23503` (Foreign Key) para impedir la eliminación de clientes que ya tienen mascotas registradas.
* Construcción de la interfaz de usuario (Frontend) consumiendo la API REST.
* Implementación de modales personalizados integrados al diseño visual para confirmación de acciones críticas (eliminar).

### ⏳ Avance 3: Reportes y Entrega Final
* Creación de la carpeta `sql/` con los archivos `crud.sql` y `reportes.sql`.
* Implementación de una página de reportes resolviendo 4 preguntas reales de negocio usando SQL avanzado:
  1. **JOIN de 3+ tablas:** ¿Qué clientes han comprado productos, en qué fecha y qué categoría de producto fue?
  2. **LEFT JOIN:** ¿Qué clientes están registrados pero nunca han agendado una cita para sus mascotas?
  3. **Función + GROUP BY:** ¿Cuántas mascotas hay registradas por cada ciudad de cliente y cuál es su peso promedio?
  4. **GROUP BY + HAVING:** ¿Qué clientes han gastado más de $500.000 en total en la tienda de la clínica?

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
   Visita [http://localhost:3000](http://localhost:3000) en tu navegador web para acceder al módulo de clientes.