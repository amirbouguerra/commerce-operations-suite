const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkDatabase() {
  console.log('\n🔍 Checking XAMPP MySQL Database for Webhooks...\n');
  
  try {
    // Connect to database
    const connection = await mysql.createConnection({
      host: process.env.SELLER_DB_HOST || 'localhost',
      user: process.env.SELLER_DB_USER || 'root',
      password: process.env.SELLER_DB_PASSWORD || '',
      database: process.env.SELLER_DB_NAME || 'seller_portal'
    });

    console.log('✅ Connected to MySQL database\n');

    // Check which webhook tables exist
    console.log('📋 Checking webhook-related tables:\n');
    
    const webhookTables = [
      'webhook_subscriptions',
      'webhook_event_logs',
      'webhook_actions',
      'webhook_notifications',
      'webhook_statistics',
      'webhook_security_logs',
      'webhook_rate_limits',
      'webhook_processing_queue',
      'webhook_performance_metrics'
    ];

    for (const table of webhookTables) {
      try {
        const [rows] = await connection.execute(
          `SHOW TABLES LIKE '${table}'`
        );
        
        if (rows.length > 0) {
          // Table exists, get count
          const [countResult] = await connection.execute(
            `SELECT COUNT(*) as count FROM ${table}`
          );
          console.log(`   ✅ ${table.padEnd(35)} (${countResult[0].count} records)`);
          
          // Show structure for webhook_subscriptions
          if (table === 'webhook_subscriptions') {
            const [columns] = await connection.execute(
              `DESCRIBE ${table}`
            );
            console.log('\n   📊 webhook_subscriptions structure:');
            columns.forEach(col => {
              console.log(`      - ${col.Field.padEnd(25)} ${col.Type.padEnd(30)} ${col.Null === 'NO' ? 'NOT NULL' : 'NULL'}`);
            });
            console.log('');
          }
        } else {
          console.log(`   ❌ ${table.padEnd(35)} (not found)`);
        }
      } catch (err) {
        console.log(`   ❌ ${table.padEnd(35)} (error: ${err.message})`);
      }
    }

    // Check if webhook_subscriptions has data
    console.log('\n📊 Current webhook subscriptions:\n');
    try {
      const [webhooks] = await connection.execute(`
        SELECT id, webhook_title, webhook_slug, shopify_topic, is_active, 
               events_received, events_processed, events_failed, created_at
        FROM webhook_subscriptions
        ORDER BY created_at DESC
        LIMIT 5
      `);

      if (webhooks.length > 0) {
        webhooks.forEach((wh, i) => {
          console.log(`   ${i + 1}. ${wh.webhook_title}`);
          console.log(`      Slug: ${wh.webhook_slug}`);
          console.log(`      Topic: ${wh.shopify_topic}`);
          console.log(`      Active: ${wh.is_active ? '✅' : '❌'}`);
          console.log(`      Stats: ${wh.events_received} received, ${wh.events_processed} processed, ${wh.events_failed} failed`);
          console.log(`      Created: ${wh.created_at}`);
          console.log('');
        });
      } else {
        console.log('   No webhook subscriptions found\n');
      }
    } catch (err) {
      console.log(`   ⚠️  Could not fetch webhooks: ${err.message}\n`);
    }

    // Suggest generic webhooks table structure
    console.log('\n💡 Suggested table for Generic Webhooks (incoming):\n');
    console.log(`
CREATE TABLE IF NOT EXISTS generic_webhooks (
  id VARCHAR(36) PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  webhook_url TEXT NOT NULL,
  webhook_token VARCHAR(255) NOT NULL UNIQUE,
  events JSON NOT NULL,
  allowed_ips JSON,
  is_active BOOLEAN DEFAULT TRUE,
  total_requests INT DEFAULT 0,
  successful_requests INT DEFAULT 0,
  rejected_requests INT DEFAULT 0,
  last_received_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_active (user_id, is_active),
  INDEX idx_token (webhook_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS generic_webhook_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  webhook_id VARCHAR(36) NOT NULL,
  request_ip VARCHAR(45),
  payload LONGTEXT,
  event_type VARCHAR(100),
  status ENUM('success', 'rejected', 'error') NOT NULL,
  error_message TEXT,
  processing_time_ms INT,
  received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (webhook_id) REFERENCES generic_webhooks(id) ON DELETE CASCADE,
  INDEX idx_webhook_status (webhook_id, status, received_at),
  INDEX idx_received (received_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);

    console.log('\n✅ Database check complete!\n');
    
    await connection.end();
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Database connection error:', error.message);
    console.error('\n💡 Make sure:');
    console.error('   1. XAMPP MySQL is running on D: drive');
    console.error('   2. Database "seller_portal" exists');
    console.error('   3. backend/.env file has correct database credentials');
    console.error('\n   Connection attempted with:');
    console.error(`   Host: ${process.env.SELLER_DB_HOST || 'localhost'}`);
    console.error(`   User: ${process.env.SELLER_DB_USER || 'root'}`);
    console.error(`   Database: ${process.env.SELLER_DB_NAME || 'seller_portal'}\n`);
    process.exit(1);
  }
}

checkDatabase();
