const Database = require('better-sqlite3');
const db = new Database('./database.sqlite');
const rows = db.prepare(`
    SELECT a.id, a.code, a.name, a.brand, a.model, a.image_url,
      i.quantity as available_qty, c.name as category_name, c.type as category_type
    FROM inventory i
    JOIN assets a ON i.asset_id = a.id
    JOIN categories c ON a.category_id = c.id
    WHERE i.area_id = ? AND i.quantity > 0 AND a.active = 1
`).all('3');
console.log(rows.length);
