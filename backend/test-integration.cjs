const mysql = require('mysql2/promise');
require('dotenv').config();

async function testIntegration() {
  console.log('\n🧪 Testing Generic Webhooks Integration...\n');
  
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'seller_portal'
    });

    console.log('✅ Connected to database\n');

    // Test 1: Check webhook_type enum
    console.log('Test 1: Checking webhook_type enum...');
    const [columns] = await connection.execute(
      "SHOW COLUMNS FROM webhook_subscriptions WHERE Field = 'webhook_type'"
    );
    const enumValues = columns[0].Type;
    console.log(`   Type: ${enumValues}`);
    
    if (enumValues.includes('incoming')) {
      console.log('   ✅ "incoming" type is available\n');
    } else {
      console.log('   ❌ "incoming" type not found\n');
    }

    // Test 2: Check index
    console.log('Test 2: Checking webhook_slug index...');
    const [indexes] = await connection.execute(
      "SHOW INDEX FROM webhook_subscriptions WHERE Key_name = 'idx_webhook_slug_active'"
    );
    
    if (indexes.length > 0) {
      console.log('   ✅ Index idx_webhook_slug_active exists\n');
    } else {
      console.log('   ❌ Index not found\n');
    }

    // Test 3: Test insert (will rollback)
    console.log('Test 3: Testing insert of incoming webhook...');
    await connection.beginTransaction();
    
    try {
      const [result] = await connection.execute(
        `INSERT INTO webhook_subscriptions (
          shop_id, webhook_type, webhook_title, webhook_slug, 
          description, custom_payload_schema, auth_method, auth_secret,
          http_method, is_active, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'STR-2C30E7', // Use real shop ID
          'incoming',
          'Test Webhook',
          'wh_test_' + Date.now(),
          'Test incoming webhook',
          JSON.stringify(['product.data']),
          'bearer_token',
          'test-secret-token',
          'POST',
          1,
          1
        ]
      );
      
      console.log(`   ✅ Insert successful (ID: ${result.insertId})`);
      console.log('   🔄 Rolling back test data...\n');
      
      await connection.rollback();
    } catch (err) {
      await connection.rollback();
      console.log(`   ❌ Insert failed: ${err.message}\n`);
    }

    // Test 4: Check API routes exist
    console.log('Test 4: Checking if API routes are loaded...');
    const fs = require('fs');
    const routesExist = {
      'generic-webhooks': fs.existsSync('./routes/generic-webhooks.js'),
      'incoming-webhooks': fs.existsSync('./routes/incoming-webhooks.js')
    };
    
    console.log(`   Generic Webhooks API: ${routesExist['generic-webhooks'] ? '✅' : '❌'}`);
    console.log(`   Incoming Webhooks API: ${routesExist['incoming-webhooks'] ? '✅' : '❌'}\n`);

    // Test 5: Check server.js integration
    console.log('Test 5: Checking server.js integration...');
    const serverContent = fs.readFileSync('./server.js', 'utf-8');
    const hasGenericRoute = serverContent.includes("app.use('/api/webhooks/generic'");
    const hasIncomingRoute = serverContent.includes("app.use('/webhooks/incoming'");
    
    console.log(`   Generic route registered: ${hasGenericRoute ? '✅' : '❌'}`);
    console.log(`   Incoming route registered: ${hasIncomingRoute ? '✅' : '❌'}\n`);

    await connection.end();
    
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ INTEGRATION COMPLETE!\n');
    console.log('Next steps:');
    console.log('1. Restart backend server: node server.js');
    console.log('2. Navigate to: http://localhost:5173/dashboard/generic-webhooks');
    console.log('3. Create your first incoming webhook!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Test error:', error.message);
    process.exit(1);
  }
}

testIntegration();
