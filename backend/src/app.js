require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// Crear directorios necesarios
['./uploads','./uploads/tmp'].forEach(d => { if(!fs.existsSync(d)) fs.mkdirSync(d,{recursive:true}); });

const tenantMiddleware = require('./middlewares/tenantMiddleware');

app.use(cors({ origin:'*', methods:['GET','POST','PUT','DELETE','OPTIONS'] }));
app.use(express.json({ limit:'15mb' }));
app.use(express.urlencoded({ extended:true }));
app.use('/uploads', express.static(path.resolve('./uploads')));

app.get('/api/health', (req,res) => res.json({ status:'ok', version:'2.1.0', timestamp: new Date().toISOString() }));

// Tenant-specific routes
app.use('/api', tenantMiddleware);

app.use('/api/institutions', require('./routes/institutions'));
app.use('/api/auth',        require('./routes/auth'));
app.use('/api/users',       require('./routes/users'));
app.use('/api/areas',       require('./routes/areas'));
app.use('/api/assets',      require('./routes/assets'));
app.use('/api/assets/:asset_id/specs',        require('./routes/specs'));
app.use('/api/assets/:asset_id/associations', require('./routes/associations'));
app.use('/api/movements',   require('./routes/movements'));
app.use('/api/maintenance', require('./routes/maintenance'));
app.use('/api/reports',     require('./routes/reports'));
app.use('/api/loans',       require('./routes/loans'));
app.use('/api/settings',    require('./routes/settings'));
app.use('/api/categories',  require('./routes/categories'));
app.use('/api/credentials', require('./routes/credentials'));
app.use('/api/notifications', require('./routes/notifications'));

app.use((err,req,res,next) => {
  console.error('Error:', err.message);
  res.status(err.status||500).json({ error: err.message||'Error interno del servidor' });
});

app.listen(PORT, '0.0.0.0', () => {
  const { networkInterfaces } = require('os');
  const nets = networkInterfaces();
  let localIP = 'localhost';
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        localIP = net.address;
        break;
      }
    }
    if (localIP !== 'localhost') break;
  }
  console.log(`\n🚀 InventarioGov v2.1 iniciado`);
  console.log(`   Local:    http://localhost:${PORT}`);
  console.log(`   Red:      http://${localIP}:${PORT}`);
  console.log(`📋 Si es primera vez: npm run init-db\n`);
});
module.exports = app;
