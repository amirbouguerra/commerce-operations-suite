require('dotenv').config({ path: __dirname + '/.env' });
const mysql = require('mysql2/promise');
const ShopifyAPI = require('./shopify-api.js');

async function updateWebhooks() {
  const pool = mysql.createPool({
    host: process.env.SELLER_DB_HOST || 'localhost',
    user: process.env.SELLER_DB_USER || 'root',
    password: process.env.SELLER_DB_PASSWORD || '',
    database: process.env.SELLER_DB_NAME || 'seller_portal',
    waitForConnections: true,
    connectionLimit: 10,
  });

  try {
    console.log('\n🔄 UPDATING SHOPIFY WEBHOOKS TO NEW TUNNEL URL\n');
    console.log('═'.repeat(70));

    const newApiUrl = process.env.API_URL;
    const webhookUrl = `${newApiUrl}/api/shopify/webhooks`;
    
    console.log(`📡 New Tunnel URL: ${newApiUrl}`);
    console.log(`🎯 Webhook Base URL: ${webhookUrl}\n`);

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
      console.log(`📍 Updating webhooks for: ${conn.shop_name}`);
      console.log('─'.repeat(70));

      try {
        const shopify = new ShopifyAPI(conn.store_url, conn.access_token);
        
        // Get existing webhooks
        console.log('🔍 Fetching existing webhooks...');
        const webhooksResponse = await shopify.getWebhooks();
        const existingWebhooks = webhooksResponse.webhooks || [];
        console.log(`   Found ${existingWebhooks.length} existing webhooks`);

        // Delete all existing webhooks
        console.log('\n🗑️  Deleting old webhooks...');
        for (const webhook of existingWebhooks) {
          try {
            await shopify.deleteWebhook(webhook.id);
            console.log(`   ✅ Deleted: ${webhook.topic} (ID: ${webhook.id})`);
          } catch (error) {
            console.error(`   ❌ Failed to delete ${webhook.topic}:`, error.message);
          }
        }

        // Register new webhooks with new URL
        console.log('\n📝 Registering new webhooks...');
        const newWebhooks = await shopify.registerWebhooks(webhookUrl);
        console.log(`   ✅ Registered ${newWebhooks.length} webhooks:\n`);
        
        newWebhooks.forEach(wh => {
          console.log(`      • ${wh.topic} → ${wh.address}`);
        });

        // Update database
        await pool.query(
          `UPDATE shopify_connections 
           SET webhook_ids = ? 
           WHERE id = ?`,
          [JSON.stringify(newWebhooks.map(w => w.id)), conn.id]
        );

        console.log('\n   ✅ Database updated with new webhook IDs');

      } catch (error) {
        console.error(`\n   ❌ Error updating webhooks for ${conn.shop_name}:`, error.message);
      }
    }

    console.log('\n' + '═'.repeat(70));
    console.log('✅ Webhook update complete!\n');
    console.log('💡 You can now create products in Shopify and they will sync automatically.\n');

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await pool.end();
  }
}

updateWebhooks();
