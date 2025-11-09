const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function setupShopifyTables() {
  let connection;
  
  try {
    console.log('🔌 Connecting to seller_portal database...');
    
    connection = await mysql.createConnection({
      host: process.env.SELLER_DB_HOST,
      user: process.env.SELLER_DB_USER,
      password: process.env.SELLER_DB_PASSWORD,
      database: process.env.SELLER_DB_NAME,
      multipleStatements: true
    });
    
    console.log('✅ Connected successfully!');
    console.log('📝 Reading SQL file...');
    
    const sqlFile = path.join(__dirname, 'db', 'create_shopify_tables.sql');
    const sql = fs.readFileSync(sqlFile, 'utf8');
    
    console.log('⚙️  Executing SQL statements...');
    
    const [results] = await connection.query(sql);
    
    console.log('✅ Shopify integration tables created successfully!');
    console.log('\n📊 Created/Updated:');
    console.log('  - shopify_connections');
    console.log('  - shopify_product_mappings');
    console.log('  - shopify_order_mappings');
    console.log('  - shopify_sync_logs');
    console.log('  - shopify_webhook_events');
    console.log('  - Updated products table (added shopify_product_id)');
    console.log('  - Updated product_variants table (added shopify_variant_id)');
    console.log('  - Updated orders table (added shopify_order_id)');
    console.log('  - Updated shops table (added integration status)');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    if (connection) {
      await connection.end();
      console.log('\n🔌 Database connection closed');
    }
  }
}

setupShopifyTables();
