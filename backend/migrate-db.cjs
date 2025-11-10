const mysql = require('mysql2/promise');
require('dotenv').config();

async function updateDatabase() {
  console.log('\n🔧 Updating database schema for incoming webhooks...\n');
  
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'seller_portal'
    });

    console.log('✅ Connected to database');

    // Add 'incoming' to webhook_type enum
    console.log('📝 Adding "incoming" to webhook_type enum...');
    await connection.execute(`
      ALTER TABLE webhook_subscriptions 
      MODIFY COLUMN webhook_type ENUM('shopify','generic','incoming') DEFAULT 'shopify'
    `);
    console.log('✅ webhook_type updated');

    // Add index for faster lookups
    console.log('📝 Adding index for webhook_slug...');
    await connection.execute(`
      CREATE INDEX IF NOT EXISTS idx_webhook_slug_active 
      ON webhook_subscriptions(webhook_slug, is_active)
    `);
    console.log('✅ Index created');

    await connection.end();
    
    console.log('\n✅ Database migration complete!\n');
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Migration error:', error.message);
    process.exit(1);
  }
}

updateDatabase();
