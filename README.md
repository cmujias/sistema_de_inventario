# 📦 InventarioGov — Sistema de Gestión de Inventario Institucional

Sistema web completo para digitalizar y gestionar el inventario de una institución, incluyendo equipos tecnológicos, mobiliario e insumos.

---

## 📋 Tabla de Contenidos

1. [Descripción General](#descripción-general)
2. [Arquitectura del Sistema](#arquitectura-del-sistema)
3. [Modelo de Base de Datos](#modelo-de-base-de-datos)
4. [Stack Tecnológico](#stack-tecnológico)
5. [Requisitos Previos](#requisitos-previos)
6. [Instalación y Configuración](#instalación-y-configuración)
7. [Credenciales de Acceso](#credenciales-de-acceso)
8. [Funcionalidades del Sistema](#funcionalidades-del-sistema)
9. [Roles y Permisos](#roles-y-permisos)
10. [API REST - Referencia](#api-rest---referencia)
11. [Estructura del Proyecto](#estructura-del-proyecto)
12. [Despliegue en Producción](#despliegue-en-producción)
13. [Solución de Problemas](#solución-de-problemas)

---

## 📌 Descripción General

InventarioGov reemplaza el control manual en papel con un sistema digital accesible desde cualquier navegador. Permite:

- Registrar y catalogar todos los activos institucionales
- Controlar entradas, asignaciones, transferencias y devoluciones
- Ver en tiempo real dónde está cada activo y quién es el responsable
- Programar y registrar mantenimientos preventivos y correctivos
- Generar reportes y exportarlos a Excel
- Importar activos masivamente desde Excel

---

## 🏗 Arquitectura del Sistema

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENTE                              │
│   React 18 + React Router + Recharts + Axios               │
│   Puerto: 3000                                              │
└───────────────────────┬─────────────────────────────────────┘
                        │ HTTP / REST API
                        │ JWT Bearer Token
┌───────────────────────▼─────────────────────────────────────┐
│                       SERVIDOR                              │
│   Node.js + Express 4                                       │
│   Puerto: 5000                                              │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Rutas API                                           │   │
│  │  /api/auth  /api/assets  /api/areas  /api/users      │   │
│  │  /api/movements  /api/maintenance  /api/reports      │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌────────────────────┐  ┌──────────────────────────────┐   │
│  │  Middleware         │  │  Utilidades                  │   │
│  │  • JWT Auth        │  │  • Multer (uploads)          │   │
│  │  • CORS            │  │  • xlsx (Excel I/O)          │   │
│  │  • Error handler   │  │  • bcryptjs                  │   │
│  └────────────────────┘  └──────────────────────────────┘   │
└───────────────────────┬─────────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────────┐
│                    BASE DE DATOS                            │
│   SQLite 3 (better-sqlite3)                                 │
│   Archivo: backend/database.sqlite                          │
│                                                             │
│   areas │ users │ categories │ suppliers │ assets           │
│   inventory │ movements │ maintenance │ alerts              │
└─────────────────────────────────────────────────────────────┘
```

---

## 🗄 Modelo de Base de Datos

### Diagrama de Relaciones

```
areas ──────────────────────────────────────────────┐
  id, name, description, location, active           │
                                                    │
users ──────────────────────────────────────────────┤
  id, name, email, password, role, area_id(FK)      │
                                                    │
categories                                          │
  id, name, type(equipo|mobiliario|insumo)          │
                                                    │
suppliers                                           │
  id, name, contact, phone, email                  │
                                                    │
assets ─────────────────────────────────────────────┤
  id, code, name, category_id(FK), brand, model     │
  serial_number, condition, purchase_date            │
  purchase_value, warranty_date, supplier_id(FK)    │
  image_url, notes                                  │
         │                                          │
         ├──────► inventory ◄──────────────────────┤
         │         id, asset_id(FK), area_id(FK)    │
         │         quantity, min_quantity            │
         │         location, responsible_id(FK)     │
         │         status                           │
         │                                          │
         ├──────► movements                         │
         │         id, type, asset_id(FK)           │
         │         from_area_id(FK), to_area_id(FK) │
         │         quantity, user_id(FK)            │
         │         responsible_id(FK), notes        │
         │                                          │
         └──────► maintenance                       │
                   id, asset_id(FK), type           │
                   status, scheduled_date           │
                   technician, cost, result         │
                   area_id(FK), user_id(FK)         │
```

### Tipos de Movimientos

| Tipo          | Descripción                              |
|---------------|------------------------------------------|
| `entrada`     | Ingreso de nuevo material al almacén     |
| `asignacion`  | Del almacén a un área específica         |
| `transferencia` | Entre dos áreas                        |
| `devolucion`  | De un área de regreso al almacén         |
| `baja`        | Activo dado de baja del sistema          |
| `ajuste`      | Corrección de inventario                 |

---

## 💻 Stack Tecnológico

| Capa       | Tecnología              | Versión | Justificación                          |
|------------|-------------------------|---------|----------------------------------------|
| Frontend   | React                   | 18.x    | SPA moderna, ecosistema amplio         |
| Routing    | React Router            | 6.x     | Navegación declarativa                 |
| HTTP       | Axios                   | 1.x     | Interceptores JWT, manejo de errores   |
| Gráficas   | Recharts                | 2.x     | Gráficas responsivas para React        |
| Íconos     | Lucide React            | 0.3x    | Íconos SVG consistentes                |
| Notif.     | React Hot Toast         | 2.x     | Notificaciones no intrusivas           |
| Backend    | Node.js + Express       | 4.x     | API REST rápida y flexible             |
| Base datos | SQLite (better-sqlite3) | 9.x     | Sin servidor, ideal para local/médiano |
| Auth       | JWT + bcryptjs          | —       | Autenticación stateless segura         |
| Uploads    | Multer                  | 1.x     | Manejo de imágenes multipart           |
| Excel      | xlsx                    | 0.18    | Importar/exportar hojas de cálculo     |

---

## ⚙️ Requisitos Previos

Antes de instalar, asegúrate de tener:

| Herramienta | Versión mínima | Verificar con       |
|-------------|----------------|---------------------|
| Node.js     | 18.x o superior | `node --version`   |
| npm         | 9.x o superior  | `npm --version`    |

> **Descarga Node.js:** https://nodejs.org/es/ (LTS recomendado)

---

## 🚀 Instalación y Configuración

### Opción A — Inicio automático (recomendado)

#### Linux / macOS
```bash
# 1. Descomprimir el ZIP
unzip inventario-gov.zip
cd inventory-system

# 2. Dar permisos al script
chmod +x start.sh

# 3. Ejecutar
./start.sh
```

#### Windows
```
1. Descomprimir el ZIP
2. Entrar a la carpeta inventory-system
3. Doble clic en start.bat
4. Esperar a que se abra el navegador automáticamente
```

### Opción B — Instalación manual paso a paso

#### Paso 1: Backend

```bash
cd inventory-system/backend

# Instalar dependencias
npm install

# Copiar configuración
cp .env.example .env

# (Opcional) Editar .env con tu configuración
nano .env

# Inicializar base de datos y datos de prueba
npm run init-db

# Iniciar servidor
npm run dev      # Modo desarrollo (con auto-reload)
# o
npm start        # Modo producción
```

> El backend estará disponible en: **http://localhost:5000**

#### Paso 2: Frontend

```bash
# En una nueva terminal
cd inventory-system/frontend

# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm start
```

> El frontend estará disponible en: **http://localhost:3000**

### Archivo de Configuración (.env)

```env
PORT=5000                                        # Puerto del servidor
JWT_SECRET=tu_secreto_muy_seguro_aqui            # ¡CAMBIAR en producción!
JWT_EXPIRES_IN=8h                                # Duración del token
DB_PATH=./database.sqlite                        # Ruta de la base de datos
UPLOAD_PATH=./uploads                            # Carpeta de imágenes
NODE_ENV=development                             # Entorno
```

---

## 🔐 Credenciales de Acceso

| Rol           | Email                        | Contraseña    |
|---------------|------------------------------|---------------|
| Administrador | admin@inventario.com         | `Admin123!`   |
| Almacén       | almacen@inventario.com       | `Almacen123!` |
| Área          | direccion@inventario.com     | `Area123!`    |
| Área (TI)     | ti@inventario.com            | `Area123!`    |

---

## 🎯 Funcionalidades del Sistema

### 📊 Dashboard
- Estadísticas en tiempo real: total de activos, unidades, valor del inventario
- Gráfica de barras: distribución por área
- Gráfica de pie: distribución por tipo (equipo, mobiliario, insumo)
- Últimos 10 movimientos
- Alertas de stock bajo

### 📦 Gestión de Activos
- Catálogo completo con código, marca, modelo, número de serie
- Filtros por tipo, categoría, condición
- Búsqueda por nombre, código, marca, número de serie
- Adjuntar imagen al activo (formatos: JPG, PNG, etc.)
- Vista de detalle con:
  - Stock por área
  - Historial completo de movimientos
  - Historial de mantenimientos

### 🔄 Movimientos de Inventario

| Operación    | Flujo                          | Quién puede hacerlo |
|--------------|--------------------------------|---------------------|
| Entrada      | Externo → Almacén              | Admin, Almacén      |
| Asignación   | Almacén → Área                 | Admin, Almacén      |
| Transferencia| Área A → Área B                | Admin, Almacén      |
| Devolución   | Área → Almacén                 | Admin, Almacén      |

Cada movimiento registra: activo, cantidad, origen, destino, responsable, fecha, notas.

### 🏢 Gestión de Áreas
- Tarjetas con conteo de unidades y usuarios por área
- Vista detallada del inventario de cada área agrupado por tipo
- Lista de usuarios asignados al área

### 👥 Gestión de Usuarios
- Crear/editar/desactivar usuarios
- Asignar rol y área
- Restablecer contraseñas

### 🔧 Mantenimiento
- Programar mantenimientos preventivos o correctivos
- Seguimiento de estado: Programado → En proceso → Completado
- Registro de técnico, costo y resultado
- Alerta visual para próximos mantenimientos vencidos

### 📈 Reportes y Excel
- **Reporte de inventario**: filtrable por área y tipo
- **Reporte de movimientos**: filtrable por tipo y rango de fechas
- **Exportar a Excel**: un clic para descargar cualquier reporte
- **Importar desde Excel**: carga masiva de activos
- **Plantilla descargable**: formato listo con columnas requeridas

---

## 👥 Roles y Permisos

| Funcionalidad              | Admin | Almacén | Área |
|----------------------------|-------|---------|------|
| Ver Dashboard              | ✅    | ✅      | ✅   |
| Ver Activos                | ✅    | ✅      | ✅   |
| Crear/Editar Activos       | ✅    | ✅      | ❌   |
| Eliminar Activos           | ✅    | ❌      | ❌   |
| Ver Áreas                  | ✅    | ✅      | ✅   |
| Crear/Editar Áreas         | ✅    | ❌      | ❌   |
| Ver Movimientos            | ✅    | ✅      | ✅   |
| Registrar Movimientos      | ✅    | ✅      | ❌   |
| Ver Mantenimiento          | ✅    | ✅      | ✅   |
| Crear/Editar Mantenimiento | ✅    | ✅      | ❌   |
| Ver Reportes               | ✅    | ✅      | ❌   |
| Importar/Exportar Excel    | ✅    | ✅      | ❌   |
| Gestión de Usuarios        | ✅    | ❌      | ❌   |

---

## 🔌 API REST - Referencia

### Autenticación

```
POST   /api/auth/login             → Iniciar sesión
GET    /api/auth/profile           → Perfil del usuario actual
PUT    /api/auth/change-password   → Cambiar contraseña
```

### Activos

```
GET    /api/assets                 → Listar activos (con filtros)
GET    /api/assets/:id             → Detalle de un activo
POST   /api/assets                 → Crear activo (multipart/form-data)
PUT    /api/assets/:id             → Actualizar activo
DELETE /api/assets/:id             → Eliminar (lógico)
GET    /api/assets/categories      → Listar categorías
GET    /api/assets/suppliers       → Listar proveedores
```

### Movimientos

```
GET    /api/movements              → Historial (filtros: type, asset_id, area_id, dates)
POST   /api/movements/entrada      → Registrar entrada
POST   /api/movements/asignacion   → Asignar a área
POST   /api/movements/transferencia → Transferir entre áreas
POST   /api/movements/devolucion   → Registrar devolución
GET    /api/movements/inventory/:area_id → Inventario de un área
```

### Áreas

```
GET    /api/areas                  → Listar áreas con totales
GET    /api/areas/:id              → Detalle + inventario + usuarios
POST   /api/areas                  → Crear área
PUT    /api/areas/:id              → Actualizar área
DELETE /api/areas/:id              → Desactivar área
```

### Usuarios

```
GET    /api/users                  → Listar usuarios
GET    /api/users/:id              → Detalle
POST   /api/users                  → Crear usuario
PUT    /api/users/:id              → Actualizar usuario
PUT    /api/users/:id/reset-password → Restablecer contraseña
DELETE /api/users/:id              → Desactivar usuario
```

### Mantenimiento

```
GET    /api/maintenance            → Listar mantenimientos (filtros: status, type)
GET    /api/maintenance/:id        → Detalle
POST   /api/maintenance            → Programar mantenimiento
PUT    /api/maintenance/:id        → Actualizar
DELETE /api/maintenance/:id        → Cancelar
```

### Reportes

```
GET    /api/reports/dashboard      → Datos para el dashboard
GET    /api/reports/inventory      → Reporte de inventario (?format=excel para xlsx)
GET    /api/reports/movements      → Reporte de movimientos (?format=excel para xlsx)
GET    /api/reports/template       → Descargar plantilla de importación
POST   /api/reports/import         → Importar activos desde Excel
```

### Ejemplo de petición con token

```bash
curl -H "Authorization: Bearer <token>" http://localhost:5000/api/assets
```

---

## 📁 Estructura del Proyecto

```
inventory-system/
├── start.sh                    # Inicio automático Linux/Mac
├── start.bat                   # Inicio automático Windows
├── README.md                   # Este archivo
│
├── backend/
│   ├── package.json
│   ├── .env.example            # Plantilla de configuración
│   ├── database.sqlite         # (generado automáticamente)
│   ├── uploads/                # (generado automáticamente — imágenes)
│   └── src/
│       ├── app.js              # Punto de entrada Express
│       ├── config/
│       │   ├── database.js     # Conexión SQLite
│       │   └── initDb.js       # Schema + datos de prueba
│       ├── middleware/
│       │   └── auth.js         # JWT authenticate + authorize
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── usersController.js
│       │   ├── areasController.js
│       │   ├── assetsController.js
│       │   ├── movementsController.js
│       │   ├── maintenanceController.js
│       │   └── reportsController.js
│       └── routes/
│           ├── auth.js
│           ├── users.js
│           ├── areas.js
│           ├── assets.js
│           ├── movements.js
│           ├── maintenance.js
│           └── reports.js
│
└── frontend/
    ├── package.json
    ├── public/
    │   └── index.html
    └── src/
        ├── index.js
        ├── index.css           # Estilos globales del sistema
        ├── App.js              # Rutas y configuración principal
        ├── context/
        │   └── AuthContext.js  # Estado global de autenticación
        ├── services/
        │   └── api.js          # Todas las llamadas a la API
        ├── components/
        │   └── layout/
        │       └── Layout.js   # Sidebar + header
        └── pages/
            ├── Auth/           → LoginPage
            ├── Dashboard/      → Dashboard con gráficas
            ├── Assets/         → AssetsPage + AssetDetail + AssetModal
            ├── Areas/          → AreasPage + AreaDetail
            ├── Users/          → UsersPage
            ├── Movements/      → MovementsPage
            ├── Maintenance/    → MaintenancePage
            └── Reports/        → ReportsPage
```

---

## 🌐 Despliegue en Producción

### Opción 1 — Servidor VPS/Dedicado (recomendado)

```bash
# 1. Instalar PM2 (gestor de procesos Node)
npm install -g pm2

# 2. Construir frontend
cd frontend
npm run build

# 3. Iniciar backend con PM2
cd ../backend
cp .env.example .env
# Editar .env con valores de producción:
# JWT_SECRET=secreto_muy_largo_y_aleatorio
# NODE_ENV=production
npm run init-db
pm2 start src/app.js --name "inventario-backend"
pm2 save
pm2 startup

# 4. Servir frontend con Nginx (ejemplo de config)
# server {
#   listen 80;
#   server_name tu-dominio.com;
#   root /var/www/inventory-system/frontend/build;
#   index index.html;
#   location / { try_files $uri $uri/ /index.html; }
#   location /api { proxy_pass http://localhost:5000; }
#   location /uploads { proxy_pass http://localhost:5000; }
# }
```

### Opción 2 — Docker (próximamente)

```dockerfile
# Dockerfile y docker-compose.yml pueden agregarse para
# despliegue en contenedores
```

### Consideraciones de Seguridad en Producción

- Cambiar `JWT_SECRET` por un valor aleatorio largo (mínimo 64 caracteres)
- Usar HTTPS (Let's Encrypt es gratis)
- Habilitar firewall y limitar acceso al puerto 5000
- Hacer backups regulares del archivo `database.sqlite`
- Considerar migrar a PostgreSQL para mayor concurrencia

---

## 🛠 Solución de Problemas

### Error: "Puerto 3000 o 5000 ya está en uso"
```bash
# Linux/Mac — Encontrar y matar el proceso
lsof -ti:5000 | xargs kill -9
lsof -ti:3000 | xargs kill -9

# Windows
netstat -ano | findstr :5000
taskkill /PID <número> /F
```

### Error: "Cannot find module 'better-sqlite3'"
```bash
cd backend
npm install better-sqlite3 --build-from-source
```

### Error: "EACCES: permission denied" en Linux
```bash
chmod +x start.sh
sudo chown -R $USER:$USER inventory-system/
```

### La base de datos no se inicializó correctamente
```bash
cd backend
rm -f database.sqlite
npm run init-db
```

### El frontend no conecta con el backend
Verificar que en `frontend/package.json` el `proxy` apunta a `http://localhost:5000`.
O en `frontend/src/services/api.js` ajustar `API_URL`.

### Error al subir imágenes
Verificar que la carpeta `backend/uploads/` existe y tiene permisos de escritura:
```bash
mkdir -p backend/uploads
chmod 755 backend/uploads
```

---

## 📞 Información del Sistema

- **Versión:** 1.0.0
- **Licencia:** MIT
- **Compatibilidad:** Node.js 18+, Navegadores modernos (Chrome, Firefox, Edge, Safari)
- **Base de datos:** SQLite (sin servidor requerido)
- **Plataformas:** Windows, Linux, macOS

---

*Sistema desarrollado para la digitalización del inventario institucional.*
