#!/bin/bash
# ============================================================
#  InventarioGov — Script de inicio rápido (Linux / macOS)
# ============================================================
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}"
echo "  ██╗███╗   ██╗██╗   ██╗███████╗███╗   ██╗████████╗ █████╗ ██████╗ ██╗ ██████╗  "
echo "  ██║████╗  ██║██║   ██║██╔════╝████╗  ██║╚══██╔══╝██╔══██╗██╔══██╗██║██╔═══██╗ "
echo "  ██║██╔██╗ ██║██║   ██║█████╗  ██╔██╗ ██║   ██║   ███████║██████╔╝██║██║   ██║ "
echo "  ██║██║╚██╗██║╚██╗ ██╔╝██╔══╝  ██║╚██╗██║   ██║   ██╔══██║██╔══██╗██║██║   ██║ "
echo "  ██║██║ ╚████║ ╚████╔╝ ███████╗██║ ╚████║   ██║   ██║  ██║██║  ██║██║╚██████╔╝ "
echo "  ╚═╝╚═╝  ╚═══╝  ╚═══╝  ╚══════╝╚═╝  ╚═══╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝ ╚═════╝  "
echo -e "${NC}"
echo -e "${GREEN}  Sistema de Gestión de Inventario Institucional${NC}"
echo ""

# ── Backend ──────────────────────────────────────────────────
echo -e "${YELLOW}[1/4] Instalando dependencias del backend...${NC}"
cd backend
npm install --silent

if [ ! -f .env ]; then
  echo -e "${YELLOW}[2/4] Creando archivo .env...${NC}"
  cp .env.example .env
else
  echo -e "${GREEN}[2/4] .env ya existe, omitiendo...${NC}"
fi

if [ ! -f database.sqlite ]; then
  echo -e "${YELLOW}[3/4] Inicializando base de datos con datos de prueba...${NC}"
  npm run init-db
else
  echo -e "${GREEN}[3/4] Base de datos ya existe, omitiendo init...${NC}"
fi

echo -e "${YELLOW}[4/4] Iniciando backend en segundo plano (puerto 5000)...${NC}"
npm start &
BACKEND_PID=$!
cd ..

# ── Frontend ─────────────────────────────────────────────────
echo ""
echo -e "${YELLOW}[5/5] Instalando dependencias del frontend...${NC}"
cd frontend
npm install --silent

echo ""
echo -e "${GREEN}=============================================${NC}"
echo -e "${GREEN}  ✅  Sistema listo para usar${NC}"
echo -e "${GREEN}=============================================${NC}"
echo ""
echo -e "  🌐 Frontend: ${CYAN}http://localhost:3000${NC}"
echo -e "  ⚙️  Backend:  ${CYAN}http://localhost:5000/api${NC}"
echo ""
echo -e "  👤 Admin:   admin@inventario.com / Admin123!"
echo -e "  📦 Almacén: almacen@inventario.com / Almacen123!"
echo -e "  🏢 Área:    direccion@inventario.com / Area123!"
echo ""
echo -e "${YELLOW}  Presiona Ctrl+C para detener ambos servidores${NC}"
echo ""

npm start
