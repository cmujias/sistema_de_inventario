const jwt = require('jsonwebtoken');
const token = jwt.sign({ id: 1, role: 'admin' }, 'inventario_secreto_2024_cambiar_en_produccion', { expiresIn: '8h' });
console.log(token);
