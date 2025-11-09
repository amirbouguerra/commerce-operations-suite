require('dotenv').config();
const mysql = require('mysql2/promise');
const ShopifyAPI = require('./shopify-api.js');

async function checkWebhooks() {
  const pool = mysql.createPool({
    host: process.env.SELLER_DB_HOST || 'localhost',
    user: process.env.SELLER_DB_USER || 'root',
    password: process.env.SELLER_DB_PASSWORD || '',
    database: process.env.SELLER_DB_NAME || 'seller_portal',
    waitForConnections: true,
    connectionLimit: 10,
  });

  try {
    console.log('\n🔍 CHECKING SHOPIFY WEBHOOKS CONFIGURATION\n');
    console.log('═'.repeat(70));

    // Get all active Shopify connections
    const [connections] = await pool.query(
      `SELECT sc.*, s.name as shop_name 
       FROM shopify_connections sc 
       JOIN shops s ON sc.shop_id = s.id 
       WHERE sc.sync_status = 'active'`
    );

    if (connections.length === 0) {
      console.log('❌ No active Shopify connections found');
      return;
    }

    console.log(`✅ Found ${connections.length} active connection(s)\n`);

    for (const conn of connections) {
      console.log('\n' + '─'.repeat(70));
      console.log(`📍 SHOP: ${conn.shop_name}`);
      console.log('─'.repeat(70));
      console.log(`Store URL: ${conn.store_url}`);
      console.log(`Shop ID: ${conn.shop_id}`);
      console.log(`Connection Status: ${conn.sync_status}`);
      console.log(`Last Sync: ${conn.last_sync_at || 'Never'}`);
      
      // Check webhook_ids in database
      if (conn.webhook_ids) {
        try {
          const webhookIds = JSON.parse(conn.webhook_ids);
          console.log(`\n📋 Registered Webhook IDs in Database: ${webhookIds.length}`);
          console.log('   IDs:', webhookIds.join(', '));
        } catch (e) {
          console.log('⚠️  Invalid webhook_ids JSON in database');
        }
      } else {
        console.log('\n⚠️  No webhook IDs stored in database');
      }

      // Query Shopify API to get actual webhooks
      console.log('\n🔗 Querying Shopify API for actual webhooks...');
      try {
        const shopify = new ShopifyAPI(conn.store_url, conn.access_token);
        const webhooksResponse = await shopify.getWebhooks();
        const webhooks = webhooksResponse.webhooks || [];

        if (webhooks.length === 0) {
          console.log('❌ NO WEBHOOKS REGISTERED IN SHOPIFY!');
          console.log('   This is why webhooks are not working!');
        } else {
          console.log(`✅ Found ${webhooks.length} webhook(s) in Shopify:\n`);
          
          webhooks.forEach((wh, idx) => {
            console.log(`   ${idx + 1}. Topic: ${wh.topic}`);
            console.log(`      Address: ${wh.address}`);
            console.log(`      ID: ${wh.id}`);
            console.log(`      Created: ${wh.created_at}`);
            console.log('');
          });
        }

        // Check if webhooks point to current tunnel URL
        const currentApiUrl = process.env.API_URL;
        console.log(`🌐 Current API_URL in .env: ${currentApiUrl}`);
        
        const mismatchedWebhooks = webhooks.filter(wh => !wh.address.startsWith(currentApiUrl));
        if (mismatchedWebhooks.length > 0) {
          console.log('\n⚠️  WARNING: Some webhooks point to DIFFERENT URL!');
          mismatchedWebhooks.forEach(wh => {
            console.log(`   ${wh.topic}: ${wh.address}`);
          });
          console.log('\n   💡 Solution: Disconnect and reconnect the store to update webhooks');
        } else if (webhooks.length > 0) {
          console.log('✅ All webhooks point to current tunnel URL');
        }

      } catch (error) {
        console.error('❌ Failed to query Shopify API:', error.message);
      }
    }

    console.log('\n' + '═'.repeat(70));
    console.log('✅ Webhook check complete\n');

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await pool.end();
  }
}

checkWebhooks();
