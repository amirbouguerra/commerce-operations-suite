require('dotenv').config();
const mysql = require('mysql2');

// Update shops table structure
const sellerDb = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: 'seller_portal',
  multipleStatements: true
});

const queries = `
-- Add new columns for location (only if they don't exist)
ALTER TABLE shops 
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20) NULL AFTER description,
  ADD COLUMN IF NOT EXISTS state VARCHAR(100) NULL AFTER phone,
  ADD COLUMN IF NOT EXISTS city VARCHAR(100) NULL AFTER state,
  ADD COLUMN IF NOT EXISTS street_address VARCHAR(255) NULL AFTER city;

-- Add social media links (only if they don't exist)
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS facebook VARCHAR(255) NULL AFTER street_address,
  ADD COLUMN IF NOT EXISTS instagram VARCHAR(255) NULL AFTER facebook,
  ADD COLUMN IF NOT EXISTS linkedin VARCHAR(255) NULL AFTER instagram,
  ADD COLUMN IF NOT EXISTS tiktok VARCHAR(255) NULL AFTER linkedin,
  ADD COLUMN IF NOT EXISTS twitter VARCHAR(255) NULL AFTER tiktok,
  ADD COLUMN IF NOT EXISTS viber VARCHAR(100) NULL AFTER twitter,
  ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(100) NULL AFTER viber,
  ADD COLUMN IF NOT EXISTS youtube VARCHAR(255) NULL AFTER whatsapp;

-- Add commercial register information (only if they don't exist)
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS commercial_register_id VARCHAR(100) NULL AFTER youtube,
  ADD COLUMN IF NOT EXISTS registration_article VARCHAR(100) NULL AFTER commercial_register_id,
  ADD COLUMN IF NOT EXISTS tax_id VARCHAR(100) NULL AFTER registration_article,
  ADD COLUMN IF NOT EXISTS statistical_id VARCHAR(100) NULL AFTER tax_id;
`;

sellerDb.query(queries, (err, results) => {
  if (err) {
    console.error('❌ Error updating shops table:', err.message);
  } else {
    console.log('✅ Shops table updated successfully!');
    console.log('   - Added location fields (phone, state, city, street_address)');
    console.log('   - Added 8 social media fields');
    console.log('   - Added 4 commercial register fields');
  }
  sellerDb.end();
});
