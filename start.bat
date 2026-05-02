@echo off
title InventarioGov - Sistema de Inventario
color 0B

echo.
echo  ====================================================
echo    InventarioGov - Sistema de Gestion de Inventario
echo  ====================================================
echo.

:: ── Backend ──────────────────────────────────────────────────
echo [1/4] Instalando dependencias del backend...
cd backend
call npm install --silent

if not exist .env (
    echo [2/4] Creando archivo .env...
    copy .env.example .env
) else (
    echo [2/4] .env ya existe, omitiendo...
)

if not exist database.sqlite (
    echo [3/4] Inicializando base de datos...
    call npm run init-db
) else (
    echo [3/4] Base de datos ya existe, omitiendo init...
)

echo [4/4] Iniciando backend ^(puerto 5000^)...
start "InventarioGov Backend" cmd /k "npm start"
cd ..

:: ── Frontend ─────────────────────────────────────────────────
echo.
echo [5/5] Instalando dependencias del frontend...
cd frontend
call npm install --silent

echo.
echo  =====================================================
echo    Sistema listo - Abriendo navegador...
echo  =====================================================
echo.
echo    Frontend: http://localhost:3000
echo    Backend:  http://localhost:5000/api
echo.
echo    Admin:    admin@inventario.com    / Admin123!
echo    Almacen:  almacen@inventario.com  / Almacen123!
echo    Area:     direccion@inventario.com / Area123!
echo.

ping 127.0.0.1 -n 4 > nul
start http://localhost:3000

start "InventarioGov Frontend" cmd /k "npm start"
echo Servidores iniciados. Cierra las ventanas para detener.
pause
